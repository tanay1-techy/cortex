from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from contextlib import asynccontextmanager
from app.db import Base, engine, SessionLocal
from app.routes import auth, dashboard, copilot, healing, ingest, graph
from app.services.drift_detector import DriftDetectorService

# Instantiate background services
drift_service = DriftDetectorService()

@asynccontextmanager
async def lifespan(app: FastAPI):
    # ==========================================
    # Startup Sequence
    # ==========================================
    # 1. Generate tables
    Base.metadata.create_all(bind=engine)
    
    # 2. Auto-seed if database is clean
    db = SessionLocal()
    try:
        from app.models.schemas import UserDB
        if db.query(UserDB).count() == 0:
            from app.mock_data import seed_db
            seed_db(db)
            print("Cortex AI: SQLite database was empty. Seeding demo dataset automatically.")
    except Exception as e:
        print(f"Cortex AI: Startup database seeding error: {e}")
    finally:
        db.close()
        
    # 3. Launch background Drift Detection Daemon
    drift_service.start()
    
    yield
    
    # ==========================================
    # Shutdown Sequence
    # ==========================================
    drift_service.stop()
    print("Drift Detection Engine shut down cleanly.")

app = FastAPI(
    title="Cortex AI API - Autonomous Business Operating System",
    version="1.0.0",
    lifespan=lifespan
)

# Enable CORS for frontend clients (e.g. Vite React on port 5173 / Next.js on port 3000)
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],  # For local development simplicity
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Include Router Modules
app.include_router(auth.router, prefix="/api")
app.include_router(dashboard.router, prefix="/api")
app.include_router(copilot.router, prefix="/api")
app.include_router(healing.router, prefix="/api")
app.include_router(ingest.router, prefix="/api")
app.include_router(graph.router, prefix="/api")

@app.get("/")
def read_root():
    return {
        "status": "online",
        "message": "Cortex AI Brain is active.",
        "api_docs": "/docs"
    }
