from typing import List, Dict, Any, Optional
from sqlalchemy.orm import Session
from app.models.schemas import (
    ProjectDB, EmployeeDB, TaskDB, MeetingDB, DocumentDB, CommitDB, IncidentDB, DriftAlertDB, HealingActionDB
)

class KnowledgeGraphEngine:
    def __init__(self, db: Session):
        self.db = db

    def get_graph_visualization(self) -> Dict[str, List[Dict[str, Any]]]:
        """
        Builds and returns all nodes and edges in the system for visualization.
        """
        nodes = []
        edges = []

        # 1. Fetch all elements from DB
        projects = self.db.query(ProjectDB).all()
        employees = self.db.query(EmployeeDB).all()
        tasks = self.db.query(TaskDB).all()
        meetings = self.db.query(MeetingDB).all()
        documents = self.db.query(DocumentDB).all()
        commits = self.db.query(CommitDB).all()
        incidents = self.db.query(IncidentDB).all()

        # Helper to avoid duplicates
        added_nodes = set()

        def add_node(node_id: str, label: str, node_type: str, status: Optional[str] = None, details: Optional[Dict[str, Any]] = None):
            if node_id not in added_nodes:
                nodes.append({
                    "id": node_id,
                    "label": label,
                    "type": node_type,
                    "status": status,
                    "details": details or {}
                })
                added_nodes.add(node_id)

        def add_edge(source: str, target: str, rel: str):
            edges.append({
                "source": source,
                "target": target,
                "relation": rel
            })

        # Add Nodes
        for p in projects:
            add_node(f"project_{p.id}", p.name, "Project", p.status, {"health": p.health_score, "due": p.due_date})
        for e in employees:
            add_node(f"employee_{e.id}", e.name, "Employee", None, {"role": e.role, "productivity": e.productivity_score})
        for t in tasks:
            add_node(f"task_{t.id}", t.title, "Task", t.status, {"priority": t.priority, "source": t.source})
        for m in meetings:
            add_node(f"meeting_{m.id}", m.title, "Meeting", None, {"date": m.date})
        for doc in documents:
            add_node(f"document_{doc.id}", doc.title, "Document", None, {"source": doc.source})
        for c in commits:
            add_node(f"commit_{c.id}", f"Commit {c.hash}", "Commit", None, {"author": c.author, "message": c.message})
        for inc in incidents:
            add_node(f"incident_{inc.id}", inc.title, "Incident", inc.status, {"severity": inc.severity})

        # Add Edges (Relationships)
        # Projects <-> Tasks
        for t in tasks:
            add_edge(f"project_{t.project_id}", f"task_{t.id}", "HAS_TASK")
            if t.assignee_id:
                add_edge(f"employee_{t.assignee_id}", f"task_{t.id}", "ASSIGNED_TO")

        # Projects <-> Meetings
        for m in meetings:
            if m.project_id:
                add_edge(f"project_{m.project_id}", f"meeting_{m.id}", "DISCUSSED_IN")

        # Incidents <-> Employees & Commits
        for inc in incidents:
            if inc.assignee_id:
                add_edge(f"employee_{inc.assignee_id}", f"incident_{inc.id}", "ASSIGNED_TO")
            if inc.commit_id:
                add_edge(f"commit_{inc.commit_id}", f"incident_{inc.id}", "CAUSED_BY")
                
            # Links project back through tasks
            # Try to infer which project this incident affects (e.g. via commit or assignment or task names)
            # Find task or project from commit or similarity
            if inc.commit:
                # Find matching task containing similar words
                pass

        # Commits <-> Employees (Author)
        for c in commits:
            # Match commit author to employee name
            author_emp = self.db.query(EmployeeDB).filter(EmployeeDB.name.like(f"%{c.author}%")).first()
            if author_emp:
                add_edge(f"employee_{author_emp.id}", f"commit_{c.id}", "AUTHORED")

        # Documents <-> Projects (via keyword matching)
        for doc in documents:
            for p in projects:
                if p.name.split()[0].lower() in doc.content.lower():
                    add_edge(f"project_{p.id}", f"document_{doc.id}", "DOCUMENTED_BY")

        # Meetings <-> Documents (mentioning similar content)
        for m in meetings:
            for doc in documents:
                # Basic overlap
                m_words = set(m.title.lower().split())
                doc_words = set(doc.title.lower().split())
                if len(m_words.intersection(doc_words)) > 0:
                    add_edge(f"meeting_{m.id}", f"document_{doc.id}", "REFERENCED")

        return {"nodes": nodes, "edges": edges}

    def trace_project_blockers(self, project_id: int) -> Dict[str, Any]:
        """
        Answering: Why is a project delayed?
        Traces back blocked tasks, responsible employees, relevant meetings where roadblocks were discussed.
        """
        project = self.db.query(ProjectDB).filter(ProjectDB.id == project_id).first()
        if not project:
            return {"error": "Project not found"}

        blocked_tasks = self.db.query(TaskDB).filter(
            TaskDB.project_id == project_id,
            TaskDB.status == "Blocked"
        ).all()

        blockers = []
        for task in blocked_tasks:
            assignee_name = task.assignee.name if task.assignee else "Unassigned"
            assignee_id = task.assignee_id

            # Find meetings discussing this project or task details
            related_meetings = []
            meetings = self.db.query(MeetingDB).filter(MeetingDB.project_id == project_id).all()
            for m in meetings:
                if task.title.lower() in m.summary.lower() or "block" in m.summary.lower():
                    related_meetings.append({
                        "id": m.id,
                        "title": m.title,
                        "date": m.date,
                        "summary": m.summary
                    })

            # Check if there is an open incident matching the assignee or task
            related_incidents = []
            if assignee_id:
                incidents = self.db.query(IncidentDB).filter(
                    IncidentDB.assignee_id == assignee_id,
                    IncidentDB.status != "Resolved"
                ).all()
                for inc in incidents:
                    related_incidents.append({
                        "id": inc.id,
                        "title": inc.title,
                        "status": inc.status,
                        "severity": inc.severity
                    })

            blockers.append({
                "task_id": task.id,
                "task_title": task.title,
                "priority": task.priority,
                "assignee": assignee_name,
                "meetings": related_meetings,
                "incidents": related_incidents
            })

        return {
            "project_id": project_id,
            "project_name": project.name,
            "health_score": project.health_score,
            "status": project.status,
            "due_date": project.due_date,
            "blockers": blockers
        }

    def trace_incident_origin(self, incident_id: int) -> Dict[str, Any]:
        """
        Answering: Which code change created this issue? Who is responsible? Which meeting caused it?
        """
        incident = self.db.query(IncidentDB).filter(IncidentDB.id == incident_id).first()
        if not incident:
            return {"error": "Incident not found"}

        commit_info = None
        author_info = None
        decision_meeting = None

        if incident.commit:
            c = incident.commit
            commit_info = {
                "hash": c.hash,
                "message": c.message,
                "author": c.author,
                "date": c.date,
                "files_changed": c.files_changed
            }

            # Trace author as employee
            author_emp = self.db.query(EmployeeDB).filter(EmployeeDB.name.like(f"%{c.author}%")).first()
            if author_emp:
                author_info = {
                    "id": author_emp.id,
                    "name": author_emp.name,
                    "email": author_emp.email,
                    "role": author_emp.role,
                    "productivity_score": author_emp.productivity_score,
                    "workload_pct": author_emp.workload_pct
                }

            # Search meetings prior to the commit date that might have discussed this decision
            # We look for keyword matches in meeting summaries
            meetings = self.db.query(MeetingDB).all()
            for m in meetings:
                # Check for overlap in messages (e.g. queue, worker, memory, cache)
                keywords = ["queue", "worker", "cache", "memory", "async", "delay", "salesforce"]
                m_lower = m.summary.lower()
                c_lower = c.message.lower()
                
                # Check if this meeting mentions key terms of commit or incident
                match_count = sum(1 for kw in keywords if kw in m_lower and (kw in c_lower or kw in incident.title.lower()))
                if match_count >= 2:
                    decision_meeting = {
                        "id": m.id,
                        "title": m.title,
                        "date": m.date,
                        "summary": m.summary,
                        "action_items": m.action_items
                    }
                    break

        return {
            "incident_id": incident.id,
            "incident_title": incident.title,
            "severity": incident.severity,
            "status": incident.status,
            "created_at": incident.created_at,
            "root_cause_explanation": incident.root_cause,
            "culprit_commit": commit_info,
            "responsible_employee": author_info or ({"name": incident.assignee.name} if incident.assignee else None),
            "contributing_decision_meeting": decision_meeting
        }
