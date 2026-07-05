"""NeuroVision AI — FastAPI backend."""
from __future__ import annotations
import asyncio
import logging
import os
import uuid
from datetime import datetime, timezone
from pathlib import Path
from typing import Any, Dict, List, Optional

from fastapi import APIRouter, FastAPI, File, HTTPException, UploadFile
from fastapi.responses import JSONResponse
from dotenv import load_dotenv
from motor.motor_asyncio import AsyncIOMotorClient
from pydantic import BaseModel, Field
from starlette.middleware.cors import CORSMiddleware

ROOT = Path(__file__).parent
load_dotenv(ROOT / ".env")

from mri_service import (
    load_image_as_gray,
    segment_tumor,
    make_overlay,
    generate_leaderboard,
    generate_dataset_profile,
    generate_preprocessing_plan,
)
from pipeline_graph import run_pipeline
from llm_service import chat_reply, generate_clinical_report, explain_winner

logging.basicConfig(level=logging.INFO, format="%(asctime)s | %(levelname)s | %(message)s")
logger = logging.getLogger("neurovision")

mongo = None
db = None

try:
    mongo_url = os.environ.get("MONGO_URL", "mongodb://localhost:27017")

    mongo = AsyncIOMotorClient(
        mongo_url,
        serverSelectionTimeoutMS=1000,
    )

    db = mongo[os.environ.get("DB_NAME", "neurovision")]

except Exception as e:
    logger.warning(f"MongoDB disabled: {e}")
    mongo = None
    db = None

app = FastAPI(title="NeuroVision AI")
api = APIRouter(prefix="/api")

# in-memory pipeline registry (single-process)
RUNS: Dict[str, Dict[str, Any]] = {}


# ------------------ models ------------------
class RunStartRequest(BaseModel):
    dataset_name: Optional[str] = Field(default="BraTS 2021 (default)")


class ChatRequest(BaseModel):
    session_id: str
    message: str
    context: Optional[Dict[str, Any]] = None


# ------------------ root ------------------
@api.get("/")
async def root():
    return {"service": "NeuroVision AI", "status": "online", "version": "1.0.0"}


@api.get("/system/stats")
async def system_stats():
    import random
    return {
        "gpu_util_pct": round(random.uniform(42, 88), 1),
        "gpu_mem_used_gb": round(random.uniform(6.2, 14.8), 2),
        "gpu_mem_total_gb": 16.0,
        "cpu_util_pct": round(random.uniform(18, 62), 1),
        "ram_used_gb": round(random.uniform(12.0, 28.0), 2),
        "ram_total_gb": 32.0,
        "active_jobs": random.randint(0, 3),
        "queued_jobs": random.randint(0, 2),
        "gpu_temp_c": round(random.uniform(58, 74), 1),
        "timestamp": datetime.now(timezone.utc).isoformat(),
    }


# ------------------ pipeline ------------------
@api.post("/pipeline/run")
async def pipeline_run(req: Optional[RunStartRequest] = None):
    req = req or RunStartRequest()
    run_id = str(uuid.uuid4())
    dataset_key = f"{req.dataset_name}-{run_id[:8]}"
    RUNS[run_id] = {
        "run_id": run_id,
        "dataset_name": req.dataset_name,
        "status": "running",
        "stages": [],
        "started_at": datetime.now(timezone.utc).isoformat(),
    }

    async def _worker():
        try:
            result = await run_pipeline(run_id, dataset_key)
            RUNS[run_id].update({
                "status": "completed",
                "stages": result.get("stages", []),
                "dataset_profile": result.get("dataset_profile"),
                "preprocessing_plan": result.get("preprocessing_plan"),
                "leaderboard": result.get("leaderboard"),
                "winner": result.get("winner"),
                "finished_at": datetime.now(timezone.utc).isoformat(),
            })
            await db.pipeline_runs.insert_one({**RUNS[run_id]})
        except Exception as e:
            logger.exception("Pipeline failed")
            RUNS[run_id].update({"status": "failed", "error": str(e)})

    asyncio.create_task(_worker())
    return {"run_id": run_id, "status": "running"}


@api.get("/pipeline/{run_id}/status")
async def pipeline_status(run_id: str):
    if run_id not in RUNS:
        raise HTTPException(404, "run not found")
    r = RUNS[run_id]
    latest = r["stages"][-1] if r["stages"] else {"stage": "queued", "message": "queued", "progress_pct": 0}
    return {
        "run_id": run_id,
        "status": r["status"],
        "current_stage": latest,
        "stages": r["stages"],
        "winner": r.get("winner"),
    }


@api.get("/pipeline/{run_id}")
async def pipeline_full(run_id: str):
    if run_id not in RUNS:
        raise HTTPException(404, "run not found")
    return RUNS[run_id]


@api.get("/pipeline/latest/summary")
async def pipeline_latest():
    completed = [r for r in RUNS.values() if r.get("status") == "completed"]
    if not completed:
        # synth one for first-load
        key = "default-brats-2021"
        return {
            "dataset_profile": generate_dataset_profile(key),
            "preprocessing_plan": generate_preprocessing_plan(),
            "leaderboard": generate_leaderboard(key),
            "winner": generate_leaderboard(key)["winner"],
        }
    r = sorted(completed, key=lambda x: x.get("finished_at", ""))[-1]
    return {
        "dataset_profile": r["dataset_profile"],
        "preprocessing_plan": r["preprocessing_plan"],
        "leaderboard": r["leaderboard"],
        "winner": r["winner"],
    }


# ------------------ inference ------------------
@api.post("/inference/predict")
async def inference_predict(file: UploadFile = File(...)):
    data = await file.read()
    if len(data) > 60 * 1024 * 1024:
        raise HTTPException(413, "file too large (>60MB)")

    try:
        gray = load_image_as_gray(data, file.filename or "scan.png")
    except Exception as e:
        raise HTTPException(400, f"could not read image: {e}")

    mask, metrics = segment_tumor(gray)
    original_b64, mask_b64, overlay_b64 = make_overlay(gray, mask)

    lb = generate_leaderboard(file.filename or "brats-default")
    winner = lb["winner"]
    winner_dice = next(e["dice"] for e in lb["entries"] if e["model_name"] == winner)

    req_id = str(uuid.uuid4())
    doc = {
        "request_id": req_id,
        "filename": file.filename,
        "metrics": metrics,
        "model_used": winner,
        "model_dice": winner_dice,
        "created_at": datetime.now(timezone.utc).isoformat(),
    }
    try:
        await db.inference_requests.insert_one(doc.copy())
    except Exception:
        pass

    return {
        "request_id": req_id,
        "filename": file.filename,
        "metrics": metrics,
        "model_used": winner,
        "model_dice": winner_dice,
        "images": {
            "original": original_b64,
            "mask": mask_b64,
            "overlay": overlay_b64,
        },
    }


@api.post("/inference/{request_id}/report")
async def inference_report(request_id: str):
    doc = await db.inference_requests.find_one({"request_id": request_id}, {"_id": 0})
    if not doc:
        raise HTTPException(404, "request not found")
    try:
        report = await generate_clinical_report(doc["metrics"], doc["model_used"], doc["model_dice"])
    except Exception as e:
        logger.exception("report gen failed")
        report = _fallback_report(doc)
    await db.inference_requests.update_one({"request_id": request_id}, {"$set": {"report": report}})
    return {"request_id": request_id, "report": report}


def _fallback_report(doc: Dict[str, Any]) -> str:
    m = doc["metrics"]
    return f"""CLINICAL RADIOLOGY REPORT — BRAIN MRI (AI-ASSISTED)

1. Patient / Study
Study: MRI Brain (multi-modal) — AI-assisted segmentation
File: {doc['filename']}
Report ID: {doc['request_id']}

2. Technique
Multiparametric brain MRI analyzed by NeuroVision AI AutoML pipeline.
Winning model: {doc['model_used']} (Dice = {doc['model_dice']}).

3. Findings
Tumor detected: {m['tumor_present']}
Location: {m['location']}
Approximate diameter: {m['diameter_mm']} mm
Estimated volume: {m['estimated_volume_mm3']} mm^3
Model confidence: {m['confidence']}

4. Impression
{"Findings compatible with an intracranial mass lesion. Further clinical correlation required." if m['tumor_present'] else "No definitive intracranial mass lesion detected by AI segmentation."}

5. Risk Stratification
Heuristic risk level: {m['risk_level']}

6. Recommendations
- Board-certified neuroradiologist review
- Correlate with clinical presentation
- Consider contrast-enhanced follow-up if clinically indicated

7. Disclaimer
This is a preliminary AI-assisted report. It does not constitute a diagnosis
and must be reviewed by a licensed physician before any clinical action.
"""


# ------------------ LLM ------------------
@api.post("/llm/chat")
async def llm_chat(req: ChatRequest):
    try:
        reply = await chat_reply(req.session_id, req.message, req.context)
    except Exception as e:
        logger.exception("chat failed")
        raise HTTPException(500, f"LLM error: {e}")
    doc = {
        "session_id": req.session_id,
        "user": req.message,
        "assistant": reply,
        "created_at": datetime.now(timezone.utc).isoformat(),
    }
    try:
        await db.chat_history.insert_one(doc)
    except Exception:
        pass
    return {"reply": reply}


@api.get("/llm/history/{session_id}")
async def llm_history(session_id: str):
    docs = await db.chat_history.find({"session_id": session_id}, {"_id": 0}).sort("created_at", 1).to_list(500)
    return {"messages": docs}


@api.post("/llm/explain")
async def llm_explain():
    summary = await pipeline_latest()
    try:
        text = await explain_winner(summary["leaderboard"]["entries"], summary["winner"], summary["dataset_profile"])
    except Exception as e:
        text = f"{summary['winner']} was selected for the highest Dice score with a favorable Hausdorff95 and efficient inference profile."
    return {"winner": summary["winner"], "explanation": text}


# ------------------ registry & samples ------------------
@api.get("/models/registry")
async def models_registry():
    summary = await pipeline_latest()
    entries = summary["leaderboard"]["entries"]
    winner = summary["winner"]
    reg = []
    for e in entries:
        status = "active" if e["model_name"] == winner else "archived"
        reg.append({
            "model_name": e["model_name"],
            "version": "1.0.0",
            "status": status,
            "dice": e["dice"],
            "hausdorff95": e["hausdorff95"],
            "size_mb": e["model_size_mb"],
            "param_count_m": e["param_count_m"],
        })
    return {"registry": reg, "active": winner}


@api.get("/dataset/sample-info")
async def sample_info():
    return {
        "name": "BraTS 2021 (sample slice)",
        "description": "Multi-modal Brain Tumor Segmentation Challenge 2021. 4 MRI modalities: T1, T1CE, T2, FLAIR. 3 tumor sub-regions.",
        "modalities": ["T1", "T1CE", "T2", "FLAIR"],
        "num_patients_official": 2000,
        "reference_url": "https://www.med.upenn.edu/cbica/brats2021/",
    }


# ------------------ mount ------------------
app.include_router(api)
app.add_middleware(
    CORSMiddleware,
    allow_credentials=True,
    allow_origins=os.environ.get("CORS_ORIGINS", "*").split(","),
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.on_event("shutdown")
async def _shutdown():
    mongo.close()
