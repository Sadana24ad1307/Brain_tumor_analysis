import React from "react";
import { BrowserRouter, Route, Routes, Navigate } from "react-router-dom";
import { Toaster } from "sonner";
import "@/App.css";
import Splash from "@/pages/Splash";
import Layout from "@/components/Layout";
import Dashboard from "@/pages/Dashboard";
import Pipeline from "@/pages/Pipeline";
import Leaderboard from "@/pages/Leaderboard";
import Registry from "@/pages/Registry";
import Inference from "@/pages/Inference";
import Chat from "@/pages/Chat";
import Monitor from "@/pages/Monitor";

export default function App() {
  return (
    <div className="App">
      <Toaster theme="dark" position="top-right" richColors />
      <BrowserRouter>
        <Routes>
          <Route path="/" element={<Splash />} />
          <Route element={<Layout />}>
            <Route path="/dashboard" element={<Dashboard />} />
            <Route path="/pipeline" element={<Pipeline />} />
            <Route path="/leaderboard" element={<Leaderboard />} />
            <Route path="/registry" element={<Registry />} />
            <Route path="/inference" element={<Inference />} />
            <Route path="/chat" element={<Chat />} />
            <Route path="/monitor" element={<Monitor />} />
          </Route>
          <Route path="*" element={<Navigate to="/" />} />
        </Routes>
      </BrowserRouter>
    </div>
  );
}
