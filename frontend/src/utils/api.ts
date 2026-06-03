const API_BASE = "http://127.0.0.1:8000/api";

function getHeaders() {
  const token = localStorage.getItem("cortex_token");
  return {
    "Content-Type": "application/json",
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
  };
}

export const api = {
  // Authentication
  async login(email: string, password: string) {
    const res = await fetch(`${API_BASE}/auth/login`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email, password }),
    });
    if (!res.ok) {
      const data = await res.json().catch(() => ({}));
      throw new Error(data.detail || "Login failed");
    }
    const data = await res.json();
    localStorage.setItem("cortex_token", data.access_token);
    return data;
  },

  async getMe() {
    const res = await fetch(`${API_BASE}/auth/me`, {
      headers: getHeaders(),
    });
    if (!res.ok) throw new Error("Unauthorized");
    return res.json();
  },

  logout() {
    localStorage.removeItem("cortex_token");
  },

  // Dashboard Stats
  async getSummary() {
    const res = await fetch(`${API_BASE}/dashboard/summary`, {
      headers: getHeaders(),
    });
    if (!res.ok) throw new Error("Failed to load dashboard summary");
    return res.json();
  },

  async getHeatmap() {
    const res = await fetch(`${API_BASE}/dashboard/heatmap`, {
      headers: getHeaders(),
    });
    if (!res.ok) throw new Error("Failed to load workload heatmap");
    return res.json();
  },

  async getActivity() {
    const res = await fetch(`${API_BASE}/dashboard/activity`, {
      headers: getHeaders(),
    });
    if (!res.ok) throw new Error("Failed to load activity feed");
    return res.json();
  },

  // Ingestion connectors
  async getConnectors() {
    const res = await fetch(`${API_BASE}/ingest/connectors`, {
      headers: getHeaders(),
    });
    if (!res.ok) throw new Error("Failed to load connectors");
    return res.json();
  },

  async triggerIngestion(platform: string) {
    const res = await fetch(`${API_BASE}/ingest/trigger`, {
      method: "POST",
      headers: getHeaders(),
      body: JSON.stringify({ platform }),
    });
    if (!res.ok) throw new Error("Sync failed");
    return res.json();
  },

  // Knowledge Graph
  async getGraph() {
    const res = await fetch(`${API_BASE}/graph/visualize`, {
      headers: getHeaders(),
    });
    if (!res.ok) throw new Error("Failed to load graph visualization");
    return res.json();
  },

  async getProjectBlockers(projectId: number) {
    const res = await fetch(`${API_BASE}/graph/project/${projectId}/blockers`, {
      headers: getHeaders(),
    });
    if (!res.ok) throw new Error("Failed to load project blockers");
    return res.json();
  },

  async getIncidentOrigin(incidentId: number) {
    const res = await fetch(`${API_BASE}/graph/incident/${incidentId}/origin`, {
      headers: getHeaders(),
    });
    if (!res.ok) throw new Error("Failed to load incident origin");
    return res.json();
  },

  // Self-Healing
  async getPRs() {
    const res = await fetch(`${API_BASE}/healing/prs`, {
      headers: getHeaders(),
    });
    if (!res.ok) throw new Error("Failed to load healing pull requests");
    return res.json();
  },

  async processHealingAction(actionId: number, approved: boolean) {
    const res = await fetch(`${API_BASE}/healing/prs/${actionId}/action`, {
      method: "POST",
      headers: getHeaders(),
      body: JSON.stringify({ approved }),
    });
    if (!res.ok) {
      const data = await res.json().catch(() => ({}));
      throw new Error(data.detail || "Action processing failed");
    }
    return res.json();
  },

  async simulateDrift(service: string, metric: string) {
    const res = await fetch(`${API_BASE}/healing/simulate-drift`, {
      method: "POST",
      headers: getHeaders(),
      body: JSON.stringify({ service, metric }),
    });
    if (!res.ok) {
      const data = await res.json().catch(() => ({}));
      throw new Error(data.detail || "Simulation failed");
    }
    return res.json();
  },

  // AI Copilot
  async askCopilot(message: string) {
    const res = await fetch(`${API_BASE}/copilot/chat`, {
      method: "POST",
      headers: getHeaders(),
      body: JSON.stringify({ message }),
    });
    if (!res.ok) throw new Error("Copilot call failed");
    return res.json();
  },
};
