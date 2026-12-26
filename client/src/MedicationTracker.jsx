import { useCallback, useEffect, useState } from "react";

function localDateKey() {
  const now = new Date();
  const month = String(now.getMonth() + 1).padStart(2, "0");
  const day = String(now.getDate()).padStart(2, "0");
  return `${now.getFullYear()}-${month}-${day}`;
}

function timeLabel(value) {
  const [hours, minutes] = value.split(":").map(Number);
  return new Date(2000, 0, 1, hours, minutes).toLocaleTimeString([], {
    hour: "numeric",
    minute: "2-digit"
  });
}

export default function MedicationTracker({ api }) {
  const [data, setData] = useState({ medications: [], doses: [], today: localDateKey() });
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [editing, setEditing] = useState(null);
  const [busyId, setBusyId] = useState("");
  const [message, setMessage] = useState("");
  const [clock, setClock] = useState(() => new Date());

  const load = useCallback(async () => {
    try {
      const next = await api(`/medications?dateKey=${localDateKey()}`);
      setData(next);
      setMessage("");
    } catch (error) {
      setMessage(error.message || "Unable to load your medication schedule.");
    } finally {
      setLoading(false);
    }
  }, [api]);

  useEffect(() => {
    load();
    const timer = setInterval(() => setClock(new Date()), 60000);
    return () => clearInterval(timer);
  }, [load]);

  const takenDoseKey = (medicationId, time) =>
    data.doses.some((dose) => String(dose.medication) === medicationId && dose.scheduledTime === time);

  const activeToday = data.medications.filter((medication) =>
    medication.status === "active" &&
    medication.startDate <= data.today &&
    (!medication.endDate || medication.endDate >= data.today));
  const scheduledCount = activeToday.reduce((total, medication) => total + medication.times.length, 0);
  const takenCount = activeToday.reduce((total, medication) =>
    total + medication.times.filter((time) => takenDoseKey(String(medication._id), time)).length, 0);

  async function submitMedication(event) {
    event.preventDefault();
    const form = event.currentTarget;
    const values = Object.fromEntries(new FormData(form));
    const times = values.times.split(",").map((time) => time.trim()).filter(Boolean);
    const actionId = editing ? String(editing._id) : "new";
    setBusyId(actionId);
    setMessage("");
    try {
      await api(editing ? `/medications/${actionId}` : "/medications", editing ? "PUT" : "POST", {
        name: values.name,
        dosage: values.dosage,
        times,
        startDate: values.startDate,
        endDate: values.endDate || undefined,
        instructions: values.instructions
      });
      form.reset();
      setShowForm(false);
      setEditing(null);
      await load();
      setMessage(editing ? "Medication schedule updated." : "Medication added to your personal tracker.");
    } catch (error) {
      setMessage(error.message || "Unable to add this medication.");
    } finally {
      setBusyId("");
    }
  }

  async function updateStatus(medication, status) {
    const id = String(medication._id);
    setBusyId(id);
    setMessage("");
    try {
      await api(`/medications/${id}/status`, "PUT", { status });
      await load();
      setMessage(status === "completed" ? `${medication.name} marked complete.` : `Schedule ${status}.`);
    } catch (error) {
      setMessage(error.message || "Unable to update this medication.");
    } finally {
      setBusyId("");
    }
  }

  async function markTaken(medication, time) {
    const id = String(medication._id);
    setBusyId(`${id}:${time}`);
    setMessage("");
    try {
      await api(`/medications/${id}/doses`, "POST", {
        dateKey: data.today,
        scheduledTime: time
      });
      await load();
    } catch (error) {
      setMessage(error.message || "Unable to record this dose.");
    } finally {
      setBusyId("");
    }
  }

  return (
    <section className="medication-tracker" aria-labelledby="medications-heading">
      <div className="medication-header">
        <div>
          <p className="eyebrow">YOUR DAILY ROUTINE</p>
          <h2 id="medications-heading">Medication tracker</h2>
          <p>Keep a personal schedule and check off doses as you take them.</p>
        </div>
        <button type="button" className="button-secondary" onClick={() => {
          setShowForm(!showForm);
          setMessage("");
        }}>{showForm ? "Close" : "Add medication"}</button>
      </div>

      <p className="medication-disclaimer">
        Personal tracking only — follow your clinician’s instructions and prescription label.
      </p>

      {scheduledCount > 0 && (
        <div className="medication-progress" aria-label={`${takenCount} of ${scheduledCount} doses logged today`}>
          <div className="medication-progress-copy">
            <strong>{takenCount} of {scheduledCount}</strong>
            <span>doses logged today</span>
          </div>
          <div className="progress-track"><span style={{ width: `${Math.round((takenCount / scheduledCount) * 100)}%` }} /></div>
        </div>
      )}

      {showForm && (
        <form className="medication-form" key={editing?._id || "new"} onSubmit={submitMedication}>
          <h3>{editing ? `Update ${editing.name}` : "Add to your schedule"}</h3>
          <label>Medication name
            <input name="name" maxLength="120" defaultValue={editing?.name}
              placeholder="Use the name on your prescription" required />
          </label>
          <label>Dose
            <input name="dosage" maxLength="100" defaultValue={editing?.dosage}
              placeholder="e.g. 1 tablet or 5 ml" required />
          </label>
          <label>Scheduled times
            <input name="times" defaultValue={editing?.times.join(", ")}
              placeholder="e.g. 08:00, 20:00" pattern="([01][0-9]|2[0-3]):[0-5][0-9](,\s*([01][0-9]|2[0-3]):[0-5][0-9])*"
              title="Enter one or more 24-hour times separated by commas" required />
          </label>
          <p className="form-hint">Use 24-hour time. Add up to 6 times, such as 08:00, 14:00, 20:00.</p>
          <div className="medication-dates">
            <label>Start date<input name="startDate" type="date"
              defaultValue={editing?.startDate || localDateKey()} required /></label>
            <label>End date <span className="optional-label">optional</span>
              <input name="endDate" type="date" min={editing?.startDate || localDateKey()}
                defaultValue={editing?.endDate || ""} />
            </label>
          </div>
          <label>Instructions <span className="optional-label">optional</span>
            <textarea name="instructions" maxLength="500" defaultValue={editing?.instructions}
              placeholder="For example, take with food (as directed)." />
          </label>
          <div className="medication-form-actions">
            <button disabled={busyId === (editing ? String(editing._id) : "new")}>
              {busyId ? "Saving…" : editing ? "Update schedule" : "Save schedule"}
            </button>
            <button type="button" className="button-secondary" onClick={() => {
              setShowForm(false);
              setEditing(null);
            }}>Cancel</button>
          </div>
        </form>
      )}

      {message && <p className="notice" role="status" aria-live="polite">{message}</p>}
      {loading && <p className="empty-state">Loading your schedule…</p>}
      {!loading && !data.medications.length && !showForm && (
        <div className="medication-empty">
          <span className="medication-empty-icon" aria-hidden="true">＋</span>
          <h3>Your routine, all in one place</h3>
          <p>Add a medication schedule to keep track of doses you have taken today.</p>
          <button type="button" onClick={() => setShowForm(true)}>Add your first medication</button>
        </div>
      )}

      <div className="medication-list">
        {data.medications.map((medication) => {
          const id = String(medication._id);
          const isBusy = busyId === id;
          const active = medication.status === "active" &&
            medication.startDate <= data.today &&
            (!medication.endDate || medication.endDate >= data.today);

          return (
            <article className={`medication-card medication-${medication.status}`} key={id}>
              <div className="medication-card-heading">
                <div className="medication-icon" aria-hidden="true">✚</div>
                <div className="medication-title">
                  <h3>{medication.name}</h3>
                  <p>{medication.dosage}</p>
                </div>
                <span className={`status-pill status-${medication.status === "paused" ? "pending" : medication.status}`}>
                  {medication.status}
                </span>
              </div>
              {medication.instructions && <p className="medication-instructions">{medication.instructions}</p>}
              <p className="medication-course">
                {medication.startDate}{medication.endDate ? ` – ${medication.endDate}` : " · no end date"}
              </p>
              <div className="dose-list">
                {medication.times.map((time) => {
                  const taken = takenDoseKey(id, time);
                  const doseDate = new Date(`${data.today}T${time}:00`);
                  const upcoming = doseDate.getTime() > clock.getTime();
                  return (
                    <div className={`dose-row ${taken ? "dose-taken" : ""}`} key={time}>
                      <div className="dose-time">
                        <strong>{timeLabel(time)}</strong>
                        <span>{taken ? "Logged today" : upcoming ? "Upcoming" : "Due"}</span>
                      </div>
                      {active && !taken && (
                        <button type="button" className="dose-action" disabled={busyId === `${id}:${time}`}
                          onClick={() => markTaken(medication, time)}>
                          {busyId === `${id}:${time}` ? "Saving…" : "Mark taken"}
                        </button>
                      )}
                      {taken && <span className="dose-check" aria-label="Taken">✓</span>}
                    </div>
                  );
                })}
              </div>
              {medication.status !== "completed" && (
                <div className="medication-actions">
                  <button type="button" className="text-action" disabled={isBusy}
                    onClick={() => {
                      setEditing(medication);
                      setShowForm(true);
                      setMessage("");
                    }}>Edit schedule</button>
                  <button type="button" className="text-action" disabled={isBusy}
                    onClick={() => updateStatus(medication, medication.status === "paused" ? "active" : "paused")}>
                    {medication.status === "paused" ? "Resume schedule" : "Pause schedule"}
                  </button>
                  <button type="button" className="text-action text-action-muted" disabled={isBusy}
                    onClick={() => {
                      if (confirm(`Mark ${medication.name} schedule as complete?`)) {
                        updateStatus(medication, "completed");
                      }
                    }}>Mark complete</button>
                </div>
              )}
            </article>
          );
        })}
      </div>
    </section>
  );
}
