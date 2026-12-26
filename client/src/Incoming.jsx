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
    <section>
      <h3>Incoming patients</h3>
      {error && <p>{error}</p>}
      {!list.length && <p>No requests.</p>}
      {list.map((r) => (
        <article key={r._id}>
          <p>{r.name} · {r.phone} · {r.bedType} · about {r.etaMin} min away when sent at {new Date(r.createdAt).toLocaleTimeString()}</p>
          {r.status === "pending" ? (
            <>
              <button onClick={() => decide(r._id, "accepted")}>Accept</button>{" "}
              <button onClick={() => decide(r._id, "declined")}>Decline</button>
            </>
          ) : <p>{r.status}</p>}
        </article>
      ))}
    </section>
  );
}
