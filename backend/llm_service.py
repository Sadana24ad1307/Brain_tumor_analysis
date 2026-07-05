"""
Temporary local LLM service for NeuroVision AI.

This replaces the Emergent AI SDK so the backend can run locally.
The chatbot and report generation return placeholder responses.
"""

from __future__ import annotations
from typing import Any, Dict, List, Optional


async def chat_reply(
    session_id: str,
    message: str,
    context: Optional[Dict[str, Any]] = None,
) -> str:
    response = (
        "NeuroVision AI (Local Mode)\n\n"
        "The original project uses Emergent AI's private LLM service.\n"
        "This local version disables the online chatbot so the application "
        "can run without the Emergent platform.\n\n"
        f"Your question was:\n{message}"
    )

    if context:
        response += f"\n\nCurrent Analysis Context:\n{context}"

    return response


async def generate_clinical_report(
    findings: Dict[str, Any],
    model_name: str,
    dice: float,
) -> str:

    report = f"""
CLINICAL RADIOLOGY REPORT — BRAIN MRI (AI-ASSISTED)

1. Patient / Study
AI-generated local report.

2. Technique
Brain MRI analyzed using the selected segmentation model.

3. Findings
• Tumor Present: {findings.get("tumor_present")}
• Location: {findings.get("location")}
• Approximate Diameter: {findings.get("diameter_mm")} mm
• Estimated Volume: {findings.get("estimated_volume_mm3")} mm³
• Tumor Ratio: {findings.get("tumor_ratio")}
• Confidence: {findings.get("confidence")}
• Risk Level: {findings.get("risk_level")}

4. AI Model
Winner Model: {model_name}
Dice Score: {dice}

5. Impression
The lesion has been automatically detected and segmented by the AI model.

6. Recommendations
• Clinical correlation is recommended.
• Review MRI findings with a qualified radiologist.
• Consider follow-up imaging if clinically indicated.

7. Disclaimer
This is a locally generated placeholder report.
It is NOT intended for medical diagnosis.
Always consult a board-certified physician.
"""

    return report.strip()


async def explain_winner(
    leaderboard: List[Dict[str, Any]],
    winner: str,
    profile: Dict[str, Any],
) -> str:

    explanation = f"""
AutoML Winner: {winner}

Reason:
• Highest overall segmentation performance.
• Selected based on evaluation metrics.
• Suitable for the detected dataset profile.

Dataset Summary
---------------
Patients: {profile.get("num_patients")}
Modalities: {profile.get("modalities_present")}
Quality Score: {profile.get("quality_score")}
Class Imbalance: {profile.get("imbalance_severity")}

Top Models
----------
{leaderboard[:3]}

(Local placeholder explanation)
"""

    return explanation.strip()