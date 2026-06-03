import datetime
from sqlalchemy.orm import Session
from app.models.schemas import DriftAlertDB, IncidentDB, HealingActionDB, ProjectDB

class AutonomousHealingAgent:
    def __init__(self, db: Session):
        self.db = db

    def trigger_self_healing(self, alert: DriftAlertDB):
        """
        Main pipeline when an infra alert is captured.
        1. Logs an Incident
        2. Generates a patch diff & simulated PR
        3. Persists to HealingAction table
        """
        # Check if we already have a healing action for this alert
        existing = self.db.query(HealingActionDB).filter(
            HealingActionDB.drift_alert_id == alert.id
        ).first()
        if existing:
            return

        # 1. Create matching incident
        title = f"Memory Leak & OOM Risk in background worker"
        if "cortex-gateway" in alert.message:
            title = "Unregulated request traffic causing CPU spikes in cortex-gateway"
        elif "auth-service" in alert.message:
            title = "Memory leakage in Auth-Service token validator"

        incident = IncidentDB(
            title=title,
            status="PR_Open",
            severity="Critical",
            root_cause=f"Triggered by Drift Alert: {alert.message}",
            commit_id=2,  # Linked to Fiona's commit
            assignee_id=6,  # Fiona Gallagher
            created_at=datetime.datetime.utcnow()
        )
        self.db.add(incident)
        self.db.flush()  # Populate incident ID

        # 2. Generate custom patch depending on target service
        patch_diff = ""
        action_title = ""
        description = ""
        file_path = ""

        if "cortex-gateway" in alert.message:
            file_path = "app/gateway.py"
            action_title = "Feat: Add rate limiter middleware to gateway API routes"
            description = "Rate limits requests to 100/min per IP to prevent CPU overload and DOS spikes under heavy concurrent webhook volume."
            patch_diff = """diff --git a/app/gateway.py b/app/gateway.py
index a128bc3..f901c23 100644
--- a/app/gateway.py
+++ b/app/gateway.py
@@ -10,6 +10,12 @@ app = FastAPI()
 
 @app.middleware("http")
 async def rate_limiter(request: Request, call_next):
+    client_ip = request.client.host
+    # Implement sliding window rate limit (max 100 requests per minute)
+    if await RedisCache.incr_ip_rate(client_ip) > 100:
+        logger.warning(f"Rate limit exceeded for client: {client_ip}")
+        return JSONResponse(status_code=429, content={"detail": "Too Many Requests"})
+        
     response = await call_next(request)
     return response
"""
        else:
            file_path = "app/worker.py"
            action_title = "Fix: Slide memory worker cache buffer size"
            description = "Fix memory leak in QueueWorker by sliding the processed_cache to maximum 100 entries. Prevents unbounded list growth and subsequent Kubernetes pod memory eviction."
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

        # Create simulated PR details
        pr_number = 100 + alert.id
        pr_url = f"https://github.com/cortex-ai/cortex-backend/pull/{pr_number}"

        healing_action = HealingActionDB(
            drift_alert_id=alert.id,
            incident_id=incident.id,
            title=action_title,
            description=description,
            file_path=file_path,
            patch_diff=patch_diff,
            pr_url=pr_url,
            pr_number=pr_number,
            status="Pending_Review",
            created_at=datetime.datetime.utcnow()
        )
        self.db.add(healing_action)
        self.db.commit()

    def process_action_decision(self, action_id: int, approved: bool) -> Dict[str, Any]:
        """
        Executes user decision on a pending healing PR patch.
        - If Approved: Merges PR, marks Incident & Alert Resolved. Restores project health.
        - If Rejected: Marks PR Rejected. Leaves Alert active for manual fixes.
        """
        action = self.db.query(HealingActionDB).filter(HealingActionDB.id == action_id).first()
        if not action:
            return {"error": "Healing action not found"}

        if action.status != "Pending_Review":
            return {"error": f"Healing action is already in state: {action.status}"}

        if approved:
            # 1. Update healing action status
            action.status = "Merged"
            self.db.add(action)

            # 2. Resolve Incident
            if action.incident:
                action.incident.status = "Resolved"
                self.db.add(action.incident)

            # 3. Resolve Drift Alert
            if action.drift_alert:
                action.drift_alert.status = "Resolved"
                self.db.add(action.drift_alert)

            # 4. Restore Project Health Score
            project = self.db.query(ProjectDB).filter(ProjectDB.id == 1).first()  # default Project Alpha
            if project and project.health_score < 90:
                project.health_score = min(100, project.health_score + 18)
                project.status = "OnTrack" if project.health_score >= 85 else "AtRisk"
                self.db.add(project)

            # 5. Decrement assignee workload
            if action.incident and action.incident.assignee:
                emp = action.incident.assignee
                emp.workload_pct = max(60, emp.workload_pct - 20)
                emp.tasks_completed += 1
                emp.tasks_active = max(0, emp.tasks_active - 1)
                self.db.add(emp)

            self.db.commit()
            return {"status": "success", "message": f"Successfully approved and merged Pull Request #{action.pr_number} into main. System status back to nominal."}
        else:
            # User Rejected the PR
            action.status = "Rejected"
            self.db.add(action)

            if action.incident:
                action.incident.status = "Open"
                self.db.add(action.incident)

            self.db.commit()
            return {"status": "success", "message": f"Pull Request #{action.pr_number} rejected. Incident left open for manual debugging."}
