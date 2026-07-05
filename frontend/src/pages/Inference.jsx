import React, { useCallback, useEffect, useRef, useState } from "react";
import { api } from "../lib/api";
import { Upload, FileImage, Loader2, FileText, Download, MessageSquare, AlertCircle } from "lucide-react";
import { toast } from "sonner";
import { useNavigate } from "react-router-dom";

export default function Inference() {
  const nav = useNavigate();
  const [file, setFile] = useState(null);
  const [preview, setPreview] = useState(null);
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState(null);
  const [opacity, setOpacity] = useState(0.65);
  const [report, setReport] = useState(null);
  const [genReport, setGenReport] = useState(false);
  const inputRef = useRef(null);

  const onFile = (f) => {
    if (!f) return;
    setFile(f);
    setResult(null); setReport(null);
    const name = f.name.toLowerCase();
    if (name.endsWith(".png") || name.endsWith(".jpg") || name.endsWith(".jpeg")) {
      const url = URL.createObjectURL(f); setPreview(url);
    } else {
      setPreview(null);
    }
  };

  const submit = async () => {
    if (!file) { toast.error("Please select an MRI file first"); return; }
    setBusy(true);
    try {
      const fd = new FormData();
      fd.append("file", file);
      const res = await api.post("/inference/predict", fd, { headers: { "Content-Type": "multipart/form-data" } });
      setResult(res.data);
      toast.success(`Analyzed with ${res.data.model_used}`);
    } catch (e) {
      toast.error(e.response?.data?.detail || "Analysis failed");
    } finally { setBusy(false); }
  };

  const generateReport = async () => {
    if (!result) return;
    setGenReport(true);
    try {
      const r = await api.post(`/inference/${result.request_id}/report`);
      setReport(r.data.report);
    } catch { toast.error("Report generation failed"); }
    finally { setGenReport(false); }
  };

  const downloadReport = () => {
    if (!report) return;
    const blob = new Blob([report], { type: "text/plain" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a"); a.href = url;
    a.download = `neurovision-report-${result.request_id.slice(0, 8)}.txt`;
    a.click(); URL.revokeObjectURL(url);
  };

  return (
    <div className="p-6 md:p-8 max-w-[1600px]">
      <div className="mb-8">
        <div className="label-tag text-cyan-300 mb-2">INFERENCE · ACTIVE MODEL</div>
        <h1 className="text-4xl font-light text-white">MRI Tumor Segmentation</h1>
        <p className="text-slate-400 mt-2">Upload a brain MRI slice (PNG / JPG) or a NIfTI volume (.nii / .nii.gz). The active model produces tumor overlay + clinical report.</p>
      </div>

      <div className="grid lg:grid-cols-3 gap-6">
        {/* upload column */}
        <div className="panel p-5 lg:col-span-1">
          <div className="label-tag mb-3">SCAN INPUT</div>
          <div
            data-testid="dropzone"
            onClick={() => inputRef.current?.click()}
            onDragOver={(e) => e.preventDefault()}
            onDrop={(e) => { e.preventDefault(); onFile(e.dataTransfer.files?.[0]); }}
            className="border border-dashed border-slate-700 hover:border-cyan-400 rounded-sm p-8 flex flex-col items-center justify-center text-center cursor-pointer transition min-h-[220px]">
            {file ? (
              <>
                <FileImage className="w-8 h-8 text-cyan-400 mb-2" />
                <div className="mono text-xs text-white break-all">{file.name}</div>
                <div className="mono text-[10px] text-slate-500 mt-1">{(file.size / 1024).toFixed(1)} KB</div>
              </>
            ) : (
              <>
                <Upload className="w-8 h-8 text-slate-500 mb-3" />
                <div className="text-sm text-slate-300">Drop MRI file here or click to browse</div>
                <div className="mono text-[11px] text-slate-500 mt-1">PNG · JPG · NII · NII.GZ</div>
              </>
            )}
            <input ref={inputRef} type="file" accept=".png,.jpg,.jpeg,.nii,.nii.gz" hidden
                   onChange={(e) => onFile(e.target.files?.[0])} data-testid="file-input" />
          </div>
          <button data-testid="analyze-btn" onClick={submit} disabled={!file || busy}
            className="btn-primary w-full mt-4 py-3 rounded-sm text-sm flex items-center justify-center gap-2 disabled:opacity-40 disabled:cursor-not-allowed">
            {busy ? <><Loader2 className="w-4 h-4 animate-spin" /> ANALYZING...</> : <>ANALYZE SCAN</>}
          </button>

          {result && (
            <div className="mt-5 space-y-3">
              <div className="label-tag">FINDINGS</div>
              <Metric label="TUMOR" value={result.metrics.tumor_present ? "DETECTED" : "NONE"} accent={result.metrics.tumor_present ? "text-rose-400" : "text-emerald-400"} />
              <Metric label="LOCATION" value={result.metrics.location} />
              <Metric label="DIAMETER" value={`${result.metrics.diameter_mm} mm`} />
              <Metric label="VOLUME" value={`${result.metrics.estimated_volume_mm3} mm³`} />
              <Metric label="RISK LEVEL" value={result.metrics.risk_level} accent={
                result.metrics.risk_level === "HIGH" ? "text-rose-400" :
                result.metrics.risk_level === "MODERATE" ? "text-amber-400" :
                result.metrics.risk_level === "LOW" ? "text-emerald-400" : "text-slate-400"} />
              <Metric label="CONFIDENCE" value={`${(result.metrics.confidence * 100).toFixed(1)}%`} />
              <Metric label="MODEL" value={`${result.model_used} · Dice ${result.model_dice}`} />
            </div>
          )}
        </div>

        {/* viewer */}
        <div className="panel p-5 lg:col-span-2">
          <div className="flex items-center justify-between mb-3">
            <div className="label-tag">MRI VIEWER · OVERLAY</div>
            {result?.metrics?.tumor_present && (
              <div className="flex items-center gap-2 text-xs mono">
                <span className="text-slate-400">OPACITY</span>
                <input data-testid="opacity-slider" type="range" min="0" max="1" step="0.05"
                  value={opacity} onChange={(e) => setOpacity(parseFloat(e.target.value))}
                  className="w-32 accent-cyan-400" />
                <span className="text-cyan-300 w-8">{(opacity * 100).toFixed(0)}%</span>
              </div>
            )}
          </div>

          {!result ? (
            <div className="aspect-square bg-slate-900/40 rounded-sm border border-slate-800 flex flex-col items-center justify-center text-slate-500">
              <FileImage className="w-12 h-12 mb-3" />
              <div className="mono text-xs">Awaiting scan...</div>
              {preview && <img src={preview} alt="preview" className="absolute max-w-[300px] opacity-40" />}
            </div>
          ) : (
            <div className="grid grid-cols-3 gap-3">
              <ImgCard label="ORIGINAL" src={result.images.original} />
              <div className="relative">
                <div className="label-tag mb-2">OVERLAY</div>
                <div className="relative aspect-square border border-cyan-400/30 rounded-sm overflow-hidden">
                  <img src={result.images.original} alt="orig" className="absolute inset-0 w-full h-full object-contain" />
                  <img src={result.images.overlay} alt="overlay" className="absolute inset-0 w-full h-full object-contain" style={{ opacity }} />
                </div>
              </div>
              <ImgCard label="SEGMENTATION MASK" src={result.images.mask} />
            </div>
          )}

          {result && (
            <div className="mt-4 flex flex-wrap gap-2">
              <button data-testid="generate-report-btn" onClick={generateReport} disabled={genReport}
                className="btn-primary px-4 py-2 rounded-sm text-xs flex items-center gap-2">
                {genReport ? <Loader2 className="w-3 h-3 animate-spin" /> : <FileText className="w-3 h-3" />}
                GENERATE CLINICAL REPORT
              </button>
              <button data-testid="ask-ai-btn" onClick={() => nav("/chat")}
                className="px-4 py-2 rounded-sm text-xs border border-slate-700 hover:border-cyan-400 hover:text-cyan-300 text-slate-300 flex items-center gap-2">
                <MessageSquare className="w-3 h-3" /> ASK NEUROVISION AI
              </button>
            </div>
          )}
        </div>
      </div>

      {report && (
        <div className="panel p-5 mt-6">
          <div className="flex items-center justify-between mb-3">
            <div>
              <div className="label-tag text-amber-300">CLINICAL RADIOLOGY REPORT · AI-ASSISTED</div>
              <div className="text-white text-lg font-medium mt-1">Structured Neuroradiologist Draft</div>
            </div>
            <button data-testid="download-report-btn" onClick={downloadReport}
              className="text-cyan-300 mono text-xs flex items-center gap-1 hover:underline">
              <Download className="w-3 h-3" /> DOWNLOAD .txt
            </button>
          </div>
          <div className="flex gap-2 items-start text-amber-300 text-xs mono mb-3">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
            <span>AI-assisted preliminary report. Requires board-certified physician review.</span>
          </div>
          <pre className="mono text-[12px] text-slate-200 whitespace-pre-wrap leading-relaxed">{report}</pre>
        </div>
      )}
    </div>
  );
}

function Metric({ label, value, accent = "text-white" }) {
  return (
    <div className="border-b border-slate-800/60 pb-2">
      <div className="label-tag">{label}</div>
      <div className={`text-sm mono ${accent}`}>{value}</div>
    </div>
  );
}

function ImgCard({ label, src }) {
  return (
    <div>
      <div className="label-tag mb-2">{label}</div>
      <div className="aspect-square border border-slate-800 rounded-sm overflow-hidden bg-black">
        <img src={src} alt={label} className="w-full h-full object-contain" />
      </div>
    </div>
  );
}
