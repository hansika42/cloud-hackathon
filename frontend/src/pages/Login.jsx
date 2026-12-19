import { useState } from "react";
import api from "../api/client";

export default function Login({ onLogin }) {
  const [isRegister, setIsRegister] = useState(false);
  const [form, setForm] = useState({ name: "", email: "", password: "", tenantId: "" });
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      const endpoint = isRegister ? "/api/auth/register" : "/api/auth/login";
      const { data } = await api.post(endpoint, form);
      localStorage.setItem("nimbus_token", data.token);
      localStorage.setItem("nimbus_user", JSON.stringify(data.user));
      onLogin(data.user);
    } catch (err) {
      setError(err.response?.data?.message || "Something went wrong");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div style={{ minHeight: "100vh", display: "flex", alignItems: "center", justifyContent: "center", padding: 20 }}>
      <div className="card" style={{ width: "100%", maxWidth: 420 }}>
        <h2 style={{ marginBottom: 4 }}>NimbusLab Console</h2>
        <p style={{ color: "var(--muted)", fontSize: 13, marginBottom: 20 }}>
          {isRegister ? "Register a new tenant group" : "Sign in to manage your lab VMs"}
        </p>

        {error && <div className="alert alert-error">{error}</div>}

        <form onSubmit={handleSubmit}>
          {isRegister && (
            <>
              <label>
                Full Name / Group Name
                <input required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="CSE Lab Group 2" />
              </label>
              <label>
                Tenant ID
                <input required value={form.tenantId} onChange={(e) => setForm({ ...form, tenantId: e.target.value })} placeholder="TENANT-2" />
              </label>
            </>
          )}
          <label>
            Email
            <input type="email" required value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} placeholder="admin@nimbuslab.local" />
          </label>
          <label>
            Password
            <input type="password" required value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} placeholder="••••••••" />
          </label>

          <button className="btn btn-primary" style={{ width: "100%", padding: 10 }} disabled={loading}>
            {loading ? "Please wait..." : isRegister ? "Create Tenant Account" : "Sign In"}
          </button>
        </form>

        <div style={{ marginTop: 16, textAlign: "center", fontSize: 13, color: "var(--muted)" }}>
          {isRegister ? "Already have an account?" : "New tenant group?"}{" "}
          <button
            type="button"
            onClick={() => { setIsRegister(!isRegister); setError(""); }}
            style={{ background: "none", border: "none", color: "var(--primary)", cursor: "pointer", fontWeight: 600 }}
          >
            {isRegister ? "Sign In" : "Register"}
          </button>
        </div>

        <div style={{ marginTop: 18, paddingTop: 12, borderTop: "1px solid var(--border)", fontSize: 12, color: "var(--muted)" }}>
          <strong>Demo logins:</strong><br />
          Admin: admin@nimbuslab.local / admin123<br />
          Tenant: tenant1@nimbuslab.local / tenant123
        </div>
      </div>
    </div>
  );
}