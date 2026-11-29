import {
  Activity,
  ArrowDown,
  ArrowDownUp,
  ArrowRight,
  ArrowUp,
  Bell,
  CalendarDays,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Clock3,
  Command,
  FolderKanban,
  LayoutDashboard,
  ListFilter,
  LogOut,
  Menu,
  MoreHorizontal,
  Moon,
  Plus,
  Search,
  ShieldCheck,
  Sparkles,
  Sun,
  Users,
  X,
} from "lucide-react";
import axios from "axios";
import {
  type FormEvent,
  type ReactNode,
  useEffect,
  useMemo,
  useState,
} from "react";
import {
  Link,
  Navigate,
  NavLink,
  Outlet,
  Route,
  Routes,
  useLocation,
  useNavigate,
  useSearchParams,
} from "react-router-dom";
import { useAuth, type User, type UserRole } from "./auth";
import { api, useMocks } from "./lib/api";
import { initialTasks, people, type Task, type TaskStatus } from "./mockData";

function ProtectedRoute({ children, admin = false }: { children: ReactNode; admin?: boolean }) {
  const { user, isLoading } = useAuth();
  const location = useLocation();
  if (isLoading) return <div className="auth-loading">Restoring your secure session…</div>;
  if (!user) return <Navigate to="/login" state={{ from: location }} replace />;
  if (admin && user.role !== "admin") return <Navigate to="/dashboard" replace />;
  return children;
}

function isDueThisWeek(dueDate: string): boolean {
  const today = new Date();
  if (dueDate === "Today") return true;
  if (dueDate === "Yesterday" || dueDate === "No date") return false;
  const due = /^\d{4}-\d{2}-\d{2}$/.test(dueDate)
    ? new Date(`${dueDate}T12:00:00`)
    : new Date(`${dueDate} ${today.getFullYear()}`);
  if (Number.isNaN(due.getTime())) return false;
  const lastDay = new Date(today);
  lastDay.setDate(today.getDate() + 7);
  return due >= new Date(today.getFullYear(), today.getMonth(), today.getDate()) && due <= lastDay;
}

export default function App() {
  const [darkMode, setDarkMode] = useState(() => localStorage.getItem("taskflow-theme") === "dark");
  const { user } = useAuth();

  useEffect(() => {
    document.documentElement.classList.toggle("dark", darkMode);
    localStorage.setItem("taskflow-theme", darkMode ? "dark" : "light");
  }, [darkMode]);

  return (
    <div className="app-shell">
      <Routes>
        <Route path="/login" element={<AuthPage />} />
        <Route path="/signup" element={<AuthPage signup />} />
        <Route path="/forgot-password" element={<AccountActionPage mode="forgot" />} />
        <Route path="/reset-password" element={<AccountActionPage mode="reset" />} />
        <Route path="/accept-invite" element={<AccountActionPage mode="invite" />} />
        <Route element={<ProtectedRoute><Workspace darkMode={darkMode} onThemeToggle={() => setDarkMode((value) => !value)} /></ProtectedRoute>}>
          <Route index element={<Navigate to="/dashboard" replace />} />
          <Route path="dashboard" element={<DashboardPage />} />
          <Route path="tasks" element={<TasksPage />} />
          <Route path="team" element={<ProtectedRoute admin><TeamPage /></ProtectedRoute>} />
        </Route>
        <Route path="*" element={<Navigate to={user ? "/dashboard" : "/login"} replace />} />
      </Routes>
    </div>
  );
}

function Workspace({ darkMode, onThemeToggle }: { darkMode: boolean; onThemeToggle: () => void }) {
  const { user, logout } = useAuth();
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [logoutError, setLogoutError] = useState("");
  const [notice, setNotice] = useState("");
  const location = useLocation();
  const navigate = useNavigate();
  const currentPage = location.pathname.startsWith("/tasks") ? "My tasks" : location.pathname.startsWith("/team") ? "Team" : "Overview";

  useEffect(() => {
    function handleShortcut(event: KeyboardEvent) {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        navigate("/tasks");
        window.setTimeout(() => document.getElementById("task-search")?.focus(), 0);
      }
    }
    window.addEventListener("keydown", handleShortcut);
    return () => window.removeEventListener("keydown", handleShortcut);
  }, [navigate]);

  return (
    <div className="workspace">
      {mobileNavOpen && <button className="mobile-backdrop" aria-label="Close navigation" onClick={() => setMobileNavOpen(false)} />}
      <aside className={`sidebar ${mobileNavOpen ? "sidebar-open" : ""}`}>
        <div className="brand-row">
          <div className="brand-mark"><Check size={19} strokeWidth={3} /></div>
          <span className="brand-name">taskflow</span>
          <button className="icon-button sidebar-close" aria-label="Close navigation" onClick={() => setMobileNavOpen(false)}><X size={18} /></button>
        </div>
        <button className="workspace-picker">
          <span className="workspace-avatar">A</span>
          <span className="workspace-label"><strong>Acme, Inc.</strong><small>Workspace</small></span>
          <ChevronDown size={16} className="muted-icon" />
        </button>
        <div className="nav-section-label">WORKSPACE</div>
        <nav className="primary-nav">
          <NavLink to="/dashboard" onClick={() => setMobileNavOpen(false)} className={({ isActive }) => `nav-link ${isActive ? "active" : ""}`}><LayoutDashboard size={18} /><span>Overview</span></NavLink>
          <NavLink to="/tasks" onClick={() => setMobileNavOpen(false)} className={({ isActive }) => `nav-link ${isActive ? "active" : ""}`}><CheckCircle2 size={18} /><span>My tasks</span><span className="nav-count">8</span></NavLink>
          {user?.role === "admin" && <NavLink to="/team" onClick={() => setMobileNavOpen(false)} className={({ isActive }) => `nav-link ${isActive ? "active" : ""}`}><Users size={18} /><span>Team</span></NavLink>}
          <Link className={`nav-link ${location.pathname === "/tasks" && location.search.includes("project=") ? "active" : ""}`} to="/tasks"><FolderKanban size={18} /><span>Projects</span></Link>
        </nav>
        <div className="projects-heading"><span className="nav-section-label">YOUR PROJECTS</span></div>
        <div className="project-list">
          {["Website redesign", "Mobile app", "Marketing site", "Customer research"].map((project, index) => <Link to={`/tasks?project=${encodeURIComponent(project)}`} key={project}><span className={`project-dot dot-${["purple", "blue", "orange", "green"][index]}`} />{project}</Link>)}
        </div>
        <div className="sidebar-bottom">
          <div className="sidebar-promo">
            <div className="promo-icon"><Sparkles size={16} /></div>
            <strong>Make room for<br />great work.</strong>
            <p>Upgrade your workspace for unlimited projects.</p>
          </div>
          <div className="profile-row">
            <div className={`avatar avatar-${(user?.initials ?? "BJ").toLowerCase()}`}>{user?.initials ?? "BJ"}</div>
            <div className="profile-info"><strong>{user?.name ?? "Bibek Jha"}</strong><small>{user?.email ?? "aarav@taskflow.in"}</small></div>
            <button className="icon-button" aria-label="Log out" onClick={() => void logout().catch(() => setLogoutError("Could not sign out. Check your connection and try again."))}><LogOut size={16} /></button>
          </div>
        </div>
      </aside>
      <main className="main-panel">
        <header className="topbar">
          <button className="icon-button mobile-menu" aria-label="Open navigation" onClick={() => setMobileNavOpen(true)}><Menu size={20} /></button>
          <div className="breadcrumbs"><span>Workspace</span><ChevronRight size={14} /><strong>{currentPage}</strong></div>
          <div className="topbar-actions">
            <button className="search-trigger" onClick={() => { navigate("/tasks"); window.setTimeout(() => document.getElementById("task-search")?.focus(), 0); }}><Search size={16} /><span>Search</span><kbd><Command size={11} /> K</kbd></button>
            <button className="icon-button theme-toggle" aria-label={darkMode ? "Switch to light mode" : "Switch to dark mode"} onClick={onThemeToggle}>{darkMode ? <Sun size={18} /> : <Moon size={18} />}</button>
            <button className="icon-button notification-button" aria-label="Notifications" onClick={() => setNotice("You’re all caught up.")}><Bell size={18} /><i /></button>
            <div className={`avatar avatar-${(user?.initials ?? "BJ").toLowerCase()} top-avatar`}>{user?.initials ?? "BJ"}</div>
          </div>
        </header>
        <div className="page-content"><Outlet /></div>
      </main>
      {logoutError && <div className="toast" role="alert"><X size={16} />{logoutError}<button aria-label="Dismiss notification" onClick={() => setLogoutError("")}><X size={15} /></button></div>}
      {notice && <div className="toast" role="status"><Bell size={16} />{notice}<button aria-label="Dismiss notification" onClick={() => setNotice("")}><X size={15} /></button></div>}
    </div>
  );
}

function PageHeading({ eyebrow, title, description, action }: { eyebrow?: string; title: string; description: string; action?: ReactNode }) {
  return <div className="page-heading">
    <div>{eyebrow && <div className="eyebrow">{eyebrow}</div>}<h1>{title}</h1><p>{description}</p></div>
    {action && <div className="heading-action">{action}</div>}
  </div>;
}

function DashboardPage() {
  const navigate = useNavigate();
  const { user } = useAuth();
  const [summary, setSummary] = useState<DashboardData | null>(() => useMocks ? mockDashboardData() : null);
  const [error, setError] = useState("");
  const [refreshVersion, setRefreshVersion] = useState(0);
  useEffect(() => {
    if (useMocks) return;
    let active = true;
    api.get<DashboardData>("/dashboard/summary")
      .then(({ data }) => {
        if (active) setSummary(data);
      })
      .catch(() => {
        if (active) setError("Dashboard data could not be loaded. Please try again.");
      });
    return () => { active = false; };
  }, [refreshVersion]);
  const today = new Intl.DateTimeFormat("en-US", {
    weekday: "long",
    month: "long",
    day: "numeric",
    year: "numeric",
  }).format(new Date()).toUpperCase();
  const activityMax = Math.max(1, ...(summary?.activity.map((day) => Math.max(day.created, day.completed)) ?? []));
  return <div className="dashboard-page">
    <PageHeading eyebrow={today} title={`Good morning, ${user?.name.split(" ")[0] ?? "there"} 👋`} description="Here’s what’s happening with your team today." action={<button className="button button-primary" onClick={() => navigate("/tasks")}><Plus size={17} />Create task</button>} />
    {error && <div className="inline-error" role="alert">{error}<button onClick={() => { setError(""); setRefreshVersion((value) => value + 1); }} className="text-button">Retry</button></div>}
    {!summary && !error && <div className="dashboard-loading">Loading your workspace data…</div>}
    <section className="stats-grid">
      <StatCard label="Total tasks" value={summary ? String(summary.total_tasks).padStart(2, "0") : "—"} sub="in this workspace" icon={<CheckCircle2 size={18} />} tone="green" />
      <StatCard label="In progress" value={summary ? String(summary.in_progress).padStart(2, "0") : "—"} sub="currently active" icon={<Activity size={18} />} tone="blue" />
      <StatCard label="Completed" value={summary ? String(summary.completed).padStart(2, "0") : "—"} sub="tasks finished" icon={<Check size={18} />} tone="purple" />
      <StatCard label="Overdue" value={summary ? String(summary.overdue).padStart(2, "0") : "—"} sub="need attention" icon={<Clock3 size={18} />} tone="orange" />
    </section>
    <section className="dashboard-grid">
      <div className="panel activity-panel">
        <div className="panel-heading"><div><h2>Task activity</h2><p>Keep an eye on your team’s progress.</p></div><span className="select-button">Last 7 days</span></div>
        <div className="chart-legend"><span><i className="legend-dot completed-dot" />Completed</span><span><i className="legend-dot created-dot" />Created</span></div>
        <div className="chart-area">
        <div className="chart-y-labels"><span>{activityMax}</span><span>{Math.round(activityMax * .75)}</span><span>{Math.round(activityMax * .5)}</span><span>{Math.round(activityMax * .25)}</span><span>0</span></div>
          <div className="chart-plot">
            <div className="chart-gridlines"><i /><i /><i /><i /><i /></div>
          <div className="chart-bars">{(summary?.activity ?? []).map((day) => <div className="bar-pair" key={day.date}><i style={{ height: `${day.completed ? Math.max(5, day.completed / activityMax * 100) : 2}%` }} title={`${day.completed} completed`} /><i style={{ height: `${day.created ? Math.max(5, day.created / activityMax * 100) : 2}%` }} title={`${day.created} created`} /></div>)}</div>
          <div className="chart-x-labels">{(summary?.activity ?? []).map((day) => <span key={day.date}>{new Intl.DateTimeFormat("en-US", { weekday: "short" }).format(new Date(`${day.date}T12:00:00`))}</span>)}</div>
          </div>
        </div>
      </div>
      <div className="panel progress-panel">
        <div className="panel-heading"><div><h2>Project progress</h2><p>How your projects are shaping up.</p></div></div>
        <div className="progress-list">
          {(summary?.projects ?? []).map((project, index) => <ProjectProgress key={project.name} name={project.name} detail={`${project.completed} of ${project.total} tasks`} percent={project.percent} tone={["purple", "blue", "orange", "green"][index % 4]} onClick={() => navigate(`/tasks?project=${encodeURIComponent(project.name)}`)} />)}
          {summary && summary.projects.length === 0 && <div className="dashboard-empty">Create a task to start tracking project progress.</div>}
        </div>
        <button className="text-button" onClick={() => navigate("/tasks")}>Browse tasks <ArrowRight size={15} /></button>
      </div>
    </section>
    <section className="panel recent-panel">
      <div className="panel-heading recent-heading"><div><h2>Recent tasks</h2><p>Pick up where you left off.</p></div><button className="text-button" onClick={() => navigate("/tasks")}>View all tasks <ArrowRight size={15} /></button></div>
      <TaskTable tasks={summary?.recent_tasks.map((task) => mapApiTask(task, user?.initials ?? "OR")) ?? []} compact />
    </section>
  </div>;
}

function StatCard({ label, value, sub, icon, tone }: { label: string; value: string; sub: string; icon: ReactNode; tone: string }) {
  return <div className="stat-card"><div className="stat-top"><span>{label}</span><span className={`stat-icon ${tone}`}>{icon}</span></div><div className="stat-value">{value}</div><div className="stat-trend"><span>{sub}</span></div></div>;
}

interface DashboardData {
  total_tasks: number;
  in_progress: number;
  completed: number;
  overdue: number;
  projects: Array<{ name: string; total: number; completed: number; percent: number }>;
  activity: Array<{ date: string; created: number; completed: number }>;
  recent_tasks: ApiTask[];
}

function mockDashboardData(): DashboardData {
  const projectGroups = new Map<string, Task[]>();
  for (const task of initialTasks) {
    const group = projectGroups.get(task.project) ?? [];
    group.push(task);
    projectGroups.set(task.project, group);
  }
  const today = new Date();
  const activity = Array.from({ length: 7 }, (_, index) => {
    const day = new Date(today);
    day.setDate(today.getDate() - 6 + index);
    return {
      date: day.toISOString().slice(0, 10),
      created: [1, 0, 2, 1, 3, 0, 1][index],
      completed: [0, 1, 1, 2, 1, 2, 1][index],
    };
  });
  return {
    total_tasks: initialTasks.length,
    in_progress: initialTasks.filter((task) => task.status === "In progress").length,
    completed: initialTasks.filter((task) => task.status === "Completed").length,
    overdue: 0,
    projects: Array.from(projectGroups.entries()).map(([name, tasks]) => {
      const completed = tasks.filter((task) => task.status === "Completed").length;
      return { name, total: tasks.length, completed, percent: Math.round(completed / tasks.length * 100) };
    }),
    activity,
    recent_tasks: initialTasks.slice(0, 5).map((task) => ({
      id: task.id,
      title: task.title,
      project: task.project,
      status: task.status,
      priority: task.priority,
      due_date: null,
    })),
  };
}

function ProjectProgress({ name, detail, percent, tone, onClick }: { name: string; detail: string; percent: number; tone: string; onClick: () => void }) {
  return <div className="project-progress"><div className="progress-project-head"><span className={`project-dot dot-${tone}`} /> <button className="project-progress-link" onClick={onClick}>{name}</button><span>{percent}%</span></div><div className="progress-track"><div className={`progress-fill fill-${tone}`} style={{ width: `${percent}%` }} /></div><small>{detail}</small></div>;
}

function TasksPage() {
  const { user } = useAuth();
  const [searchParams, setSearchParams] = useSearchParams();
  const project = searchParams.get("project") ?? "All projects";
  const [tasks, setTasks] = useState(useMocks ? initialTasks : []);
  const [query, setQuery] = useState("");
  const [debouncedQuery, setDebouncedQuery] = useState("");
  const [status, setStatus] = useState("All tasks");
  const [priority, setPriority] = useState("All priorities");
  const [sortBy, setSortBy] = useState("created_at");
  const [sortOrder, setSortOrder] = useState<"asc" | "desc">("desc");
  const [thisWeek, setThisWeek] = useState(false);
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [toast, setToast] = useState("");
  const [remoteTotal, setRemoteTotal] = useState<number | null>(null);
  const [refreshVersion, setRefreshVersion] = useState(0);
  const [createOpen, setCreateOpen] = useState(false);
  const [createError, setCreateError] = useState("");
  const pageSize = 6;

  useEffect(() => {
    const timeout = window.setTimeout(() => {
      setDebouncedQuery(query.trim().toLowerCase());
      setPage(1);
    }, 250);
    return () => window.clearTimeout(timeout);
  }, [query]);

  useEffect(() => {
    if (!useMocks) return;
    const timeout = window.setTimeout(() => setLoading(false), 650);
    return () => window.clearTimeout(timeout);
  }, []);

  useEffect(() => {
    if (useMocks) return;
    let active = true;
    setLoading(true);
    api.get<ApiTaskPage>("/tasks", {
      params: {
        q: debouncedQuery || undefined,
        project: project === "All projects" ? undefined : project,
        status: status === "All tasks" ? undefined : status,
        priority: priority === "All priorities" ? undefined : priority,
        due_after: thisWeek ? new Date().toISOString().slice(0, 10) : undefined,
        due_before: thisWeek ? (() => {
          const end = new Date();
          end.setDate(end.getDate() + 7);
          return end.toISOString().slice(0, 10);
        })() : undefined,
        sort_by: sortBy,
        sort_order: sortOrder,
        page,
        page_size: pageSize,
      },
    }).then(({ data }) => {
      if (!active) return;
      setTasks(data.items.map((task) => mapApiTask(task, user?.initials ?? "OR")));
      setRemoteTotal(data.total);
    }).catch(() => {
      if (!active) return;
      setTasks([]);
      setRemoteTotal(0);
      setToast("Could not load tasks. Please try again.");
    }).finally(() => {
      if (active) setLoading(false);
    });
    return () => { active = false; };
  }, [debouncedQuery, page, priority, project, refreshVersion, sortBy, sortOrder, status, thisWeek, user?.initials]);

  useEffect(() => {
    if (!toast) return;
    const timeout = window.setTimeout(() => setToast(""), 2400);
    return () => window.clearTimeout(timeout);
  }, [toast]);

  useEffect(() => {
    setPage(1);
  }, [project]);

  const filteredTasks = useMemo(() => tasks.filter((task) => {
    const matchesQuery = !debouncedQuery || `${task.title} ${task.project} ${task.id}`.toLowerCase().includes(debouncedQuery);
    return matchesQuery && (status === "All tasks" || task.status === status)
      && (priority === "All priorities" || task.priority === priority)
      && (!thisWeek || !useMocks || isDueThisWeek(task.dueDate))
      && (project === "All projects" || task.project === project);
  }), [debouncedQuery, priority, project, status, tasks, thisWeek]);
  const sortedTasks = useMemo(() => [...filteredTasks].sort((a, b) => {
    const result = sortBy === "priority"
      ? ["Low", "Medium", "High"].indexOf(a.priority) - ["Low", "Medium", "High"].indexOf(b.priority)
      : sortBy === "title"
        ? a.title.localeCompare(b.title)
        : sortBy === "due_date"
          ? a.dueDate.localeCompare(b.dueDate)
          : a.id.localeCompare(b.id, undefined, { numeric: true });
    return sortOrder === "asc" ? result : -result;
  }), [filteredTasks, sortBy, sortOrder]);
  const totalTasks = remoteTotal ?? filteredTasks.length;
  const pageCount = Math.max(1, Math.ceil(totalTasks / pageSize));
  const visibleTasks = useMocks ? sortedTasks.slice((page - 1) * pageSize, page * pageSize) : filteredTasks;

  async function changeStatus(task: Task) {
    const nextStatus: TaskStatus = task.status === "Completed" ? "To do" : "Completed";
    const previousTasks = tasks;
    setTasks((current) => current.map((item) => item.id === task.id ? { ...item, status: nextStatus } : item));
    setToast(`Task marked ${nextStatus.toLowerCase()}.`);
    if (!useMocks) {
      try {
        await api.patch(`/tasks/${task.id}`, { status: nextStatus });
        setRefreshVersion((value) => value + 1);
      } catch {
        setTasks(previousTasks);
        setToast("Could not update this task. Please try again.");
      }
    }
  }

  async function deleteTask(task: Task) {
    if (!window.confirm(`Delete "${task.title}"? This cannot be undone.`)) return;
    const previousTasks = tasks;
    setTasks((current) => current.filter((item) => item.id !== task.id));
    setRemoteTotal((current) => current === null ? null : Math.max(0, current - 1));
    setToast("Task deleted.");
    if (!useMocks) {
      try {
        await api.delete(`/tasks/${task.id}`);
      } catch {
        setTasks(previousTasks);
        setRemoteTotal((current) => current === null ? null : current + 1);
        setToast("Could not delete this task. Please try again.");
      }
    }
  }

  async function createTask(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setCreateError("");
    const formData = new FormData(event.currentTarget);
    const draft = {
      title: String(formData.get("title") ?? "").trim(),
      project: String(formData.get("project") ?? "").trim() || "General",
      status: String(formData.get("status") ?? "To do") as TaskStatus,
      priority: String(formData.get("priority") ?? "Medium") as Task["priority"],
      due_date: String(formData.get("dueDate") ?? "").trim() || null,
    };
    try {
      const task = useMocks
        ? {
            id: `TSK-${Date.now()}`,
            title: draft.title,
            project: draft.project,
            status: draft.status,
            priority: draft.priority,
            dueDate: draft.due_date ?? "No date",
            assignees: [user?.initials ?? "OR"],
            color: projectColor(draft.project),
          } satisfies Task
        : mapApiTask((await api.post<ApiTask>("/tasks", draft)).data, user?.initials ?? "OR");
      setTasks((current) => [task, ...current]);
      setRemoteTotal((current) => current === null ? null : current + 1);
      setCreateOpen(false);
      setToast("Task created.");
      if (!useMocks) setRefreshVersion((value) => value + 1);
    } catch {
      setCreateError("Could not create this task. Please check the details and try again.");
    }
  }

  return <div className="tasks-page">
    <PageHeading eyebrow="YOUR WORKSPACE" title="My tasks" description="All your tasks in one place. Let’s make today count." action={<button className="button button-primary" onClick={() => setCreateOpen(true)}><Plus size={17} />New task</button>} />
    <div className="task-summary-row"><span><strong>{totalTasks}</strong> tasks <span className="summary-separator">·</span> <span className="summary-green"><span className="status-dot" /> {tasks.filter((task) => task.status === "In progress").length} in progress</span></span><button className={`button button-secondary ${thisWeek ? "active-filter" : ""}`} onClick={() => { setThisWeek((value) => !value); setPage(1); }}><CalendarDays size={16} />{thisWeek ? "Due this week" : "All due dates"}<ChevronDown size={15} /></button></div>
    <div className="panel task-panel">
      <div className="task-toolbar">
        <div className="task-tabs">{["All tasks", "In progress", "To do", "Completed"].map((item) => <button key={item} className={`task-tab ${status === item ? "selected" : ""}`} onClick={() => { setStatus(item); setPage(1); }}>{item}{item === "All tasks" && <span className="tab-count">{totalTasks}</span>}</button>)}</div>
        <div className="task-tools"><label className="task-search"><Search size={16} /><input id="task-search" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search tasks..." /></label><label className="tool-select filter-button"><ListFilter size={16} /><select aria-label="Filter by project" value={project} onChange={(event) => { const value = event.target.value; setSearchParams(value === "All projects" ? {} : { project: value }); setPage(1); }}><option>All projects</option>{[...new Set(["Website redesign", "Mobile app", "Marketing site", "Customer research", project])].filter((value) => value !== "All projects").map((value) => <option key={value}>{value}</option>)}</select></label><label className="tool-select priority-filter"><CheckCircle2 size={15} /><select aria-label="Filter by priority" value={priority} onChange={(event) => { setPriority(event.target.value); setPage(1); }}><option>All priorities</option><option>High</option><option>Medium</option><option>Low</option></select></label><label className="tool-select sort-button"><ArrowDownUp size={15} /><select aria-label="Sort tasks by" value={`${sortBy}:${sortOrder}`} onChange={(event) => { const [nextSort, nextOrder] = event.target.value.split(":"); setSortBy(nextSort); setSortOrder(nextOrder as "asc" | "desc"); }}><option value="created_at:desc">Newest first</option><option value="created_at:asc">Oldest first</option><option value="due_date:asc">Due date</option><option value="priority:desc">Priority: high to low</option><option value="title:asc">Task name</option></select></label></div>
      </div>
      {loading ? <TaskSkeleton /> : <TaskTable tasks={visibleTasks} onStatusChange={changeStatus} onDelete={deleteTask} />}
      <div className="table-footer"><span>Showing <strong>{totalTasks ? (page - 1) * pageSize + 1 : 0}–{Math.min(page * pageSize, totalTasks)}</strong> of <strong>{totalTasks}</strong> tasks</span><div className="pagination"><button aria-label="Previous page" disabled={page <= 1} onClick={() => setPage((value) => Math.max(1, value - 1))}><ChevronLeft size={16} /></button><span>Page {page} of {pageCount}</span><button aria-label="Next page" disabled={page >= pageCount} onClick={() => setPage((value) => Math.min(pageCount, value + 1))}><ChevronRight size={16} /></button></div></div>
    </div>
    {createOpen && <div className="dialog-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) setCreateOpen(false); }}><form className="create-dialog" onSubmit={(event) => void createTask(event)}><div className="dialog-heading"><div><h2>Create a task</h2><p>Add a task to your workspace.</p></div><button type="button" className="icon-button" aria-label="Close dialog" onClick={() => setCreateOpen(false)}><X size={18} /></button></div><label className="form-field">Task name<input name="title" placeholder="What needs to get done?" maxLength={200} required autoFocus /></label><label className="form-field">Project<input name="project" placeholder="General" maxLength={120} /></label><div className="dialog-fields"><label className="form-field">Status<select name="status" defaultValue="To do"><option>To do</option><option>In progress</option><option>Completed</option></select></label><label className="form-field">Priority<select name="priority" defaultValue="Medium"><option>Low</option><option>Medium</option><option>High</option></select></label></div><label className="form-field">Due date<input name="dueDate" type="date" /></label>{createError && <div className="form-error" role="alert">{createError}</div>}<div className="dialog-actions"><button type="button" className="button button-secondary" onClick={() => setCreateOpen(false)}>Cancel</button><button type="submit" className="button button-primary"><Plus size={15} />Create task</button></div></form></div>}
    {toast && <div className="toast"><CheckCircle2 size={17} />{toast}<button aria-label="Dismiss notification" onClick={() => setToast("")}><X size={15} /></button></div>}
  </div>;
}

interface ApiTask {
  id: number | string;
  title: string;
  project: string;
  status: TaskStatus;
  priority: Task["priority"];
  due_date: string | null;
}

interface ApiTaskPage {
  items: ApiTask[];
  total: number;
}

function mapApiTask(task: ApiTask, initials: string): Task {
  return {
    id: String(task.id),
    title: task.title,
    project: task.project,
    status: task.status,
    priority: task.priority,
    dueDate: task.due_date ?? "No date",
    assignees: [initials],
    color: projectColor(task.project),
  };
}

function projectColor(project: string): string {
  const palette = ["lavender", "rose", "mint", "sky", "amber", "peach"];
  return palette[Array.from(project).reduce((sum, char) => sum + char.charCodeAt(0), 0) % palette.length];
}

function TaskSkeleton() {
  return <div className="skeleton-table" aria-label="Loading tasks">{Array.from({ length: 5 }, (_, index) => <div className="skeleton-row" key={index}><i /><i /><i /><i /><i /></div>)}</div>;
}

function TaskTable({ tasks, compact = false, onStatusChange, onDelete }: { tasks: Task[]; compact?: boolean; onStatusChange?: (task: Task) => void; onDelete?: (task: Task) => void }) {
  if (tasks.length === 0) return <div className="empty-state"><div><Search size={21} /></div><strong>No tasks found</strong><span>Try adjusting your search or filters.</span></div>;
  return <div className="table-scroll"><table className={`task-table ${compact ? "compact-table" : ""}`}><thead><tr><th><span className="checkbox" /></th><th>Task name</th><th>Status</th><th>Priority</th><th>Due date</th><th>Assignees</th><th /></tr></thead><tbody>
    {tasks.map((task) => <tr key={task.id}>
      <td><button className={`checkbox ${task.status === "Completed" ? "checked" : ""}`} aria-label={`Mark ${task.title} ${task.status === "Completed" ? "incomplete" : "complete"}`} onClick={() => onStatusChange?.(task)}>{task.status === "Completed" && <Check size={12} />}</button></td>
      <td><div className="task-title-cell"><span className={`task-project-icon icon-${task.color}`}><FolderKanban size={14} /></span><span><strong className={task.status === "Completed" ? "completed-title" : ""}>{task.title}</strong><small>{task.project} <span>·</span> {task.id}</small></span></div></td>
      <td><StatusBadge status={task.status} /></td>
      <td><PriorityBadge priority={task.priority} /></td>
      <td className="due-date">{task.dueDate}</td>
      <td><div className="assignee-stack">{task.assignees.map((initials, index) => <span className={`avatar avatar-${initials.toLowerCase()}`} key={initials} style={{ zIndex: task.assignees.length - index }}>{initials}</span>)}</div></td>
      <td><button className="icon-button row-more" aria-label={`Delete ${task.title}`} disabled={!onDelete} onClick={() => onDelete?.(task)}><X size={15} /></button></td>
    </tr>)}
  </tbody></table></div>;
}

function StatusBadge({ status }: { status: TaskStatus }) {
  const className = status === "Completed" ? "badge-completed" : status === "In progress" ? "badge-progress" : "badge-todo";
  return <span className={`status-badge ${className}`}><i />{status}</span>;
}

function PriorityBadge({ priority }: { priority: Task["priority"] }) {
  const Icon = priority === "High" ? ArrowUp : priority === "Medium" ? ArrowDownUp : ArrowDown;
  return <span className={`priority priority-${priority.toLowerCase()}`}><Icon size={13} />{priority}</span>;
}

function TeamPage() {
  const [members, setMembers] = useState<TeamMember[]>(useMocks ? people.map((member) => ({ ...member, is_active: true })) : []);
  const [notice, setNotice] = useState("");
  const [inviteOpen, setInviteOpen] = useState(false);
  const [inviteError, setInviteError] = useState("");
  useEffect(() => {
    if (useMocks) return;
    let active = true;
    api.get<ApiMember[]>("/admin/users").then(({ data }) => {
      if (active) setMembers(data.map(mapApiMember));
    }).catch(() => {
      if (active) setNotice("Could not load team members.");
    });
    return () => { active = false; };
  }, []);

  async function updateRole(id: string, role: UserRole) {
    const oldMember = members.find((member) => member.id === id);
    setMembers((current) => current.map((member) => member.id === id ? { ...member, role } : member));
    setNotice("Team role updated.");
    if (!useMocks) {
      try {
        await api.patch(`/admin/users/${id}/role`, { role });
      } catch {
        if (oldMember) setMembers((current) => current.map((member) => member.id === id ? oldMember : member));
        setNotice("Could not update this role.");
      }
    }
    window.setTimeout(() => setNotice(""), 2200);
  }

  async function inviteMember(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setInviteError("");
    const formData = new FormData(event.currentTarget);
    const name = String(formData.get("name") ?? "").trim();
    const email = String(formData.get("email") ?? "").trim();
    if (useMocks) {
      if (members.some((member) => member.email.toLowerCase() === email.toLowerCase())) {
        setInviteError("This email is already in your workspace.");
        return;
      }
      setMembers((current) => [...current, {
        id: `invite-${Date.now()}`,
        name,
        email,
        role: "member",
        initials: name.split(/\s+/).slice(0, 2).map((part) => part[0]).join("").toUpperCase(),
        is_active: false,
      }]);
      setInviteOpen(false);
      setNotice("Mock invitation added. Connect an email service to send real invitations.");
      return;
    }
    try {
      await api.post("/admin/users/invites", { name, email });
      setInviteOpen(false);
      setNotice("Invitation email sent.");
      const { data } = await api.get<ApiMember[]>("/admin/users");
      setMembers(data.map(mapApiMember));
    } catch (inviteRequestError) {
      setInviteError(axios.isAxiosError(inviteRequestError)
        ? inviteRequestError.response?.data?.error?.message ?? "Could not send this invitation."
        : "Could not send this invitation.");
    }
  }

  return <div className="team-page">
    <PageHeading eyebrow="WORKSPACE SETTINGS" title="Team members" description="Manage your team and control who has access to your workspace." action={<button className="button button-primary" onClick={() => { setInviteError(""); setInviteOpen(true); }}><Plus size={17} />Invite member</button>} />
    <div className="team-stats">
      <div className="panel team-stat"><div className="team-stat-icon green"><Users size={18} /></div><div><strong>{members.length}</strong><span>Team members</span></div></div>
      <div className="panel team-stat"><div className="team-stat-icon purple"><ShieldCheck size={18} /></div><div><strong>{members.filter((member) => member.role === "admin").length}</strong><span>Workspace admins</span></div></div>
    </div>
    <div className="panel members-panel">
      <div className="panel-heading members-heading"><div><h2>All members <span className="member-count">{members.length}</span></h2><p>People with access to Acme, Inc.</p></div></div>
      <div className="table-scroll"><table className="member-table"><thead><tr><th>Name</th><th>Role</th><th>Status</th></tr></thead><tbody>{members.map((member) => <tr key={member.id}>
        <td><div className="member-person"><div className={`avatar avatar-${member.initials.toLowerCase()}`}>{member.initials}</div><span><strong>{member.name}</strong><small>{member.email}</small></span></div></td>
        <td><select className="role-select" value={member.role} aria-label={`Role for ${member.name}`} onChange={(event) => void updateRole(member.id, event.target.value as UserRole)}><option value="admin">Admin</option><option value="member">Member</option></select></td>
        <td><span className={`member-status ${member.is_active ? "" : "pending-status"}`}><i />{member.is_active ? "Active" : "Invitation pending"}</span></td>
      </tr>)}</tbody></table></div>
      <div className="table-footer"><span>Showing <strong>1–{members.length}</strong> of <strong>{members.length}</strong> members</span><div className="pagination"><button disabled aria-label="Previous page"><ChevronLeft size={16} /></button><span>Page 1 of 1</span><button disabled aria-label="Next page"><ChevronRight size={16} /></button></div></div>
    </div>
    {inviteOpen && <div className="dialog-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) setInviteOpen(false); }}><form className="create-dialog" onSubmit={(event) => void inviteMember(event)}><div className="dialog-heading"><div><h2>Invite a teammate</h2><p>We’ll email them a secure invitation link.</p></div><button type="button" className="icon-button" aria-label="Close dialog" onClick={() => setInviteOpen(false)}><X size={18} /></button></div><label className="form-field">Full name<input name="name" autoComplete="name" maxLength={120} placeholder="Teammate name" required /></label><label className="form-field">Email address<input name="email" type="email" autoComplete="email" placeholder="teammate@company.com" required /></label>{inviteError && <div className="form-error" role="alert">{inviteError}</div>}<div className="dialog-actions"><button type="button" className="button button-secondary" onClick={() => setInviteOpen(false)}>Cancel</button><button type="submit" className="button button-primary"><Plus size={15} />Send invite</button></div></form></div>}
    {notice && <div className="toast"><CheckCircle2 size={17} />{notice}<button aria-label="Dismiss notification" onClick={() => setNotice("")}><X size={15} /></button></div>}
  </div>;
}

interface ApiMember {
  id: number;
  name: string;
  email: string;
  role: UserRole;
  is_active: boolean;
}

type TeamMember = User & { is_active: boolean };

function mapApiMember(member: ApiMember): TeamMember {
  return {
    id: String(member.id),
    name: member.name,
    email: member.email,
    role: member.role,
    is_active: member.is_active,
    initials: member.name.split(/\s+/).slice(0, 2).map((part) => part[0]).join("").toUpperCase(),
  };
}

function AuthPage({ signup = false }: { signup?: boolean }) {
  const { login, signup: createAccount, authError } = useAuth();
  const navigate = useNavigate();
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);
  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setSubmitting(true);
    const formData = new FormData(event.currentTarget);
    try {
      if (signup) await createAccount(String(formData.get("name") ?? ""), String(formData.get("email") ?? ""), String(formData.get("password") ?? ""));
      else await login(String(formData.get("email") ?? ""), String(formData.get("password") ?? ""));
      navigate("/dashboard", { replace: true });
    } catch (submitError) {
      setError(submitError instanceof Error ? submitError.message : "Something went wrong. Please try again.");
    } finally {
      setSubmitting(false);
    }
  }
  return <div className="auth-page">
    <div className="auth-left">
      <div className="auth-brand"><div className="brand-mark"><Check size={19} strokeWidth={3} /></div><span className="brand-name">taskflow</span></div>
      <div className="auth-content">
        <div className="auth-copy"><span className="auth-kicker"><Sparkles size={15} />LESS CHAOS. MORE MOMENTUM.</span><h1>Good work<br />happens <em>together.</em></h1><p>Bring your team, tasks, and big ideas into one calm, clear workspace.</p></div>
        <div className="auth-preview">
          <div className="preview-top"><span><i /> YOUR WEEK AT A GLANCE</span><MoreHorizontal size={17} /></div>
          <div className="preview-week"><div className="preview-day">M<span>28</span></div><div className="preview-day selected">T<span>29</span></div><div className="preview-day">W<span>30</span></div><div className="preview-day">T<span>01</span></div><div className="preview-day">F<span>02</span></div></div>
          <div className="preview-task"><span className="preview-check"><Check size={12} /></span><span><strong>Plan the week with your team</strong><small>Product planning · Today</small></span><div className="avatar avatar-pp">PP</div></div>
          <div className="preview-task"><span className="preview-empty" /><span><strong>Share the new direction</strong><small>Website redesign · 2:30 PM</small></span><div className="avatar avatar-rm">RM</div></div>
          <div className="preview-task"><span className="preview-empty" /><span><strong>Make space for deep work</strong><small>Personal · 4:00 PM</small></span><div className="avatar avatar-ai">AI</div></div>
        </div>
        <div className="auth-quote"><div className="quote-avatars"><div className="avatar avatar-bj">BJ</div><div className="avatar avatar-pp">PP</div><div className="avatar avatar-rm">RM</div><div className="avatar avatar-ai">AI</div></div><span><strong>Teams that find their flow.</strong><br />Built for the way good work gets done.</span></div>
      </div>
      <div className="auth-footer"><span>© 2026 TaskFlow, Inc.</span><a href="#privacy">Privacy</a><a href="#terms">Terms</a><a href="#help">Help</a></div>
    </div>
    <div className="auth-right">
      <div className="auth-switch">{signup ? "Already have an account?" : "Don’t have an account?"} <Link to={signup ? "/login" : "/signup"}>{signup ? "Log in" : "Sign up"}</Link></div>
      <form className="auth-form" onSubmit={handleSubmit}>
        <div className="auth-mobile-brand"><div className="brand-mark"><Check size={19} strokeWidth={3} /></div><span className="brand-name">taskflow</span></div>
        <div className="auth-form-heading"><h2>{signup ? "Create your account" : "Welcome back"}</h2><p>{signup ? "Start making great work happen." : "Enter your details to sign in to your account."}</p></div>
        {signup && <label className="form-field">Full name<input name="name" autoComplete="name" placeholder="Your name" required /></label>}
        <label className="form-field">Email address<input name="email" type="email" autoComplete="email" placeholder="you@company.com" required /></label>
        <label className="form-field">Password<input name="password" type="password" autoComplete={signup ? "new-password" : "current-password"} placeholder="At least 8 characters" minLength={8} required /></label>
        {!signup && <div className="form-options"><Link to="/forgot-password">Forgot password?</Link></div>}
        {authError && <div className="form-error" role="alert">{authError}</div>}
        {error && <div className="form-error" role="alert">{error}</div>}
        <button className="button button-primary auth-submit" type="submit" disabled={submitting}>{submitting ? "Please wait..." : signup ? "Create account" : "Sign in"}<ArrowRight size={16} /></button>
        <div className="auth-terms">By continuing, you agree to our <a href="#terms">Terms of Service</a> and <a href="#privacy">Privacy Policy</a>.</div>
      </form>
      <div className="auth-security"><ShieldCheck size={15} />Your data is encrypted and secure</div>
    </div>
  </div>;
}

function AccountActionPage({ mode }: { mode: "forgot" | "reset" | "invite" }) {
  const { resetPassword, acceptInvite } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const token = new URLSearchParams(location.search).get("token") ?? "";
  const [submitted, setSubmitted] = useState(false);
  const [error, setError] = useState("");

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    const formData = new FormData(event.currentTarget);
    try {
      if (mode === "forgot") {
        if (useMocks) {
          setSubmitted(true);
          return;
        }
        await api.post("/auth/password-reset/request", { email: String(formData.get("email") ?? "") });
        setSubmitted(true);
        return;
      }
      const password = String(formData.get("password") ?? "");
      if (mode === "invite") await acceptInvite(token, password);
      else await resetPassword(token, password);
      navigate("/dashboard", { replace: true });
    } catch (actionError) {
      setError(axios.isAxiosError(actionError)
        ? actionError.response?.data?.error?.message ?? "This request could not be completed."
        : actionError instanceof Error ? actionError.message : "This request could not be completed.");
    }
  }

  const heading = mode === "forgot" ? "Reset your password" : mode === "invite" ? "Join your team" : "Choose a new password";
  return <div className="auth-page account-action-page">
    <div className="auth-left">
      <div className="auth-brand"><div className="brand-mark"><Check size={19} strokeWidth={3} /></div><span className="brand-name">taskflow</span></div>
      <div className="auth-content"><div className="auth-copy"><span className="auth-kicker"><ShieldCheck size={15} />SECURE ACCOUNT ACCESS</span><h1>Good work<br />starts <em>together.</em></h1><p>Set up your account and get back to the work that matters.</p></div></div>
      <div className="auth-footer"><span>© 2026 TaskFlow, Inc.</span><a href="#privacy">Privacy</a><a href="#terms">Terms</a></div>
    </div>
    <div className="auth-right">
      <div className="auth-switch"><Link to="/login">Back to sign in</Link></div>
      <form className="auth-form" onSubmit={(event) => void submit(event)}>
        <div className="auth-mobile-brand"><div className="brand-mark"><Check size={19} strokeWidth={3} /></div><span className="brand-name">taskflow</span></div>
        <div className="auth-form-heading"><h2>{heading}</h2><p>{mode === "forgot" ? "We’ll email you a secure, one-time reset link." : "Use at least 8 characters for your password."}</p></div>
        {mode === "forgot" ? submitted
          ? <div className="success-message" role="status">{useMocks ? "Demo mode is on. Connect the API and email service to send a real password reset link." : "If an active account exists for this address, a password reset email has been sent."}</div>
          : <label className="form-field">Email address<input name="email" type="email" autoComplete="email" placeholder="you@company.com" required /></label>
          : !token
            ? <div className="form-error" role="alert">This link is missing its security token. Request a new link and try again.</div>
            : <label className="form-field">New password<input name="password" type="password" autoComplete="new-password" minLength={8} maxLength={72} placeholder="At least 8 characters" required /></label>}
        {error && <div className="form-error" role="alert">{error}</div>}
        {!(mode !== "forgot" && !token) && !submitted && <button className="button button-primary auth-submit" type="submit">{mode === "forgot" ? "Send reset link" : mode === "invite" ? "Accept invitation" : "Save new password"}<ArrowRight size={16} /></button>}
        {submitted && <Link className="button button-secondary auth-submit" to="/login">Back to sign in</Link>}
      </form>
      <div className="auth-security"><ShieldCheck size={15} />Your data is encrypted and secure</div>
    </div>
  </div>;
}
