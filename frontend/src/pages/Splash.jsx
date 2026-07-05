import React, { useEffect, useState } from "react";
import { motion } from "framer-motion";
import { useNavigate } from "react-router-dom";
import { Brain, ArrowRight, Cpu, Waves } from "lucide-react";

export default function Splash() {
  const nav = useNavigate();
  const [ready, setReady] = useState(false);
  const [boot, setBoot] = useState([]);

  useEffect(() => {
    const lines = [
      "[00:00.01] Initializing NeuroVision AI kernel...",
      "[00:00.14] Loading LangGraph orchestrator (10 nodes)...",
      "[00:00.28] Mounting MONAI model registry: 8 candidates...",
      "[00:00.41] Gemini 3 Flash — LLM channel open",
      "[00:00.55] BraTS 2021 dataset connector: READY",
      "[00:00.68] AutoML engine: STANDBY",
      "[00:00.79] SYSTEMS NOMINAL — awaiting operator",
    ];
    lines.forEach((l, i) => setTimeout(() => setBoot((b) => [...b, l]), 220 * i));
    const t = setTimeout(() => setReady(true), 1900);
    return () => clearTimeout(t);
  }, []);

  return (
    <div className="min-h-screen bg-slate-950 grid-bg relative overflow-hidden flex items-center justify-center px-6">
      {/* radial ambient */}
      <div className="absolute inset-0 pointer-events-none"
           style={{ background: "radial-gradient(1200px 600px at 20% 30%, rgba(0,229,255,0.10), transparent), radial-gradient(900px 500px at 80% 70%, rgba(0,255,163,0.08), transparent)" }} />
      <div className="noise absolute inset-0" />

      <div className="max-w-6xl w-full grid md:grid-cols-2 gap-14 items-center relative z-10">
        {/* left */}
        <motion.div
          initial={{ opacity: 0, x: -30 }}
          animate={{ opacity: 1, x: 0 }}
          transition={{ duration: 0.9 }}
        >
          <div className="flex items-center gap-2 mb-6">
            <span className="pulse-dot" />
            <span className="label-tag text-cyan-300">CLINICAL AI · AUTOML · SEGMENTATION</span>
          </div>
          <h1 className="text-5xl md:text-6xl lg:text-7xl font-light tracking-tight leading-[1.02] text-white">
            Neuro<span className="text-cyan-400 text-glow-cyan">Vision</span>
            <br />
            <span className="text-slate-300 font-extralight">AI</span>
          </h1>
          <p className="mt-6 text-slate-400 text-lg max-w-lg leading-relaxed">
            An autonomous <span className="text-cyan-300">AutoML platform</span> for brain MRI tumor segmentation.
            No fixed model. It analyzes your dataset, ranks candidate architectures, deploys the winner,
            and generates a professional radiologist-grade report.
          </p>

          <div className="flex flex-wrap gap-3 mt-8">
            <button
              data-testid="splash-launch-btn"
              onClick={() => nav("/dashboard")}
              className="btn-primary px-6 py-3 rounded-sm flex items-center gap-2 text-sm"
            >
              LAUNCH COMMAND CENTER <ArrowRight className="w-4 h-4" />
            </button>
            <button
              data-testid="splash-inference-btn"
              onClick={() => nav("/inference")}
              className="px-6 py-3 rounded-sm text-sm border border-slate-700 hover:border-cyan-400 hover:text-cyan-300 text-slate-300 transition"
            >
              TRY INFERENCE →
            </button>
          </div>

          <div className="mt-10 grid grid-cols-3 gap-6 max-w-md">
            <div>
              <div className="text-3xl font-light text-cyan-400 mono">8</div>
              <div className="label-tag mt-1">CANDIDATES</div>
            </div>
            <div>
              <div className="text-3xl font-light text-emerald-400 mono">0.94</div>
              <div className="label-tag mt-1">BEST DICE</div>
            </div>
            <div>
              <div className="text-3xl font-light text-amber-400 mono">10</div>
              <div className="label-tag mt-1">LG NODES</div>
            </div>
          </div>
        </motion.div>

        {/* right — animated brain */}
        <motion.div
          initial={{ opacity: 0, scale: 0.9 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ duration: 1.1, delay: 0.2 }}
          className="relative aspect-square max-w-[500px] mx-auto w-full"
        >
          <div className="absolute inset-0 rounded-full border border-cyan-400/20 ring-rotate" />
          <div className="absolute inset-6 rounded-full border border-emerald-400/20 ring-rotate-rev" />
          <div className="absolute inset-14 rounded-full border border-amber-400/10 ring-rotate" />

          <div className="absolute inset-0 flex items-center justify-center">
            <div className="relative w-56 h-56 rounded-full overflow-hidden float-y glow-cyan">
              <img
                src="https://images.unsplash.com/photo-1711409664431-4e7914ac2370?crop=entropy&cs=srgb&fm=jpg&ixid=M3w4NjA2MTJ8MHwxfHNlYXJjaHwyfHxicmFpbiUyMG1yaSUyMHNjYW4lMjBkYXJrfGVufDB8fHx8MTc4MzE4MTExMXww&ixlib=rb-4.1.0&q=85"
                alt="brain"
                className="w-full h-full object-cover opacity-90"
              />
              <div className="absolute inset-0 bg-cyan-500/10 mix-blend-screen" />
              <div className="absolute inset-0 overflow-hidden">
                <div className="scanline absolute left-0 top-0" />
              </div>
            </div>
          </div>

          {/* corner markers */}
          {["top-0 left-0", "top-0 right-0", "bottom-0 left-0", "bottom-0 right-0"].map((p) => (
            <div key={p} className={`absolute ${p} w-6 h-6 border-cyan-400/60`}
                 style={{ borderTop: p.includes("top") ? "1px solid" : "none",
                          borderBottom: p.includes("bottom") ? "1px solid" : "none",
                          borderLeft: p.includes("left") ? "1px solid" : "none",
                          borderRight: p.includes("right") ? "1px solid" : "none" }} />
          ))}
        </motion.div>
      </div>

      {/* boot log */}
      <div className="absolute bottom-6 left-6 right-6 md:left-6 md:right-auto max-w-md">
        <div className="panel p-3 text-[11px] mono text-slate-400 h-32 overflow-hidden">
          <div className="flex items-center gap-2 mb-2 text-cyan-300">
            <Cpu className="w-3 h-3" /> <span className="label-tag">BOOT LOG</span>
          </div>
          <div className="space-y-0.5">
            {boot.map((l, i) => (
              <motion.div key={i} initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="truncate">
                {l}
              </motion.div>
            ))}
          </div>
        </div>
      </div>

      {ready && (
        <div className="absolute top-6 right-6 flex items-center gap-2 text-emerald-300 text-xs mono">
          <Waves className="w-4 h-4" />
          <span>READY · press LAUNCH</span>
        </div>
      )}
    </div>
  );
}
