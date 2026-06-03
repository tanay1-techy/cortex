from datetime import datetime
from typing import List, Optional
from sqlalchemy import Column, Integer, String, Float, DateTime, ForeignKey, Text
from sqlalchemy.orm import relationship
from pydantic import BaseModel, ConfigDict
from app.db import Base

# ==========================================
# 1. SQLAlchemy DB Models
# ==========================================

class UserDB(Base):
    __tablename__ = "users"
    id = Column(Integer, primary_key=True, index=True)
    email = Column(String, unique=True, index=True, nullable=False)
    password_hash = Column(String, nullable=False)
    role = Column(String, nullable=False)  # CEO, COO, EngManager, PM, TeamLead, Employee
    name = Column(String, nullable=False)
    avatar = Column(String, nullable=True)

class ProjectDB(Base):
    __tablename__ = "projects"
    id = Column(Integer, primary_key=True, index=True)
    name = Column(String, unique=True, index=True, nullable=False)
    status = Column(String, default="OnTrack")  # OnTrack, AtRisk, Delayed
    health_score = Column(Integer, default=100)
    start_date = Column(String, nullable=False)
    due_date = Column(String, nullable=False)
    description = Column(Text, nullable=True)
    budget = Column(Float, default=0.0)
    cost = Column(Float, default=0.0)

    tasks = relationship("TaskDB", back_populates="project", cascade="all, delete-orphan")
    meetings = relationship("MeetingDB", back_populates="project", cascade="all, delete-orphan")

class EmployeeDB(Base):
    __tablename__ = "employees"
    id = Column(Integer, primary_key=True, index=True)
    name = Column(String, nullable=False)
    email = Column(String, unique=True, index=True, nullable=False)
    role = Column(String, nullable=False)
    productivity_score = Column(Integer, default=90)
    workload_pct = Column(Integer, default=50)
    tasks_completed = Column(Integer, default=0)
    tasks_active = Column(Integer, default=0)

    tasks = relationship("TaskDB", back_populates="assignee")
    incidents = relationship("IncidentDB", back_populates="assignee")

class TaskDB(Base):
    __tablename__ = "tasks"
    id = Column(Integer, primary_key=True, index=True)
    project_id = Column(Integer, ForeignKey("projects.id"), nullable=False)
    title = Column(String, nullable=False)
    assignee_id = Column(Integer, ForeignKey("employees.id"), nullable=True)
    status = Column(String, default="Todo")  # Todo, InProgress, Blocked, Done
    priority = Column(String, default="Medium")  # Low, Medium, High, Critical
    source = Column(String, default="Jira")  # Jira, Linear
    due_date = Column(String, nullable=True)

    project = relationship("ProjectDB", back_populates="tasks")
    assignee = relationship("EmployeeDB", back_populates="tasks")

class MeetingDB(Base):
    __tablename__ = "meetings"
    id = Column(Integer, primary_key=True, index=True)
    title = Column(String, nullable=False)
    date = Column(String, nullable=False)
    summary = Column(Text, nullable=True)
    action_items = Column(Text, nullable=True)  # Comma-separated or JSON list
    project_id = Column(Integer, ForeignKey("projects.id"), nullable=True)

    project = relationship("ProjectDB", back_populates="meetings")

class DocumentDB(Base):
    __tablename__ = "documents"
    id = Column(Integer, primary_key=True, index=True)
    title = Column(String, nullable=False)
    content = Column(Text, nullable=False)
    source = Column(String, nullable=False)  # Notion, Workspace, Zoom
    file_path = Column(String, nullable=True)
    date_created = Column(String, nullable=False)

class CommitDB(Base):
    __tablename__ = "commits"
    id = Column(Integer, primary_key=True, index=True)
    repository = Column(String, nullable=False)
    hash = Column(String, unique=True, index=True, nullable=False)
    author = Column(String, nullable=False)
    message = Column(Text, nullable=False)
    date = Column(String, nullable=False)
    lines_added = Column(Integer, default=0)
    lines_removed = Column(Integer, default=0)
    files_changed = Column(Text, nullable=True)  # Comma-separated or JSON string list

    incidents = relationship("IncidentDB", back_populates="commit")

class IncidentDB(Base):
    __tablename__ = "incidents"
    id = Column(Integer, primary_key=True, index=True)
    title = Column(String, nullable=False)
    status = Column(String, default="Open")  # Open, Analyzing, PatchGenerated, PR_Open, Resolved
    severity = Column(String, default="Medium")  # Low, Medium, High, Critical
    root_cause = Column(Text, nullable=True)
    commit_id = Column(Integer, ForeignKey("commits.id"), nullable=True)
    assignee_id = Column(Integer, ForeignKey("employees.id"), nullable=True)
    created_at = Column(DateTime, default=datetime.utcnow)

    commit = relationship("CommitDB", back_populates="incidents")
    assignee = relationship("EmployeeDB", back_populates="incidents")
    healing_actions = relationship("HealingActionDB", back_populates="incident", cascade="all, delete-orphan")

class DriftAlertDB(Base):
    __tablename__ = "drift_alerts"
    id = Column(Integer, primary_key=True, index=True)
    type = Column(String, nullable=False)  # SLA_Violation, Delivery_Delay, Productivity_Drop, Infra_Anomaly, Code_Degradation
    message = Column(Text, nullable=False)
    severity = Column(String, default="Medium")  # Low, Medium, High, Critical
    status = Column(String, default="Active")  # Active, Resolved, Investigating
    created_at = Column(DateTime, default=datetime.utcnow)

    healing_actions = relationship("HealingActionDB", back_populates="drift_alert", cascade="all, delete-orphan")

class HealingActionDB(Base):
    __tablename__ = "healing_actions"
    id = Column(Integer, primary_key=True, index=True)
    drift_alert_id = Column(Integer, ForeignKey("drift_alerts.id"), nullable=True)
    incident_id = Column(Integer, ForeignKey("incidents.id"), nullable=True)
    title = Column(String, nullable=False)
    description = Column(Text, nullable=True)
    file_path = Column(String, nullable=True)
    patch_diff = Column(Text, nullable=True)
    pr_url = Column(String, nullable=True)
    pr_number = Column(Integer, nullable=True)
    status = Column(String, default="Pending_Review")  # Pending_Review, Approved, Merged, Rejected
    created_at = Column(DateTime, default=datetime.utcnow)

    drift_alert = relationship("DriftAlertDB", back_populates="healing_actions")
    incident = relationship("IncidentDB", back_populates="healing_actions")


# ==========================================
# 2. Pydantic Schemas (API validation)
# ==========================================

class Token(BaseModel):
    access_token: str
    token_type: str

class TokenData(BaseModel):
    email: Optional[str] = None
    role: Optional[str] = None

class UserLogin(BaseModel):
    email: str
    password: str

class UserResponse(BaseModel):
    id: int
    email: str
    role: str
    name: str
    avatar: Optional[str] = None
    model_config = ConfigDict(from_attributes=True)

class ProjectResponse(BaseModel):
    id: int
    name: str
    status: str
    health_score: int
    start_date: str
    due_date: str
    description: Optional[str] = None
    budget: float
    cost: float
    model_config = ConfigDict(from_attributes=True)

class EmployeeResponse(BaseModel):
    id: int
    name: str
    email: str
    role: str
    productivity_score: int
    workload_pct: int
    tasks_completed: int
    tasks_active: int
    model_config = ConfigDict(from_attributes=True)

class TaskResponse(BaseModel):
    id: int
    project_id: int
    title: str
    assignee_id: Optional[int] = None
    status: str
    priority: str
    source: str
    due_date: Optional[str] = None
    model_config = ConfigDict(from_attributes=True)

class MeetingResponse(BaseModel):
    id: int
    title: str
    date: str
    summary: Optional[str] = None
    action_items: Optional[str] = None
    project_id: Optional[int] = None
    model_config = ConfigDict(from_attributes=True)

class DocumentResponse(BaseModel):
    id: int
    title: str
    content: str
    source: str
    file_path: Optional[str] = None
    date_created: str
    model_config = ConfigDict(from_attributes=True)

class CommitResponse(BaseModel):
    id: int
    repository: str
    hash: str
    author: str
    message: str
    date: str
    lines_added: int
    lines_removed: int
    files_changed: Optional[str] = None
    model_config = ConfigDict(from_attributes=True)

class IncidentResponse(BaseModel):
    id: int
    title: str
    status: str
    severity: str
    root_cause: Optional[str] = None
    commit_id: Optional[int] = None
    assignee_id: Optional[int] = None
    created_at: datetime
    model_config = ConfigDict(from_attributes=True)

class DriftAlertResponse(BaseModel):
    id: int
    type: str
    message: str
    severity: str
    status: str
    created_at: datetime
    model_config = ConfigDict(from_attributes=True)

class HealingActionResponse(BaseModel):
    id: int
    drift_alert_id: Optional[int] = None
    incident_id: Optional[int] = None
    title: str
    description: Optional[str] = None
    file_path: Optional[str] = None
    patch_diff: Optional[str] = None
    pr_url: Optional[str] = None
    pr_number: Optional[int] = None
    status: str
    created_at: datetime
    model_config = ConfigDict(from_attributes=True)

class CopilotQuery(BaseModel):
    message: str

class CopilotResponse(BaseModel):
    reply: str
    thought: Optional[str] = None
    graph_context: Optional[dict] = None
    vector_context: Optional[List[dict]] = None

class IngestionTrigger(BaseModel):
    platform: str  # github, jira, slack, teams, notion, workspace, zoom, postgresql, mongodb, crm
