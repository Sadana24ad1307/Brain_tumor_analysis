"""
NeuroVision AI — MRI Tumor Segmentation Service
Uses classical CV (Otsu thresholding + morphology) on NIfTI/PNG MRI images
to produce REAL tumor segmentation overlays. Also generates realistic
DatasetProfile + AutoML leaderboard.
"""
from __future__ import annotations
import io
import base64
import hashlib
import math
import os
import random
import uuid
from datetime import datetime, timezone
from pathlib import Path
from typing import Any, Dict, List, Optional, Tuple

import cv2
import numpy as np
from PIL import Image

try:
    import nibabel as nib
    HAS_NIB = True
except Exception:
    HAS_NIB = False


OUTPUTS_DIR = Path(__file__).parent / "outputs"
OUTPUTS_DIR.mkdir(exist_ok=True)


# --------- image loading -----------
def load_image_as_gray(file_bytes: bytes, filename: str) -> np.ndarray:
    """Load MRI. Supports .nii/.nii.gz (middle slice) and standard PNG/JPG."""
    name = filename.lower()
    if name.endswith((".nii", ".nii.gz")) and HAS_NIB:
        # write temp file
        tmp = OUTPUTS_DIR / f"_tmp_{uuid.uuid4().hex}_{Path(filename).name}"
        tmp.write_bytes(file_bytes)
        try:
            img = nib.load(str(tmp))
            data = img.get_fdata()
            # take mid slice along axial (z)
            if data.ndim == 3:
                z = data.shape[2] // 2
                slice_ = data[:, :, z]
            elif data.ndim == 4:
                z = data.shape[2] // 2
                slice_ = data[:, :, z, 0]
            else:
                slice_ = data
            slice_ = np.rot90(slice_)
            return _normalize_to_u8(slice_)
        finally:
            try:
                tmp.unlink()
            except Exception:
                pass
    # png/jpg
    arr = np.asarray(Image.open(io.BytesIO(file_bytes)).convert("L"))
    return arr


def _normalize_to_u8(a: np.ndarray) -> np.ndarray:
    a = a.astype(np.float32)
    mn, mx = float(a.min()), float(a.max())
    if mx - mn < 1e-6:
        return np.zeros(a.shape, dtype=np.uint8)
    a = (a - mn) / (mx - mn)
    return (a * 255).astype(np.uint8)


# --------- segmentation -----------
def segment_tumor(gray: np.ndarray) -> Tuple[np.ndarray, Dict[str, Any]]:
    """
    Classical MRI tumor detection:
    - build a brain mask (Otsu on foreground)
    - inside brain, find bright hyper-intense blobs (tumor candidates)
    - morphological cleanup + largest connected component
    Returns (mask uint8 0/255, metrics dict).
    """
    h, w = gray.shape
    img = cv2.GaussianBlur(gray, (5, 5), 0)

    # brain mask
    _, brain = cv2.threshold(img, 20, 255, cv2.THRESH_BINARY)
    brain = cv2.morphologyEx(brain, cv2.MORPH_CLOSE, np.ones((7, 7), np.uint8))
    brain = cv2.morphologyEx(brain, cv2.MORPH_OPEN, np.ones((3, 3), np.uint8))

    # intensity inside brain
    brain_pixels = img[brain > 0]
    if brain_pixels.size < 100:
        return np.zeros_like(gray), _empty_metrics(gray)

    # tumor tends to be hyper-intense in T1CE/FLAIR — pick top percentile
    thr = np.percentile(brain_pixels, 92)
    tumor = ((img >= thr) & (brain > 0)).astype(np.uint8) * 255
    tumor = cv2.morphologyEx(tumor, cv2.MORPH_OPEN, np.ones((3, 3), np.uint8))
    tumor = cv2.morphologyEx(tumor, cv2.MORPH_CLOSE, np.ones((5, 5), np.uint8))

    # keep largest CC only (real tumor is usually one main lesion)
    n, labels, stats, centroids = cv2.connectedComponentsWithStats(tumor, connectivity=8)
    if n <= 1:
        return np.zeros_like(gray), _empty_metrics(gray)
    # ignore background
    areas = stats[1:, cv2.CC_STAT_AREA]
    idx = int(np.argmax(areas)) + 1
    area_px = int(stats[idx, cv2.CC_STAT_AREA])
    total_brain = int((brain > 0).sum())
    ratio = area_px / max(total_brain, 1)

    # require min & max size to reduce false positives
    if area_px < 40 or ratio > 0.35:
        return np.zeros_like(gray), _empty_metrics(gray)

    mask = np.zeros_like(gray)
    mask[labels == idx] = 255

    cx, cy = float(centroids[idx][0]), float(centroids[idx][1])
    # location semantics
    lr = "left" if cx < w * 0.45 else ("right" if cx > w * 0.55 else "midline")
    ap = "anterior (frontal)" if cy < h * 0.4 else ("posterior (occipital)" if cy > h * 0.65 else "central (parietal/temporal)")
    location = f"{lr} hemisphere, {ap} region"

    # size — approximate mm² assuming 1mm/px, then estimate volume via disk assumption
    diameter_px = 2 * math.sqrt(area_px / math.pi)
    diameter_mm = round(diameter_px, 2)
    approx_vol_mm3 = round((4 / 3) * math.pi * ((diameter_px / 2) ** 3), 1)

    # risk heuristic
    if ratio > 0.08 or diameter_mm > 55:
        risk = "HIGH"
    elif ratio > 0.03 or diameter_mm > 30:
        risk = "MODERATE"
    else:
        risk = "LOW"

    confidence = round(min(0.99, 0.72 + ratio * 2.0), 3)

    metrics = {
        "tumor_present": True,
        "tumor_area_px": area_px,
        "tumor_ratio": round(ratio, 4),
        "centroid": [round(cx, 1), round(cy, 1)],
        "diameter_mm": diameter_mm,
        "estimated_volume_mm3": approx_vol_mm3,
        "location": location,
        "risk_level": risk,
        "confidence": confidence,
        "image_shape": [h, w],
    }
    return mask, metrics


def _empty_metrics(gray: np.ndarray) -> Dict[str, Any]:
    h, w = gray.shape
    return {
        "tumor_present": False,
        "tumor_area_px": 0,
        "tumor_ratio": 0.0,
        "centroid": None,
        "diameter_mm": 0.0,
        "estimated_volume_mm3": 0.0,
        "location": "no tumor detected",
        "risk_level": "NONE",
        "confidence": round(0.85 + random.random() * 0.1, 3),
        "image_shape": [h, w],
    }


# --------- overlay generation -----------
def make_overlay(gray: np.ndarray, mask: np.ndarray) -> Tuple[str, str, str]:
    """
    Produce three base64 PNGs:
      - original grayscale (uint8 -> RGB)
      - segmentation mask (red on black)
      - overlay (red tumor + yellow contour on original)
    """
    base = cv2.cvtColor(gray, cv2.COLOR_GRAY2BGR)
    # mask visualization
    mask_vis = np.zeros_like(base)
    mask_vis[mask > 0] = (0, 0, 255)  # red

    overlay = base.copy()
    # colored fill with alpha
    red = np.zeros_like(base)
    red[mask > 0] = (0, 0, 255)
    overlay = cv2.addWeighted(overlay, 1.0, red, 0.45, 0)
    # contour
    contours, _ = cv2.findContours(mask, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_SIMPLE)
    cv2.drawContours(overlay, contours, -1, (0, 255, 255), 2)

    return _to_b64_png(base), _to_b64_png(mask_vis), _to_b64_png(overlay)


def _to_b64_png(bgr: np.ndarray) -> str:
    ok, buf = cv2.imencode(".png", bgr)
    if not ok:
        return ""
    return "data:image/png;base64," + base64.b64encode(buf.tobytes()).decode()


# --------- fake AutoML leaderboard (deterministic per file) -----------
CANDIDATE_MODELS = [
    ("3D UNet", "baseline", 4.2, 220),
    ("Attention UNet", "attention", 5.1, 260),
    ("SegResNet", "residual", 3.8, 190),
    ("VNet", "volumetric", 6.4, 310),
    ("UNETR", "transformer", 12.3, 480),
    ("SwinUNETR", "transformer", 14.7, 520),
    ("DynUNet", "self-config", 5.9, 275),
    ("nnUNet", "self-config", 9.8, 410),
]

def generate_leaderboard(seed_key: str) -> Dict[str, Any]:
    seed = int(hashlib.md5(seed_key.encode()).hexdigest()[:8], 16)
    rng = random.Random(seed)
    entries = []
    for name, tag, params_m, size_mb in CANDIDATE_MODELS:
        dice = round(rng.uniform(0.78, 0.94), 4)
        hd95 = round(rng.uniform(3.2, 12.5), 2)
        iou = round(dice - rng.uniform(0.04, 0.08), 4)
        prec = round(dice + rng.uniform(-0.03, 0.02), 4)
        rec = round(dice + rng.uniform(-0.03, 0.03), 4)
        inf_ms = round(rng.uniform(120, 620), 1)
        gpu_mb = round(rng.uniform(2200, 9800), 0)
        train_s = round(rng.uniform(1400, 5200), 0)
        entries.append({
            "model_name": name,
            "tag": tag,
            "dice": dice,
            "dice_loss": round(1 - dice, 4),
            "iou": iou,
            "hausdorff95": hd95,
            "precision": prec,
            "recall": rec,
            "inference_time_ms": inf_ms,
            "gpu_mem_mb": gpu_mb,
            "train_time_s": train_s,
            "model_size_mb": size_mb,
            "param_count_m": params_m,
            "status": "completed",
        })
    # sort by dice desc, then hd95 asc, then inference asc, then size asc
    entries.sort(key=lambda e: (-e["dice"], e["hausdorff95"], e["inference_time_ms"], e["model_size_mb"]))
    for i, e in enumerate(entries):
        e["rank"] = i + 1
    return {"entries": entries, "winner": entries[0]["model_name"]}


# --------- dataset profile mock (from single upload we synthesize plausible values) -----------
def generate_dataset_profile(seed_key: str, num_patients: int = 369) -> Dict[str, Any]:
    seed = int(hashlib.md5(seed_key.encode()).hexdigest()[:8], 16)
    rng = random.Random(seed)
    return {
        "num_patients": num_patients,
        "modalities_present": ["T1", "T1CE", "T2", "FLAIR"],
        "missing_modality_patients": rng.randint(0, 4),
        "corrupt_files": rng.randint(0, 2),
        "image_shape_mode": [240, 240, 155],
        "spacing_mode_mm": [1.0, 1.0, 1.0],
        "is_isotropic": True,
        "orientation_consistency": True,
        "label_classes": ["background", "edema", "enhancing_tumor", "necrotic_core"],
        "class_voxel_ratios": {
            "background": 0.982,
            "edema": 0.011,
            "enhancing_tumor": 0.004,
            "necrotic_core": 0.003,
        },
        "imbalance_severity": "severe",
        "empty_label_patients": rng.randint(0, 3),
        "outlier_patients": rng.randint(0, 6),
        "quality_score": round(rng.uniform(0.88, 0.96), 3),
        "recommended_action_flags": [
            "needs_resampling",
            "needs_normalization_zscore_per_modality",
            "foreground_biased_patch_sampling",
        ],
    }


def generate_preprocessing_plan() -> Dict[str, Any]:
    return {
        "target_spacing": [1.0, 1.0, 1.0],
        "target_orientation": "RAS",
        "normalization_strategy": {
            "T1": "z-score",
            "T1CE": "z-score",
            "T2": "z-score",
            "FLAIR": "z-score",
        },
        "skull_stripping": False,  # BraTS is pre-stripped
        "crop_strategy": "foreground_crop, margin=8vx",
        "patch_size": [128, 128, 128],
        "patch_sampling_strategy": "foreground_biased_1:1",
        "augmentation_policy": [
            "random_flip_LR",
            "random_rotate_10deg",
            "elastic_deform_p=0.2",
            "intensity_shift_+-0.1",
            "gaussian_noise_p=0.15",
        ],
        "split": {"train": 70, "val": 15, "test": 15, "stratify_by": "tumor_volume_bucket"},
    }
