import { useState } from "react";
import MapView from "./MapView.jsx";

const API = "http://localhost:5000/api";

export default function App() {
  const [treatment, setTreatment] = useState("");
  const [bed, setBed] = useState("general");
  const [results, setResults] = useState(null);
  const [message, setMessage] = useState("");
  const [position, setPosition] = useState(null);

  function search(e) {
    e.preventDefault();
    setResults(null);
    setMessage("Searching…");
    navigator.geolocation.getCurrentPosition(
      async ({ coords }) => {
        try {
          const query = new URLSearchParams({
            lat: coords.latitude, lng: coords.longitude, treatment, bed
          });
          const res = await fetch(`${API}/search?${query}`);
          const data = await res.json();
          if (!res.ok) throw new Error(data.message);
          setPosition([coords.latitude, coords.longitude]);
          setResults(data);
          setMessage(data.length ? "" : "No match found. In an emergency, call 108 or 112.");
        } catch {
          setMessage("Search failed. In an emergency, call 108 or 112.");
        }
      },
      () => setMessage("Please allow location access. In an emergency, call 108 or 112.")
    );
  }

  return (
    <main>
      <a className="emergency" href="tel:108">Emergency? Call ambulance 108</a>
      <h1>Find the fastest care</h1>
      <form onSubmit={search}>
        <input required value={treatment} onChange={(e) => setTreatment(e.target.value)}
          placeholder="e.g. cardiology or heart attack" />
        <select value={bed} onChange={(e) => setBed(e.target.value)}>
          <option value="general">General bed</option>
          <option value="icu">ICU</option>
          <option value="ventilator">Ventilator</option>
        </select>
        <button>Search</button>
      </form>
      <p>{message}</p>
      {results?.length > 0 && <MapView position={position} hospitals={results} />}
      {results?.map((h) => (
        <article key={h.id}>
          <h2>{h.name}</h2>
          <p>About {h.timeToCare} min to care · {h.km} km · {h.bedsAvailable} beds free</p>
          <p>Travel {h.travelMin} min ({h.liveTraffic ? "live traffic" : "rough estimate"})</p>
          <p>{h.address}</p>
          <p className={h.stale ? "stale" : ""}>Updated {h.updatedMinAgo} min ago. Call before you go.</p>
          <a href={`tel:${h.phone}`}>Call hospital</a>{" · "}
          <a href={`https://www.google.com/maps/dir/?api=1&destination=${h.lat},${h.lng}`}
            target="_blank" rel="noreferrer">Directions</a>
        </article>
      ))}
    </main>
  );
}
