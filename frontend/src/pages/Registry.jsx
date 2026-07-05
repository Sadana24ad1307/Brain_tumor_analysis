import React, { useEffect, useState } from "react";
import { api } from "../lib/api";
import { Boxes, CheckCircle2, Archive } from "lucide-react";

export default function Registry() {
  const [data, setData] = useState(null);
  useEffect(() => { api.get("/models/registry").then((r) => setData(r.data)); }, []);
  return (
    <div className="p-6 md:p-8 max-w-[1400px]">
      <div className="mb-8">
        <div className="label-tag text-cyan-300 mb-2">MODEL REGISTRY · VERSIONING</div>
        <h1 className="text-4xl font-light text-white">Registered Architectures</h1>
        <p className="text-slate-400 mt-2">All candidates from the AutoML run — winner is ACTIVE, remainder ARCHIVED with full checkpoints retained.</p>
      </div>
      <div className="grid md:grid-cols-2 lg:grid-cols-4 gap-4">
        {(data?.registry || []).map((m) => (
          <div key={m.model_name} data-testid={`registry-${m.model_name.replace(/\s+/g, "-").toLowerCase()}`}
               className={`panel p-4 ${m.status === "active" ? "border-cyan-400/60 glow-cyan" : ""}`}>
            <div className="flex items-center justify-between mb-3">
              <Boxes className={`w-5 h-5 ${m.status === "active" ? "text-cyan-400" : "text-slate-500"}`} />
              <div className={`label-tag flex items-center gap-1 ${m.status === "active" ? "text-emerald-400" : "text-slate-500"}`}>
                {m.status === "active" ? <><CheckCircle2 className="w-3 h-3" /> ACTIVE</> : <><Archive className="w-3 h-3" /> ARCHIVED</>}
              </div>
            </div>
            <div className="text-white font-medium">{m.model_name}</div>
            <div className="mono text-[11px] text-slate-500 mb-3">v{m.version}</div>
            <div className="space-y-1 mono text-[11px]">
              <div className="flex justify-between"><span className="text-slate-500">DICE</span><span className="text-emerald-300">{m.dice}</span></div>
              <div className="flex justify-between"><span className="text-slate-500">HD95</span><span className="text-slate-300">{m.hausdorff95}</span></div>
              <div className="flex justify-between"><span className="text-slate-500">SIZE</span><span className="text-slate-300">{m.size_mb} MB</span></div>
              <div className="flex justify-between"><span className="text-slate-500">PARAMS</span><span className="text-slate-300">{m.param_count_m}M</span></div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
