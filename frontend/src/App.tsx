import React, { useState, useEffect, useRef, useCallback } from "react";
import {
  Activity, ShieldAlert, Cpu, GitPullRequest, GitMerge, Network, MessageSquare, Database, LogOut, Lock, User,
  RefreshCw, AlertTriangle, AlertCircle, Play, TrendingUp, DollarSign, Calendar, Server,
  Users, ArrowRight, CornerDownRight, Check, ChevronDown, ArrowUp, ArrowDown
} from "lucide-react";
import {
  ResponsiveContainer, AreaChart, Area, XAxis, YAxis, Tooltip
} from "recharts";
import { api } from "./utils/api";

type Tab = "command" | "dashboard" | "healing" | "graph" | "copilot" | "connectors";

export default function App() {
  const [isAuthenticated, setIsAuthenticated] = useState<boolean>(false);
  const [user, setUser] = useState<any>(null);
  const [activeTab, setActiveTab] = useState<Tab>("command");
  
  // Dashboard states
  const [summary, setSummary] = useState<any>(null);
  const [heatmap, setHeatmap] = useState<any[]>([]);
  const [activity, setActivity] = useState<any[]>([]);
  const [connectors, setConnectors] = useState<any[]>([]);
  const [prs, setPrs] = useState<any[]>([]);
  const [selectedPr, setSelectedPr] = useState<any>(null);
  
  // Graph states
  const [graphData, setGraphData] = useState<any>({ nodes: [], edges: [] });
  const [selectedGraphNode, setSelectedGraphNode] = useState<any>(null);
  
  // Chat states
  const [chatMessages, setChatMessages] = useState<any[]>([
    { role: "assistant", content: "Hello! I am the Cortex AI Brain. Ask me anything about project delays, workloads, or system incidents." }
  ]);
  const [queryInput, setQueryInput] = useState<string>("");
  const [chatLoading, setChatLoading] = useState<boolean>(false);
  const [authLoading, setAuthLoading] = useState<boolean>(false);
  const [globalLoading, setGlobalLoading] = useState<boolean>(true);
  const [simulating, setSimulating] = useState<boolean>(false);
  const [syncing, setSyncing] = useState<string | null>(null);

  // Form states
  const [email, setEmail] = useState<string>("ceo@cortex.ai");
  const [password, setPassword] = useState<string>("cortex123");
  const [loginError, setLoginError] = useState<string>("");

  const chatEndRef = useRef<HTMLDivElement>(null);
  const chatContainerRef = useRef<HTMLDivElement>(null);

  // ============================================================
  // SCROLL MANAGEMENT STATE
  // ============================================================
  // Tracks whether the user has intentionally scrolled UP to read history.
  // When true, auto-scroll is suppressed so we don't yank them away.
  const userScrolledUpRef = useRef<boolean>(false);
  // Tracks the previous chatMessages length to detect new user submissions.
  const prevMessageCountRef = useRef<number>(chatMessages.length);
  // Whether a brand-new user query was just submitted (always scroll for this).
  const shouldForceScrollRef = useRef<boolean>(false);
  // Floating button visibility
  const [showScrollButton, setShowScrollButton] = useState<boolean>(false);

  /** Utility: is the container scrolled near the bottom? (within 80px threshold) */
  const isNearBottom = useCallback((): boolean => {
    const el = chatContainerRef.current;
    if (!el) return true;
    const threshold = 80;
    return el.scrollHeight - el.scrollTop - el.clientHeight <= threshold;
  }, []);

  /** Programmatic smooth-scroll to bottom */
  const scrollToBottom = useCallback(() => {
    const el = chatContainerRef.current;
    if (!el) return;
    el.scrollTo({ top: el.scrollHeight, behavior: "smooth" });
    // Reset the "scrolled up" flag since we are now at the bottom
    userScrolledUpRef.current = false;
    setShowScrollButton(false);
  }, []);

  /** Programmatic smooth-scroll to top */
  const scrollToTop = useCallback(() => {
    const el = chatContainerRef.current;
    if (!el) return;
    el.scrollTo({ top: 0, behavior: "smooth" });
    userScrolledUpRef.current = true;
    setShowScrollButton(true);
  }, []);

  /**
   * onScroll handler for the chat container.
   * Detects manual scroll direction to set/clear the "user scrolled up" flag.
   */
  const handleChatScroll = useCallback(() => {
    const el = chatContainerRef.current;
    if (!el) return;
    const nearBottom = isNearBottom();
    if (nearBottom) {
      // User scrolled back to (or near) the bottom — clear the override
      userScrolledUpRef.current = false;
      setShowScrollButton(false);
    } else {
      // User is reading history — set the override so auto-scroll is suppressed
      userScrolledUpRef.current = true;
      setShowScrollButton(true);
    }
  }, [isNearBottom]);

  // ============================================================
  // AUTO-SCROLL EFFECT — fires when messages or loading state change
  // ============================================================
  useEffect(() => {
    // Case 1: A forced scroll was requested (user submitted a new query)
    if (shouldForceScrollRef.current) {
      shouldForceScrollRef.current = false;
      userScrolledUpRef.current = false;
      // Small delay to let DOM render the new message bubble
      const timer = setTimeout(scrollToBottom, 50);
      return () => clearTimeout(timer);
    }

    // Case 2: The user has scrolled up to read history — do NOT auto-scroll
    if (userScrolledUpRef.current) {
      return;
    }

    // Case 3: User is near the bottom — auto-scroll to show new content
    const timer = setTimeout(() => {
      if (isNearBottom() || !userScrolledUpRef.current) {
        scrollToBottom();
      }
    }, 80);
    return () => clearTimeout(timer);
  }, [chatMessages, chatLoading, scrollToBottom, isNearBottom]);

  // ============================================================
  // RESIZE OBSERVER — handles dynamic height changes (text wrap, images, etc.)
  // ============================================================
  useEffect(() => {
    const el = chatContainerRef.current;
    if (!el) return;

    const observer = new ResizeObserver(() => {
      // Only auto-scroll on resize if user hasn't scrolled up
      if (!userScrolledUpRef.current) {
        scrollToBottom();
      }
    });

    // Observe each child (message bubble) for size changes
    Array.from(el.children).forEach((child) => observer.observe(child));

    return () => observer.disconnect();
  }, [chatMessages, scrollToBottom]);

  // Update prev message count ref
  useEffect(() => {
    prevMessageCountRef.current = chatMessages.length;
  }, [chatMessages]);

  // Auto-login check
  useEffect(() => {
    async function checkAuth() {
      const token = localStorage.getItem("cortex_token");
      if (token) {
        try {
          const profile = await api.getMe();
          setUser(profile);
          setIsAuthenticated(true);
          fetchData();
        } catch (e) {
          localStorage.removeItem("cortex_token");
        }
      }
      setGlobalLoading(false);
    }
    checkAuth();
  }, []);

  const handleLogin = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    setLoginError("");
    setAuthLoading(true);
    try {
      await api.login(email, password);
      const profile = await api.getMe();
      setUser(profile);
      setIsAuthenticated(true);
      fetchData();
    } catch (err: any) {
      setLoginError(err.message || "Invalid credentials");
    } finally {
      setAuthLoading(false);
    }
  };

  const handleQuickLogin = (roleEmail: string) => {
    setEmail(roleEmail);
    setPassword("cortex123");
    // Automatically trigger login next tick
    setTimeout(() => {
      const form = document.getElementById("login-form");
      if (form) form.dispatchEvent(new Event("submit", { cancelable: true, bubbles: true }));
    }, 100);
  };

  const handleLogout = () => {
    api.logout();
    setIsAuthenticated(false);
    setUser(null);
    setChatMessages([
      { role: "assistant", content: "Hello! I am the Cortex AI Brain. Ask me anything about project delays, workloads, or system incidents." }
    ]);
  };

  const fetchData = async () => {
    try {
      const [sumData, heatData, actData, connData, prData, gData] = await Promise.all([
        api.getSummary(),
        api.getHeatmap(),
        api.getActivity(),
        api.getConnectors(),
        api.getPRs(),
        api.getGraph()
      ]);
      setSummary(sumData);
      setHeatmap(heatData);
      setActivity(actData);
      setConnectors(connData);
      setPrs(prData);
      setGraphData(gData);

      // Select first PR as default
      if (prData.length > 0 && !selectedPr) {
        setSelectedPr(prData[0]);
      }
    } catch (e) {
      console.error("Failed to sync backend data: ", e);
    }
  };

  // Pull data regularly
  useEffect(() => {
    if (!isAuthenticated) return;
    const interval = setInterval(fetchData, 8000);
    return () => clearInterval(interval);
  }, [isAuthenticated, selectedPr]);

  const handlePRDecision = async (prId: number, approved: boolean) => {
    try {
      await api.processHealingAction(prId, approved);
      fetchData();
      // Reset selected PR state
      setSelectedPr(null);
    } catch (e: any) {
      alert(e.message || "Failed to process approval");
    }
  };

  const triggerDriftSimulation = async (service: string, metric: string) => {
    setSimulating(true);
    try {
      await api.simulateDrift(service, metric);
      await fetchData();
      setActiveTab("healing");
      alert(`Drift Simulated successfully! Cortex Autonomous Healing Agent has intercepted the anomaly and generated a code patch.`);
    } catch (e: any) {
      alert(e.message || "Simulation already active.");
    } finally {
      setSimulating(false);
    }
  };

  const triggerSync = async (platformId: string) => {
    setSyncing(platformId);
    try {
      await api.triggerIngestion(platformId);
      await fetchData();
    } catch (e) {
      console.error(e);
    } finally {
      setSyncing(null);
    }
  };

  const submitChat = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!queryInput.trim()) return;

    // User submitted a new query — always force-scroll to bottom
    shouldForceScrollRef.current = true;
    userScrolledUpRef.current = false;
    setShowScrollButton(false);

    const userMsg = queryInput;
    setChatMessages(prev => [...prev, { role: "user", content: userMsg }]);
    setQueryInput("");
    setChatLoading(true);

    try {
      const response = await api.askCopilot(userMsg);
      // Force scroll again when the answer arrives
      shouldForceScrollRef.current = true;
      setChatMessages(prev => [...prev, { role: "assistant", content: response.reply, thought: response.thought }]);
    } catch (err) {
      shouldForceScrollRef.current = true;
      setChatMessages(prev => [...prev, { role: "assistant", content: "Error communicating with AI Copilot. Please verify backend is running." }]);
    } finally {
      setChatLoading(false);
    }
  };

  // Graph interactive explorer
  const renderGraphNodes = () => {
    if (!graphData.nodes || graphData.nodes.length === 0) return null;

    // Arrange nodes in a visual circle layout branched from central projects
    const width = 800;
    const height = 450;
    const cx = width / 2;
    const cy = height / 2;

    const positions: { [key: string]: { x: number; y: number } } = {};

    // Group nodes by type
    const projects = graphData.nodes.filter((n: any) => n.type === "Project");
    const employees = graphData.nodes.filter((n: any) => n.type === "Employee");
    const tasks = graphData.nodes.filter((n: any) => n.type === "Task");
    const others = graphData.nodes.filter((n: any) => n.type !== "Project" && n.type !== "Employee" && n.type !== "Task");

    // Position Projects in center spaced out
    projects.forEach((p: any, idx: number) => {
      positions[p.id] = {
        x: cx + (idx - (projects.length - 1) / 2) * 200,
        y: cy - 40
      };
    });

    // Position Employees in top semi-circle
    employees.forEach((emp: any, idx: number) => {
      const angle = Math.PI + (idx / (employees.length - 1 || 1)) * Math.PI;
      positions[emp.id] = {
        x: cx + Math.cos(angle) * 320,
        y: cy + Math.sin(angle) * 160
      };
    });

    // Position Tasks in bottom semi-circle
    tasks.forEach((t: any, idx: number) => {
      const angle = (idx / (tasks.length - 1 || 1)) * Math.PI;
      positions[t.id] = {
        x: cx + Math.cos(angle) * 280,
        y: cy + Math.sin(angle) * 160 + 50
      };
    });

    // Place remaining nodes (commits, incidents, meetings) floating around
    others.forEach((o: any, idx: number) => {
      positions[o.id] = {
        x: 80 + (idx % 3) * 640,
        y: 80 + Math.floor(idx / 3) * 300
      };
    });

    // Color mapper
    const colors: { [key: string]: string } = {
      Project: "#06B6D4",
      Employee: "#8B5CF6",
      Task: "#EC4899",
      Meeting: "#10B981",
      Document: "#3B82F6",
      Commit: "#F59E0B",
      Incident: "#EF4444"
    };

    return (
      <svg width="100%" height="100%" viewBox={`0 0 ${width} ${height}`} className="cursor-grab">
        {/* Draw Edges */}
        {graphData.edges.map((edge: any, idx: number) => {
          const start = positions[edge.source];
          const end = positions[edge.target];
          if (!start || !end) return null;

          // Check if active node is selected to highlight edges
          const isHighlighted = selectedGraphNode && 
            (selectedGraphNode.id === edge.source || selectedGraphNode.id === edge.target);

          return (
            <line
              key={`edge-${idx}`}
              x1={start.x}
              y1={start.y}
              x2={end.x}
              y2={end.y}
              stroke={isHighlighted ? "#06B6D4" : "rgba(255,255,255,0.06)"}
              strokeWidth={isHighlighted ? 2.5 : 1}
              strokeDasharray={edge.relation === "CAUSED_BY" ? "5,5" : undefined}
            />
          );
        })}

        {/* Draw Nodes */}
        {graphData.nodes.map((node: any) => {
          const pos = positions[node.id];
          if (!pos) return null;

          const color = colors[node.type] || "#ffffff";
          const isSelected = selectedGraphNode?.id === node.id;
          
          return (
            <g
              key={node.id}
              transform={`translate(${pos.x}, ${pos.y})`}
              className="cursor-pointer group"
              onClick={() => setSelectedGraphNode(node)}
            >
              <circle
                r={isSelected ? 16 : 11}
                fill="#0B0F19"
                stroke={color}
                strokeWidth={isSelected ? 3.5 : 2}
                className="transition-all duration-300 group-hover:scale-125"
                style={{ filter: `drop-shadow(0 0 8px ${color}44)` }}
              />
              <text
                dy="28"
                textAnchor="middle"
                fill="#94A3B8"
                fontSize="10"
                fontWeight="500"
                className="select-none pointer-events-none group-hover:fill-white font-mono"
              >
                {node.label.length > 20 ? node.label.slice(0, 17) + "..." : node.label}
              </text>
            </g>
          );
        })}
      </svg>
    );
  };

  // Global loading
  if (globalLoading) {
    return (
      <div className="min-h-screen bg-background flex flex-col items-center justify-center">
        <RefreshCw className="animate-spin text-brandCyan w-12 h-12 mb-4" />
        <p className="text-slate-400 font-mono text-sm">Hydrating Cortex AI Kernel...</p>
      </div>
    );
  }

  // Unauthenticated Login flow
  if (!isAuthenticated) {
    return (
      <div className="min-h-screen bg-background relative flex items-center justify-center overflow-hidden cyber-grid">
        {/* Neon glowing blobs */}
        <div className="gradient-blob bg-brandCyan w-[400px] h-[400px] top-10 left-10" />
        <div className="gradient-blob bg-brandPurple w-[500px] h-[500px] bottom-10 right-10" />

        <div className="glass-panel w-full max-w-md p-8 rounded-2xl border border-white/5 relative z-10 shadow-2xl">
          <div className="flex flex-col items-center mb-8">
            <div className="bg-brandCyan/10 p-3 rounded-xl border border-brandCyan/20 mb-3 shadow-[0_0_20px_rgba(6,182,212,0.15)]">
              <Cpu className="w-8 h-8 text-brandCyan glow-cyan" />
            </div>
            <h1 className="text-2xl font-bold font-mono tracking-tight text-white">CORTEX AI</h1>
            <p className="text-slate-400 text-xs mt-1 font-mono uppercase tracking-widest">Autonomous Business Operating System</p>
          </div>

          <form id="login-form" onSubmit={handleLogin} className="space-y-5">
            <div>
              <label className="block text-slate-300 text-xs font-mono uppercase tracking-wider mb-2">Corporate Email</label>
              <div className="relative">
                <User className="absolute left-3 top-3 w-4 h-4 text-slate-500" />
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="w-full bg-[#0E1321] border border-white/10 rounded-lg py-2.5 pl-10 pr-4 text-slate-200 text-sm focus:outline-none focus:border-brandCyan focus:ring-1 focus:ring-brandCyan font-mono"
                  placeholder="name@cortex.ai"
                />
              </div>
            </div>

            <div>
              <label className="block text-slate-300 text-xs font-mono uppercase tracking-wider mb-2">Authentication Key</label>
              <div className="relative">
                <Lock className="absolute left-3 top-3 w-4 h-4 text-slate-500" />
                <input
                  type="password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="w-full bg-[#0E1321] border border-white/10 rounded-lg py-2.5 pl-10 pr-4 text-slate-200 text-sm focus:outline-none focus:border-brandCyan focus:ring-1 focus:ring-brandCyan font-mono"
                  placeholder="••••••••"
                />
              </div>
            </div>

            {loginError && (
              <div className="bg-brandRed/10 border border-brandRed/20 text-brandRed rounded-lg p-3 text-xs flex items-center gap-2">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{loginError}</span>
              </div>
            )}

            <button
              type="submit"
              disabled={authLoading}
              className="w-full bg-brandCyan text-slate-900 font-semibold font-mono text-sm py-2.5 rounded-lg hover:bg-cyan-400 transition-all flex items-center justify-center gap-2 shadow-[0_0_15px_rgba(6,182,212,0.3)] hover:shadow-[0_0_25px_rgba(6,182,212,0.5)] disabled:opacity-50"
            >
              {authLoading ? (
                <RefreshCw className="w-4 h-4 animate-spin" />
              ) : (
                <>
                  <span>Decrypt Brain Console</span>
                  <ArrowRight className="w-4 h-4" />
                </>
              )}
            </button>
          </form>

          {/* Quick Roles Preset */}
          <div className="mt-8 border-t border-white/5 pt-6">
            <p className="text-slate-400 text-xxs font-mono uppercase tracking-widest text-center mb-4">Quick access simulation profiles</p>
            <div className="grid grid-cols-2 gap-2">
              <button
                onClick={() => handleQuickLogin("ceo@cortex.ai")}
                className="bg-white/5 border border-white/5 rounded-lg py-2 px-3 text-left hover:bg-brandCyan/5 hover:border-brandCyan/20 transition-all group"
              >
                <div className="text-xs font-semibold text-slate-200 group-hover:text-brandCyan">CEO / Founder</div>
                <div className="text-slate-500 text-[10px] font-mono">ceo@cortex.ai</div>
              </button>
              <button
                onClick={() => handleQuickLogin("coo@cortex.ai")}
                className="bg-white/5 border border-white/5 rounded-lg py-2 px-3 text-left hover:bg-brandPurple/5 hover:border-brandPurple/20 transition-all group"
              >
                <div className="text-xs font-semibold text-slate-200 group-hover:text-brandPurple">COO / Operations</div>
                <div className="text-slate-500 text-[10px] font-mono">coo@cortex.ai</div>
              </button>
              <button
                onClick={() => handleQuickLogin("eng_manager@cortex.ai")}
                className="bg-white/5 border border-white/5 rounded-lg py-2 px-3 text-left hover:bg-brandAmber/5 hover:border-brandAmber/20 transition-all group"
              >
                <div className="text-xs font-semibold text-slate-200 group-hover:text-brandAmber">Engineering Lead</div>
                <div className="text-slate-500 text-[10px] font-mono">eng_manager@cortex.ai</div>
              </button>
              <button
                onClick={() => handleQuickLogin("employee@cortex.ai")}
                className="bg-white/5 border border-white/5 rounded-lg py-2 px-3 text-left hover:bg-slate-700/30 transition-all group"
              >
                <div className="text-xs font-semibold text-slate-200 group-hover:text-white">Senior Dev</div>
                <div className="text-slate-500 text-[10px] font-mono">employee@cortex.ai</div>
              </button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  // Dashboard layout
  return (
    <div className="h-screen bg-background flex text-slate-100 cyber-grid relative overflow-hidden">
      {/* Background glowing meshes */}
      <div className="gradient-blob bg-brandCyan w-[600px] h-[600px] -top-100 -left-100 opacity-5" />
      <div className="gradient-blob bg-brandPurple w-[700px] h-[700px] -bottom-100 -right-100 opacity-5" />

      {/* Sidebar Navigation */}
      <aside className="w-64 bg-[#0A0D16]/90 border-r border-white/5 shrink-0 flex flex-col justify-between relative z-10 backdrop-blur-md">
        <div>
          {/* Logo Brand Header */}
          <div className="h-16 flex items-center gap-3 px-6 border-b border-white/5">
            <Cpu className="w-6 h-6 text-brandCyan glow-cyan" />
            <div>
              <span className="font-bold tracking-tight text-white font-mono text-sm">CORTEX AI</span>
              <div className="text-[9px] text-slate-500 uppercase tracking-widest font-mono font-medium">Autonomous OS</div>
            </div>
          </div>

          {/* Nav Items */}
          <nav className="p-4 space-y-1">
            <button
              onClick={() => setActiveTab("command")}
              className={`w-full flex items-center gap-3 px-4 py-2.5 rounded-lg text-xs font-mono font-medium transition-all ${
                activeTab === "command"
                  ? "bg-brandCyan/10 text-brandCyan border-l-2 border-brandCyan"
                  : "text-slate-400 hover:text-white hover:bg-white/5"
              }`}
            >
              <Activity className="w-4 h-4" />
              <span>Command Center</span>
            </button>

            <button
              onClick={() => setActiveTab("dashboard")}
              className={`w-full flex items-center gap-3 px-4 py-2.5 rounded-lg text-xs font-mono font-medium transition-all ${
                activeTab === "dashboard"
                  ? "bg-brandCyan/10 text-brandCyan border-l-2 border-brandCyan"
                  : "text-slate-400 hover:text-white hover:bg-white/5"
              }`}
            >
              <Server className="w-4 h-4" />
              <span>Health Dashboard</span>
            </button>

            <button
              onClick={() => setActiveTab("healing")}
              className={`w-full flex items-center justify-between px-4 py-2.5 rounded-lg text-xs font-mono font-medium transition-all ${
                activeTab === "healing"
                  ? "bg-brandCyan/10 text-brandCyan border-l-2 border-brandCyan"
                  : "text-slate-400 hover:text-white hover:bg-white/5"
              }`}
            >
              <div className="flex items-center gap-3">
                <GitPullRequest className="w-4 h-4" />
                <span>Self-Healing PRs</span>
              </div>
              {summary?.pending_healing_actions > 0 && (
                <span className="bg-brandAmber text-black font-extrabold text-[9px] px-1.5 py-0.5 rounded-full animate-pulse shadow-[0_0_10px_rgba(245,158,11,0.5)]">
                  {summary.pending_healing_actions}
                </span>
              )}
            </button>

            <button
              onClick={() => setActiveTab("graph")}
              className={`w-full flex items-center gap-3 px-4 py-2.5 rounded-lg text-xs font-mono font-medium transition-all ${
                activeTab === "graph"
                  ? "bg-brandCyan/10 text-brandCyan border-l-2 border-brandCyan"
                  : "text-slate-400 hover:text-white hover:bg-white/5"
              }`}
            >
              <Network className="w-4 h-4" />
              <span>Knowledge Graph</span>
            </button>

            <button
              onClick={() => setActiveTab("copilot")}
              className={`w-full flex items-center gap-3 px-4 py-2.5 rounded-lg text-xs font-mono font-medium transition-all ${
                activeTab === "copilot"
                  ? "bg-brandCyan/10 text-brandCyan border-l-2 border-brandCyan"
                  : "text-slate-400 hover:text-white hover:bg-white/5"
              }`}
            >
              <MessageSquare className="w-4 h-4" />
              <span>AI Copilot Chat</span>
            </button>

            <button
              onClick={() => setActiveTab("connectors")}
              className={`w-full flex items-center gap-3 px-4 py-2.5 rounded-lg text-xs font-mono font-medium transition-all ${
                activeTab === "connectors"
                  ? "bg-brandCyan/10 text-brandCyan border-l-2 border-brandCyan"
                  : "text-slate-400 hover:text-white hover:bg-white/5"
              }`}
            >
              <Database className="w-4 h-4" />
              <span>Ingestion Feeds</span>
            </button>
          </nav>
        </div>

        {/* User Card & Logout */}
        <div className="p-4 border-t border-white/5 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <img src={user?.avatar || "https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=100"} alt="User profile" className="w-8 h-8 rounded-full border border-white/10" />
            <div className="overflow-hidden w-32">
              <div className="text-xs font-semibold text-slate-200 truncate">{user?.name}</div>
              <div className="text-[10px] text-brandPurple font-mono truncate">{user?.role}</div>
            </div>
          </div>
          <button
            onClick={handleLogout}
            className="text-slate-400 hover:text-brandRed p-1 rounded transition-colors"
            title="Disconnect Console"
          >
            <LogOut className="w-4 h-4" />
          </button>
        </div>
      </aside>

      {/* Main Content Area */}
      <main className={`flex-1 flex flex-col relative z-10 ${
        ["copilot", "graph", "healing"].includes(activeTab) ? "overflow-hidden" : "overflow-y-auto"
      }`}>
        {/* Top Header Controls bar */}
        <header className="h-16 border-b border-white/5 bg-[#0A0D16]/80 flex items-center justify-between px-8 backdrop-blur-md sticky top-0 z-30">
          <div>
            <h2 className="text-md font-bold font-mono tracking-wide text-white uppercase">
              {activeTab === "command" && "Executive Command Center"}
              {activeTab === "dashboard" && "Operational Health Dashboard"}
              {activeTab === "healing" && "Autonomous PR Center"}
              {activeTab === "graph" && "Knowledge Graph Engine"}
              {activeTab === "copilot" && "AI Assistant Copilot"}
              {activeTab === "connectors" && "API Connectors Manager"}
            </h2>
          </div>

          {/* Aggregate status indicators */}
          <div className="flex items-center gap-4">
            <div className="flex items-center gap-2 bg-white/5 border border-white/5 rounded-full px-3 py-1 text-xxs font-mono">
              <span className="w-2 h-2 rounded-full bg-brandCyan animate-ping" />
              <span className="text-slate-400">ORGANIZATION HEALTH:</span>
              <span className="text-brandCyan font-bold">{summary?.health_score}%</span>
            </div>

            {summary?.active_alerts > 0 && (
              <div className="flex items-center gap-2 bg-brandRed/10 border border-brandRed/20 rounded-full px-3 py-1 text-xxs font-mono text-brandRed">
                <AlertTriangle className="w-3.5 h-3.5" />
                <span className="font-bold">{summary?.active_alerts} DRIFTS ACTIVE</span>
              </div>
            )}

            <button
              onClick={fetchData}
              className="bg-white/5 border border-white/5 p-1.5 rounded-lg text-slate-400 hover:text-white transition-colors"
              title="Manual Sync Feed"
            >
              <RefreshCw className="w-3.5 h-3.5" />
            </button>
          </div>
        </header>

        {/* Dashboard Tabs Rendering */}
        <div className={`p-8 flex-1 ${
          ["copilot", "graph", "healing"].includes(activeTab) ? "flex flex-col overflow-hidden" : ""
        }`}>
          {/* ==========================================
              TAB 1: COMMAND CENTER
             ========================================== */}
          {activeTab === "command" && (
            <div className="space-y-8">
              {/* Metric Aggregates */}
              <div className="grid grid-cols-4 gap-6">
                <div className="glass-panel p-6 rounded-xl border relative overflow-hidden group">
                  <div className="absolute right-4 top-4 bg-brandCyan/10 p-2 rounded-lg border border-brandCyan/20">
                    <TrendingUp className="w-5 h-5 text-brandCyan glow-cyan" />
                  </div>
                  <div className="text-slate-400 text-xs font-mono uppercase tracking-wider">Company Health</div>
                  <div className="text-3xl font-bold text-white mt-2 glow-cyan">{summary?.health_score}%</div>
                  <div className="text-[10px] text-brandCyan mt-1 font-mono">Based on task SLA and code quality</div>
                </div>

                <div className="glass-panel p-6 rounded-xl border relative overflow-hidden group">
                  <div className="absolute right-4 top-4 bg-brandPurple/10 p-2 rounded-lg border border-brandPurple/20">
                    <Users className="w-5 h-5 text-brandPurple glow-purple" />
                  </div>
                  <div className="text-slate-400 text-xs font-mono uppercase tracking-wider">Average Workload</div>
                  <div className="text-3xl font-bold text-white mt-2 glow-purple">{summary?.avg_workload_pct}%</div>
                  <div className="text-[10px] text-brandPurple mt-1 font-mono">Allocated capacity across staff</div>
                </div>

                <div className="glass-panel p-6 rounded-xl border relative overflow-hidden group">
                  <div className="absolute right-4 top-4 bg-brandAmber/10 p-2 rounded-lg border border-brandAmber/20">
                    <ShieldAlert className="w-5 h-5 text-brandAmber glow-amber" />
                  </div>
                  <div className="text-slate-400 text-xs font-mono uppercase tracking-wider">Active Alerts</div>
                  <div className="text-3xl font-bold text-white mt-2 glow-amber">{summary?.active_alerts}</div>
                  <div className="text-[10px] text-brandAmber mt-1 font-mono">System metric parameter drift</div>
                </div>

                <div className="glass-panel p-6 rounded-xl border relative overflow-hidden group">
                  <div className="absolute right-4 top-4 bg-emerald-500/10 p-2 rounded-lg border border-emerald-500/20">
                    <GitMerge className="w-5 h-5 text-emerald-500" />
                  </div>
                  <div className="text-slate-400 text-xs font-mono uppercase tracking-wider">Remediated PRs</div>
                  <div className="text-3xl font-bold text-white mt-2 glow-cyan">{summary?.tasks_completed}</div>
                  <div className="text-[10px] text-emerald-500 mt-1 font-mono">Autonomous fixes applied</div>
                </div>
              </div>

              {/* Charts & Load matrix */}
              <div className="grid grid-cols-3 gap-8">
                {/* Revenue Impact & Cost analysis */}
                <div className="glass-panel p-6 rounded-xl col-span-2">
                  <h3 className="text-xs font-mono uppercase tracking-wider text-slate-300 mb-6 flex items-center gap-2">
                    <DollarSign className="w-4 h-4 text-brandCyan" />
                    <span>Projected Revenue Impact & Devops Burnout</span>
                  </h3>
                  <div className="h-64">
                    <ResponsiveContainer width="100%" height="100%">
                      <AreaChart
                        data={[
                          { name: "Week 1", DeliveryLoss: 5000, SavedBySelfHealing: 4000, WorkloadIdx: 60 },
                          { name: "Week 2", DeliveryLoss: 9000, SavedBySelfHealing: 8000, WorkloadIdx: 72 },
                          { name: "Week 3", DeliveryLoss: 18000, SavedBySelfHealing: 12000, WorkloadIdx: 85 },
                          { name: "Week 4", DeliveryLoss: 29000, SavedBySelfHealing: 19000, WorkloadIdx: 110 }
                        ]}
                      >
                        <defs>
                          <linearGradient id="colorLoss" x1="0" y1="0" x2="0" y2="1">
                            <stop offset="5%" stopColor="#EF4444" stopOpacity={0.2}/>
                            <stop offset="95%" stopColor="#EF4444" stopOpacity={0}/>
                          </linearGradient>
                          <linearGradient id="colorSaved" x1="0" y1="0" x2="0" y2="1">
                            <stop offset="5%" stopColor="#06B6D4" stopOpacity={0.2}/>
                            <stop offset="95%" stopColor="#06B6D4" stopOpacity={0}/>
                          </linearGradient>
                        </defs>
                        <XAxis dataKey="name" stroke="rgba(255,255,255,0.3)" fontSize={10} />
                        <YAxis stroke="rgba(255,255,255,0.3)" fontSize={10} />
                        <Tooltip contentStyle={{ backgroundColor: "#0F1322", borderColor: "rgba(255,255,255,0.1)" }} />
                        <Area type="monotone" dataKey="DeliveryLoss" stroke="#EF4444" strokeWidth={2} fillOpacity={1} fill="url(#colorLoss)" name="Slippage Cost ($)" />
                        <Area type="monotone" dataKey="SavedBySelfHealing" stroke="#06B6D4" strokeWidth={2} fillOpacity={1} fill="url(#colorSaved)" name="Autonomous Savings ($)" />
                      </AreaChart>
                    </ResponsiveContainer>
                  </div>
                </div>

                {/* Strategic recommendations */}
                <div className="glass-panel p-6 rounded-xl flex flex-col justify-between">
                  <div>
                    <h3 className="text-xs font-mono uppercase tracking-wider text-slate-300 mb-6 flex items-center gap-2">
                      <Cpu className="w-4 h-4 text-brandPurple" />
                      <span>Cortex OS CEO Advisor</span>
                    </h3>
                    <div className="space-y-4">
                      {summary?.recommendations.map((rec: any, idx: number) => (
                        <div key={idx} className="bg-white/5 border border-white/5 rounded-lg p-3">
                          <div className="flex items-center gap-2 mb-1">
                            {rec.type === "Critical" && <span className="bg-brandRed text-black font-extrabold text-[8px] px-1.5 py-0.5 rounded font-mono uppercase">Critical</span>}
                            {rec.type === "AI_Action" && <span className="bg-brandPurple text-white font-extrabold text-[8px] px-1.5 py-0.5 rounded font-mono uppercase">Auto Action</span>}
                            {rec.type === "Staffing" && <span className="bg-brandAmber text-black font-extrabold text-[8px] px-1.5 py-0.5 rounded font-mono uppercase">Staffing</span>}
                            {rec.type === "Info" && <span className="bg-slate-700 text-white font-extrabold text-[8px] px-1.5 py-0.5 rounded font-mono uppercase">Info</span>}
                            <span className="text-slate-400 text-xxs font-mono">RECOMMENDED NOW</span>
                          </div>
                          <p className="text-slate-200 text-xs">{rec.message}</p>
                        </div>
                      ))}
                    </div>
                  </div>
                  
                  <button 
                    onClick={() => setActiveTab("copilot")} 
                    className="w-full bg-brandPurple/10 border border-brandPurple/20 text-brandPurple hover:bg-brandPurple hover:text-white transition-all text-xs font-mono py-2 rounded-lg flex items-center justify-center gap-2 mt-4"
                  >
                    <MessageSquare className="w-3.5 h-3.5" />
                    <span>Interview Cortex AI</span>
                  </button>
                </div>
              </div>

              {/* Department load matrix & activity feed */}
              <div className="grid grid-cols-3 gap-8">
                {/* Heatmap load matrix */}
                <div className="glass-panel p-6 rounded-xl col-span-2">
                  <h3 className="text-xs font-mono uppercase tracking-wider text-slate-300 mb-6 flex items-center gap-2">
                    <Users className="w-4 h-4 text-brandPurple" />
                    <span>Operational Team Capacity Matrix</span>
                  </h3>
                  <div className="grid grid-cols-4 gap-4">
                    {heatmap.map((emp) => {
                      const loadColor = emp.workload_pct > 100 
                        ? "border-red-500/50 bg-red-950/20 text-red-400"
                        : emp.workload_pct >= 80
                          ? "border-amber-500/50 bg-amber-950/20 text-amber-400"
                          : "border-emerald-500/50 bg-emerald-950/20 text-emerald-400";
                      
                      return (
                        <div key={emp.id} className={`border rounded-lg p-4 flex flex-col justify-between ${loadColor}`}>
                          <div>
                            <div className="text-xs font-bold truncate text-slate-100">{emp.name}</div>
                            <div className="text-[10px] text-slate-400 truncate">{emp.role}</div>
                          </div>
                          <div className="mt-4">
                            <div className="flex justify-between items-baseline mb-1">
                              <span className="text-[9px] uppercase font-mono">Workload:</span>
                              <span className="text-xs font-extrabold">{emp.workload_pct}%</span>
                            </div>
                            <div className="w-full bg-black/40 rounded-full h-1">
                              <div 
                                className={`h-1 rounded-full ${
                                  emp.workload_pct > 100 ? "bg-brandRed" : emp.workload_pct >= 80 ? "bg-brandAmber" : "bg-emerald-400"
                                }`} 
                                style={{ width: `${Math.min(emp.workload_pct, 100)}%` }} 
                              />
                            </div>
                          </div>
                          <div className="flex justify-between items-center text-[9px] font-mono mt-3 text-slate-400 border-t border-white/5 pt-2">
                            <span>Productivity:</span>
                            <span className="font-bold text-slate-200">{emp.productivity_score}</span>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>

                {/* Live Activity Feed */}
                <div className="glass-panel p-6 rounded-xl">
                  <h3 className="text-xs font-mono uppercase tracking-wider text-slate-300 mb-6 flex items-center gap-2">
                    <Activity className="w-4 h-4 text-brandCyan" />
                    <span>Centralized Activity Feed</span>
                  </h3>
                  <div className="space-y-4 max-h-[300px] overflow-y-auto pr-2">
                    {activity.map((act, idx) => (
                      <div key={idx} className="flex gap-3 border-l border-white/10 pl-4 relative">
                        <div className="absolute -left-1.5 top-1 bg-[#080B11] border border-white/20 p-0.5 rounded-full">
                          {act.type === "Commit" && <GitMerge className="w-2.5 h-2.5 text-brandAmber" />}
                          {act.type === "DriftAlert" && <AlertTriangle className="w-2.5 h-2.5 text-brandRed" />}
                          {act.type === "Meeting" && <Calendar className="w-2.5 h-2.5 text-brandCyan" />}
                        </div>
                        <div className="space-y-1">
                          <div className="flex justify-between text-xxs font-mono text-slate-400">
                            <span>{act.user}</span>
                            <span>{act.time.split("T")[1]?.slice(0, 5) || act.time}</span>
                          </div>
                          <p className="text-xs font-semibold text-slate-200 leading-tight">{act.title}</p>
                          <p className="text-[10px] text-slate-400 leading-normal">{act.description}</p>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* ==========================================
              TAB 2: HEALTH DASHBOARD
             ========================================== */}
          {activeTab === "dashboard" && (
            <div className="space-y-8">
              {/* Project Status Grids */}
              <div>
                <h3 className="text-sm font-mono uppercase tracking-wider text-slate-300 mb-4">Active Core Projects</h3>
                <div className="grid grid-cols-3 gap-6">
                  {summary?.projects.map((p: any) => {
                    const healthColor = p.health_score >= 85
                      ? "text-emerald-400 border-emerald-500/20 bg-emerald-950/5"
                      : p.health_score >= 60
                        ? "text-brandAmber border-brandAmber/20 bg-brandAmber/5"
                        : "text-brandRed border-brandRed/20 bg-brandRed/5";
                    
                    return (
                      <div key={p.id} className={`glass-panel p-6 rounded-xl border flex flex-col justify-between ${healthColor}`}>
                        <div>
                          <div className="flex justify-between items-start mb-2">
                            <span className="text-xs font-mono uppercase font-bold px-2 py-0.5 rounded bg-black/40">
                              {p.status}
                            </span>
                            <div className="text-right">
                              <div className="text-xxs text-slate-400 font-mono">HEALTH</div>
                              <div className="text-lg font-bold font-mono">{p.health_score}</div>
                            </div>
                          </div>
                          <h4 className="text-md font-bold text-white mt-4">{p.name}</h4>
                          <p className="text-xs text-slate-400 mt-2 font-mono flex items-center gap-1.5">
                            <Calendar className="w-3.5 h-3.5" />
                            <span>Due Date: {p.due_date}</span>
                          </p>
                        </div>

                        <div className="mt-6 border-t border-white/5 pt-4">
                          <div className="flex justify-between text-xxs font-mono text-slate-400 mb-1">
                            <span>Cost Allocation:</span>
                            <span>${p.cost.toLocaleString()} / ${p.budget.toLocaleString()}</span>
                          </div>
                          <div className="w-full bg-black/40 rounded-full h-1.5">
                            <div 
                              className="h-1.5 rounded-full bg-brandCyan" 
                              style={{ width: `${Math.min((p.cost / p.budget) * 100, 100)}%` }} 
                            />
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Tasks and Active Alerts side-by-side */}
              <div className="grid grid-cols-2 gap-8">
                {/* Active Alerts Table */}
                <div className="glass-panel p-6 rounded-xl">
                  <h3 className="text-xs font-mono uppercase tracking-wider text-slate-300 mb-4 flex items-center gap-2">
                    <ShieldAlert className="w-4 h-4 text-brandRed" />
                    <span>Active System Alerts & Parameter Drift</span>
                  </h3>
                  <div className="space-y-3">
                    {summary?.alerts.map((a: any) => (
                      <div key={a.id} className="bg-white/5 border border-white/5 rounded-lg p-3 flex gap-3 items-start">
                        <div className="bg-brandRed/10 p-1.5 rounded border border-brandRed/20 shrink-0">
                          <AlertTriangle className="w-4 h-4 text-brandRed glow-red" />
                        </div>
                        <div className="flex-1 min-w-0">
                          <div className="flex justify-between items-baseline mb-1">
                            <span className="text-[9px] font-mono font-extrabold uppercase bg-brandRed/20 text-brandRed px-1 py-0.5 rounded">
                              {a.type}
                            </span>
                            <span className="text-[9px] text-slate-500 font-mono">ID #{a.id}</span>
                          </div>
                          <p className="text-xs text-slate-200">{a.message}</p>
                        </div>
                      </div>
                    ))}
                    {summary?.alerts.length === 0 && (
                      <div className="text-center py-6 text-slate-500 font-mono text-xs">
                        No active drift parameters detected.
                      </div>
                    )}
                  </div>
                </div>

                {/* Active Incidents & Technical Bugs */}
                <div className="glass-panel p-6 rounded-xl">
                  <h3 className="text-xs font-mono uppercase tracking-wider text-slate-300 mb-4 flex items-center gap-2">
                    <Cpu className="w-4 h-4 text-brandPurple" />
                    <span>Incidents & GitHub Issue Log</span>
                  </h3>
                  <div className="space-y-3">
                    <div className="bg-white/5 border border-white/5 rounded-lg p-3 flex items-start justify-between">
                      <div>
                        <div className="flex items-center gap-2 mb-1">
                          <span className="bg-brandRed/20 text-brandRed text-[8px] font-mono font-bold px-1.5 rounded">CRITICAL</span>
                          <span className="text-slate-400 text-xxs font-mono">INCIDENT #1</span>
                        </div>
                        <h5 className="text-xs font-bold text-slate-200">Memory Leak in background queue worker</h5>
                        <p className="text-slate-400 text-xxs font-mono mt-1">Assigned: Fiona Gallagher | Root: Commit a8f9c1b</p>
                      </div>
                      <span className="text-[10px] text-brandAmber font-mono animate-pulse uppercase">Fix generated</span>
                    </div>

                    <div className="bg-white/5 border border-white/5 rounded-lg p-3 flex items-start justify-between">
                      <div>
                        <div className="flex items-center gap-2 mb-1">
                          <span className="bg-brandAmber/20 text-brandAmber text-[8px] font-mono font-bold px-1.5 rounded">HIGH</span>
                          <span className="text-slate-400 text-xxs font-mono">INCIDENT #2</span>
                        </div>
                        <h5 className="text-xs font-bold text-slate-200">Salesforce CRM API Connector returning 400</h5>
                        <p className="text-slate-400 text-xxs font-mono mt-1">Assigned: Fiona Gallagher | Parameter schema changes</p>
                      </div>
                      <span className="text-[10px] text-slate-500 font-mono uppercase">Investigating</span>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* ==========================================
              TAB 3: SELF-HEALING PRs
             ========================================== */}
          {activeTab === "healing" && (
            <div className="grid grid-cols-3 gap-8 flex-1 min-h-0">
              {/* Sidebar List of Actions */}
              <div className="space-y-6 overflow-y-auto pr-1 flex flex-col">
                <div className="glass-panel p-6 rounded-xl flex-1 flex flex-col min-h-0">
                  <h3 className="text-xs font-mono uppercase tracking-wider text-slate-300 mb-4 flex items-center gap-2 shrink-0">
                    <GitPullRequest className="w-4 h-4 text-brandCyan" />
                    <span>Autonomous Code Remediation</span>
                  </h3>
                  
                  <div className="space-y-3 overflow-y-auto flex-1 pr-1">
                    {prs.map((pr) => (
                      <button
                        key={pr.id}
                        onClick={() => setSelectedPr(pr)}
                        className={`w-full text-left p-3 rounded-lg border transition-all ${
                          selectedPr?.id === pr.id
                            ? "bg-brandCyan/10 border-brandCyan"
                            : "bg-white/5 border-white/5 hover:bg-white/10"
                        }`}
                      >
                        <div className="flex justify-between items-baseline mb-1">
                          <span className="text-[9px] font-mono uppercase tracking-wider bg-brandCyan/20 text-brandCyan px-1.5 py-0.5 rounded">
                            PR #{pr.pr_number}
                          </span>
                          <span className={`text-[9px] font-mono uppercase ${
                            pr.status === "Merged" ? "text-emerald-400" : pr.status === "Rejected" ? "text-brandRed" : "text-brandAmber animate-pulse"
                          }`}>
                            {pr.status}
                          </span>
                        </div>
                        <h4 className="text-xs font-bold text-slate-200 truncate">{pr.title}</h4>
                        <div className="text-[9px] text-slate-500 font-mono mt-2 truncate">File: {pr.file_path}</div>
                      </button>
                    ))}
                    {prs.length === 0 && (
                      <div className="text-center py-6 text-slate-500 font-mono text-xs">
                        No code hotfixes active.
                      </div>
                    )}
                  </div>
                </div>

                {/* Simulated Webhook Spikes trigger panel */}
                <div className="glass-panel p-6 rounded-xl shrink-0">
                  <h3 className="text-xs font-mono uppercase tracking-wider text-slate-300 mb-4 flex items-center gap-2">
                    <Play className="w-4 h-4 text-brandPurple" />
                    <span>Drift Simulation Console</span>
                  </h3>
                  <p className="text-slate-400 text-xxs font-mono mb-4 leading-normal">
                    Manually inject production anomalies to evaluate Cortex's self-healing agent RAG patch generator.
                  </p>
                  
                  <div className="space-y-2">
                    <button
                      onClick={() => triggerDriftSimulation("background-worker", "memory")}
                      disabled={simulating}
                      className="w-full bg-white/5 hover:bg-white/10 border border-white/5 rounded-lg py-2 px-3 text-left flex items-center justify-between text-xs font-mono"
                    >
                      <div className="flex items-center gap-2">
                        <span className="w-1.5 h-1.5 rounded-full bg-brandRed" />
                        <span>Worker Memory Leak (OOM)</span>
                      </div>
                      <ArrowRight className="w-3.5 h-3.5 text-slate-500" />
                    </button>

                    <button
                      onClick={() => triggerDriftSimulation("gateway", "cpu")}
                      disabled={simulating}
                      className="w-full bg-white/5 hover:bg-white/10 border border-white/5 rounded-lg py-2 px-3 text-left flex items-center justify-between text-xs font-mono"
                    >
                      <div className="flex items-center gap-2">
                        <span className="w-1.5 h-1.5 rounded-full bg-brandAmber" />
                        <span>Gateway CPU Spike (DOS)</span>
                      </div>
                      <ArrowRight className="w-3.5 h-3.5 text-slate-500" />
                    </button>
                  </div>
                </div>
              </div>

              {/* Git Diff Side-by-side Panel */}
              <div className="col-span-2 h-full flex flex-col min-h-0">
                {selectedPr ? (
                  <div className="glass-panel rounded-xl overflow-hidden flex flex-col h-full border border-white/5 min-h-0">
                    {/* Header */}
                    <div className="bg-[#0D121F]/80 p-6 border-b border-white/5 flex justify-between items-start">
                      <div>
                        <div className="flex items-center gap-2">
                          <h3 className="text-md font-bold text-white font-mono">{selectedPr.title}</h3>
                          <a href={selectedPr.pr_url} target="_blank" rel="noreferrer" className="text-brandCyan text-xs hover:underline flex items-center gap-1 font-mono">
                            <span>#{selectedPr.pr_number}</span>
                          </a>
                        </div>
                        <p className="text-slate-400 text-xs mt-2">{selectedPr.description}</p>
                        <div className="text-[10px] text-slate-500 font-mono mt-3">Target File: <span className="text-slate-300 font-semibold">{selectedPr.file_path}</span></div>
                      </div>

                      {selectedPr.status === "Pending_Review" && (
                        <div className="flex gap-2">
                          <button
                            onClick={() => handlePRDecision(selectedPr.id, false)}
                            className="bg-white/5 border border-white/5 hover:bg-brandRed/10 hover:border-brandRed/30 hover:text-brandRed text-xs font-mono font-medium px-3 py-1.5 rounded-lg transition-all"
                          >
                            Reject Patch
                          </button>
                          <button
                            onClick={() => handlePRDecision(selectedPr.id, true)}
                            className="bg-brandCyan text-slate-900 hover:bg-cyan-400 text-xs font-mono font-bold px-3 py-1.5 rounded-lg shadow-[0_0_15px_rgba(6,182,212,0.3)] transition-all flex items-center gap-1"
                          >
                            <Check className="w-3.5 h-3.5" />
                            <span>Approve & Merge</span>
                          </button>
                        </div>
                      )}
                    </div>

                    {/* Diff viewer */}
                    <div className="p-6 bg-[#090C15] overflow-y-auto font-mono text-[11px] leading-relaxed text-slate-300 flex-1 min-h-0">
                      {selectedPr.patch_diff ? (
                        selectedPr.patch_diff.split("\n").map((line: string, lineIdx: number) => {
                          let bgColor = "text-slate-500";
                          if (line.startsWith("+") && !line.startsWith("+++")) bgColor = "bg-emerald-950/40 text-emerald-400 border-l-2 border-emerald-500 px-2";
                          else if (line.startsWith("-") && !line.startsWith("---")) bgColor = "bg-rose-950/40 text-rose-400 border-l-2 border-rose-500 px-2";
                          else if (line.startsWith("@@")) bgColor = "text-brandPurple bg-brandPurple/5 py-0.5 px-2";
                          else if (line.startsWith("diff") || line.startsWith("index")) bgColor = "text-slate-400 font-semibold bg-white/5 px-2";
                          
                          return (
                            <div key={lineIdx} className={`${bgColor} whitespace-pre`}>
                              {line || " "}
                            </div>
                          );
                        })
                      ) : (
                        <span className="text-slate-500">No patch details available.</span>
                      )}
                    </div>
                  </div>
                ) : (
                  <div className="glass-panel rounded-xl p-8 text-center flex flex-col items-center justify-center h-full text-slate-500 font-mono text-xs">
                    Select a pull request from the sidebar list to inspect the AI git patch.
                  </div>
                )}
              </div>
            </div>
          )}

          {/* ==========================================
              TAB 4: KNOWLEDGE GRAPH
             ========================================== */}
          {activeTab === "graph" && (
            <div className="grid grid-cols-4 gap-8 flex-1 min-h-0">
              {/* Visual SVG Panel */}
              <div className="glass-panel rounded-xl overflow-hidden col-span-3 border border-white/5 flex flex-col h-full min-h-0">
                <div className="bg-[#0D121F]/80 p-4 border-b border-white/5 flex justify-between items-center shrink-0">
                  <div className="flex items-center gap-2">
                    <Network className="w-4 h-4 text-brandCyan" />
                    <span className="font-mono text-xs font-bold text-slate-200">Interactive Entity Relationship Canvas</span>
                  </div>
                  <span className="text-[10px] text-slate-500 font-mono uppercase">Click nodes to query structural links</span>
                </div>
                <div className="flex-1 bg-[#070A11] relative overflow-hidden">
                  {renderGraphNodes()}
                </div>
              </div>

              {/* Node Metadata Traversal Panel */}
              <div className="space-y-6 flex flex-col h-full min-h-0">
                <div className="glass-panel p-6 rounded-xl border border-white/5 flex flex-col justify-between h-full min-h-0 overflow-y-auto">
                  {selectedGraphNode ? (
                    <div>
                      <div className="flex items-center gap-2 mb-4 border-b border-white/5 pb-4">
                        <span 
                          className="w-3 h-3 rounded-full" 
                          style={{
                            backgroundColor: 
                              selectedGraphNode.type === "Project" ? "#06B6D4" :
                              selectedGraphNode.type === "Employee" ? "#8B5CF6" :
                              selectedGraphNode.type === "Task" ? "#EC4899" :
                              selectedGraphNode.type === "Incident" ? "#EF4444" : "#fffff"
                          }}
                        />
                        <h4 className="font-mono text-xs font-bold text-white">{selectedGraphNode.type} Details</h4>
                      </div>
                      
                      <div className="space-y-4">
                        <div>
                          <div className="text-xxs text-slate-500 font-mono uppercase">Title / Name</div>
                          <div className="text-sm font-bold text-slate-100 mt-1">{selectedGraphNode.label}</div>
                        </div>

                        {selectedGraphNode.details && Object.entries(selectedGraphNode.details).map(([key, val]: any) => (
                          <div key={key}>
                            <div className="text-xxs text-slate-500 font-mono uppercase">{key.replace("_", " ")}</div>
                            <div className="text-xs text-slate-200 font-mono mt-0.5">{val}</div>
                          </div>
                        ))}

                        {selectedGraphNode.type === "Project" && (
                          <div className="mt-6 border-t border-white/5 pt-4">
                            <button
                              onClick={async () => {
                                try {
                                  const blockers = await api.getProjectBlockers(selectedGraphNode.id.split("_")[1]);
                                  setChatMessages(prev => [
                                    ...prev,
                                    { role: "user", content: `Explain Project Blockers for ID ${selectedGraphNode.id}` },
                                    { role: "assistant", content: `### Blockers for ${blockers.project_name} (${blockers.status})\n` +
                                      blockers.blockers.map((b: any) => `- Task: **${b.task_title}** assigned to **${b.assignee}** [${b.priority}]\n` +
                                      b.meetings.map((m: any) => `  - Discussed in Meeting: **${m.title}** (${m.date.split("T")[0]})\n`).join("")
                                      ).join("")
                                    }
                                  ]);
                                  setActiveTab("copilot");
                                } catch (err) {
                                  alert(err);
                                }
                              }}
                              className="w-full bg-brandCyan/10 border border-brandCyan/20 text-brandCyan text-xs font-mono py-2 rounded-lg hover:bg-brandCyan hover:text-black transition-all flex items-center justify-center gap-1"
                            >
                              <span>Trace Delay Causes</span>
                              <CornerDownRight className="w-3 h-3" />
                            </button>
                          </div>
                        )}

                        {selectedGraphNode.type === "Incident" && (
                          <div className="mt-6 border-t border-white/5 pt-4">
                            <button
                              onClick={async () => {
                                try {
                                  const origin = await api.getIncidentOrigin(selectedGraphNode.id.split("_")[1]);
                                  setChatMessages(prev => [
                                    ...prev,
                                    { role: "user", content: `Analyze Root Cause for Incident ${selectedGraphNode.label}` },
                                    { role: "assistant", content: `### Incident Origin Trace: ${origin.incident_title}\n\n` +
                                      `**Root Cause**: ${origin.root_cause_explanation}\n\n` +
                                      `**Commit culprit**: Commit **${origin.culprit_commit?.hash}** ("${origin.culprit_commit?.message}") authored by **${origin.culprit_commit?.author}**.\n\n` +
                                      `**Decision Decision Link**: Discussed in **${origin.contributing_decision_meeting?.title || "None"}**.\n`
                                    }
                                  ]);
                                  setActiveTab("copilot");
                                } catch (err) {
                                  alert(err);
                                }
                              }}
                              className="w-full bg-brandPurple/10 border border-brandPurple/20 text-brandPurple text-xs font-mono py-2 rounded-lg hover:bg-brandPurple hover:text-white transition-all flex items-center justify-center gap-1"
                            >
                              <span>Trace Root Cause</span>
                              <CornerDownRight className="w-3 h-3" />
                            </button>
                          </div>
                        )}
                      </div>
                    </div>
                  ) : (
                    <div className="text-center text-slate-500 font-mono text-xs my-auto">
                      Click any circle node on the canvas to inspect its relationships.
                    </div>
                  )}
                  
                  {selectedGraphNode && (
                    <button
                      onClick={() => setSelectedGraphNode(null)}
                      className="w-full border border-white/10 hover:bg-white/5 text-slate-400 text-xs font-mono py-2 rounded-lg transition-colors mt-auto"
                    >
                      Deselect Node
                    </button>
                  )}
                </div>
              </div>
            </div>
          )}

          {/* ==========================================
              TAB 5: AI COPILOT CHAT
             ========================================== */}
          {activeTab === "copilot" && (
            <div className="glass-panel rounded-xl border border-white/5 flex flex-col flex-1 min-h-0">
              {/* Chat Header */}
              <div className="bg-[#0D121F]/80 p-4 border-b border-white/5 flex items-center justify-between shrink-0">
                <div className="flex items-center gap-3">
                  <MessageSquare className="w-5 h-5 text-brandPurple glow-purple" />
                  <div>
                    <h4 className="font-mono text-xs font-bold text-slate-200">Cortex Brain RAG Copilot</h4>
                    <p className="text-[10px] text-slate-500 font-mono">Powered by Graph Engine & Semantic Vector Store fallback</p>
                  </div>
                </div>
                {/* Scroll controls */}
                <div className="flex gap-1.5">
                  <button
                    onClick={scrollToTop}
                    className="bg-white/5 hover:bg-white/10 text-slate-400 hover:text-white border border-white/5 rounded-lg px-2.5 py-1.5 text-[10px] font-mono transition-colors flex items-center gap-1 cursor-pointer"
                    title="Scroll to first message"
                  >
                    <ArrowUp className="w-3 h-3" />
                    <span>Top</span>
                  </button>
                  <button
                    onClick={scrollToBottom}
                    className="bg-white/5 hover:bg-white/10 text-slate-400 hover:text-white border border-white/5 rounded-lg px-2.5 py-1.5 text-[10px] font-mono transition-colors flex items-center gap-1 cursor-pointer"
                    title="Scroll to latest message"
                  >
                    <ArrowDown className="w-3 h-3" />
                    <span>Bottom</span>
                  </button>
                </div>
              </div>

              {/* Chat message list */}
              <div className="relative flex-1 min-h-0">
                <div
                  ref={chatContainerRef}
                  onScroll={handleChatScroll}
                  className="absolute inset-0 p-6 overflow-y-auto space-y-4 scroll-smooth"
                  style={{ overscrollBehavior: "contain" }}
                >
                  {chatMessages.map((msg, idx) => (
                    <div key={idx} className={`flex gap-3 ${msg.role === "user" ? "justify-end" : "justify-start"}`}>
                      <div className={`max-w-xl rounded-xl p-4 text-xs font-mono leading-relaxed ${
                        msg.role === "user"
                          ? "bg-brandCyan/10 border border-brandCyan/20 text-brandCyan rounded-tr-none"
                          : "bg-white/5 border border-white/5 text-slate-200 rounded-tl-none"
                      }`}>
                        {msg.thought && (
                          <div className="text-[9px] text-brandPurple font-semibold border-b border-white/5 pb-2 mb-2 uppercase tracking-wide">
                            🧠 {msg.thought}
                          </div>
                        )}
                        <div className="whitespace-pre-line">{msg.content}</div>
                      </div>
                    </div>
                  ))}
                  {chatLoading && (
                    <div className="flex gap-3 justify-start">
                      <div className="bg-white/5 border border-white/5 rounded-xl p-4 text-xs font-mono text-slate-400 rounded-tl-none flex items-center gap-2">
                        <RefreshCw className="w-3.5 h-3.5 animate-spin text-brandPurple" />
                        <span>Traversing Knowledge Graph...</span>
                      </div>
                    </div>
                  )}
                  <div ref={chatEndRef} />
                </div>

                {/* Floating scroll-to-bottom indicator */}
                {showScrollButton && (
                  <button
                    onClick={scrollToBottom}
                    className="absolute bottom-4 right-6 bg-brandPurple/90 hover:bg-brandPurple text-white rounded-full p-2.5 shadow-[0_0_20px_rgba(139,92,246,0.4)] hover:shadow-[0_0_30px_rgba(139,92,246,0.6)] transition-all z-10 animate-bounce cursor-pointer"
                    title="Scroll to latest message"
                  >
                    <ChevronDown className="w-4 h-4" />
                  </button>
                )}
              </div>

              {/* Presets and Chat input */}
              <div className="p-4 border-t border-white/5 bg-[#070A11]/60 shrink-0">
                {/* Presets buttons */}
                <div className="flex gap-2 mb-3 overflow-x-auto pb-1">
                  <button
                    onClick={() => setQueryInput("What is blocking Project Alpha?")}
                    className="bg-white/5 hover:bg-white/10 text-slate-400 hover:text-white border border-white/5 rounded-full px-3 py-1 text-[10px] font-mono shrink-0 transition-colors"
                  >
                    What is blocking Project Alpha?
                  </button>
                  <button
                    onClick={() => setQueryInput("Which teams are overloaded?")}
                    className="bg-white/5 hover:bg-white/10 text-slate-400 hover:text-white border border-white/5 rounded-full px-3 py-1 text-[10px] font-mono shrink-0 transition-colors"
                  >
                    Which teams are overloaded?
                  </button>
                  <button
                    onClick={() => setQueryInput("What are today's risks?")}
                    className="bg-white/5 hover:bg-white/10 text-slate-400 hover:text-white border border-white/5 rounded-full px-3 py-1 text-[10px] font-mono shrink-0 transition-colors"
                  >
                    What are today's risks?
                  </button>
                </div>

                <form onSubmit={submitChat} className="flex gap-3">
                  <input
                    type="text"
                    value={queryInput}
                    onChange={(e) => setQueryInput(e.target.value)}
                    className="flex-1 bg-[#0E1321] border border-white/10 rounded-lg py-2 px-4 text-slate-200 text-xs focus:outline-none focus:border-brandPurple focus:ring-1 focus:ring-brandPurple font-mono"
                    placeholder="Ask Cortex about delays, decisions, or incidents..."
                  />
                  <button
                    type="submit"
                    className="bg-brandPurple hover:bg-purple-500 text-white font-bold font-mono text-xs px-4 rounded-lg flex items-center justify-center gap-1 shadow-[0_0_15px_rgba(139,92,246,0.2)] hover:shadow-[0_0_20px_rgba(139,92,246,0.4)]"
                  >
                    <span>Query</span>
                  </button>
                </form>
              </div>
            </div>
          )}

          {/* ==========================================
              TAB 6: API CONNECTORS
             ========================================== */}
          {activeTab === "connectors" && (
            <div className="space-y-6">
              <div className="bg-white/5 border border-white/5 rounded-xl p-6 flex items-center justify-between">
                <div>
                  <h3 className="text-md font-bold text-white">Centralized Ingestion Nodes</h3>
                  <p className="text-slate-400 text-xs mt-1">Connect all external directories, VCS, ticket boards, and customer CRMs to Cortex's central graph engine.</p>
                </div>
                <button
                  onClick={() => alert("Enterprise multi-tenant setup is locked in Demo Mode.")}
                  className="bg-brandCyan text-slate-900 font-bold font-mono text-xs px-4 py-2 rounded-lg"
                >
                  Configure Auth Webhook
                </button>
              </div>

              <div className="grid grid-cols-4 gap-6">
                {connectors.map((c) => {
                  const statusColors = c.status === "Connected" 
                    ? "text-emerald-400 bg-emerald-950/20 border-emerald-500/30"
                    : c.status === "Error"
                      ? "text-brandRed bg-red-950/20 border-brandRed/30"
                      : "text-slate-500 bg-white/5 border-white/5";

                  return (
                    <div key={c.id} className="glass-panel p-5 rounded-xl border border-white/5 flex flex-col justify-between h-40">
                      <div className="flex justify-between items-start">
                        <div>
                          <div className="text-xs font-bold text-white">{c.name}</div>
                          <div className="text-[10px] text-slate-500 font-mono mt-0.5">{c.type} Ingest</div>
                        </div>
                        <span className={`text-[9px] font-mono px-2 py-0.5 rounded-full border ${statusColors}`}>
                          {c.status}
                        </span>
                      </div>

                      <div className="mt-4 flex items-center justify-between text-[10px] font-mono text-slate-400">
                        <span>Last sync: {c.last_sync}</span>
                        <button
                          onClick={() => triggerSync(c.id)}
                          disabled={syncing === c.id}
                          className="text-brandCyan hover:underline flex items-center gap-1"
                        >
                          {syncing === c.id ? (
                            <RefreshCw className="w-3 h-3 animate-spin" />
                          ) : (
                            <>
                              <span>Sync</span>
                              <RefreshCw className="w-3 h-3" />
                            </>
                          )}
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      </main>
    </div>
  );
}
