import { useEffect, useState } from "react";

export default function BedRequest({ api, hospital, bedType, etaMin, patientName = "" }) {
  const [open, setOpen] = useState(false);
  const [id, setId] = useState("");
  const [status, setStatus] = useState("");
  const [sending, setSending] = useState(false);

  useEffect(() => {
    if (!id) return;
    const timer = setInterval(async () => {
      try {
        const res = await fetch(`${api}/requests/${id}/status`);
        const data = await res.json();
        if (!res.ok) throw new Error(data.message);
        setStatus(data.status);
      } catch {
        setStatus("status update unavailable; please call the hospital");
      }
    }, 10000);
    return () => clearInterval(timer);
  }, [api, id]);

  async function send(e) {
    e.preventDefault();
    const form = e.currentTarget;
    const fields = Object.fromEntries(new FormData(form));
    setSending(true);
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
      setStatus(err.message || "Unable to send your request. Please call the hospital.");
    } finally {
      setSending(false);
    }
  }

  if (id) return <p className="request-confirmation" role="status" aria-live="polite">
    Request status: <strong>{status}</strong>. This is not a guaranteed bed, so call the hospital.
  </p>;
  if (!open) return <p><button className="button-secondary" onClick={() => setOpen(true)}>Tell hospital I am coming</button></p>;
  return (
    <form className="request-form" onSubmit={send}>
      <label>Patient name
        <input name="name" autoComplete="name" defaultValue={patientName} maxLength="100" required />
      </label>
      <label>Phone number
        <input name="phone" type="tel" autoComplete="tel" placeholder="+919876543210"
          pattern="[+]?[0-9]{10,15}" title="Enter 10 to 15 digits, optionally starting with +"
          maxLength="16" required />
      </label>
      <button disabled={sending}>{sending ? "Sending…" : "Send request"}</button>
      <p role="status" aria-live="polite">{status}</p>
    </form>
  );
}
