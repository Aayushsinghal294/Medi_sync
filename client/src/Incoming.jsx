import { useEffect, useState } from "react";

export default function Incoming({ send, hospital }) {
  const [list, setList] = useState([]);
  const [error, setError] = useState("");

  const load = () => send(`/requests/hospital/${hospital}`)
    .then((data) => { setList(data); setError(""); })
    .catch((err) => setError(err.message));

  useEffect(() => {
    load();
    const timer = setInterval(load, 10000);
    return () => clearInterval(timer);
  }, [hospital]);

  const decide = (id, status) =>
    send(`/requests/${id}`, "PUT", { status }).then(load).catch((err) => setError(err.message));

  return (
    <section className="incoming-section">
      <div className="section-heading">
        <div><p className="eyebrow">LIVE QUEUE</p><h2>Incoming patients</h2></div>
        <span>{list.length} requests</span>
      </div>
      {error && <p className="notice" role="alert">{error}</p>}
      {!list.length && !error && <p className="empty-state">No patient requests at the moment.</p>}
      <div className="incoming-list">
        {list.map((r) => (
        <article className="incoming-patient" key={r._id}>
          <div className="appointment-topline">
            <h3>{r.name}</h3>
            <span className={`status-pill status-${r.status}`}>{r.status}</span>
          </div>
          <p><a href={`tel:${r.phone}`}>{r.phone}</a> · {r.bedType} · about {r.etaMin} min away</p>
          <p className="muted">Request sent at {new Date(r.createdAt).toLocaleTimeString()}</p>
          {r.status === "pending" ? (
            <>
              <button type="button" onClick={() => decide(r._id, "accepted")}>Accept</button>{" "}
              <button type="button" className="button-secondary" onClick={() => decide(r._id, "declined")}>Decline</button>
            </>
          ) : null}
        </article>
        ))}
      </div>
    </section>
  );
}
