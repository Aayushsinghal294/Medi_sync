import { useState } from "react";

const API = `${import.meta.env.VITE_API_URL || "http://localhost:5000"}/api`;

async function post(path, body) {
  const response = await fetch(`${API}/auth/${path}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body)
  });
  const data = await response.json();
  if (!response.ok) throw new Error(data.message || "Unable to complete that request.");
  return data;
}

function getPatient() {
  try {
    const user = JSON.parse(sessionStorage.getItem("patientUser") || "null");
    return user?.role === "patient" ? user : null;
  } catch {
    return null;
  }
}

export default function PatientAccount() {
  const [patient, setPatient] = useState(getPatient);
  const [mode, setMode] = useState("login");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit(event) {
    event.preventDefault();
    const form = event.currentTarget;
    const values = Object.fromEntries(new FormData(form));
    setBusy(true);
    setMessage("");

    try {
      if (mode === "register") {
        await post("register", values);
        form.reset();
        setMode("login");
        setMessage("Account created. Sign in to continue.");
        return;
      }

      const user = await post("login", values);
      if (user.role !== "patient") {
        throw new Error("This is not a patient account. Use the hospital portal for staff or admin access.");
      }
      sessionStorage.setItem("patientUser", JSON.stringify(user));
      setPatient(user);
      setMessage("");
    } catch (error) {
      setMessage(error.message || "Unable to complete that request.");
    } finally {
      setBusy(false);
    }
  }

  function signOut() {
    sessionStorage.removeItem("patientUser");
    setPatient(null);
    setMessage("You have been signed out.");
  }

  return (
    <main className="account-page">
      <section className="account-intro">
        <p className="eyebrow">PATIENT ACCESS</p>
        <h1>Your care, made easier to find</h1>
        <p>Sign in or create an account. You can still search hospitals and send a bed request without signing in.</p>
      </section>

      {patient ? (
        <section className="account-card">
          <div className="account-avatar" aria-hidden="true">{patient.name?.charAt(0)?.toUpperCase() || "P"}</div>
          <p className="eyebrow">SIGNED IN</p>
          <h2>Welcome, {patient.name}</h2>
          <p>Your patient account is active on this device.</p>
          <div className="account-actions">
            <a className="button-link" href="#search">Find nearby care</a>
            <button type="button" className="button-secondary" onClick={signOut}>Sign out</button>
          </div>
        </section>
      ) : (
        <section className="account-card">
          <div className="account-tabs" aria-label="Patient account options">
            <button type="button" aria-pressed={mode === "login"}
              className={mode === "login" ? "account-tab active" : "account-tab"}
              onClick={() => { setMode("login"); setMessage(""); }}>
              Sign in
            </button>
            <button type="button" aria-pressed={mode === "register"}
              className={mode === "register" ? "account-tab active" : "account-tab"}
              onClick={() => { setMode("register"); setMessage(""); }}>
              Create account
            </button>
          </div>

          <h2>{mode === "login" ? "Welcome back" : "Create your patient account"}</h2>
          <p>{mode === "login" ? "Sign in with your patient account details." : "Use at least 8 characters for your password."}</p>

          <form className="account-form" onSubmit={submit}>
            {mode === "register" && (
              <label>
                Full name
                <input name="name" autoComplete="name" maxLength="200" required />
              </label>
            )}
            <label>
              Email address
              <input name="email" type="email" autoComplete="email" required />
            </label>
            <label>
              Password
              <input name="password" type="password"
                autoComplete={mode === "login" ? "current-password" : "new-password"}
                minLength="8" maxLength="72" required />
            </label>
            <button type="submit" disabled={busy}>
              {busy ? "Please wait…" : mode === "login" ? "Sign in" : "Create account"}
            </button>
            <p className="form-message" role="status">{message}</p>
          </form>

          <p className="account-note">
            Hospital staff or administrator? <a href="#admin">Open the hospital portal</a>.
          </p>
        </section>
      )}
    </main>
  );
}
