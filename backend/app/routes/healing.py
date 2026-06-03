from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session
from app.db import get_db
from app.routes.auth import get_current_user
from app.models.schemas import UserDB, HealingActionResponse, DriftAlertResponse
from app.services.healing_agent import AutonomousHealingAgent
from app.models.schemas import HealingActionDB, DriftAlertDB
from pydantic import BaseModel
from typing import List
import datetime

router = APIRouter(prefix="/healing", tags=["healing"])

class DecisionRequest(BaseModel):
    approved: bool

class DriftSimulationRequest(BaseModel):
    service: str  # background-worker, gateway, auth-service
    metric: str   # memory, cpu

@router.get("/prs", response_model=List[HealingActionResponse])
def get_all_prs(db: Session = Depends(get_db), current_user: UserDB = Depends(get_current_user)):
    """
    Returns all self-healing actions, pull requests, and patch diffs.
    """
    actions = db.query(HealingActionDB).order_by(HealingActionDB.created_at.desc()).all()
    return actions

@router.post("/prs/{action_id}/action")
def process_pr_action(action_id: int, request: DecisionRequest, db: Session = Depends(get_db), current_user: UserDB = Depends(get_current_user)):
    """
    Approve or reject a drafted self-healing code patch.
    """
    agent = AutonomousHealingAgent(db)
    result = agent.process_action_decision(action_id, request.approved)
    
    if "error" in result:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=result["error"]
        )
    return result

@router.post("/simulate-drift", response_model=DriftAlertResponse)
def simulate_drift(request: DriftSimulationRequest, db: Session = Depends(get_db), current_user: UserDB = Depends(get_current_user)):
    """
    Enables manual execution of drift events (e.g. CPU spikes, memory leaks) to test the auto-healing pipeline.
    """
    alert_msg = f"Infra Anomaly: high resource utilization in {request.service}. {request.metric.upper()} usage is at 98.4%."
    
    # Check if this alert is already active
    existing = db.query(DriftAlertDB).filter(
        DriftAlertDB.message == alert_msg,
        DriftAlertDB.status == "Active"
    ).first()

    if existing:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"An active drift alert already exists for {request.service} {request.metric}."
        )

    # 1. Log alert
    alert = DriftAlertDB(
        type="Infra_Anomaly",
        message=alert_msg,
        severity="Critical",
        status="Active",
        created_at=datetime.datetime.utcnow()
    )
    db.add(alert)
    db.flush() # Populate ID

    # 2. Trigger auto self-healing patch creation
    agent = AutonomousHealingAgent(db)
    agent.trigger_self_healing(alert)
    
    db.commit()
    db.refresh(alert)
    return alert
