from fastapi import APIRouter, Depends
from app.routes.auth import get_current_user
from app.models.schemas import UserDB, IngestionTrigger
from typing import List, Dict

router = APIRouter(prefix="/ingest", tags=["ingestion"])

# Static list of integration platforms and connection statuses
CONNECTORS = {
    "github": {"name": "GitHub", "status": "Connected", "last_sync": "10 mins ago", "type": "DevOps"},
    "jira": {"name": "Jira", "status": "Connected", "last_sync": "1 hour ago", "type": "PM"},
    "linear": {"name": "Linear", "status": "Connected", "last_sync": "30 mins ago", "type": "PM"},
    "slack": {"name": "Slack", "status": "Connected", "last_sync": "Live sync active", "type": "Communication"},
    "teams": {"name": "Microsoft Teams", "status": "Disconnected", "last_sync": "Never", "type": "Communication"},
    "notion": {"name": "Notion Workspace", "status": "Connected", "last_sync": "2 hours ago", "type": "Knowledge"},
    "workspace": {"name": "Google Workspace", "status": "Connected", "last_sync": "4 hours ago", "type": "Knowledge"},
    "zoom": {"name": "Zoom transcripts", "status": "Connected", "last_sync": "Yesterday", "type": "Communication"},
    "postgresql": {"name": "PostgreSQL Prod", "status": "Connected", "last_sync": "Live sync active", "type": "Database"},
    "mongodb": {"name": "MongoDB Archives", "status": "Disconnected", "last_sync": "Never", "type": "Database"},
    "crm": {"name": "Salesforce CRM", "status": "Error", "last_sync": "Failed 2 days ago", "type": "CRM"}
}

@router.get("/connectors")
def get_connectors(current_user: UserDB = Depends(get_current_user)):
    """
    Returns lists of all connected platforms and their integration status.
    """
    return [
        {"id": key, **value} for key, value in CONNECTORS.items()
    ]

@router.post("/trigger")
def trigger_ingestion(trigger: IngestionTrigger, current_user: UserDB = Depends(get_current_user)):
    """
    Simulates a manual data sync trigger on the selected connector.
    """
    platform_id = trigger.platform.lower()
    if platform_id not in CONNECTORS:
        return {"status": "error", "message": f"Platform {trigger.platform} not supported."}
    
    # Update last sync time in our memory
    CONNECTORS[platform_id]["last_sync"] = "Just now"
    if CONNECTORS[platform_id]["status"] == "Disconnected":
        CONNECTORS[platform_id]["status"] = "Connected"
    elif CONNECTORS[platform_id]["status"] == "Error":
        # Resolve CRM issue if user connects CRM
        CONNECTORS[platform_id]["status"] = "Connected"
        
    return {
        "status": "success",
        "message": f"Successfully triggered ingestion pipeline for {CONNECTORS[platform_id]['name']}. Synchronized 0 new updates."
    }
