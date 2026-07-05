import React, { useEffect, useState } from "react";
import { api } from "../lib/api";
import { LineChart, Line, ResponsiveContainer, XAxis, YAxis, Tooltip, CartesianGrid } from "recharts";

export default function Monitor() {
  const [stats, setStats] = useState(null);
  const [series, setSeries] = useState([]);

  useEffect(() => {
    const tick = async () => {
      try {
        const r = await api.get("/system/stats");
        setStats(r.data);
        setSeries((s) => [...s.slice(-59), { t: new Date().toLocaleTimeString(), gpu: r.data.gpu_util_pct, cpu: r.data.cpu_util_pct, ram: (r.data.ram_used_gb / r.data.ram_total_gb) * 100 }]);
      } catch { /* ignore */ }
    };
    tick();
    const id = setInterval(tick, 1500);
    return () => clearInterval(id);
  }, []);

  return (
    <div className="p-6 md:p-8 max-w-[1400px]">
      <div className="mb-8">
        <div className="label-tag text-cyan-300 mb-2">SYSTEM MONITOR · LIVE</div>
        <h1 className="text-4xl font-light text-white">Compute Telemetry</h1>
        <p className="text-slate-400 mt-2">Real-time streaming of GPU / CPU / RAM utilization from the training grid.</p>
      </div>

      <div className="grid md:grid-cols-4 gap-4 mb-6">
        <Big label="GPU UTIL" v={`${stats?.gpu_util_pct?.toFixed(1) || 0}%`} sub={`${stats?.gpu_mem_used_gb?.toFixed(1) || 0}/${stats?.gpu_mem_total_gb || 16} GB`} color="text-cyan-400" />
        <Big label="CPU UTIL" v={`${stats?.cpu_util_pct?.toFixed(1) || 0}%`} sub="32 cores" color="text-emerald-400" />
        <Big label="RAM USED" v={`${stats?.ram_used_gb?.toFixed(1) || 0}GB`} sub={`of ${stats?.ram_total_gb || 32}GB`} color="text-amber-400" />
        <Big label="GPU TEMP" v={`${stats?.gpu_temp_c?.toFixed(0) || 0}°C`} sub={`jobs: ${stats?.active_jobs || 0} active, ${stats?.queued_jobs || 0} queued`} color="text-fuchsia-400" />
      </div>

      <div className="panel p-5">
        <div className="label-tag mb-3">UTILIZATION · 60s WINDOW</div>
        <div className="h-80">
          <ResponsiveContainer>
            <LineChart data={series}>
              <CartesianGrid stroke="#1E293B" strokeDasharray="3 3" />
              <XAxis dataKey="t" stroke="#94A3B8" fontSize={10} tick={{ fontFamily: "JetBrains Mono" }} />
              <YAxis stroke="#94A3B8" fontSize={10} domain={[0, 100]} />
              <Tooltip contentStyle={{ background: "#0B1120", border: "1px solid #1E293B", fontFamily: "JetBrains Mono", fontSize: 11 }} />
              <Line type="monotone" dataKey="gpu" stroke="#00E5FF" strokeWidth={1.5} dot={false} name="GPU %" isAnimationActive={false} />
              <Line type="monotone" dataKey="cpu" stroke="#00FFA3" strokeWidth={1.5} dot={false} name="CPU %" isAnimationActive={false} />
              <Line type="monotone" dataKey="ram" stroke="#FFB020" strokeWidth={1.5} dot={false} name="RAM %" isAnimationActive={false} />
            </LineChart>
          </ResponsiveContainer>
        </div>
      </div>
    </div>
  );
}

function Big({ label, v, sub, color }) {
  return (
    <div className="panel p-4">
      <div className="label-tag mb-2">{label}</div>
      <div className={`text-3xl font-light ${color} mono`}>{v}</div>
      <div className="mono text-[11px] text-slate-500 mt-1">{sub}</div>
    </div>
  );
}
