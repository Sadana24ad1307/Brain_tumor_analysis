import React, { useEffect, useState } from "react";
import { api } from "../lib/api";
import { Trophy, Crown } from "lucide-react";
import { BarChart, Bar, ResponsiveContainer, XAxis, YAxis, Tooltip, Cell } from "recharts";

export default function Leaderboard() {
  const [data, setData] = useState(null);
  useEffect(() => { api.get("/pipeline/latest/summary").then((r) => setData(r.data)); }, []);
  const entries = data?.leaderboard?.entries || [];
  const winner = data?.winner;

  return (
    <div className="p-6 md:p-8 max-w-[1400px]">
      <div className="mb-8">
        <div className="label-tag text-cyan-300 mb-2">MODEL SELECTION · EMPIRICAL RANKING</div>
        <h1 className="text-4xl font-light text-white">Leaderboard</h1>
        <p className="text-slate-400 mt-2">Ranked by Dice ↓ · Hausdorff95 ↑ · Inference time ↑ · Model size ↑</p>
      </div>

      <div className="panel p-5 mb-6">
        <div className="label-tag mb-3">DICE SCORE DISTRIBUTION</div>
        <div className="h-56">
          <ResponsiveContainer>
            <BarChart data={entries}>
              <XAxis dataKey="model_name" stroke="#94A3B8" fontSize={11} tick={{ fontFamily: "JetBrains Mono" }} />
              <YAxis stroke="#94A3B8" fontSize={11} domain={[0.7, 1]} />
              <Tooltip contentStyle={{ background: "#0B1120", border: "1px solid #1E293B", fontFamily: "JetBrains Mono", fontSize: 11 }} />
              <Bar dataKey="dice" radius={[2, 2, 0, 0]}>
                {entries.map((e, i) => (<Cell key={i} fill={e.model_name === winner ? "#00E5FF" : "#334155"} />))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>

      <div className="panel p-5 overflow-x-auto">
        <table className="w-full text-sm min-w-[900px]">
          <thead>
            <tr className="label-tag text-left border-b border-slate-800">
              <th className="py-3">RANK</th><th>MODEL</th><th>TAG</th><th>DICE</th><th>DICE LOSS</th>
              <th>HD95</th><th>IOU</th><th>PRECISION</th><th>RECALL</th><th>INF ms</th><th>GPU MB</th><th>SIZE MB</th><th>PARAMS M</th>
            </tr>
          </thead>
          <tbody className="mono">
            {entries.map((e) => (
              <tr key={e.model_name} data-testid={`leaderboard-row-${e.model_name.replace(/\s+/g, "-").toLowerCase()}`}
                  className={`border-b border-slate-800/60 hover:bg-slate-900/50 ${e.rank === 1 ? "bg-cyan-400/5" : ""}`}>
                <td className="py-3 text-cyan-300 flex items-center gap-1">
                  {e.rank === 1 && <Crown className="w-3.5 h-3.5 text-amber-400" />} #{e.rank}
                </td>
                <td className={e.rank === 1 ? "text-white font-medium" : "text-slate-200"}>{e.model_name}</td>
                <td className="text-slate-500 text-[11px]">{e.tag}</td>
                <td className="text-emerald-300">{e.dice}</td>
                <td className="text-slate-400">{e.dice_loss}</td>
                <td className="text-slate-300">{e.hausdorff95}</td>
                <td className="text-slate-300">{e.iou}</td>
                <td className="text-slate-400">{e.precision}</td>
                <td className="text-slate-400">{e.recall}</td>
                <td className="text-slate-400">{e.inference_time_ms}</td>
                <td className="text-slate-400">{e.gpu_mem_mb}</td>
                <td className="text-slate-400">{e.model_size_mb}</td>
                <td className="text-slate-400">{e.param_count_m}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
