import { useEffect, useState } from "react";

export default function BedRequest({ api, hospital, bedType, etaMin }) {
  const [open, setOpen] = useState(false);
  const [id, setId] = useState("");
  const [status, setStatus] = useState("");

  useEffect(() => {
    if (!id) return;
    const timer = setInterval(async () => {
      const res = await fetch(`${api}/requests/${id}/status`).catch(() => null);
      if (res?.ok) setStatus((await res.json()).status);
    }, 10000);
    return () => clearInterval(timer);
  }, [api, id]);

  async function send(e) {
    e.preventDefault();
    const fields = Object.fromEntries(new FormData(e.currentTarget));
    try {
      const res = await fetch(`${api}/requests`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...fields, hospital, bedType, etaMin })
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message);
      setId(data.id);
      setStatus("pending");
    } catch (err) {
      setStatus(err.message);
    }
  }

  if (id) return <p role="status">Request {status}. This is not a guaranteed bed, so call the hospital.</p>;
  if (!open) return <p><button onClick={() => setOpen(true)}>Tell hospital I am coming</button></p>;
  return (
    <form onSubmit={send}>
      <input name="name" placeholder="Patient name" required />
      <input name="phone" type="tel" placeholder="Phone number" required />
      <button>Send request</button>
      <p role="status">{status}</p>
    </form>
  );
}
