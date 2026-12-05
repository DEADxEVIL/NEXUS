import { useEffect, useState } from "react";
import {
  BrowserRouter,
  NavLink,
  Navigate,
  Route,
  Routes,
  useLocation,
  useNavigate
} from "react-router-dom";
import {
  Activity, BarChart3, CheckCircle2, ChevronRight,
  Cpu, LayoutDashboard, LogOut, Menu, MonitorSmartphone,
  Network, RefreshCw, Shield, ShieldCheck,
  Users, X, FileText, KeyRound, Bell, Copy
} from "lucide-react";
import { api, getToken } from "./services/api";
import { getAdminProfile, login, logout } from "./services/auth";
import type {
  AdminProfile, AuditLog, Device, User, VpnServer
} from "./types";
import "./style.css";

const navItems = [
  { to: "/", label: "Overview", icon: LayoutDashboard },
  { to: "/devices", label: "Devices", icon: MonitorSmartphone },
  { to: "/users", label: "Users", icon: Users },
  { to: "/vpn", label: "VPN Servers", icon: Network },
  { to: "/audit", label: "Audit Logs", icon: FileText },
  { to: "/analytics", label: "Analytics", icon: BarChart3 },
  { to: "/activation-keys", label: "Activation Keys", icon: KeyRound },
  { to: "/notifications", label: "Notifications", icon: Bell },
  { to: "/settings", label: "Settings", icon: Shield }
];

function LoginPage({ onLogin }: { onLogin: (a: AdminProfile) => void }) {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      const admin = await login(email, password);
      onLogin(admin);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Login failed");
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="auth-screen">
      <form className="login-card" onSubmit={submit}>
        <div className="brand-mark"><ShieldCheck size={28} /></div>
        <p className="eyebrow">NEXUS CONTROL CENTER</p>
        <h1>Administrator sign in</h1>
        <p className="muted">Access the NEXUS Browser management console.</p>
        <label>Email address</label>
        <input type="email" autoComplete="username" required value={email}
          onChange={e => setEmail(e.target.value)} placeholder="admin@example.com" />
        <label>Password</label>
        <input type="password" autoComplete="current-password" required value={password}
          onChange={e => setPassword(e.target.value)} placeholder="Enter password" />
        {error && <div className="error-box">{error}</div>}
        <button className="primary-btn full" disabled={busy}>
          {busy ? "Signing inâ€¦" : "Sign in"}
        </button>
        <p className="login-foot">Protected administrator access</p>
      </form>
    </main>
  );
}

function Shell({
  admin, onLogout, children
}: {
  admin: AdminProfile;
  onLogout: () => void;
  children: React.ReactNode;
}) {
  const [mobileOpen, setMobileOpen] = useState(false);
  const location = useLocation();
  const current = navItems.find(n => n.to === location.pathname);
  return (
    <div className="app-shell">
      {mobileOpen && <button className="mobile-scrim" onClick={() => setMobileOpen(false)} />}
      <aside className={`sidebar ${mobileOpen ? "sidebar-open" : ""}`}>
        <div className="brand">
          <div className="brand-mark small"><ShieldCheck size={21} /></div>
          <div><strong>NEXUS</strong><span>ADMIN CONSOLE</span></div>
          <button className="icon-btn mobile-close" onClick={() => setMobileOpen(false)}><X /></button>
        </div>
        <div className="side-label">WORKSPACE</div>
        <nav>
          {navItems.map(item => {
            const Icon = item.icon;
            return <NavLink key={item.to} to={item.to} end={item.to === "/"}
              onClick={() => setMobileOpen(false)} className={({ isActive }) => isActive ? "nav-link active" : "nav-link"}>
              <Icon size={18} /><span>{item.label}</span><ChevronRight className="nav-arrow" size={15} />
            </NavLink>;
          })}
        </nav>
        <div className="sidebar-bottom">
          <div className="secure-label"><span className="online-dot" /> API connection ready</div>
          <div className="admin-mini">
            <div className="avatar">{(admin.displayName || admin.email).slice(0, 1).toUpperCase()}</div>
            <div className="admin-info"><strong>{admin.displayName || "Administrator"}</strong><span>{admin.role}</span></div>
            <button className="icon-btn" title="Sign out" onClick={onLogout}><LogOut size={17} /></button>
          </div>
        </div>
      </aside>
      <section className="main-area">
        <header className="topbar">
          <button className="icon-btn mobile-menu" onClick={() => setMobileOpen(true)}><Menu /></button>
          <div><span className="breadcrumb">NEXUS / </span><strong>{current?.label || "Management"}</strong></div>
          <div className="topbar-right"><span className="status-pill"><span className="online-dot" /> SYSTEM</span><div className="avatar">{(admin.displayName || admin.email).slice(0,1).toUpperCase()}</div></div>
        </header>
        <main className="content">{children}</main>
      </section>
    </div>
  );
}

function PageTitle({ title, description, action }: {
  title: string; description: string; action?: React.ReactNode
}) {
  return <div className="page-title"><div><p className="eyebrow">NEXUS / MANAGEMENT</p><h1>{title}</h1><p className="muted">{description}</p></div>{action}</div>;
}

function Stat({ label, value, icon: Icon, tone = "blue" }: {
  label: string; value: string | number; icon: typeof Cpu; tone?: string
}) {
  return <div className="stat-card"><div className={`stat-icon ${tone}`}><Icon size={20} /></div><div><span>{label}</span><strong>{value}</strong></div></div>;
}

function useLoad<T>(path: string) {
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const reload = async () => {
    setLoading(true); setError("");
    try { setData(await api<T>(path)); }
    catch (e) { setError(e instanceof Error ? e.message : "Unable to load data"); }
    finally { setLoading(false); }
  };
  useEffect(() => { void reload(); }, [path]);
  return { data, error, loading, reload };
}

function rows<T>(value: T[] | { items?: T[]; data?: T[] } | null): T[] {
  if (Array.isArray(value)) return value;
  return value?.items || value?.data || [];
}

type DashboardOverview = {
  generatedAt?: string;
  users?: { total?: number; active?: number; suspended?: number };
  devices?: { total?: number; pending?: number; active?: number; blockedOrBanned?: number };
  vpn?: { connectedSessions?: number; totalServers?: number; enabledServers?: number };
  activationKeys?: { available?: number; redeemed?: number };
};

function Dashboard() {
  const stats = useLoad<DashboardOverview>("/admin/analytics/overview");
  const logs = useLoad<AuditLog[] | { items?: AuditLog[] }>("/admin/audit-logs?take=8");
  const logRows = rows(logs.data);

  return <>
    <PageTitle
      title="Overview"
      description="Live platform metrics, device authorization and administrator activity."
      action={
        <button className="secondary-btn" onClick={() => {
          void stats.reload();
          void logs.reload();
        }}>
          <RefreshCw size={16}/> Refresh
        </button>
      }
    />

    {(stats.error || logs.error) &&
      <div className="error-box">
        {stats.error || logs.error}
      </div>
    }

    <div className="stats-grid">
      <Stat label="Registered users" value={stats.loading ? "â€”" : stats.data?.users?.total ?? 0} icon={Users} tone="purple"/>
      <Stat label="Active devices" value={stats.loading ? "â€”" : stats.data?.devices?.active ?? 0} icon={CheckCircle2} tone="green"/>
      <Stat label="Pending devices" value={stats.loading ? "â€”" : stats.data?.devices?.pending ?? 0} icon={Activity} tone="orange"/>
      <Stat label="Connected VPN sessions" value={stats.loading ? "â€”" : stats.data?.vpn?.connectedSessions ?? 0} icon={Network}/>
    </div>

    <div className="dashboard-grid">
      <section className="panel">
        <div className="panel-heading">
          <div>
            <h2>Platform overview</h2>
            <p className="muted">Live counts returned by the backend</p>
          </div>
          <Shield size={19}/>
        </div>
        <div className="status-row"><span>Total devices</span><strong>{stats.data?.devices?.total ?? "â€”"}</strong></div>
        <div className="status-row"><span>Blocked or banned devices</span><strong>{stats.data?.devices?.blockedOrBanned ?? "â€”"}</strong></div>
        <div className="status-row"><span>Active users</span><strong>{stats.data?.users?.active ?? "â€”"}</strong></div>
        <div className="status-row"><span>Suspended users</span><strong>{stats.data?.users?.suspended ?? "â€”"}</strong></div>
        <div className="status-row"><span>VPN servers enabled</span><strong>{stats.data?.vpn?.enabledServers ?? "â€”"} / {stats.data?.vpn?.totalServers ?? "â€”"}</strong></div>
        <div className="status-row"><span>Available activation keys</span><strong>{stats.data?.activationKeys?.available ?? "â€”"}</strong></div>
        <div className="status-row"><span>Redeemed activation keys</span><strong>{stats.data?.activationKeys?.redeemed ?? "â€”"}</strong></div>
        <p className="muted">Last generated: {formatDate(stats.data?.generatedAt)}</p>
      </section>

      <section className="panel">
        <div className="panel-heading">
          <div>
            <h2>API status</h2>
            <p className="muted">Current admin API availability</p>
          </div>
          <ShieldCheck size={19}/>
        </div>
        <div className="status-row">
          <span>Admin session</span>
          <strong className="text-green">Authenticated</strong>
        </div>
        <div className="status-row">
          <span>Analytics API</span>
          <strong>{stats.error ? "Unavailable" : stats.loading ? "Checkingâ€¦" : "Connected"}</strong>
        </div>
        <div className="status-row">
          <span>Audit API</span>
          <strong>{logs.error ? "Unavailable" : logs.loading ? "Checkingâ€¦" : "Connected"}</strong>
        </div>
        <p className="privacy-note">
          <ShieldCheck size={16}/>
          Admin telemetry excludes browsing history, URLs, bookmarks and page content.
        </p>
      </section>
    </div>

    <section className="panel">
      <div className="panel-heading">
        <div>
          <h2>Recent administrator activity</h2>
          <p className="muted">Latest audit events</p>
        </div>
        <NavLink to="/audit" className="text-link">View all <ChevronRight size={15}/></NavLink>
      </div>
      <div className="table-wrap">
        <table>
          <thead><tr><th>Action</th><th>Entity</th><th>Administrator</th><th>Date</th></tr></thead>
          <tbody>
            {logRows.map(log => <tr key={log.id}>
              <td><strong>{log.action}</strong></td>
              <td>{log.entityType}</td>
              <td>{log.admin?.email || "â€”"}</td>
              <td>{formatDate(log.createdAt)}</td>
            </tr>)}
            {!logs.loading && !logRows.length &&
              <tr><td colSpan={4} className="empty">No audit records returned.</td></tr>
            }
          </tbody>
        </table>
      </div>
    </section>
  </>;
}
function formatDate(value?: string) {
  if (!value) return "â€”";
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? value : date.toLocaleString();
}

function DevicesPage() {
  const { data, error, loading, reload } = useLoad<Device[] | { items: Device[] }>("/admin/devices?take=100");
  const [busy, setBusy] = useState("");
  const [message, setMessage] = useState("");
  const items = rows(data);

  async function action(id: string, actionName: string) {
    let body: { reason?: string; durationHours?: number } | undefined;

    if (actionName === "temporary-ban") {
      const durationInput = window.prompt(
        "Temporary ban duration in hours (1â€“8760):",
        "24"
      );

      if (durationInput === null) return;

      const durationHours = Number(durationInput);

      if (
        !Number.isInteger(durationHours) ||
        durationHours < 1 ||
        durationHours > 8760
      ) {
        setMessage("Invalid duration. Enter a whole number from 1 to 8760 hours.");
        return;
      }

      const reason = window.prompt("Reason for temporary ban (optional):");
      if (reason === null) return;

      body = { durationHours, ...(reason.trim() ? { reason: reason.trim() } : {}) };
    } else if (["block", "permanent-ban", "revoke"].includes(actionName)) {
      const reason = window.prompt(`Reason for ${actionName} (optional):`);
      if (reason === null) return;

      body = reason.trim() ? { reason: reason.trim() } : {};
    }

    if (!window.confirm(`Confirm device action: ${actionName}?`)) return;

    setBusy(id);
    setMessage("");

    try {
      await api(`/admin/devices/${id}/${actionName}`, {
        method: "POST",
        ...(body ? { body: JSON.stringify(body) } : {})
      });

      setMessage(`Device action ${actionName} completed.`);
      await reload();
    } catch (e) {
      setMessage(e instanceof Error ? e.message : "Action failed");
    } finally {
      setBusy("");
    }
  }

  return <>
    <PageTitle
      title="Devices"
      description="Review registered devices and manage authorization."
      action={<button className="secondary-btn" onClick={() => void reload()}><RefreshCw size={16}/> Refresh</button>}
    />

    {error && <div className="error-box">{error}</div>}
    {message && <div className="notice-box">{message}</div>}

    <section className="panel">
      <div className="table-wrap">
        <table>
          <thead>
            <tr>
              <th>Device</th>
              <th>Owner</th>
              <th>App version</th>
              <th>Status</th>
              <th>Last online</th>
              <th>Actions</th>
            </tr>
          </thead>
          <tbody>
            {items.map(d => <tr key={d.id}>
              <td>
                <strong>{d.deviceName || `${d.manufacturer || ""} ${d.model || "Android device"}`}</strong>
                <small>{d.id}</small>
              </td>
              <td>{d.user?.email || d.userId || "â€”"}</td>
              <td>{d.appVersion || "â€”"}</td>
              <td><span className={`badge ${d.status.toLowerCase()}`}>{d.status}</span></td>
              <td>{formatDate(d.lastOnlineAt || undefined)}</td>
              <td>
                <div className="actions">
                  {d.status === "PENDING" && (
                    <button disabled={busy === d.id} onClick={() => void action(d.id, "approve")}>Approve</button>
                  )}

                  {d.status === "ACTIVE" && <>
                    <button className="danger-link" disabled={busy === d.id} onClick={() => void action(d.id, "block")}>Block</button>
                    <button className="danger-link" disabled={busy === d.id} onClick={() => void action(d.id, "temporary-ban")}>Temp ban</button>
                    <button className="danger-link" disabled={busy === d.id} onClick={() => void action(d.id, "permanent-ban")}>Permanent ban</button>
                  </>}

                  {d.status === "BLOCKED" && (
                    <button disabled={busy === d.id} onClick={() => void action(d.id, "unblock")}>Unblock</button>
                  )}

                  {["TEMP_BANNED", "REVOKED"].includes(d.status) && (
                    <button disabled={busy === d.id} onClick={() => void action(d.id, "reauthorize")}>Reauthorize</button>
                  )}

                  {d.status !== "REVOKED" && (
                    <button className="danger-link" disabled={busy === d.id} onClick={() => void action(d.id, "revoke")}>Revoke</button>
                  )}
                </div>
              </td>
            </tr>)}

            {!loading && !items.length && (
              <tr><td colSpan={6} className="empty">No devices found.</td></tr>
            )}
          </tbody>
        </table>
      </div>
    </section>
  </>;
}
function UsersPage() {
  const { data, error, loading, reload } = useLoad<User[] | { items: User[] }>("/admin/users?take=100");
  const [busy, setBusy] = useState("");
  const [message, setMessage] = useState("");
  const items = rows(data);
  async function toggle(user: User) {
    const status = user.status === "ACTIVE" ? "SUSPENDED" : "ACTIVE";
    if (!window.confirm(`Change user status to ${status}?`)) return;
    setBusy(user.id); setMessage("");
    try {
      await api(`/admin/users/${user.id}/status`, {
        method: "PATCH", body: JSON.stringify({ status })
      });
      setMessage(`User status changed to ${status}.`); await reload();
    } catch (e) { setMessage(e instanceof Error ? e.message : "Update failed"); }
    finally { setBusy(""); }
  }
  return <>
    <PageTitle title="Users" description="View account status and registered-user metadata." action={<button className="secondary-btn" onClick={() => void reload()}><RefreshCw size={16}/> Refresh</button>}/>
    {error && <div className="error-box">{error}</div>}{message && <div className="notice-box">{message}</div>}
    <section className="panel"><div className="table-wrap"><table><thead><tr><th>User</th><th>User ID</th><th>Status</th><th>Created</th><th>Action</th></tr></thead><tbody>
      {items.map(u => <tr key={u.id}><td><strong>{u.displayName || u.email}</strong><small>{u.email}</small></td><td>{u.id}</td><td><span className={`badge ${u.status.toLowerCase()}`}>{u.status}</span></td><td>{formatDate(u.createdAt)}</td><td><button disabled={busy === u.id || u.status === "DELETED"} className={u.status === "ACTIVE" ? "danger-link" : ""} onClick={() => void toggle(u)}>{u.status === "ACTIVE" ? "Suspend" : "Activate"}</button></td></tr>)}
      {!loading && !items.length && <tr><td colSpan={5} className="empty">No users found.</td></tr>}
    </tbody></table></div></section>
  </>;
}

function AuditPage() {
  const { data, error, loading, reload } =
    useLoad<AuditLog[] | { items: AuditLog[] }>(
      "/admin/audit-logs?take=100"
    );

  const items = rows(data);

  return <>
    <PageTitle
      title="Audit Logs"
      description="Review administrator actions, security events and event metadata."
      action={
        <button className="secondary-btn" onClick={() => void reload()}>
          <RefreshCw size={16}/> Refresh
        </button>
      }
    />

    {error && <div className="error-box">{error}</div>}

    <section className="panel">
      <div className="panel-heading">
        <div>
          <h2>Administrator activity</h2>
          <p className="muted">Audit records returned by the backend.</p>
        </div>
        <span className="tag">{items.length} RECORDS</span>
      </div>

      <div className="table-wrap">
        <table>
          <thead>
            <tr>
              <th>Action</th><th>Entity</th><th>Administrator</th>
              <th>Entity ID</th><th>IP address</th><th>Timestamp</th>
              <th>Metadata</th>
            </tr>
          </thead>
          <tbody>
            {items.map(log => (
              <tr key={log.id}>
                <td><strong>{log.action}</strong></td>
                <td>{log.entityType}</td>
                <td>
                  {log.admin?.email || "System"}
                  <small>{log.admin?.displayName || ""}</small>
                </td>
                <td>{log.entityId || "—"}</td>
                <td>{log.ipAddress || "—"}</td>
                <td>{formatDate(log.createdAt)}</td>
                <td>
                  {log.metadata != null ? (
                    <details>
                      <summary>View details</summary>
                      <pre className="json-view">
                        {JSON.stringify(log.metadata, null, 2)}
                      </pre>
                    </details>
                  ) : "—"}
                </td>
              </tr>
            ))}
            {!loading && !items.length &&
              <tr><td colSpan={7} className="empty">No audit logs found.</td></tr>
            }
          </tbody>
        </table>
      </div>
    </section>
  </>;
}

type VpnSession = {
  id: string;
  status: string;
  startedAt: string;
  endedAt?: string | null;
  lastHeartbeat?: string | null;
  bytesReceived: string;
  bytesSent: string;
  user?: { id: string; email: string };
  device?: { id: string; deviceName?: string | null; model?: string | null };
  server?: { id: string; name: string; country: string; city?: string | null };
};
function VpnPage() {
  const [status, setStatus] = useState("ALL");
  const [busy, setBusy] = useState("");
  const [message, setMessage] = useState("");

  const serverLoad = useLoad<VpnServer[] | { items: VpnServer[] }>(
    "/admin/vpn/servers"
  );

  const sessionPath = `/admin/vpn/sessions?take=100${
    status === "ALL" ? "" : `&status=${encodeURIComponent(status)}`
  }`;

  const sessionLoad = useLoad<VpnSession[] | { items: VpnSession[] }>(
    sessionPath
  );

  const [form, setForm] = useState({
    name: "", country: "", city: "", endpoint: "", publicKey: ""
  });

  const servers = rows(serverLoad.data);
  const sessions = rows(sessionLoad.data);

  async function create(e: React.FormEvent) {
    e.preventDefault();
    setBusy("create");
    setMessage("");

    try {
      await api("/admin/vpn/servers", {
        method: "POST",
        body: JSON.stringify(form)
      });

      setForm({
        name: "", country: "", city: "", endpoint: "", publicKey: ""
      });

      setMessage("VPN server created.");
      await serverLoad.reload();
    } catch (err) {
      setMessage(err instanceof Error ? err.message : "Create failed");
    } finally {
      setBusy("");
    }
  }

  async function toggle(server: VpnServer) {
    setBusy(server.id);
    setMessage("");

    try {
      await api(`/admin/vpn/servers/${server.id}`, {
        method: "PATCH",
        body: JSON.stringify({ isEnabled: !server.isEnabled })
      });

      setMessage("VPN server updated.");
      await serverLoad.reload();
    } catch (err) {
      setMessage(err instanceof Error ? err.message : "Update failed");
    } finally {
      setBusy("");
    }
  }

  async function revokeSession(session: VpnSession) {
    if (!["CONNECTING", "CONNECTED"].includes(session.status)) return;

    if (!window.confirm("Revoke this VPN session?")) return;

    setBusy(session.id);
    setMessage("");

    try {
      const result = await api<{
        success: boolean;
        message?: string;
        status?: string;
      }>(`/admin/vpn/sessions/${session.id}/revoke`, {
        method: "POST"
      });

      if (!result.success) {
        throw new Error(result.message || "Session revocation failed");
      }

      setMessage("VPN session revoked.");
      await sessionLoad.reload();
    } catch (err) {
      setMessage(err instanceof Error ? err.message : "Revocation failed");
    } finally {
      setBusy("");
    }
  }

  return <>
    <PageTitle
      title="VPN Management"
      description="Manage WireGuard servers and review VPN sessions."
      action={
        <button className="secondary-btn" onClick={() => {
          void serverLoad.reload();
          void sessionLoad.reload();
        }}>
          <RefreshCw size={16}/> Refresh
        </button>
      }
    />

    {(serverLoad.error || sessionLoad.error) &&
      <div className="error-box">
        {serverLoad.error || sessionLoad.error}
      </div>
    }
    {message && <div className="notice-box">{message}</div>}

    <section className="panel">
      <div className="panel-heading">
        <div>
          <h2>Add VPN server</h2>
          <p className="muted">Only server public keys belong in this form.</p>
        </div>
        <Network size={20}/>
      </div>

      <form className="server-form" onSubmit={create}>
        {(["name", "country", "city", "endpoint", "publicKey"] as const).map(key =>
          <label key={key}>
            {key === "publicKey" ? "WireGuard public key" :
              key[0].toUpperCase() + key.slice(1)}
            <input
              required={key !== "city"}
              value={form[key]}
              onChange={e => setForm({ ...form, [key]: e.target.value })}
            />
          </label>
        )}

        <button className="primary-btn" disabled={!!busy}>
          {busy === "create" ? "Saving..." : "Add server"}
        </button>
      </form>
    </section>

    <section className="panel">
      <div className="panel-heading">
        <div>
          <h2>VPN servers</h2>
          <p className="muted">Configured server endpoints and availability.</p>
        </div>
        <span className="tag">{servers.length} SERVERS</span>
      </div>

      <div className="table-wrap">
        <table>
          <thead>
            <tr>
              <th>Server</th><th>Location</th><th>Endpoint</th>
              <th>Status</th><th>Action</th>
            </tr>
          </thead>
          <tbody>
            {servers.map(server => (
              <tr key={server.id}>
                <td><strong>{server.name}</strong><small>{server.id}</small></td>
                <td>{server.city ? `${server.city}, ` : ""}{server.country}</td>
                <td>{server.endpoint}</td>
                <td>
                  <span className={`badge ${server.isEnabled ? "active" : "suspended"}`}>
                    {server.isEnabled ? "ENABLED" : "DISABLED"}
                  </span>
                </td>
                <td>
                  <button
                    disabled={!!busy}
                    onClick={() => void toggle(server)}
                  >
                    {server.isEnabled ? "Disable" : "Enable"}
                  </button>
                </td>
              </tr>
            ))}
            {!serverLoad.loading && !servers.length &&
              <tr><td colSpan={5} className="empty">No VPN servers configured.</td></tr>
            }
          </tbody>
        </table>
      </div>
    </section>

    <section className="panel">
      <div className="panel-heading">
        <div>
          <h2>VPN sessions</h2>
          <p className="muted">Session status, connected devices and traffic counters.</p>
        </div>
        <span className="tag">{sessions.length} RECORDS</span>
      </div>

      <label>
        Filter by status
        <select value={status} onChange={e => setStatus(e.target.value)}>
          <option value="ALL">All sessions</option>
          <option value="CONNECTING">Connecting</option>
          <option value="CONNECTED">Connected</option>
          <option value="DISCONNECTED">Disconnected</option>
          <option value="REVOKED">Revoked</option>
        </select>
      </label>

      {sessionLoad.error && <div className="error-box">{sessionLoad.error}</div>}

      <div className="table-wrap">
        <table>
          <thead>
            <tr>
              <th>User</th><th>Device</th><th>Server</th><th>Status</th>
              <th>Started</th><th>Last heartbeat</th>
              <th>Received (B)</th><th>Sent (B)</th><th>Action</th>
            </tr>
          </thead>
          <tbody>
            {sessions.map(session => (
              <tr key={session.id}>
                <td>
                  <strong>{session.user?.email || "Unknown user"}</strong>
                  <small>{session.user?.id || session.id}</small>
                </td>
                <td>
                  {session.device?.deviceName || session.device?.model || "Android device"}
                </td>
                <td>
                  {session.server?.name || "Unknown server"}
                  <small>{session.server?.country || ""}</small>
                </td>
                <td>
                  <span className={`badge ${session.status.toLowerCase()}`}>
                    {session.status}
                  </span>
                </td>
                <td>{formatDate(session.startedAt)}</td>
                <td>{formatDate(session.lastHeartbeat || undefined)}</td>
                <td>{session.bytesReceived}</td>
                <td>{session.bytesSent}</td>
                <td>
                  {["CONNECTING", "CONNECTED"].includes(session.status) &&
                    <button
                      className="danger-link"
                      disabled={!!busy}
                      onClick={() => void revokeSession(session)}
                    >
                      {busy === session.id ? "Revoking..." : "Revoke"}
                    </button>
                  }
                </td>
              </tr>
            ))}
            {!sessionLoad.loading && !sessions.length &&
              <tr><td colSpan={9} className="empty">No VPN sessions found.</td></tr>
            }
          </tbody>
        </table>
      </div>
    </section>
  </>;
}

function AnalyticsPage() {
  const { data, error, loading, reload } =
    useLoad<DashboardOverview>("/admin/analytics/overview");

  return <>
    <PageTitle
      title="Analytics"
      description="Live platform metrics and operational overview."
      action={
        <button className="secondary-btn" onClick={() => void reload()}>
          <RefreshCw size={16}/> Refresh
        </button>
      }
    />

    {error && <div className="error-box">{error}</div>}

    <div className="stats-grid">
      <Stat
        label="Registered users"
        value={loading ? "—" : data?.users?.total ?? 0}
        icon={Users}
        tone="purple"
      />
      <Stat
        label="Active devices"
        value={loading ? "—" : data?.devices?.active ?? 0}
        icon={CheckCircle2}
        tone="green"
      />
      <Stat
        label="Connected VPN sessions"
        value={loading ? "—" : data?.vpn?.connectedSessions ?? 0}
        icon={Network}
      />
      <Stat
        label="Available activation keys"
        value={loading ? "—" : data?.activationKeys?.available ?? 0}
        icon={KeyRound}
        tone="orange"
      />
    </div>

    <div className="dashboard-grid">
      <section className="panel">
        <div className="panel-heading">
          <h2>User metrics</h2>
          <Users size={20}/>
        </div>
        <div className="status-row"><span>Total users</span><strong>{data?.users?.total ?? "—"}</strong></div>
        <div className="status-row"><span>Active users</span><strong>{data?.users?.active ?? "—"}</strong></div>
        <div className="status-row"><span>Suspended users</span><strong>{data?.users?.suspended ?? "—"}</strong></div>
      </section>

      <section className="panel">
        <div className="panel-heading">
          <h2>Device metrics</h2>
          <MonitorSmartphone size={20}/>
        </div>
        <div className="status-row"><span>Total devices</span><strong>{data?.devices?.total ?? "—"}</strong></div>
        <div className="status-row"><span>Active devices</span><strong>{data?.devices?.active ?? "—"}</strong></div>
        <div className="status-row"><span>Pending devices</span><strong>{data?.devices?.pending ?? "—"}</strong></div>
        <div className="status-row"><span>Blocked or banned</span><strong>{data?.devices?.blockedOrBanned ?? "—"}</strong></div>
      </section>

      <section className="panel">
        <div className="panel-heading">
          <h2>VPN metrics</h2>
          <Network size={20}/>
        </div>
        <div className="status-row"><span>Connected sessions</span><strong>{data?.vpn?.connectedSessions ?? "—"}</strong></div>
        <div className="status-row"><span>Total servers</span><strong>{data?.vpn?.totalServers ?? "—"}</strong></div>
        <div className="status-row"><span>Enabled servers</span><strong>{data?.vpn?.enabledServers ?? "—"}</strong></div>
      </section>

      <section className="panel">
        <div className="panel-heading">
          <h2>Activation key metrics</h2>
          <KeyRound size={20}/>
        </div>
        <div className="status-row"><span>Available keys</span><strong>{data?.activationKeys?.available ?? "—"}</strong></div>
        <div className="status-row"><span>Redeemed keys</span><strong>{data?.activationKeys?.redeemed ?? "—"}</strong></div>
      </section>
    </div>

    <p className="muted">
      Last generated: {formatDate(data?.generatedAt)}
    </p>
  </>;
}

type ActivationKeyRecord = {
  id: string;
  status: "AVAILABLE" | "REDEEMED" | "EXPIRED" | "REVOKED";
  expiresAt?: string | null;
  redeemedAt?: string | null;
  revokedAt?: string | null;
  createdAt: string;
  createdByAdminId?: string;
  redeemedByUserId?: string | null;
  redeemedByDeviceId?: string | null;
};

function ActivationKeysPage() {
  const { data, error, loading, reload } =
    useLoad<ActivationKeyRecord[] | { items: ActivationKeyRecord[]; pagination?: { total: number } }>(
      "/admin/activation-keys?take=100"
    );

  const [count, setCount] = useState(1);
  const [expiry, setExpiry] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [generated, setGenerated] = useState<string[]>([]);
  const items = rows(data);

  async function generate(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setMessage("");
    setGenerated([]);

    try {
      const body = {
        ...(expiry ? { expiresInDays: Number(expiry) } : {})
      };

      if (count === 1) {
        const result = await api<{
          activationKey: string;
          expiresAt?: string | null;
          message?: string;
        }>("/admin/activation-keys", {
          method: "POST",
          body: JSON.stringify(body)
        });

        setGenerated([result.activationKey]);
        setMessage(result.message || "Activation key generated.");
      } else {
        const result = await api<{
          keys: string[];
          count: number;
          message?: string;
        }>("/admin/activation-keys/bulk", {
          method: "POST",
          body: JSON.stringify({ ...body, count })
        });

        setGenerated(result.keys || []);
        setMessage(result.message || `${result.count} keys generated.`);
      }

      await reload();
    } catch (e) {
      setMessage(e instanceof Error ? e.message : "Generation failed");
    } finally {
      setBusy(false);
    }
  }

  async function revoke(id: string) {
    if (!window.confirm("Revoke this activation key? This cannot be undone.")) return;

    setBusy(true);
    setMessage("");

    try {
      await api(`/admin/activation-keys/${id}/revoke`, {
        method: "POST"
      });
      setMessage("Activation key revoked.");
      await reload();
    } catch (e) {
      setMessage(e instanceof Error ? e.message : "Revocation failed");
    } finally {
      setBusy(false);
    }
  }

  async function copyKeys() {
    try {
      await navigator.clipboard.writeText(generated.join("\n"));
      setMessage("Generated keys copied to clipboard.");
    } catch {
      setMessage("Clipboard access failed. Select and copy the keys manually.");
    }
  }

  return <>
    <PageTitle
      title="Activation Keys"
      description="Generate, distribute and manage device activation keys."
      action={
        <button className="secondary-btn" onClick={() => void reload()}>
          <RefreshCw size={16}/> Refresh
        </button>
      }
    />

    {error && <div className="error-box">{error}</div>}
    {message && <div className="notice-box">{message}</div>}

    <section className="panel">
      <div className="panel-heading">
        <div>
          <h2>Generate activation keys</h2>
          <p className="muted">Generated keys are shown once. Save them securely.</p>
        </div>
        <KeyRound size={20}/>
      </div>

      <form className="server-form" onSubmit={generate}>
        <label>
          Number of keys
          <input
            type="number"
            min="1"
            max="100"
            value={count}
            onChange={e => setCount(Math.max(1, Math.min(100, Number(e.target.value) || 1)))}
            required
          />
        </label>

        <label>
          Expiration in days
          <input
            type="number"
            min="1"
            max="3650"
            placeholder="Leave empty for no expiry"
            value={expiry}
            onChange={e => setExpiry(e.target.value)}
          />
        </label>

        <button className="primary-btn" disabled={busy}>
          {busy ? "Generating..." : `Generate ${count} key${count > 1 ? "s" : ""}`}
        </button>
      </form>
    </section>

    {generated.length > 0 && (
      <section className="panel">
        <div className="panel-heading">
          <div>
            <h2>Newly generated keys</h2>
            <p className="muted">These raw keys cannot be retrieved after leaving this screen.</p>
          </div>
          <button className="secondary-btn" onClick={() => void copyKeys()}>
            <Copy size={16}/> Copy all
          </button>
        </div>
        <textarea
          readOnly
          rows={Math.min(10, generated.length + 1)}
          value={generated.join("\n")}
          style={{ width: "100%", fontFamily: "monospace" }}
        />
      </section>
    )}

    <section className="panel">
      <div className="panel-heading">
        <div>
          <h2>Generated key records</h2>
          <p className="muted">Raw key values are never returned by the list API.</p>
        </div>
      </div>

      <div className="table-wrap">
        <table>
          <thead>
            <tr>
              <th>Record ID</th>
              <th>Status</th>
              <th>Created</th>
              <th>Expires</th>
              <th>Redeemed</th>
              <th>Action</th>
            </tr>
          </thead>
          <tbody>
            {items.map(key => (
              <tr key={key.id}>
                <td><small>{key.id}</small></td>
                <td>
                  <span className={`badge ${key.status.toLowerCase()}`}>
                    {key.status}
                  </span>
                </td>
                <td>{formatDate(key.createdAt)}</td>
                <td>{formatDate(key.expiresAt || undefined)}</td>
                <td>{formatDate(key.redeemedAt || undefined)}</td>
                <td>
                  {key.status === "AVAILABLE" && (
                    <button
                      className="danger-link"
                      disabled={busy}
                      onClick={() => void revoke(key.id)}
                    >
                      Revoke
                    </button>
                  )}
                </td>
              </tr>
            ))}
            {!loading && !items.length && (
              <tr><td colSpan={6} className="empty">No activation keys found.</td></tr>
            )}
          </tbody>
        </table>
      </div>
    </section>
  </>;
}

type NotificationRecord = {
  id: string;
  title: string;
  message: string;
  createdAt: string;
  isRead: boolean;
  user?: {
    id: string;
    email: string;
    displayName?: string | null;
  };
};

function NotificationsPage() {
  const { data, error, loading, reload } =
    useLoad<NotificationRecord[] | { items: NotificationRecord[] }>(
      "/admin/notifications?take=100"
    );

  const [mode, setMode] = useState<"broadcast" | "user">("broadcast");
  const [userId, setUserId] = useState("");
  const [title, setTitle] = useState("");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");

  const items = rows(data);

  async function send(e: React.FormEvent) {
    e.preventDefault();

    if (mode === "user" && !userId.trim()) {
      setNotice("Enter the target user's UUID.");
      return;
    }

    const confirmed = window.confirm(
      mode === "broadcast"
        ? "Send this notification to every active user?"
        : "Send this notification to the selected user?"
    );

    if (!confirmed) return;

    setBusy(true);
    setNotice("");

    try {
      const endpoint = mode === "broadcast"
        ? "/admin/notifications/broadcast"
        : `/admin/notifications/user/${encodeURIComponent(userId.trim())}`;

      const result = await api<{
        success?: boolean;
        recipientCount?: number; count?: number;
      }>(endpoint, {
        method: "POST",
        body: JSON.stringify({ title: title.trim(), message: message.trim() })
      });

      setNotice(
        mode === "broadcast"
          ? `Notification sent to ${result.recipientCount ?? result.count ?? "eligible"} users.`
          : "Notification sent successfully."
      );

      setTitle("");
      setMessage("");
      setUserId("");
      await reload();
    } catch (e) {
      setNotice(e instanceof Error ? e.message : "Notification could not be sent.");
    } finally {
      setBusy(false);
    }
  }

  return <>
    <PageTitle
      title="Notifications"
      description="Send platform notifications and review notification records."
      action={
        <button className="secondary-btn" onClick={() => void reload()}>
          <RefreshCw size={16}/> Refresh
        </button>
      }
    />

    {error && <div className="error-box">{error}</div>}
    {notice && <div className="notice-box">{notice}</div>}

    <section className="panel">
      <div className="panel-heading">
        <div>
          <h2>Compose notification</h2>
          <p className="muted">Notifications are delivered to active user accounts.</p>
        </div>
        <Bell size={20}/>
      </div>

      <form className="server-form" onSubmit={send}>
        <label>
          Delivery type
          <select
            value={mode}
            onChange={e => setMode(e.target.value as "broadcast" | "user")}
          >
            <option value="broadcast">Broadcast to all active users</option>
            <option value="user">Send to one user</option>
          </select>
        </label>

        {mode === "user" && (
          <label>
            User ID (UUID)
            <input
              value={userId}
              onChange={e => setUserId(e.target.value)}
              placeholder="Enter user UUID"
              required
            />
          </label>
        )}

        <label>
          Notification title
          <input
            value={title}
            onChange={e => setTitle(e.target.value)}
            maxLength={120}
            required
          />
        </label>

        <label>
          Message
          <textarea
            value={message}
            onChange={e => setMessage(e.target.value)}
            maxLength={2000}
            rows={4}
            required
          />
        </label>

        <button className="primary-btn" disabled={busy}>
          {busy ? "Sending..." : "Send notification"}
        </button>
      </form>
    </section>

    <section className="panel">
      <div className="panel-heading">
        <div>
          <h2>Notification history</h2>
          <p className="muted">Recent records returned by the backend.</p>
        </div>
      </div>

      <div className="table-wrap">
        <table>
          <thead>
            <tr>
              <th>Title</th>
              <th>Recipient</th>
              <th>Message</th>
              <th>Read</th>
              <th>Created</th>
            </tr>
          </thead>
          <tbody>
            {items.map(item => (
              <tr key={item.id}>
                <td><strong>{item.title}</strong></td>
                <td>{item.user?.email || "—"}</td>
                <td>{item.message}</td>
                <td>{item.isRead ? "Read" : "Unread"}</td>
                <td>{formatDate(item.createdAt)}</td>
              </tr>
            ))}
            {!loading && !items.length && (
              <tr><td colSpan={5} className="empty">No notifications found.</td></tr>
            )}
          </tbody>
        </table>
      </div>
    </section>
  </>;
}
function SettingsPage({ admin }: { admin: AdminProfile }) {
  return <>
    <PageTitle
      title="Settings"
      description="Administrator account and control-console information."
    />

    <section className="panel">
      <div className="panel-heading">
        <div>
          <h2>Administrator account</h2>
          <p className="muted">Authenticated administrator profile.</p>
        </div>
        <ShieldCheck size={20}/>
      </div>

      <div className="status-row">
        <span>Display name</span>
        <strong>{admin.displayName || "Not configured"}</strong>
      </div>
      <div className="status-row">
        <span>Email</span>
        <strong>{admin.email}</strong>
      </div>
      <div className="status-row">
        <span>Assigned role</span>
        <strong>{admin.role}</strong>
      </div>
      <div className="status-row">
        <span>Account status</span>
        <strong>{admin.isEnabled === false ? "Disabled" : "Enabled"}</strong>
      </div>
    </section>

    <section className="panel">
      <div className="panel-heading">
        <div>
          <h2>Console security</h2>
          <p className="muted">Current client-side security behavior.</p>
        </div>
        <Shield size={20}/>
      </div>

      <div className="status-row">
        <span>Administrator authentication</span>
        <strong className="text-green">JWT protected</strong>
      </div>
      <div className="status-row">
        <span>Token storage</span>
        <strong>Session storage</strong>
      </div>
      <div className="status-row">
        <span>Role authorization</span>
        <strong>Backend enforced</strong>
      </div>

      <p className="privacy-note">
        Server credentials, signing keys and VPN private keys are not displayed
        or editable in this console page.
      </p>
    </section>

    <section className="panel">
      <div className="panel-heading">
        <h2>Configuration status</h2>
        <Cpu size={20}/>
      </div>
      <p className="muted">
        Server-side settings and deployment configuration remain managed by
        the backend and deployment environment. This page does not modify them.
      </p>
    </section>
  </>;
}

function AuthenticatedApp({ admin, onLogout }: {
  admin: AdminProfile; onLogout: () => void
}) {
  return <Shell admin={admin} onLogout={onLogout}>
    <Routes>
      <Route path="/" element={<Dashboard/>}/>
      <Route path="/devices" element={<DevicesPage/>}/>
      <Route path="/users" element={<UsersPage/>}/>
      <Route path="/audit" element={<AuditPage/>}/>
      <Route path="/vpn" element={<VpnPage/>}/>
      <Route path="/analytics" element={<AnalyticsPage/>}/>
      <Route path="/activation-keys" element={<ActivationKeysPage/>}/>
      <Route path="/notifications" element={<NotificationsPage/>}/>
      <Route path="/settings" element={<SettingsPage admin={admin}/>}/>
      <Route path="*" element={<Navigate to="/" replace/>}/>
    </Routes>
  </Shell>;
}

function Root() {
  const [admin, setAdmin] = useState<AdminProfile | null>(null);
  const [checking, setChecking] = useState(Boolean(getToken()));
  const navigate = useNavigate();

  useEffect(() => {
    if (!getToken()) { setChecking(false); return; }
    getAdminProfile().then(setAdmin).catch(() => {
      logout();
      setAdmin(null);
    }).finally(() => setChecking(false));
  }, []);

  function signOut() {
    logout(); setAdmin(null); navigate("/login");
  }

  if (checking) return <div className="loading-screen"><div className="loader"/><span>Verifying administrator sessionâ€¦</span></div>;

  return <Routes>
    <Route path="/login" element={admin ? <Navigate to="/" replace/> : <LoginPage onLogin={setAdmin}/>}/>
    <Route path="/*" element={admin ? <AuthenticatedApp admin={admin} onLogout={signOut}/> : <Navigate to="/login" replace/>}/>
  </Routes>;
}

export default function App() {
  return <BrowserRouter><Root/></BrowserRouter>;
}


