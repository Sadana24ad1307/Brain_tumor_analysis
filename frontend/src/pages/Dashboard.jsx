import React, { useEffect, useState } from "react";
import { motion } from "framer-motion";
import { api } from "../lib/api";
import { Trophy, Zap, Database, Activity, ChevronRight, Cpu } from "lucide-react";
import { LineChart, Line, ResponsiveContainer, Tooltip, XAxis, YAxis, Area, AreaChart } from "recharts";
import { useNavigate } from "react-router-dom";

const heartbeatData = Array.from({ length: 40 }, (_, i) => ({ i, v: 50 + Math.sin(i / 3) * 30 + Math.random() * 15 }));

export default function Dashboard() {
  const nav = useNavigate();
  const [stats, setStats] = useState(null);
  const [summary, setSummary] = useState(null);

  useEffect(() => {
    const load = async () => {
      try {
        const [s, sum] = await Promise.all([api.get("/system/stats"), api.get("/pipeline/latest/summary")]);
        setStats(s.data); setSummary(sum.data);
      } catch (e) { /* ignore */ }
    };
    load();
    const t = setInterval(load, 4000);
    return () => clearInterval(t);
  }, []);

  const startPipeline = async () => {
    const res = await api.post("/pipeline/run", { dataset_name: "BraTS 2021" });
    nav(`/pipeline?run=${res.data.run_id}`);
  };

  return (
    <div className="p-6 md:p-8 max-w-[1600px]">
      {/* header */}
      <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="flex items-start justify-between mb-8">
        <div>
          <div className="label-tag text-cyan-300 mb-2">COMMAND CENTER · MISSION 001</div>
          <h1 className="text-4xl font-light text-white">Autonomous MRI Segmentation Grid</h1>
          <p className="text-slate-400 mt-2 max-w-2xl">Live control plane for the NeuroVision AutoML pipeline — dataset intelligence, model discovery, training, inference.</p>
        </div>
        <button data-testid="dashboard-run-pipeline-btn" onClick={startPipeline}
          className="btn-primary px-5 py-3 rounded-sm text-sm flex items-center gap-2">
          <Zap className="w-4 h-4" /> INITIATE AUTOML RUN
        </button>
      </motion.div>

      {/* top stats */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
        <StatCard label="ACTIVE MODEL" value={summary?.winner || "—"} sub="promoted · v1.0.0"
                  icon={<Trophy className="w-4 h-4" />} accent="text-cyan-400" tid="stat-active-model" />
        <StatCard label="BEST DICE" value={summary?.leaderboard?.entries?.[0]?.dice?.toFixed(4) || "—"}
                  sub={`HD95 ${summary?.leaderboard?.entries?.[0]?.hausdorff95?.toFixed(2) || "—"}`}
                  icon={<Activity className="w-4 h-4" />} accent="text-emerald-400" tid="stat-best-dice" />
        <StatCard label="DATASET" value={`${summary?.dataset_profile?.num_patients || 0} pts`}
                  sub={`quality ${summary?.dataset_profile?.quality_score || "—"}`}
                  icon={<Database className="w-4 h-4" />} accent="text-amber-400" tid="stat-dataset" />
        <StatCard label="GPU UTIL" value={`${stats?.gpu_util_pct?.toFixed(0) || 0}%`}
                  sub={`${stats?.gpu_mem_used_gb?.toFixed(1) || 0}/${stats?.gpu_mem_total_gb || 16} GB`}
                  icon={<Cpu className="w-4 h-4" />} accent="text-fuchsia-400" tid="stat-gpu" />
      </div>

      <div className="grid lg:grid-cols-3 gap-6">
        {/* leaderboard preview */}
        <div className="lg:col-span-2 panel p-5">
          <div className="flex items-center justify-between mb-4">
            <div>
              <div className="label-tag">LEADERBOARD · TOP 5</div>
              <div className="text-white text-lg font-medium">Empirical model ranking</div>
            </div>
            <button data-testid="dashboard-open-leaderboard-btn" onClick={() => nav("/leaderboard")}
              className="text-cyan-300 text-xs mono hover:underline flex items-center gap-1">
              OPEN <ChevronRight className="w-3 h-3" />
            </button>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="label-tag text-left border-b border-slate-800">
                  <th className="py-2">RANK</th><th>MODEL</th><th>DICE</th><th>HD95</th><th>IOU</th><th>INF ms</th><th>SIZE</th>
                </tr>
              </thead>
              <tbody className="mono">
                {(summary?.leaderboard?.entries || []).slice(0, 5).map((e) => (
                  <tr key={e.model_name} className={`border-b border-slate-800/60 ${e.rank === 1 ? "bg-cyan-400/5" : ""}`}>
                    <td className="py-2 text-cyan-300">#{e.rank}</td>
                    <td className={`${e.rank === 1 ? "text-white font-medium" : "text-slate-200"}`}>{e.model_name}</td>
                    <td className="text-emerald-300">{e.dice}</td>
                    <td className="text-slate-300">{e.hausdorff95}</td>
                    <td className="text-slate-300">{e.iou}</td>
                    <td className="text-slate-400">{e.inference_time_ms}</td>
                    <td className="text-slate-400">{e.model_size_mb}MB</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        {/* live heartbeat */}
        <div className="panel p-5">
          <div className="label-tag mb-1">SYSTEM HEARTBEAT</div>
          <div className="text-white text-lg font-medium mb-4">GPU · CPU · RAM</div>
          <div className="h-40">
            <ResponsiveContainer>
              <AreaChart data={heartbeatData.map((d, i) => ({ ...d, v: (stats?.gpu_util_pct || 50) + Math.sin(i / 3) * 12 }))}>
                <defs>
                  <linearGradient id="g1" x1="0" x2="0" y1="0" y2="1">
                    <stop offset="0%" stopColor="#00E5FF" stopOpacity={0.6} />
                    <stop offset="100%" stopColor="#00E5FF" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <XAxis dataKey="i" hide /><YAxis hide />
                <Tooltip contentStyle={{ background: "#0B1120", border: "1px solid #1E293B", fontFamily: "JetBrains Mono", fontSize: 11 }} />
                <Area type="monotone" dataKey="v" stroke="#00E5FF" strokeWidth={1.5} fill="url(#g1)" isAnimationActive={false} />
              </AreaChart>
            </ResponsiveContainer>
          </div>
          <div className="grid grid-cols-3 gap-2 mt-2 mono text-[11px]">
            <div><div className="text-slate-500">CPU</div><div className="text-cyan-300">{stats?.cpu_util_pct?.toFixed(0) || 0}%</div></div>
            <div><div className="text-slate-500">RAM</div><div className="text-emerald-300">{stats?.ram_used_gb?.toFixed(1) || 0}GB</div></div>
            <div><div className="text-slate-500">TEMP</div><div className="text-amber-300">{stats?.gpu_temp_c?.toFixed(0) || 0}°C</div></div>
          </div>
        </div>
      </div>

      {/* pipeline stages */}
      <div className="panel p-5 mt-6">
        <div className="label-tag mb-4">AUTOML PIPELINE · 10 STAGES</div>
        <div className="grid grid-cols-2 md:grid-cols-5 gap-2">
          {["SCAN", "VALIDATE", "ANALYZE", "PREPROCESS", "SELECT", "TRAIN", "EVALUATE", "COMPARE", "REGISTER", "REPORT"].map((s, i) => (
            <div key={s} className="border border-slate-800 rounded-sm p-3 hover:border-cyan-400/50 transition">
              <div className="label-tag text-cyan-300">STAGE {String(i + 1).padStart(2, "0")}</div>
              <div className="text-sm mt-1 text-white">{s}</div>
              <div className="w-full h-1 bg-slate-800 mt-2 rounded-sm overflow-hidden">
                <div className="h-full bg-cyan-400" style={{ width: "100%" }} />
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

function StatCard({ label, value, sub, icon, accent, tid }) {
  return (
    <div data-testid={tid} className="panel p-4">
      <div className="flex items-center justify-between mb-2">
        <div className="label-tag">{label}</div>
        <div className={accent}>{icon}</div>
      </div>
      <div className="text-2xl font-light text-white truncate">{value}</div>
      <div className="mono text-[11px] text-slate-500 mt-1">{sub}</div>
    </div>
  );
}
