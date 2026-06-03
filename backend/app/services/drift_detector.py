import asyncio
import datetime
import random
from sqlalchemy.orm import Session
from app.db import SessionLocal
from app.models.schemas import DriftAlertDB, TaskDB, EmployeeDB, ProjectDB, IncidentDB
from app.services.healing_agent import AutonomousHealingAgent

class DriftDetectorService:
    def __init__(self):
        self.running = False
        self._task = None

    def start(self):
        if not self.running:
            self.running = True
            self._task = asyncio.create_task(self._run_loop())
            print("Drift Detection Engine started in background...")

    def stop(self):
        self.running = False
        if self._task:
            self._task.cancel()

    async def _run_loop(self):
        while self.running:
            try:
                db = SessionLocal()
                try:
                    self.check_sla_violations(db)
                    self.check_productivity_drops(db)
                    self.check_delivery_delays(db)
                    # Randomly simulate infra anomalies and code degradation for demo vibrancy
                    if random.random() < 0.2:  # 20% chance per cycle
                        self.simulate_infra_anomaly(db)
                    db.commit()
                except Exception as e:
                    print(f"Error in Drift Detection cycle: {e}")
                    db.rollback()
                finally:
                    db.close()
            except Exception as outer_e:
                print(f"Drift engine outer loop exception: {outer_e}")
            
            # Run check every 60 seconds for demo (can adjust to speed up/slow down)
            await asyncio.sleep(60)

    def check_sla_violations(self, db: Session):
        """
        Check for SLA breaches: open critical incidents older than 2 hours.
        """
        open_criticals = db.query(IncidentDB).filter(
            IncidentDB.severity == "Critical",
            IncidentDB.status != "Resolved"
        ).all()

        for inc in open_criticals:
            # Check if alert already exists
            alert_msg = f"SLA Breach: Critical incident #{inc.id} '{inc.title}' is unresolved."
            existing = db.query(DriftAlertDB).filter(
                DriftAlertDB.message == alert_msg,
                DriftAlertDB.status == "Active"
            ).first()
            
            if not existing:
                alert = DriftAlertDB(
                    type="SLA_Violation",
                    message=alert_msg,
                    severity="Critical",
                    status="Active",
                    created_at=datetime.datetime.utcnow()
                )
                db.add(alert)

    def check_productivity_drops(self, db: Session):
        """
        Check if employee workloads exceed 100%, indicating burnout and delay risks.
        """
        overloaded = db.query(EmployeeDB).filter(EmployeeDB.workload_pct > 100).all()
        for emp in overloaded:
            alert_msg = f"Productivity Drop Risk: {emp.name} workload is at {emp.workload_pct}%. Output is degrading due to high ticket density."
            existing = db.query(DriftAlertDB).filter(
                DriftAlertDB.message == alert_msg,
                DriftAlertDB.status == "Active"
            ).first()

            if not existing:
                alert = DriftAlertDB(
                    type="Productivity_Drop",
                    message=alert_msg,
                    severity="Medium",
                    status="Active",
                    created_at=datetime.datetime.utcnow()
                )
                db.add(alert)

    def check_delivery_delays(self, db: Session):
        """
        Check for tasks overdue which slips project timelines.
        """
        # Basic check for tasks past due date and not done
        today_str = datetime.date.today().strftime("%Y-%m-%d")
        overdue_tasks = db.query(TaskDB).filter(
            TaskDB.due_date < today_str,
            TaskDB.status != "Done"
        ).all()

        for task in overdue_tasks:
            alert_msg = f"Delivery Delay: Task '{task.title}' under {task.project.name} is overdue since {task.due_date}."
            existing = db.query(DriftAlertDB).filter(
                DriftAlertDB.message == alert_msg,
                DriftAlertDB.status == "Active"
            ).first()

            if not existing:
                alert = DriftAlertDB(
                    type="Delivery_Delay",
                    message=alert_msg,
                    severity="High",
                    status="Active",
                    created_at=datetime.datetime.utcnow()
                )
                db.add(alert)
                
                # Degrade project health
                project = task.project
                if project.health_score > 50:
                    project.health_score = max(30, project.health_score - 8)
                    db.add(project)

    def simulate_infra_anomaly(self, db: Session):
        """
        Simulate a container memory leak or server load spike,
        which automatically triggers the self-healing process.
        """
        services = ["cortex-gateway", "auth-service", "vector-db-connector", "background-worker-node"]
        target_service = random.choice(services)
        metric = random.choice(["CPU", "Memory"])
        
        alert_msg = f"Infra Anomaly: high resource utilization in {target_service}. {metric} usage is at 98.4%."
        
        # Check if already active
        existing = db.query(DriftAlertDB).filter(
            DriftAlertDB.message.like(f"%Infra Anomaly: high resource utilization in {target_service}%"),
            DriftAlertDB.status == "Active"
        ).first()

        if not existing:
            alert = DriftAlertDB(
                type="Infra_Anomaly",
                message=alert_msg,
                severity="Critical",
                status="Active",
                created_at=datetime.datetime.utcnow()
            )
            db.add(alert)
            db.flush() # Populate ID

            # Automatically trigger self-healing pipeline for infra anomalies
            healing_agent = AutonomousHealingAgent(db)
            healing_agent.trigger_self_healing(alert)
            
    def resolve_alert_by_message(self, db: Session, message: str):
        active_alert = db.query(DriftAlertDB).filter(
            DriftAlertDB.message == message,
            DriftAlertDB.status == "Active"
        ).first()
        if active_alert:
            active_alert.status = "Resolved"
            db.add(active_alert)
            db.commit()
