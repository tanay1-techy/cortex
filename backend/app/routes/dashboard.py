from typing import List, Dict, Any
from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session
from app.db import get_db
from app.routes.auth import get_current_user
from app.models.schemas import UserDB, ProjectDB, TaskDB, EmployeeDB, DriftAlertDB, IncidentDB, HealingActionDB, CommitDB, MeetingDB

router = APIRouter(prefix="/dashboard", tags=["dashboard"])

@router.get("/summary")
def get_summary(db: Session = Depends(get_db), current_user: UserDB = Depends(get_current_user)):
    """
    Computes system-wide high-level operational statistics for executive oversight.
    """
    projects = db.query(ProjectDB).all()
    employees = db.query(EmployeeDB).all()
    alerts = db.query(DriftAlertDB).filter(DriftAlertDB.status == "Active").all()
    incidents = db.query(IncidentDB).filter(IncidentDB.status != "Resolved").all()
    healing_actions = db.query(HealingActionDB).filter(HealingActionDB.status == "Pending_Review").all()

    # Calculations
    total_projects = len(projects)
    avg_health = sum(p.health_score for p in projects) / total_projects if total_projects > 0 else 100
    
    total_workload = sum(e.workload_pct for e in employees)
    avg_workload = total_workload / len(employees) if len(employees) > 0 else 0

    total_tasks_completed = sum(e.tasks_completed for e in employees)
    total_tasks_active = sum(e.tasks_active for e in employees)

    # Serialize projects
    project_list = [{
        "id": p.id,
        "name": p.name,
        "status": p.status,
        "health_score": p.health_score,
        "due_date": p.due_date,
        "budget": p.budget,
        "cost": p.cost
    } for p in projects]

    # Serialize active alerts
    alert_list = [{
        "id": a.id,
        "type": a.type,
        "message": a.message,
        "severity": a.severity,
        "status": a.status,
        "created_at": a.created_at
    } for a in alerts]

    # Quick recommendations list based on current data
    recommendations = []
    if avg_health < 80:
        recommendations.append({
            "type": "Critical",
            "message": "Company Health is below nominal threshold. Resolve Project Apollo timeline slips immediately."
        })
    if len(healing_actions) > 0:
        recommendations.append({
            "type": "AI_Action",
            "message": f"Cortex AI generated {len(healing_actions)} patch(es) to resolve memory leaks. Action required."
        })
    # Check if someone is overloaded
    overloaded_emp = db.query(EmployeeDB).filter(EmployeeDB.workload_pct > 100).first()
    if overloaded_emp:
        recommendations.append({
            "type": "Staffing",
            "message": f"Resource Bottleneck: {overloaded_emp.name} is overloaded ({overloaded_emp.workload_pct}%). Reallocate tasks."
        })
    
    if not recommendations:
        recommendations.append({
            "type": "Info",
            "message": "All operations nominal. Keep up the good work!"
        })

    return {
        "health_score": round(avg_health),
        "total_projects": total_projects,
        "active_incidents": len(incidents),
        "active_alerts": len(alerts),
        "pending_healing_actions": len(healing_actions),
        "avg_workload_pct": round(avg_workload),
        "tasks_completed": total_tasks_completed,
        "tasks_active": total_tasks_active,
        "projects": project_list,
        "alerts": alert_list,
        "recommendations": recommendations
    }

@router.get("/heatmap")
def get_heatmap(db: Session = Depends(get_db), current_user: UserDB = Depends(get_current_user)):
    """
    Returns department and employee performance metrics to construct the load matrix.
    """
    employees = db.query(EmployeeDB).all()
    
    heatmap_data = []
    for emp in employees:
        heatmap_data.append({
            "id": emp.id,
            "name": emp.name,
            "role": emp.role,
            "workload_pct": emp.workload_pct,
            "productivity_score": emp.productivity_score,
            "tasks_completed": emp.tasks_completed,
            "tasks_active": emp.tasks_active
        })
    
    return heatmap_data

@router.get("/activity")
def get_activity_feed(db: Session = Depends(get_db), current_user: UserDB = Depends(get_current_user)):
    """
    Aggregates recent actions, alerts, commits, and meetings for a unified activity log.
    """
    feed = []

    # 1. Fetch commits
    commits = db.query(CommitDB).order_by(CommitDB.date.desc()).limit(5).all()
    for c in commits:
        feed.append({
            "time": c.date,
            "type": "Commit",
            "title": f"Code Commit in {c.repository}",
            "description": f"'{c.message}' authored by {c.author}",
            "user": c.author,
            "tag": c.hash
        })

    # 2. Fetch alerts
    alerts = db.query(DriftAlertDB).order_by(DriftAlertDB.created_at.desc()).limit(5).all()
    for a in alerts:
        feed.append({
            "time": a.created_at.isoformat() + "Z",
            "type": "DriftAlert",
            "title": f"System Alert [{a.severity}]",
            "description": a.message,
            "user": "Cortex Engine",
            "tag": a.type
        })

    # 3. Fetch meetings
    meetings = db.query(MeetingDB).order_by(MeetingDB.date.desc()).limit(3).all()
    for m in meetings:
        feed.append({
            "time": m.date,
            "type": "Meeting",
            "title": "Meeting Concluded",
            "description": f"'{m.title}' summary: {m.summary[:120]}...",
            "user": "Zoom Connector",
            "tag": "Meeting"
        })

    # Sort descending by timestamp string (standard format allows lexical sort if formatted identically)
    feed.sort(key=lambda x: x["time"], reverse=True)
    return feed[:10]
