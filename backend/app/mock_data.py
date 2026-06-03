import datetime
from sqlalchemy.orm import Session
from app.db import Base, engine, SessionLocal
from app.models.schemas import (
    UserDB, ProjectDB, EmployeeDB, TaskDB, MeetingDB, 
    DocumentDB, CommitDB, IncidentDB, DriftAlertDB, HealingActionDB
)
from app.utils.security import get_password_hash

def seed_db(db: Session):
    # Clear existing data
    db.query(UserDB).delete()
    db.query(ProjectDB).delete()
    db.query(EmployeeDB).delete()
    db.query(TaskDB).delete()
    db.query(MeetingDB).delete()
    db.query(DocumentDB).delete()
    db.query(CommitDB).delete()
    db.query(IncidentDB).delete()
    db.query(DriftAlertDB).delete()
    db.query(HealingActionDB).delete()
    db.commit()

    # 1. Seed Users (with hashed passwords)
    password_hash = get_password_hash("cortex123")
    users = [
        UserDB(email="ceo@cortex.ai", password_hash=password_hash, role="CEO", name="Alice Sterling", avatar="https://images.unsplash.com/photo-1494790108377-be9c29b29330?w=150"),
        UserDB(email="coo@cortex.ai", password_hash=password_hash, role="COO", name="Bob Miller", avatar="https://images.unsplash.com/photo-1472099645785-5658abf4ff4e?w=150"),
        UserDB(email="eng_manager@cortex.ai", password_hash=password_hash, role="EngManager", name="Charlie Vance", avatar="https://images.unsplash.com/photo-1519085360753-af0119f7cbe7?w=150"),
        UserDB(email="pm@cortex.ai", password_hash=password_hash, role="PM", name="Diana Prince", avatar="https://images.unsplash.com/photo-1438761681033-6461ffad8d80?w=150"),
        UserDB(email="team_lead@cortex.ai", password_hash=password_hash, role="TeamLead", name="Ethan Hunt", avatar="https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=150"),
        UserDB(email="employee@cortex.ai", password_hash=password_hash, role="Employee", name="Fiona Gallagher", avatar="https://images.unsplash.com/photo-1544005313-94ddf0286df2?w=150"),
    ]
    for u in users:
        db.add(u)
    db.commit()

    # 2. Seed Employees
    employees = [
        EmployeeDB(id=1, name="Alice Sterling", email="ceo@cortex.ai", role="CEO", productivity_score=98, workload_pct=40, tasks_completed=12, tasks_active=1),
        EmployeeDB(id=2, name="Bob Miller", email="coo@cortex.ai", role="COO", productivity_score=95, workload_pct=60, tasks_completed=28, tasks_active=3),
        EmployeeDB(id=3, name="Charlie Vance", email="eng_manager@cortex.ai", role="Engineering Manager", productivity_score=92, workload_pct=75, tasks_completed=45, tasks_active=5),
        EmployeeDB(id=4, name="Diana Prince", email="pm@cortex.ai", role="Product Manager", productivity_score=89, workload_pct=80, tasks_completed=32, tasks_active=4),
        EmployeeDB(id=5, name="Ethan Hunt", email="team_lead@cortex.ai", role="Team Lead / Tech Lead", productivity_score=94, workload_pct=95, tasks_completed=68, tasks_active=8),
        EmployeeDB(id=6, name="Fiona Gallagher", email="employee@cortex.ai", role="Senior Software Engineer", productivity_score=78, workload_pct=110, tasks_completed=51, tasks_active=9),
        EmployeeDB(id=7, name="George Dev", email="george@cortex.ai", role="DevOps Engineer", productivity_score=85, workload_pct=85, tasks_completed=40, tasks_active=6),
    ]
    for e in employees:
        db.add(e)
    db.commit()

    # 3. Seed Projects
    projects = [
        ProjectDB(id=1, name="Project Alpha (Autonomous Self-Healing)", status="AtRisk", health_score=68, start_date="2026-05-01", due_date="2026-07-30", description="Integrate autonomous remediation agent into production repositories. Facing API integration drift and recent build failures.", budget=150000.0, cost=112000.0),
        ProjectDB(id=2, name="Project Orion (AWS Cloud Migration)", status="OnTrack", health_score=94, start_date="2026-04-15", due_date="2026-08-15", description="Migrate legacy components to high-availability Kubernetes clusters on AWS EKS.", budget=240000.0, cost=130000.0),
        ProjectDB(id=3, name="Project Apollo (Enterprise CRM Integration)", status="Delayed", health_score=45, start_date="2026-03-01", due_date="2026-06-15", description="Enterprise client data ingestion layer and customer success analytics engine.", budget=180000.0, cost=178000.0),
    ]
    for p in projects:
        db.add(p)
    db.commit()

    # 4. Seed Tasks
    tasks = [
        # Project Alpha (Health: 68 - AtRisk)
        TaskDB(id=1, project_id=1, title="Design self-healing agent state graph", assignee_id=5, status="Done", priority="High", source="Linear", due_date="2026-05-20"),
        TaskDB(id=2, project_id=1, title="Implement repo crawler and file parser", assignee_id=6, status="Done", priority="High", source="GitHub", due_date="2026-05-28"),
        TaskDB(id=3, project_id=1, title="Debug memory leak in background worker module", assignee_id=6, status="Blocked", priority="Critical", source="GitHub", due_date="2026-06-05"),
        TaskDB(id=4, project_id=1, title="Set up Slack notifier webhook triggers", assignee_id=7, status="InProgress", priority="Medium", source="Linear", due_date="2026-06-10"),

        # Project Orion (Health: 94 - OnTrack)
        TaskDB(id=5, project_id=2, title="Configure AWS VPC subnets and NAT gateways", assignee_id=7, status="Done", priority="High", source="Jira", due_date="2026-05-10"),
        TaskDB(id=6, project_id=2, title="Deploy EKS control plane cluster", assignee_id=7, status="Done", priority="High", source="Jira", due_date="2026-05-22"),
        TaskDB(id=7, project_id=2, title="Set up Helm charts for microservices deployment", assignee_id=5, status="InProgress", priority="Medium", source="Jira", due_date="2026-06-15"),
        TaskDB(id=8, project_id=2, title="Configure Prometheus and Grafana dashboards", assignee_id=3, status="Todo", priority="Low", source="Jira", due_date="2026-06-25"),

        # Project Apollo (Health: 45 - Delayed)
        TaskDB(id=9, project_id=3, title="Create PostgreSQL ingestion schema tables", assignee_id=6, status="Done", priority="High", source="Linear", due_date="2026-04-10"),
        TaskDB(id=10, project_id=3, title="Implement Salesforce CRM REST connector", assignee_id=6, status="Blocked", priority="High", source="Linear", due_date="2026-05-15"),  # Blocked, causing delay
        TaskDB(id=11, project_id=3, title="Optimize slow query executions in aggregation tables", assignee_id=5, status="InProgress", priority="High", source="Linear", due_date="2026-05-20"),
        TaskDB(id=12, project_id=3, title="Review customer churn metrics schema", assignee_id=4, status="Todo", priority="Medium", source="Linear", due_date="2026-06-12"),
    ]
    for t in tasks:
        db.add(t)
    db.commit()

    # 5. Seed Commits
    commits = [
        CommitDB(id=1, repository="cortex-backend", hash="d7f1e9a", author="Ethan Hunt", message="Feat: Initial project layout and config loaders", date="2026-05-02T10:14:00Z", lines_added=240, lines_removed=0, files_changed="main.py,config.py"),
        CommitDB(id=2, repository="cortex-backend", hash="a8f9c1b", author="Fiona Gallagher", message="Feat: Add asyncio message consumer worker module", date="2026-05-29T18:42:00Z", lines_added=154, lines_removed=12, files_changed="app/worker.py,app/main.py"),
        CommitDB(id=3, repository="cortex-backend", hash="f9d2a1c", author="George Dev", message="Fix: Update deployment ingress rules for SSL support", date="2026-06-01T14:20:00Z", lines_added=15, lines_removed=8, files_changed="k8s/ingress.yaml"),
    ]
    # Small fix: make sure the commit hashes are unique and there is no double hash key
    commits[2].hash = "f9d2a1c"
    
    for c in commits:
        db.add(c)
    db.commit()

    # 6. Seed Meetings
    meetings = [
        MeetingDB(id=1, title="Project Alpha Status Alignment", date="2026-05-28T14:00:00Z", summary="Fiona reported progress on repo crawling. Discussed background worker scaling strategy. Ethan suggested using an unbounded memory queue to process incoming webhooks, which was approved despite risk of memory exhaustion.", action_items="Fiona to implement worker queue, George to review ingress configurations", project_id=1),
        MeetingDB(id=2, title="Project Apollo Emergency Sync", date="2026-05-30T10:00:00Z", summary="Discussed Salesforce CRM connector block. The API schema changed recently, causing our data mapping to fail. Fiona is overloaded with Project Alpha bugs, and cannot resolve the connector yet. We are sliding the delivery timeline by 2 weeks.", action_items="Diana to communicate delay to customer success, Charlie to find backup resource", project_id=3),
    ]
    for m in meetings:
        db.add(m)
    db.commit()

    # 7. Seed Documents (for RAG)
    documents = [
        DocumentDB(id=1, title="Project Alpha Architecture Spec", content="This specification describes the Autonomous Self-Healing framework. It relies on a Drift Detection Engine listening to Kubernetes events, forwarding logs to our LLM Analyzer, which designs a git patch diff and opens a simulated PR on GitHub. In local mode, the repository is simulated inside the backend memory.", source="Notion", file_path="/docs/projects/alpha_spec.md", date_created="2026-05-01"),
        DocumentDB(id=2, title="Salesforce Schema Deprecations 2026", content="Salesforce updated their standard account query endpoint format. The query fields 'Industry_Type' and 'Company_Revenue_Est' were renamed to 'IndustryCode' and 'EstimatedAnnualRevenue' respectively. Integrations built on v24 schemas will throw 400 Bad Request errors.", source="Google Workspace", file_path="/docs/external/salesforce_deprecation.pdf", date_created="2026-04-12"),
        DocumentDB(id=3, title="Kubernetes Memory Profiling Guide", content="Memory leaks in asyncio background workers can be identified by profiling object counts. An unbounded list.append() call inside an infinite loop is a common pattern causing container memory spikes and subsequent Out Of Memory (OOM) pod evictions.", source="Notion", file_path="/docs/wiki/k8s_memory_guide.md", date_created="2026-02-15"),
    ]
    for doc in documents:
        db.add(doc)
    db.commit()

    # 8. Seed Incidents
    incidents = [
        IncidentDB(id=1, title="Memory Leak in background queue worker", status="Open", severity="Critical", root_cause="Commit a8f9c1b implemented an unbounded list cache in the queue processor loop, causing memory usage to climb until OOM.", commit_id=2, assignee_id=6, created_at=datetime.datetime.utcnow() - datetime.timedelta(hours=4)),
        IncidentDB(id=2, title="Salesforce CRM API Connector returning 400 Bad Request", status="Open", severity="High", root_cause="API parameter drift: standard query endpoints renamed 'Industry_Type' field, causing validation errors in outbound requests.", commit_id=None, assignee_id=6, created_at=datetime.datetime.utcnow() - datetime.timedelta(days=2)),
    ]
    for inc in incidents:
        db.add(inc)
    db.commit()

    # 9. Seed Drift Alerts
    drift_alerts = [
        DriftAlertDB(id=1, type="Infra_Anomaly", message="Kubernetes pod cortex-worker-7c6 is consuming 1.8GB memory (exceeding limit of 1.0GB). OOM eviction imminent.", severity="Critical", status="Active", created_at=datetime.datetime.utcnow() - datetime.timedelta(hours=4)),
        DriftAlertDB(id=2, type="Delivery_Delay", message="Project Apollo timeline slippage: CRM Ingestion integration task (#AP-10) is 14 days overdue.", severity="High", status="Active", created_at=datetime.datetime.utcnow() - datetime.timedelta(days=2)),
        DriftAlertDB(id=3, type="Productivity_Drop", message="Fiona Gallagher workload exceeds 110% allocation. SLA breach risk on 3 critical tickets.", severity="Medium", status="Active", created_at=datetime.datetime.utcnow() - datetime.timedelta(hours=24)),
    ]
    for da in drift_alerts:
        db.add(da)
    db.commit()

    # 10. Seed Healing Actions
    patch_diff = """diff --git a/app/worker.py b/app/worker.py
index 9a20cd1..8b10f2d 100644
--- a/app/worker.py
+++ b/app/worker.py
@@ -12,8 +12,12 @@ class QueueWorker:
     async def start_consumer(self):
         logger.info("Worker started consuming queue...")
         while self.running:
             msg = await self.queue.get()
-            # Memory leak: messages are appended to list and never purged
-            self.processed_cache.append(msg)
-            await self.process(msg)
+            # FIX: Only keep a sliding window of the last 100 processed message IDs
+            self.processed_cache.append(msg.id)
+            if len(self.processed_cache) > 100:
+                self.processed_cache.pop(0)
+            
+            await self.process(msg)
             self.queue.task_done()
"""
    
    healing_actions = [
        HealingActionDB(
            id=1,
            drift_alert_id=1,
            incident_id=1,
            title="Auto-Hotfix: Slide memory worker cache buffer size",
            description="Fix memory leak in QueueWorker by sliding the processed_cache to maximum 100 entries. Prevents unbounded list growth and subsequent Kubernetes pod memory eviction.",
            file_path="app/worker.py",
            patch_diff=patch_diff,
            pr_url="https://github.com/cortex-ai/cortex-backend/pull/42",
            pr_number=42,
            status="Pending_Review",
            created_at=datetime.datetime.utcnow() - datetime.timedelta(hours=3)
        )
    ]
    for ha in healing_actions:
        db.add(ha)
    db.commit()

def generate_demo_data():
    db = SessionLocal()
    try:
        # Create tables
        Base.metadata.create_all(bind=engine)
        seed_db(db)
        print("Cortex AI database tables seeded successfully!")
    finally:
        db.close()

if __name__ == "__main__":
    generate_demo_data()
