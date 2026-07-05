import React, { useEffect, useRef, useState } from "react";
import { api } from "../lib/api";
import { motion } from "framer-motion";
import { Play, CheckCircle2, Loader2, GitBranch } from "lucide-react";
import { useSearchParams } from "react-router-dom";

const STAGE_ORDER = ["scan", "validate", "analyze", "preprocess", "select", "train", "evaluate", "compare", "register", "finish"];

export default function Pipeline() {
  const [params] = useSearchParams();
  const [runId, setRunId] = useState(params.get("run") || null);
  const [status, setStatus] = useState(null);
  const timerRef = useRef(null);

  const start = async () => {
    const res = await api.post("/pipeline/run", { dataset_name: "BraTS 2021" });
    setRunId(res.data.run_id);
  };

  useEffect(() => {
    if (!runId) return;
    const poll = async () => {
      try {
        const r = await api.get(`/pipeline/${runId}/status`);
        setStatus(r.data);
        if (r.data.status === "completed" || r.data.status === "failed") clearInterval(timerRef.current);
      } catch (e) { /* ignore */ }
    };
    poll();
    timerRef.current = setInterval(poll, 500);
    return () => clearInterval(timerRef.current);
  }, [runId]);

  const stagesDone = new Set((status?.stages || []).map((s) => s.stage));
  const currentPct = status?.current_stage?.progress_pct || 0;

  return (
    <div className="p-6 md:p-8 max-w-[1400px]">
      <div className="flex items-start justify-between mb-8">
        <div>
          <div className="label-tag text-cyan-300 mb-2">LANGGRAPH ORCHESTRATOR</div>
          <h1 className="text-4xl font-light text-white">AutoML Pipeline Run</h1>
          <p className="text-slate-400 mt-2">Deterministic LangGraph state machine · every node isolated · Gemini narrates only after decisions.</p>
        </div>
        <button data-testid="pipeline-start-btn" onClick={start} className="btn-primary px-5 py-3 rounded-sm text-sm flex items-center gap-2">
          <Play className="w-4 h-4" /> START NEW RUN
        </button>
      </div>

      {runId && (
        <div className="panel p-4 mb-6">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <GitBranch className="w-4 h-4 text-cyan-400" />
              <span className="mono text-xs text-slate-300">run_id: {runId}</span>
            </div>
            <div className="mono text-xs">
              <span className="label-tag">STATUS</span>{" "}
              <span className={status?.status === "completed" ? "text-emerald-400" : "text-cyan-300"}>
                {status?.status?.toUpperCase() || "..."}
              </span>
            </div>
          </div>
          <div className="w-full h-1 bg-slate-800 mt-3 rounded-sm overflow-hidden">
            <motion.div className="h-full bg-cyan-400" animate={{ width: `${currentPct}%` }} transition={{ duration: 0.4 }} />
          </div>
          <div className="mono text-[11px] text-slate-500 mt-1">{currentPct}% · {status?.current_stage?.message}</div>
        </div>
      )}

      <div className="grid md:grid-cols-2 lg:grid-cols-5 gap-3 mb-6">
        {STAGE_ORDER.map((s, i) => {
          const done = stagesDone.has(s);
          const active = status?.current_stage?.stage === s && status?.status !== "completed";
          return (
            <motion.div key={s} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.04 }}
              className={`panel p-4 transition ${active ? "border-cyan-400 glow-cyan" : done ? "border-emerald-500/40" : ""}`}>
              <div className="flex items-center justify-between mb-1">
                <div className="label-tag">{String(i + 1).padStart(2, "0")} · {s.toUpperCase()}</div>
                {done ? <CheckCircle2 className="w-4 h-4 text-emerald-400" /> :
                  active ? <Loader2 className="w-4 h-4 text-cyan-400 animate-spin" /> : <div className="w-2 h-2 rounded-full bg-slate-700" />}
              </div>
              <div className="text-sm text-white truncate">{stageLabel(s)}</div>
              {active && <div className="scanline mt-2" />}
            </motion.div>
          );
        })}
      </div>

      {status?.status === "completed" && (
        <ResultsPanel runId={runId} />
      )}
    </div>
  );
}

function stageLabel(s) {
  return {
    scan: "Dataset Scan", validate: "Integrity Check", analyze: "Dataset Profile",
    preprocess: "Preprocessing Plan", select: "Candidate Filter", train: "Training Slate",
    evaluate: "Metric Compute", compare: "Rank & Compare", register: "Promote Winner", finish: "Complete"
  }[s] || s;
}

function ResultsPanel({ runId }) {
  const [data, setData] = useState(null);
  const [explain, setExplain] = useState(null);
  useEffect(() => {
    api.get(`/pipeline/${runId}`).then((r) => setData(r.data));
    api.post("/llm/explain").then((r) => setExplain(r.data.explanation)).catch(() => {});
  }, [runId]);
  if (!data) return null;
  return (
    <div className="grid lg:grid-cols-2 gap-6">
      <div className="panel p-5">
        <div className="label-tag mb-2">DATASET PROFILE</div>
        <pre className="mono text-[11px] text-slate-300 whitespace-pre-wrap max-h-72 overflow-auto">
{JSON.stringify(data.dataset_profile, null, 2)}
        </pre>
      </div>
      <div className="panel p-5">
        <div className="label-tag mb-2">PREPROCESSING PLAN</div>
        <pre className="mono text-[11px] text-slate-300 whitespace-pre-wrap max-h-72 overflow-auto">
{JSON.stringify(data.preprocessing_plan, null, 2)}
        </pre>
      </div>
      <div className="panel p-5 lg:col-span-2">
        <div className="flex items-center justify-between mb-2">
          <div>
            <div className="label-tag">WINNER · GEMINI EXPLANATION</div>
            <div className="text-xl text-white mt-1">🏆 {data.winner}</div>
          </div>
        </div>
        <div className="text-slate-300 text-sm leading-relaxed whitespace-pre-wrap">
          {explain || "Generating explanation..."}
        </div>
      </div>
    </div>
  );
}
