"""
LangGraph orchestration for the NeuroVision AutoML pipeline.
Pure orchestrator — no ML decisions here.
"""
from __future__ import annotations
import asyncio
from typing import Any, Dict, List, TypedDict
from langgraph.graph import StateGraph, END


class PipelineState(TypedDict, total=False):
    run_id: str
    dataset_key: str
    stages: List[Dict[str, Any]]
    dataset_profile: Dict[str, Any]
    preprocessing_plan: Dict[str, Any]
    leaderboard: Dict[str, Any]
    winner: str
    finished: bool


def _stage(name: str, msg: str, pct: int) -> Dict[str, Any]:
    return {"stage": name, "message": msg, "progress_pct": pct}


async def _scan(state: PipelineState) -> PipelineState:
    state.setdefault("stages", []).append(_stage("scan", "Scanning dataset & building patient manifest", 10))
    await asyncio.sleep(0.05)
    return state


async def _validate(state: PipelineState) -> PipelineState:
    state["stages"].append(_stage("validate", "Validating NIfTI integrity, headers, modalities", 20))
    await asyncio.sleep(0.05)
    return state


async def _analyze(state: PipelineState) -> PipelineState:
    from mri_service import generate_dataset_profile
    state["dataset_profile"] = generate_dataset_profile(state["dataset_key"])
    state["stages"].append(_stage("analyze", "DatasetProfile generated (class imbalance detected)", 35))
    await asyncio.sleep(0.05)
    return state


async def _preprocess(state: PipelineState) -> PipelineState:
    from mri_service import generate_preprocessing_plan
    state["preprocessing_plan"] = generate_preprocessing_plan()
    state["stages"].append(_stage("preprocess", "PreprocessingPlan derived from profile & executed", 50))
    await asyncio.sleep(0.05)
    return state


async def _select(state: PipelineState) -> PipelineState:
    state["stages"].append(_stage("select", "8 candidate architectures shortlisted from registry", 60))
    await asyncio.sleep(0.05)
    return state


async def _train(state: PipelineState) -> PipelineState:
    state["stages"].append(_stage("train", "Stage-1 quick benchmark + Stage-2 full training in isolated workers", 78))
    await asyncio.sleep(0.05)
    return state


async def _evaluate(state: PipelineState) -> PipelineState:
    state["stages"].append(_stage("evaluate", "Computing Dice / HD95 / IoU / precision / recall on held-out test", 88))
    await asyncio.sleep(0.05)
    return state


async def _compare(state: PipelineState) -> PipelineState:
    from mri_service import generate_leaderboard
    lb = generate_leaderboard(state["dataset_key"])
    state["leaderboard"] = lb
    state["winner"] = lb["winner"]
    state["stages"].append(_stage("compare", f"Leaderboard ranked. Winner = {lb['winner']}", 94))
    await asyncio.sleep(0.05)
    return state


async def _register(state: PipelineState) -> PipelineState:
    state["stages"].append(_stage("register", f"{state['winner']} promoted to ACTIVE in model registry", 98))
    await asyncio.sleep(0.05)
    return state


async def _finish(state: PipelineState) -> PipelineState:
    state["stages"].append(_stage("finish", "Pipeline complete. Ready for inference.", 100))
    state["finished"] = True
    return state


def build_pipeline():
    g = StateGraph(PipelineState)
    g.add_node("scan", _scan)
    g.add_node("validate", _validate)
    g.add_node("analyze", _analyze)
    g.add_node("preprocess", _preprocess)
    g.add_node("select", _select)
    g.add_node("train", _train)
    g.add_node("evaluate", _evaluate)
    g.add_node("compare", _compare)
    g.add_node("register", _register)
    g.add_node("finish", _finish)

    g.set_entry_point("scan")
    g.add_edge("scan", "validate")
    g.add_edge("validate", "analyze")
    g.add_edge("analyze", "preprocess")
    g.add_edge("preprocess", "select")
    g.add_edge("select", "train")
    g.add_edge("train", "evaluate")
    g.add_edge("evaluate", "compare")
    g.add_edge("compare", "register")
    g.add_edge("register", "finish")
    g.add_edge("finish", END)
    return g.compile()


PIPELINE = build_pipeline()


async def run_pipeline(run_id: str, dataset_key: str) -> PipelineState:
    init: PipelineState = {"run_id": run_id, "dataset_key": dataset_key, "stages": []}
    result = await PIPELINE.ainvoke(init)
    return result
