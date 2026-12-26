import { useCallback, useEffect, useState } from "react";
import VideoCall from "./VideoCall.jsx";
import MedicationTracker from "./MedicationTracker.jsx";

const SERVER = import.meta.env.VITE_API_URL || "http://localhost:5000";

function storedPortalUser() {
  try {
    return JSON.parse(sessionStorage.getItem("portal") || "null");
  } catch {
    return null;
  }
}

function localDateTimeMin() {
  const local = new Date(Date.now() - new Date().getTimezoneOffset() * 60000);
  return local.toISOString().slice(0, 16);
}

export default function Portal({ onContextChange }) {
  const [user, setUser] = useState(storedPortalUser);
  const [signUp, setSignUp] = useState(false);
  const [list, setList] = useState([]);
  const [appointmentFilter, setAppointmentFilter] = useState("all");
  const [doctors, setDoctors] = useState([]);
  const [call, setCall] = useState("");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const [appointmentsLoaded, setAppointmentsLoaded] = useState(false);

  const api = useCallback(async (path, method = "GET", body) => {
    const res = await fetch(`${SERVER}/api${path}`, {
      method,
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${user?.token}` },
      body: body && JSON.stringify(body)
    });
    const data = await res.json();
    if (res.status === 401 && user) logout();
    if (!res.ok) throw new Error(data.message);
    return data;
  }, [user]);
  const load = () => api("/care/appointments").then((appointments) => {
    setList(appointments);
    setAppointmentsLoaded(true);
  }).catch((e) => setMessage(e.message));

  function logout() {
    sessionStorage.removeItem("portal");
    setUser(null);
    setList([]);
    setDoctors([]);
    setCall("");
    setMessage("");
    setAppointmentsLoaded(false);
  }

  useEffect(() => {
    const appointments = appointmentsLoaded ? {
      pending: list.filter((appointment) => appointment.status === "pending").length,
      accepted: list.filter((appointment) => appointment.status === "accepted").length,
      completed: list.filter((appointment) => appointment.status === "completed").length
    } : null;
    onContextChange({
      userRole: user?.role || null,
      appointments
    });
  }, [appointmentsLoaded, list, onContextChange, user]);

  useEffect(() => {
    if (!user) return;
    let active = true;
    load();
    if (user.role === "patient") {
      api("/care/doctors").then((data) => active && setDoctors(data))
        .catch((e) => active && setMessage(e.message));
    }
    const timer = setInterval(load, 10000);
    return () => {
      active = false;
      clearInterval(timer);
    };
  }, [user]);

  const run = async (action, done) => {
    setBusy(true);
    setMessage("");
    try {
      await action();
      setMessage(done);
      return true;
    } catch (e) {
      setMessage(e.message || "Unable to complete that action.");
      return false;
    } finally {
      setBusy(false);
    }
  };
  const fields = (form) => Object.fromEntries(new FormData(form));

  if (!user) return (
    <main className="portal-auth-page">
      <section className="page-intro">
        <p className="eyebrow">PATIENT &amp; DOCTOR PORTAL</p>
        <h1>Care that continues after the search</h1>
        <p>Request an appointment with a doctor, follow its status, and join a video consultation when it is accepted.</p>
      </section>
      <section className="auth-card">
        <form className="stack-form" onSubmit={(e) => {
        e.preventDefault();
        const f = fields(e.currentTarget);
        run(async () => {
          if (signUp) await api("/auth/register", "POST", f);
          const data = await api("/auth/login", "POST", f);
          if (!["patient", "doctor"].includes(data.role)) throw new Error("Staff and admin: use the Hospital page");
          sessionStorage.setItem("portal", JSON.stringify(data));
          setUser(data);
        }, "");
      }}>
          <h2>{signUp ? "Create patient account" : "Sign in to your portal"}</h2>
          <p>{signUp ? "Create an account to request and track appointments." : "Patients and doctors can sign in here."}</p>
          {signUp && <label>Full name<input name="name" autoComplete="name" maxLength="200" required /></label>}
          <label>Email address<input name="email" type="email" autoComplete="email" required /></label>
          <label>Password<input name="password" type="password" autoComplete={signUp ? "new-password" : "current-password"}
            minLength={signUp ? 8 : 1} maxLength="72" required /></label>
          <button disabled={busy}>{busy ? "Please wait…" : signUp ? "Create account" : "Sign in"}</button>
          <p className="form-message" role="status" aria-live="polite">{message}</p>
        </form>
        <div className="auth-switch">
          <span>{signUp ? "Already registered?" : "New patient?"}</span>
          <button type="button" className="button-secondary" onClick={() => {
            setSignUp(!signUp);
            setMessage("");
          }}>{signUp ? "Sign in" : "Create an account"}</button>
        </div>
        <p className="portal-help">Hospital staff or administrator? <a href="#admin">Open the hospital portal</a>.</p>
      </section>
    </main>
  );

  const isDoctor = user.role === "doctor";
  const history = list.filter((a) => a.status === "completed");
  const activeAppointments = list.filter((a) =>
    !["completed", "declined", "cancelled"].includes(a.status));
  const visibleAppointments = list.filter((a) =>
    a.status !== "completed" && (appointmentFilter === "all" || a.status === appointmentFilter));

  const card = (a) => (
    <article className="appointment-card" key={a._id}>
      <div className="appointment-topline">
        <h3>{isDoctor ? a.patient?.name : `Dr. ${a.doctor?.name}`}</h3>
        <span className={`status-pill status-${a.status}`}>{a.status}</span>
      </div>
      <p className="appointment-time">{new Date(a.when).toLocaleString()} <span>·</span> {a.hospital?.name}</p>
      <p><strong>Reason:</strong> {a.reason}</p>
      {a.notes && <div className="medical-notes"><strong>Doctor’s notes</strong><p>{a.notes}</p></div>}
      {a.status === "accepted" && <button disabled={busy} onClick={() => setCall(a._id)}>Join video call</button>}
      {!isDoctor && a.status === "pending" && (
        <button type="button" className="button-secondary" disabled={busy}
          onClick={() => {
            if (!confirm("Cancel this appointment request?")) return;
            run(async () => {
              await api(`/care/appointments/${a._id}/cancel`, "PUT");
              await load();
            }, "Appointment request cancelled");
          }}>Cancel request</button>
      )}
      {isDoctor && a.status === "pending" && ["accepted", "declined"].map((status) => (
        <button type="button" key={status} disabled={busy} className={status === "declined" ? "button-secondary" : ""}
          onClick={() => run(async () => {
          await api(`/care/appointments/${a._id}`, "PUT", { status });
          await load();
        }, `Appointment ${status}`)}>{status === "accepted" ? "Accept" : "Decline"}</button>
      ))}
      {isDoctor && a.status === "accepted" && (
        <form className="notes-form" onSubmit={(e) => {
          e.preventDefault();
          const { notes } = fields(e.currentTarget);
          run(async () => {
            await api(`/care/appointments/${a._id}`, "PUT", { status: "completed", notes });
            setCall(""); await load();
          }, "Notes saved to medical history");
        }}>
          <label>Consultation notes<textarea name="notes" maxLength="2000"
            placeholder="Add the consultation summary and any follow-up instructions." required /></label>
          <button disabled={busy}>Complete consultation</button>
        </form>
      )}
    </article>
  );

  return (
    <main className="portal-dashboard">
      <header className="dashboard-heading">
        <div>
          <p className="eyebrow">{isDoctor ? "DOCTOR WORKSPACE" : "PATIENT PORTAL"}</p>
          <h1>{isDoctor ? `Welcome, Dr. ${user.name}` : `Welcome, ${user.name}`}</h1>
          <p>{isDoctor ? "Review appointment requests and document completed consultations." : "Book appointments and keep track of your care."}</p>
        </div>
        <button type="button" className="button-secondary" onClick={logout}>Sign out</button>
      </header>

      <div className="summary-grid" aria-label="Appointment summary">
        <div className="summary-card"><span>Upcoming</span><strong>{activeAppointments.length}</strong></div>
        <div className="summary-card"><span>Completed</span><strong>{history.length}</strong></div>
        {isDoctor && <div className="summary-card"><span>Waiting for review</span><strong>{list.filter((a) => a.status === "pending").length}</strong></div>}
      </div>

      {message && <p className="notice" role="status" aria-live="polite">{message}</p>}
      {call && <VideoCall server={SERVER} token={user.token} appointment={call} onClose={() => setCall("")} />}

      {!isDoctor && <MedicationTracker api={api} />}

      {!isDoctor && (
        <section className="booking-panel">
          <div>
            <p className="eyebrow">NEXT STEP</p>
            <h2>Request an appointment</h2>
            <p>Choose a doctor and a future time. The appointment is confirmed after the doctor accepts.</p>
          </div>
          <form className="booking-form" onSubmit={async (e) => {
          e.preventDefault();
          const form = e.currentTarget;
          const f = fields(form);
          const ok = await run(async () => {
            await api("/care/appointments", "POST", { ...f, when: new Date(f.when).toISOString() });
            await load();
          }, "Appointment requested");
          if (ok) form.reset();
        }}>
            <label>Doctor
              <select name="doctor" required defaultValue="">
                <option value="" disabled>Choose a doctor</option>
                {doctors.map((d) => <option key={d._id} value={d._id}>Dr. {d.name} · {d.department} · {d.hospital.name}</option>)}
              </select>
            </label>
            <label>Date and time<input name="when" type="datetime-local" min={localDateTimeMin()} required /></label>
            <label>Reason for visit<textarea name="reason" maxLength="500" placeholder="Briefly describe what you need help with." required /></label>
            <button disabled={busy || doctors.length === 0}>{busy ? "Sending request…" : "Request appointment"}</button>
            {!doctors.length && <p className="muted">No doctors are available for booking right now.</p>}
          </form>
        </section>
      )}

      <section className="appointment-section">
        <div className="section-heading">
          <div><p className="eyebrow">KEEP TRACK</p><h2>{isDoctor ? "Appointment requests" : "Your appointments"}</h2></div>
          <label className="filter-control">Filter by status
            <select value={appointmentFilter} onChange={(e) => setAppointmentFilter(e.target.value)}>
              <option value="all">All requests</option>
              <option value="pending">Pending</option>
              <option value="accepted">Accepted</option>
              <option value="declined">Declined</option>
              <option value="cancelled">Cancelled</option>
            </select>
          </label>
        </div>
        {visibleAppointments.length
          ? visibleAppointments.map(card)
          : <p className="empty-state">{appointmentFilter === "all"
            ? isDoctor ? "No appointment requests yet." : "No appointments yet. Use the form above to request one."
            : `No ${appointmentFilter} appointments.`}</p>}
      </section>

      <section className="appointment-section">
        <div className="section-heading">
          <div><p className="eyebrow">CARE RECORD</p><h2>{isDoctor ? "Past consultations" : "Medical history"}</h2></div>
          <span>{history.length} completed</span>
        </div>
        {history.length ? history.map(card) : <p className="empty-state">No completed consultations yet.</p>}
      </section>
    </main>
  );
}
