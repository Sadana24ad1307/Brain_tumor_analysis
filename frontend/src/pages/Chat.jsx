import React, { useEffect, useRef, useState } from "react";
import { api } from "../lib/api";
import { Send, Loader2, Bot, User, Sparkles } from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";

const SUGGESTIONS = [
  "Explain how AutoML picked the winning model",
  "What is Dice score and why is it important for tumor segmentation?",
  "What do T1, T1CE, T2 and FLAIR modalities represent?",
  "What does a HIGH risk level mean clinically?",
];

export default function Chat() {
  const [sessionId] = useState(() => "sess-" + Math.random().toString(36).slice(2, 10));
  const [messages, setMessages] = useState([
    { role: "assistant", content: "Hello. I am NeuroVision AI. Ask me about MRI segmentation, the AutoML pipeline, or any clinical finding." },
  ]);
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);
  const listRef = useRef(null);

  useEffect(() => { listRef.current?.scrollTo(0, listRef.current.scrollHeight); }, [messages]);

  const send = async (text) => {
    const t = (text ?? input).trim();
    if (!t || busy) return;
    setMessages((m) => [...m, { role: "user", content: t }]);
    setInput(""); setBusy(true);
    try {
      const res = await api.post("/llm/chat", { session_id: sessionId, message: t });
      setMessages((m) => [...m, { role: "assistant", content: res.data.reply }]);
    } catch (e) {
      setMessages((m) => [...m, { role: "assistant", content: "Sorry, I could not respond. Please try again." }]);
    } finally { setBusy(false); }
  };

  return (
    <div className="p-6 md:p-8 max-w-[1200px] flex flex-col h-[calc(100vh-0px)]">
      <div className="mb-6">
        <div className="label-tag text-cyan-300 mb-2">GEMINI 3 FLASH · CLINICAL Q&A</div>
        <h1 className="text-4xl font-light text-white">AI Assistant</h1>
        <p className="text-slate-400 mt-2">Ask NeuroVision anything about your scan, the pipeline, or medical imaging.</p>
      </div>

      <div ref={listRef} className="panel p-5 flex-1 overflow-y-auto space-y-4 min-h-[400px]">
        <AnimatePresence initial={false}>
        {messages.map((m, i) => (
          <motion.div key={i} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }}
            className={`flex gap-3 ${m.role === "user" ? "justify-end" : ""}`}>
            {m.role === "assistant" && (
              <div className="w-8 h-8 rounded-sm bg-cyan-400/10 border border-cyan-400/30 flex items-center justify-center shrink-0">
                <Bot className="w-4 h-4 text-cyan-300" />
              </div>
            )}
            <div className={`max-w-[80%] rounded-sm px-4 py-3 text-sm leading-relaxed ${
              m.role === "user"
                ? "bg-slate-800 text-white border border-slate-700"
                : "bg-cyan-400/5 text-slate-100 border border-cyan-400/20"
            }`}>
              <div className="whitespace-pre-wrap">{m.content}</div>
            </div>
            {m.role === "user" && (
              <div className="w-8 h-8 rounded-sm bg-slate-800 border border-slate-700 flex items-center justify-center shrink-0">
                <User className="w-4 h-4 text-slate-300" />
              </div>
            )}
          </motion.div>
        ))}
        </AnimatePresence>
        {busy && (
          <div className="flex gap-3 items-center text-cyan-300 text-xs mono">
            <Loader2 className="w-4 h-4 animate-spin" /> generating response...
          </div>
        )}
      </div>

      {messages.length <= 1 && (
        <div className="mt-4 flex flex-wrap gap-2">
          {SUGGESTIONS.map((s) => (
            <button key={s} data-testid={`chat-suggestion-${s.slice(0, 20).replace(/\s+/g, "-").toLowerCase()}`}
              onClick={() => send(s)}
              className="text-xs px-3 py-2 border border-slate-700 rounded-sm text-slate-300 hover:border-cyan-400 hover:text-cyan-300 transition flex items-center gap-1">
              <Sparkles className="w-3 h-3" /> {s}
            </button>
          ))}
        </div>
      )}

      <div className="mt-4 flex gap-2">
        <input data-testid="chat-input" value={input} onChange={(e) => setInput(e.target.value)}
          onKeyDown={(e) => e.key === "Enter" && send()}
          placeholder="Ask about your scan, the pipeline, or medical imaging..."
          className="flex-1 bg-slate-900 border border-slate-700 focus:border-cyan-400 focus:outline-none rounded-sm px-4 py-3 text-sm text-white mono" />
        <button data-testid="chat-send-btn" onClick={() => send()} disabled={busy}
          className="btn-primary px-5 rounded-sm flex items-center gap-2 text-sm disabled:opacity-40">
          <Send className="w-4 h-4" /> SEND
        </button>
      </div>
    </div>
  );
}
