import React from "react";
import { NavLink, useNavigate } from "react-router-dom";
import { Brain, LayoutDashboard, Upload, GitBranch, Trophy, Boxes, Microscope, MessageSquare, Activity, Settings } from "lucide-react";

const NAV = [
  { to: "/dashboard", icon: LayoutDashboard, label: "Command Center" },
  { to: "/pipeline", icon: GitBranch, label: "AutoML Pipeline" },
  { to: "/leaderboard", icon: Trophy, label: "Leaderboard" },
  { to: "/registry", icon: Boxes, label: "Model Registry" },
  { to: "/inference", icon: Microscope, label: "Inference" },
  { to: "/chat", icon: MessageSquare, label: "AI Assistant" },
  { to: "/monitor", icon: Activity, label: "System Monitor" },
];

export default function Sidebar() {
  const nav = useNavigate();
  return (
    <aside className="hidden md:flex flex-col w-64 shrink-0 border-r border-slate-800 bg-slate-950/60 backdrop-blur-xl">
      <button
        data-testid="brand-home-btn"
        onClick={() => nav("/dashboard")}
        className="flex items-center gap-3 px-5 py-5 border-b border-slate-800 hover:bg-slate-900/50 transition"
      >
        <div className="relative">
          <Brain className="w-7 h-7 text-cyan-400" />
          <span className="absolute -bottom-1 -right-1 w-2 h-2 rounded-full bg-emerald-400" />
        </div>
        <div className="text-left">
          <div className="font-semibold text-white tracking-tight text-[15px]">NEUROVISION</div>
          <div className="label-tag text-cyan-400/80">AI · v1.0</div>
        </div>
      </button>

      <nav className="flex-1 py-4 px-2 space-y-1">
        {NAV.map((n) => (
          <NavLink
            key={n.to}
            to={n.to}
            data-testid={`nav-${n.label.toLowerCase().replace(/\s+/g, "-")}`}
            className={({ isActive }) =>
              `flex items-center gap-3 px-3 py-2.5 rounded-sm text-sm transition-all group ${
                isActive
                  ? "bg-cyan-400/10 text-cyan-300 border-l-2 border-cyan-400"
                  : "text-slate-400 hover:bg-slate-900 hover:text-white border-l-2 border-transparent"
              }`
            }
          >
            <n.icon className="w-4 h-4" />
            <span>{n.label}</span>
          </NavLink>
        ))}
      </nav>

      <div className="p-4 border-t border-slate-800">
        <div className="label-tag mb-2">STATUS</div>
        <div className="flex items-center gap-2 text-sm">
          <span className="pulse-dot" />
          <span className="text-emerald-300">SYSTEM ONLINE</span>
        </div>
        <div className="mt-2 text-[11px] mono text-slate-500">BraTS 2021 · Gemini 3</div>
      </div>
    </aside>
  );
}
