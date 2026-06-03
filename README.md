# Cortex AI

Cortex AI is an advanced, autonomous engineering command center and dashboard. It delivers real-time system visibility, automated pull-request remediation (Self-Healing PRs), interactive entity knowledge graphing, and a RAG-powered AI Copilot chat interface.

The design is built with a premium dark cyberpunk theme powered by the **Stitch Design System ("Cyan Modern")**.

---

## Key Features

- 🖥️ **Executive Command Center:** Real-time engineering analytics, health scoring, workloads, capacity matrixes, and live activity streams.
- 📊 **Health Dashboard:** Visual breakdown of project statuses, budget/cost allocation indicators, system alerts, and active incident trackers.
- 🔧 **Self-Healing PRs:** Autonomous code remediation interface. Includes Git diff code viewer, approval/rejection pipelines, and simulated environment drift controls.
- 🕸️ **Knowledge Graph:** Interactive, dynamic SVG node-link entity relationship canvas connecting projects, developers, tasks, and system incidents.
- 💬 **AI Copilot Chat:** AI-driven RAG conversational search with pre-populated system queries and semantic knowledge graph lookups.
- 🔌 **Ingestion Feeds:** Centralized live status management for external service data integrations (GitHub, Slack, Jira, Sentry, Datadog).

---

## Technology Stack

| Component | Stack | Details |
| :--- | :--- | :--- |
| **Backend** | Python / FastAPI | SQLite Database, Uvicorn, RESTful API |
| **Frontend** | React / TypeScript / Vite | Tailwind CSS v4, Lucide React Icons |
| **Design** | Stitch MCP | Cyan Modern theme, round twelve-pixel corners |

---

## Design System: Cyan Modern

Cortex AI incorporates design tokens from the **Stitch Design System**:
- **Background Color:** `#001018` (deep teal-black)
- **Primary Color:** `#00d9fd` (electric cyan)
- **Secondary Accent:** `#00cbff`
- **Tertiary Highlight:** `#83aaff`
- **Outline/Border:** `rgba(76, 124, 144, 0.2)` (slate-blue glassborders)
- **Typography:** `Inter` (Headings & Body), `Public Sans` (Labels & Small badges)

---

## Project Structure

```
Cortex AI/
├── backend/
│   ├── app/
│   │   ├── api/             # API Router endpoints
│   │   ├── core/            # Database config & security
│   │   ├── models/          # SQLAlchemy SQL models
│   │   ├── schemas/         # Pydantic validation schemas
│   │   └── services/        # Business logic & AI search
│   ├── cortex_ai.db         # SQLite Local DB
│   ├── run.py               # Backend main runner (Port 8000)
│   └── requirements.txt     # Python dependencies
├── frontend/
│   ├── src/
│   │   ├── App.tsx          # Main React Application
│   │   ├── index.css        # Tailwind directives and design system overrides
│   │   └── App.css          # View specific styling
│   ├── tailwind.config.js   # Tailwind theme configurations
│   ├── package.json         # Node dependencies
│   └── vite.config.ts       # Vite config
└── design_system_config.json # Stitch design token reference
```

---

## Setup & Running Guide

### 1. Backend Server Setup
Navigate to the `backend` directory:
```bash
cd backend
```

Create a virtual environment and install dependencies:
```bash
python -m venv venv
venv\Scripts\activate      # On Windows
source venv/bin/activate   # On Unix/macOS
pip install -r requirements.txt
```

Run the API server:
```bash
python run.py
```
The API documentation will be available at `http://127.0.0.1:8000/docs`.

### 2. Frontend Development Setup
Navigate to the `frontend` directory:
```bash
cd frontend
```

Install packages and run the development server:
```bash
npm install
npm run dev
```
Open `http://localhost:5173` in your browser to view the application.

---

## Authors & License

Maintained by Jesh-27-ghost. Under MIT License.
