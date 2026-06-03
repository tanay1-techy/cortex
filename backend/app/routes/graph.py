from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session
from app.db import get_db
from app.routes.auth import get_current_user
from app.models.schemas import UserDB
from app.services.graph_engine import KnowledgeGraphEngine
from typing import Dict, Any

router = APIRouter(prefix="/graph", tags=["graph"])

@router.get("/visualize")
def get_visualize(db: Session = Depends(get_db), current_user: UserDB = Depends(get_current_user)):
    """
    Returns full node-link graph data (employees, tasks, commits, incidents, projects).
    """
    engine = KnowledgeGraphEngine(db)
    return engine.get_graph_visualization()

@router.get("/project/{project_id}/blockers")
def get_project_blockers(project_id: int, db: Session = Depends(get_db), current_user: UserDB = Depends(get_current_user)):
    """
    Traces and explains blockers for a specific project.
    """
    engine = KnowledgeGraphEngine(db)
    result = engine.trace_project_blockers(project_id)
    if "error" in result:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=result["error"]
        )
    return result

@router.get("/incident/{incident_id}/origin")
def get_incident_origin(incident_id: int, db: Session = Depends(get_db), current_user: UserDB = Depends(get_current_user)):
    """
    Identifies responsible parties, commits, and decision meetings causing an incident.
    """
    engine = KnowledgeGraphEngine(db)
    result = engine.trace_incident_origin(incident_id)
    if "error" in result:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=result["error"]
        )
    return result
