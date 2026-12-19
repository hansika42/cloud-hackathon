import { useEffect, useState } from "react";
import api from "../api/client";

const eventBadgeClass = (action) => {
  if (action === "CREATE") return "badge-running";
  if (action === "START") return "badge-start";
  if (action === "STOP") return "badge-stopped";
  if (action === "MIGRATE") return "badge-migrate";
  return "badge-terminated";
};

const DEFAULT_OS_IMAGES = [
  "Ubuntu 22.04 LTS",
  "Ubuntu 24.04 LTS",
  "Debian 12",
  "CentOS Stream 9",
  "Alpine Linux"
];

export default function Dashboard({ user, onLogout }) {
  const isAdmin = user.role === "admin";
  const [hostData, setHostData] = useState({ hosts: [], policy: "Best-Fit", osImages: [], parameters: {} });
  const [vms, setVms] = useState([]);
  const [billing, setBilling] = useState({ vmBills: [], grandTotal: 0, rates: {} });
  const [events, setEvents] = useState([]);
  const [msg, setMsg] = useState({ type: "", text: "" });
  const [migrateTarget, setMigrateTarget] = useState({});
  const [newVM, setNewVM] = useState({ name: "", vcpu: 2, ramGB: 4, osImage: "Ubuntu 22.04 LTS", tenantId: user.tenantId });

  const loadAll = async () => {
    try {
      const [h, v, b, e] = await Promise.all([
        api.get("/api/hosts"),
        api.get("/api/vms"),
        api.get("/api/billing"),
        api.get("/api/billing/events")
      ]);
      setHostData(h.data);
      setVms(v.data);
      setBilling(b.data);
      setEvents(e.data);
      if (h.data.osImages?.length && !h.data.osImages.includes(newVM.osImage)) {
        setNewVM((prev) => ({ ...prev, osImage: h.data.osImages[0] }));
      }
    } catch (err) {
      setMsg({ type: "error", text: err.response?.data?.message || "Failed to load data" });
    }
  };

  useEffect(() => {
    loadAll();
    const timer = setInterval(loadAll, 15000);
    return () => clearInterval(timer);
  }, []);

  const flash = (type, text) => {
    setMsg({ type, text });
    setTimeout(() => setMsg({ type: "", text: "" }), 5000);
  };

  const handleCreateVM = async (e) => {
    e.preventDefault();
    try {
      const { data } = await api.post("/api/vms", newVM);
      flash("success", data.message);
      setNewVM({ ...newVM, name: "" });
      loadAll();
    } catch (err) {
      flash("error", err.response?.data?.message || "VM creation failed");
    }
  };

  const handleVMAction = async (id, action) => {
    try {
      const { data } = await api.post(`/api/vms/${id}/${action}`);
      flash("success", data.message);
      loadAll();
    } catch (err) {
      flash("error", err.response?.data?.message || `Failed to ${action} VM`);
    }
  };

  const handleMigrate = async (vmId) => {
    const targetHostId = migrateTarget[vmId];
    if (!targetHostId) return flash("error", "Select a target host first");
    try {
      const { data } = await api.post(`/api/vms/${vmId}/migrate`, { targetHostId });
      flash("success", data.message);
      loadAll();
    } catch (err) {
      flash("error", err.response?.data?.message || "Migration failed");
    }
  };

  const handlePolicySwitch = async (policy) => {
    try {
      const { data } = await api.patch("/api/hosts/policy", { policy });
      flash("success", data.message);
      loadAll();
    } catch (err) {
      flash("error", err.response?.data?.message || "Failed to switch policy");
    }
  };

  const handleConsolidate = async () => {
    try {
      const { data } = await api.post("/api/hosts/consolidate");
      flash("success", `${data.message} Estimated energy saved: ${data.estimatedEnergySavedWatts}W`);
      loadAll();
    } catch (err) {
      flash("error", err.response?.data?.message || "Consolidation failed");
    }
  };

  const handleReset = async () => {
    const confirmed = window.confirm(
      "Reset everything? This will delete all VMs, billing data, and event logs, and set all hosts to active."
    );
    if (!confirmed) return;

    try {
      const { data } = await api.post("/api/hosts/reset");
      flash("success", data.message);
      loadAll();
    } catch (err) {
      flash("error", err.response?.data?.message || "Reset failed");
    }
  };

  const activeHostsCount = hostData.hosts.filter((h) => h.status === "active").length;
  const runningVMsCount = vms.filter((vm) => vm.state === "Running").length;
  const totalVCPUUsed = hostData.hosts.reduce((sum, h) => sum + (h.usedVCPU || 0), 0);
  const osOptions = hostData.osImages?.length ? hostData.osImages : DEFAULT_OS_IMAGES;

  return (
    <div>
      <nav className="navbar">
        <div>
          <strong>NimbusLab</strong>{" "}
          <span style={{ color: "var(--muted)", fontSize: 13 }}>
            | {user.name} ({isAdmin ? "ADMIN" : user.tenantId})
          </span>
        </div>
        <div style={{ display: "flex", gap: 10, alignItems: "center" }}>
          <button className="btn btn-outline" onClick={loadAll}>Refresh</button>
          <button className="btn btn-danger" onClick={onLogout}>Logout</button>
        </div>
      </nav>

      <div className="container">
        {msg.text && (
          <div className={`alert ${msg.type === "error" ? "alert-error" : "alert-success"}`}>
            {msg.text}
          </div>
        )}

        {/* KPI Summary Strip */}
        <div className="kpi-grid">
          <div className="kpi-card">
            <div className="kpi-label">Active Hosts</div>
            <div className="kpi-value" style={{ color: "#34d399" }}>
              <span className="pulse-dot" />
              {activeHostsCount} / {hostData.hosts.length}
            </div>
          </div>
          <div className="kpi-card">
            <div className="kpi-label">Running VMs</div>
            <div className="kpi-value" style={{ color: "#60a5fa" }}>{runningVMsCount}</div>
          </div>
          <div className="kpi-card">
            <div className="kpi-label">Total vCPU Used</div>
            <div className="kpi-value" style={{ color: "#c084fc" }}>{totalVCPUUsed}</div>
          </div>
          <div className="kpi-card">
            <div className="kpi-label">Current Bill</div>
            <div className="kpi-value" style={{ color: "#fbbf24" }}>₹{billing.grandTotal.toFixed(2)}</div>
          </div>
        </div>

        {/* Admin Controls */}
        {isAdmin && (
          <div className="card" style={{ marginBottom: 20, display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 12 }}>
            <div>
              <strong>Placement Policy:</strong>{" "}
              <span className="badge badge-running">{hostData.policy}</span>
              <div style={{ fontSize: 12, color: "var(--muted)", marginTop: 4 }}>
                Rates: ₹{hostData.parameters.billingRateVCPU}/vCPU-hr • ₹{hostData.parameters.billingRateRAM}/GB-hr RAM • Overcommit: {hostData.parameters.cpuOvercommit}x
              </div>
            </div>
            <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
              <button
                className={`btn ${hostData.policy === "Best-Fit" ? "btn-primary" : "btn-outline"}`}
                onClick={() => handlePolicySwitch("Best-Fit")}
              >
                Best-Fit
              </button>
              <button
                className={`btn ${hostData.policy === "First-Fit" ? "btn-primary" : "btn-outline"}`}
                onClick={() => handlePolicySwitch("First-Fit")}
              >
                First-Fit
              </button>
              <button className="btn btn-success" onClick={handleConsolidate}>
                Consolidate Hosts
              </button>
              <button className="btn btn-danger" onClick={handleReset}>
                Reset All
              </button>
            </div>
          </div>
        )}

        {/* Host Dashboard */}
        <h3 style={{ marginBottom: 12 }}>Physical Host Pool ({hostData.hosts.length} Hosts)</h3>
        <div className="grid-4">
          {hostData.hosts.map((h) => {
            const cpuPct = Math.round((h.usedVCPU / h.virtualCores) * 100);
            const ramPct = Math.round((h.usedRAM / h.ramGB) * 100);
            return (
              <div key={h.hostId} className="card">
                <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 10 }}>
                  <strong>{h.hostId}</strong>
                  <span className={`badge ${h.status === "active" ? "badge-running" : "badge-off"}`}>
                    {h.status === "active" && <span className="pulse-dot" />}
                    {h.status}
                  </span>
                </div>
                <div style={{ fontSize: 12, color: "var(--muted)" }}>
                  vCPU ({h.physicalCores} phys → {h.virtualCores} virt): {h.usedVCPU} used / {h.freeVCPU} free
                </div>
                <div className="bar-bg">
                  <div className="bar-fill" style={{ width: `${cpuPct}%`, background: cpuPct > 85 ? "var(--danger)" : "var(--primary)" }} />
                </div>
                <div style={{ fontSize: 12, color: "var(--muted)" }}>
                  RAM (no overcommit): {h.usedRAM} / {h.ramGB} GB ({h.freeRAM} GB free)
                </div>
                <div className="bar-bg">
                  <div className="bar-fill" style={{ width: `${ramPct}%`, background: ramPct > 85 ? "var(--danger)" : "var(--success)" }} />
                </div>
                <div style={{ fontSize: 12, color: "var(--muted)" }}>Running VMs: {h.runningVMCount}</div>
              </div>
            );
          })}
        </div>

        {/* Create VM Form */}
        <div className="card" style={{ marginBottom: 24 }}>
          <h3 style={{ marginBottom: 10 }}>Launch New VM</h3>
          <div className="preset-row">
            <button type="button" className="preset-chip" onClick={() => setNewVM({ ...newVM, vcpu: 1, ramGB: 2 })}>
              Small (1 vCPU / 2 GB)
            </button>
            <button type="button" className="preset-chip" onClick={() => setNewVM({ ...newVM, vcpu: 2, ramGB: 4 })}>
              Medium (2 vCPU / 4 GB)
            </button>
            <button type="button" className="preset-chip" onClick={() => setNewVM({ ...newVM, vcpu: 4, ramGB: 8 })}>
              Large (4 vCPU / 8 GB)
            </button>
          </div>
          <form onSubmit={handleCreateVM} style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(160px, 1fr))", gap: 12, alignItems: "end" }}>
            <label style={{ margin: 0 }}>
              VM Name
              <input required placeholder="python-lab-01" value={newVM.name} onChange={(e) => setNewVM({ ...newVM, name: e.target.value })} />
            </label>
            {isAdmin && (
              <label style={{ margin: 0 }}>
                Tenant ID
                <input required placeholder="TENANT-1" value={newVM.tenantId} onChange={(e) => setNewVM({ ...newVM, tenantId: e.target.value })} />
              </label>
            )}
            <label style={{ margin: 0 }}>
              vCPU
              <input type="number" min="1" max="24" required value={newVM.vcpu} onChange={(e) => setNewVM({ ...newVM, vcpu: e.target.value })} />
            </label>
            <label style={{ margin: 0 }}>
              RAM (GB)
              <input type="number" min="1" max="32" required value={newVM.ramGB} onChange={(e) => setNewVM({ ...newVM, ramGB: e.target.value })} />
            </label>
            <label style={{ margin: 0 }}>
              OS Image
              <select
                value={newVM.osImage}
                onChange={(e) => setNewVM({ ...newVM, osImage: e.target.value })}
              >
                {osOptions.map((img) => (
                  <option key={img} value={img} style={{ background: "#0f172a", color: "#f1f5f9" }}>
                    {img}
                  </option>
                ))}
              </select>
            </label>
            <button type="submit" className="btn btn-primary" style={{ height: 36 }}>Create VM</button>
          </form>
        </div>

        {/* VMs Table */}
        <div className="card" style={{ marginBottom: 24, overflowX: "auto" }}>
          <h3 style={{ marginBottom: 8 }}>Virtual Machines ({vms.length})</h3>
          <table>
            <thead>
              <tr>
                <th>Name</th>
                <th>Tenant</th>
                <th>Host</th>
                <th>Specs</th>
                <th>OS</th>
                <th>State</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {vms.length === 0 ? (
                <tr><td colSpan="7" style={{ textAlign: "center", color: "var(--muted)" }}>No VMs yet. Launch one above.</td></tr>
              ) : (
                vms.map((vm) => (
                  <tr key={vm._id}>
                    <td><strong>{vm.name}</strong></td>
                    <td>{vm.tenantId}</td>
                    <td>{vm.hostId}</td>
                    <td>{vm.vcpu} vCPU / {vm.ramGB} GB</td>
                    <td>{vm.osImage}</td>
                    <td>
                      <span className={`badge badge-${vm.state.toLowerCase()}`}>
                        {vm.state === "Running" && <span className="pulse-dot" />}
                        {vm.state}
                      </span>
                    </td>
                    <td style={{ display: "flex", gap: 6, flexWrap: "wrap", alignItems: "center" }}>
                      {vm.state === "Running" && (
                        <button className="btn btn-warning" onClick={() => handleVMAction(vm._id, "stop")}>Stop</button>
                      )}
                      {vm.state === "Stopped" && (
                        <button className="btn btn-success" onClick={() => handleVMAction(vm._id, "start")}>Start</button>
                      )}
                      {vm.state !== "Terminated" && (
                        <button className="btn btn-danger" onClick={() => handleVMAction(vm._id, "terminate")}>Terminate</button>
                      )}
                      {isAdmin && vm.state === "Running" && (
                        <>
                          <select
                            style={{ width: 95, margin: 0, padding: 5 }}
                            value={migrateTarget[vm._id] || ""}
                            onChange={(e) => setMigrateTarget({ ...migrateTarget, [vm._id]: e.target.value })}
                          >
                            <option value="">Move to...</option>
                            {hostData.hosts
                              .filter((h) => h.hostId !== vm.hostId && h.status === "active")
                              .map((h) => (
                                <option key={h.hostId} value={h.hostId}>{h.hostId}</option>
                              ))}
                          </select>
                          <button className="btn btn-outline" onClick={() => handleMigrate(vm._id)}>Migrate</button>
                        </>
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {/* Billing Summary */}
        <div className="card" style={{ marginBottom: 24, overflowX: "auto" }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
            <h3>Metering & Billing (Event-Log Driven)</h3>
            <strong style={{ fontSize: 18, color: "var(--success)" }}>Total: ₹{billing.grandTotal.toFixed(2)}</strong>
          </div>
          <table>
            <thead>
              <tr>
                <th>VM</th>
                <th>Tenant</th>
                <th>Running Hours</th>
                <th>vCPU Cost</th>
                <th>RAM Cost</th>
                <th>Total (₹)</th>
              </tr>
            </thead>
            <tbody>
              {billing.vmBills.length === 0 ? (
                <tr><td colSpan="6" style={{ textAlign: "center", color: "var(--muted)" }}>No billing data yet.</td></tr>
              ) : (
                billing.vmBills.map((b) => (
                  <tr key={b.vmId}>
                    <td>{b.vmName}</td>
                    <td>{b.tenantId}</td>
                    <td>{b.totalHours} hr</td>
                    <td>₹{b.vcpuCost.toFixed(2)}</td>
                    <td>₹{b.ramCost.toFixed(2)}</td>
                    <td><strong>₹{b.totalCost.toFixed(2)}</strong></td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {/* Event Log */}
        <div className="card" style={{ overflowX: "auto" }}>
          <h3 style={{ marginBottom: 8 }}>Recent Event Log</h3>
          <table>
            <thead>
              <tr>
                <th>Time</th>
                <th>Action</th>
                <th>VM</th>
                <th>Tenant</th>
                <th>From → To</th>
              </tr>
            </thead>
            <tbody>
              {events.length === 0 ? (
                <tr><td colSpan="5" style={{ textAlign: "center", color: "var(--muted)" }}>No events recorded yet.</td></tr>
              ) : (
                events.map((ev) => (
                  <tr key={ev._id}>
                    <td>{new Date(ev.timestamp).toLocaleString()}</td>
                    <td><span className={`badge ${eventBadgeClass(ev.action)}`}>{ev.action}</span></td>
                    <td>{ev.vmName}</td>
                    <td>{ev.tenantId}</td>
                    <td>{ev.fromHostId || "-"} → {ev.toHostId || "-"}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}