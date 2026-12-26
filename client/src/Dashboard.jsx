import { useEffect, useState } from "react";

import Incoming from "./Incoming.jsx";

const SERVER = import.meta.env.VITE_API_URL || "http://localhost:5000";
const API = `${SERVER}/api`;

function storedUser() {
  try {
    return JSON.parse(sessionStorage.getItem("user") || "null");
  } catch {
    return null;
  }
}

async function api(path, method = "GET", body, token) {
  const res = await fetch(API + path, {
    method,
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
    body: body && JSON.stringify(body)
  });
  const data = res.status === 204 ? null : await res.json();
  if (!res.ok) throw new Error(data.message);
  return data;
}

// A small form: collects named fields and hands them to onSave
function Form({ title, fields, values = {}, onSave, submitLabel = "Save" }) {
  const [message, setMessage] = useState("");
  const [saving, setSaving] = useState(false);
  async function submit(e) {
    e.preventDefault();
    const form = e.target;
    setSaving(true);
    setMessage("");
    try {
      await onSave(Object.fromEntries(new FormData(form)));
      setMessage("Saved");
    } catch (err) {
      setMessage(err.message || "Unable to save changes.");
    } finally {
      setSaving(false);
    }
  }
  return (
    <form onSubmit={submit}>
      <h3>{title}</h3>
      {fields.map(([name, label, type = "text", options]) => (
        <label key={name}>{label}
          {options
            ? <select name={name} defaultValue={values[name]}>{options.map((o) => <option key={o}>{o}</option>)}</select>
            : <input name={name} type={type}
              step={type === "number" && name !== "lat" && name !== "lng" ? 1 : name === "lat" || name === "lng" ? "any" : undefined}
              min={name === "lat" ? -90 : name === "lng" ? -180 : type === "number" ? 0 : undefined}
              max={name === "lat" ? 90 : name === "lng" ? 180 : undefined}
              minLength={name === "password" ? 8 : undefined}
              maxLength={name === "password" ? 72 : undefined}
              defaultValue={values[name]} required={name !== "phone"} />}
        </label>
      ))}
      <button disabled={saving}>{saving ? "Saving…" : submitLabel}</button>
      <p role="status" aria-live="polite">{message}</p>
    </form>
  );
}

export default function Dashboard() {
  const [user, setUser] = useState(storedUser);
  const [hospitals, setHospitals] = useState([]);
  const [selected, setSelected] = useState("");
  const [hospitalFilter, setHospitalFilter] = useState("");
  const [details, setDetails] = useState(null);
  const [dept, setDept] = useState("");
  const [notice, setNotice] = useState("");
  const isAdmin = user?.role === "admin";
  const canManage = isAdmin || user?.role === "staff";
  const id = isAdmin ? selected : user?.hospital;
  const send = (path, method, body) => api(path, method, body, user.token);
  const load = () => send("/hospitals/all").then((data) => {
    setHospitals(data);
    setNotice("");
  }).catch((error) => setNotice(error.message));
  const runAdminAction = async (action) => {
    setNotice("");
    try {
      await action();
      await load();
    } catch (error) {
      setNotice(error.message || "Unable to update the hospital.");
    }
  };

  useEffect(() => { if (isAdmin) load(); }, [user]);

  const loadDetails = () => send(`/hospitals/${id}/manage`).then(setDetails);
  useEffect(() => {
    setDetails(null);
    setDept("");
    if (!user || !id) return;
    let current = true;
    send(`/hospitals/${id}/manage`)
      .then((data) => current && setDetails(data))
      .catch((error) => current && setNotice(error.message));
    return () => { current = false; };
  }, [user, id]);

  function logout() {
    sessionStorage.removeItem("user");
    setUser(null);
  }

  if (!canManage) {
    return (
      <main className="dashboard-page">
        <section className="page-intro">
          <p className="eyebrow">HOSPITAL PORTAL</p>
          <h1>Manage hospital availability</h1>
          <p>Staff and administrators can update bed availability, departments, doctors, and incoming patient requests.</p>
        </section>
        <Form title="Staff / admin sign in" submitLabel="Sign in"
          fields={[["email", "Email", "email"], ["password", "Password", "password"]]}
          onSave={async (values) => {
            const data = await api("/auth/login", "POST", values);
            if (!["admin", "staff"].includes(data.role)) throw new Error("Patient and doctor accounts use the patient / doctor portal.");
            sessionStorage.setItem("user", JSON.stringify(data));
            setUser(data);
          }} />
        <p className="portal-help">Patient or doctor? <a href="#portal">Open the patient / doctor portal</a>.</p>
      </main>
    );
  }

  const current = hospitals.find((h) => h._id === selected);
  const visibleHospitals = hospitals.filter((hospital) =>
    `${hospital.name} ${hospital.address} ${hospital.source?.provider === "openstreetmap" ? "OSM" : ""}`
      .toLowerCase().includes(hospitalFilter.trim().toLowerCase()));
  return (
    <main className="dashboard-page">
      <header className="dashboard-heading">
        <div>
          <p className="eyebrow">HOSPITAL PORTAL</p>
          <h1>Welcome, {user.name}</h1>
          <p>Signed in as {user.role}. Keep hospital information current for patients and staff.</p>
        </div>
        <button type="button" className="button-secondary" onClick={logout}>Sign out</button>
      </header>

      {notice && <p className="notice" role="status" aria-live="polite">{notice}</p>}

      {isAdmin && <>
        <section className="directory-import-note">
          <h2>Import real hospital listings</h2>
          <p>Run this from the server folder to import named OpenStreetMap hospital listings across India:</p>
          <code>npm run import:osm</code>
          <p>Imported listings are unverified and do not include reliable live bed or doctor availability. Confirm each facility, add its departments and bed data, and then verify it before it appears in patient search.</p>
          <p>Source data: © OpenStreetMap contributors, available under the Open Database License (ODbL).</p>
        </section>
        <Form title="Add hospital"
          fields={[["name", "Name"], ["address", "Address"], ["phone", "Phone"],
            ["lat", "Latitude", "number"], ["lng", "Longitude", "number"]]}
          onSave={async ({ lat, lng, ...rest }) => {
            await send("/hospitals", "POST",
              { ...rest, location: { type: "Point", coordinates: [+lng, +lat] } });
            await load();
          }} />
        <div className="section-heading">
          <div><p className="eyebrow">ADMINISTRATION</p><h2>Manage hospitals</h2></div>
          <span>{hospitals.length} total</span>
        </div>
        <label>Find a hospital
          <input type="search" value={hospitalFilter} onChange={(e) => setHospitalFilter(e.target.value)}
            maxLength="200" placeholder="Search imported and managed hospitals" />
        </label>
        <select value={selected} onChange={(e) => setSelected(e.target.value)}>
          <option value="">Choose a hospital</option>
          {visibleHospitals.map((h) => <option key={h._id} value={h._id}>
            {h.name} · {h.verified ? "verified" : "pending"}
            {h.source?.provider === "openstreetmap" ? " · OSM" : ""}
          </option>)}
        </select>
        {hospitalFilter && !visibleHospitals.length && <p className="empty-state">No hospitals match that search.</p>}
        {!hospitals.length && <p className="empty-state">No hospitals yet. Add one above to begin setup.</p>}
        {current && <section className="hospital-actions">
          <p><strong>{current.name}</strong> · {current.address}</p>
          {current.source?.provider === "openstreetmap" && <p>
            Imported from <a href={`https://www.openstreetmap.org/${current.source.osmType}/${current.source.osmId}`}
              target="_blank" rel="noreferrer">OpenStreetMap</a>. Confirm the facility and its contact details before verification.
          </p>}
          <p>Verification: <span className={`status-pill status-${current.verified ? "accepted" : "pending"}`}>
            {current.verified ? "verified" : "pending"}
          </span></p>
          <Form key={`hospital-details-${id}`} title="Edit hospital details"
            values={{
              name: current.name,
              address: current.address,
              phone: current.phone || "",
              lat: current.location.coordinates[1],
              lng: current.location.coordinates[0]
            }}
            fields={[["name", "Name"], ["address", "Address"], ["phone", "Phone (optional)"],
              ["lat", "Latitude", "number"], ["lng", "Longitude", "number"]]}
            onSave={async ({ lat, lng, ...rest }) => {
              await send(`/hospitals/${id}`, "PUT",
                { ...rest, location: { type: "Point", coordinates: [+lng, +lat] } });
              await load();
            }} />
          <button onClick={() => runAdminAction(async () => {
            await send(`/hospitals/${id}`, "PUT", { verified: !current.verified });
          })}>{current.verified ? "Unverify hospital" : "Verify hospital"}</button>{" "}
          <button className="button-danger" onClick={() => runAdminAction(async () => {
            if (!confirm(`Delete ${current.name}?`)) return;
            await send(`/hospitals/${id}`, "DELETE");
            setSelected("");
          })}>Delete hospital</button>
        </section>}
      </>}

      {id && details && <div key={id}>
        <Incoming send={send} hospital={id} />
        {["general", "icu", "ventilator"].map((type) => (
          <Form key={type} title={`${type} beds`}
            values={details.beds.find((b) => b.type === type)}
            fields={[["total", "Total beds", "number"], ["available", "Available now", "number"],
              ["nextFreeInMin", "Next bed free in (minutes, 0 if unknown)", "number"]]}
            onSave={async ({ total, available, nextFreeInMin }) => {
              await send(`/hospitals/${id}/beds/${type}`, "PUT",
                { total: +total, available: +available, nextFreeInMin: +nextFreeInMin });
              await loadDetails();
            }} />
        ))}
        <h3>Departments</h3>
        <select value={dept} onChange={(e) => setDept(e.target.value)}>
          <option value="">New department</option>
          {details.departments.map((d) => <option key={d._id}>{d.name}</option>)}
        </select>
        <Form key={dept} title={dept || "New department"}
          values={(() => {
            const d = details.departments.find((x) => x.name === dept);
            return d && { ...d, treatments: d.treatments.join(", "), doctorOnDuty: d.doctorOnDuty ? "yes" : "no" };
          })()}
          fields={[["name", "Department name"], ["treatments", "Treatments (comma separated)"],
            ["doctorOnDuty", "Doctor on duty", "text", ["yes", "no"]],
            ["avgWaitMin", "Average wait (minutes)", "number"]]}
          onSave={async ({ name, treatments, doctorOnDuty, avgWaitMin }) => {
            await send(`/hospitals/${id}/departments/${encodeURIComponent(name.trim())}`, "PUT", {
              treatments: treatments.split(",").map((t) => t.trim()).filter(Boolean),
              doctorOnDuty: doctorOnDuty === "yes",
              avgWaitMin: +avgWaitMin
            });
            await loadDetails();
          }} />
        {isAdmin && <Form title="Add doctor"
          fields={[["name", "Name"], ["email", "Email", "email"], ["password", "Password (8+)", "password"],
            ["department", "Department"]]}
          onSave={(values) => send("/care/doctors", "POST", { ...values, hospital: id })} />}
        {isAdmin && <Form title="Create staff account"
          fields={[["name", "Name"], ["email", "Email", "email"], ["password", "Password (8+)", "password"]]}
          onSave={(values) => send(`/hospitals/${id}/staff`, "POST", values)} />}
      </div>}
    </main>
  );
}
