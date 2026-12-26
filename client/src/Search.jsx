import { useEffect, useRef, useState } from "react";
import { io } from "socket.io-client";
import BedRequest from "./BedRequest.jsx";
import { AnimatePresence, motion, MotionConfig } from "framer-motion";
import Hero from "./Hero.jsx";
import MapView from "./MapView.jsx";

const SERVER = import.meta.env.VITE_API_URL || "http://localhost:5000";
const API = `${SERVER}/api`;

export default function Search() {
  const [treatment, setTreatment] = useState("");
  const [bed, setBed] = useState("general");
  const [results, setResults] = useState(null);
  const [message, setMessage] = useState("");
  const [searchedBed, setSearchedBed] = useState("general");
  const [position, setPosition] = useState(null);

  const lastQuery = useRef(null);

  // Refresh the shown results when a hospital changes its data
  useEffect(() => {
    const socket = io(SERVER);
    socket.on("updated", async () => {
      if (!lastQuery.current) return;
      try {
        const res = await fetch(`${API}/search?${lastQuery.current}`);
        if (!res.ok) return;
        const data = await res.json();
        setResults(data);
        setMessage(data.length ? "" : "No match found. In an emergency, call 108 or 112.");
      } catch { /* keep the old results */ }
    });
    return () => socket.disconnect();
  }, []);

  function search(e) {
    e.preventDefault();
    setResults(null);
    setSearchedBed(bed);
    setMessage("Searching…");
    navigator.geolocation.getCurrentPosition(
      async ({ coords }) => {
        try {
          const query = new URLSearchParams({
            lat: coords.latitude, lng: coords.longitude, treatment, bed
          });
          lastQuery.current = query;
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

  const busy = message === "Searching…";

  return (
    <MotionConfig reducedMotion="user">
      <a className="emergency" href="tel:108">Emergency? Call ambulance 108</a>
      <Hero busy={busy} />
      <main className="patient">
        <form className="search" onSubmit={search}>
          <label>Problem or department
            <input required value={treatment} onChange={(e) => setTreatment(e.target.value)}
              placeholder="e.g. cardiology or heart attack" />
          </label>
          <label>Bed needed
            <select value={bed} onChange={(e) => setBed(e.target.value)}>
              <option value="general">General bed</option>
              <option value="icu">ICU</option>
              <option value="ventilator">Ventilator</option>
            </select>
          </label>
          <button disabled={busy}>{busy ? "Searching…" : "Find hospitals"}</button>
        </form>
        <p role="status">{busy ? "" : message}</p>
        {results?.length > 0 && <MapView position={position} hospitals={results} />}
        <AnimatePresence>
          {results?.map((h, i) => (
            // "layout" makes cards glide to their new place when the ranking changes
            <motion.article key={h.id} layout className={i === 0 ? "card best" : "card"}
              initial={{ opacity: 0, x: 60 }} animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -60 }}
              transition={{ type: "spring", damping: 22, delay: i * 0.08 }}>
              <div className="time"><strong>{h.timeToCare}</strong><span>min to care</span></div>
              <div>
                {i === 0 && <p className="tag">{h.stale ? "Top result, data is old" : "Fastest right now"}</p>}
                <h2>{h.name}</h2>
                <p>{h.address}</p>
                <p><b>{h.bedsAvailable}</b> beds free, {h.km} km away</p>
                <p>{h.travelMin} min drive ({h.liveTraffic ? "live traffic" : "rough estimate"})</p>
                <p className={h.stale ? "stale" : ""}>Updated {h.updatedMinAgo} min ago. Call before you go.</p>
                <p className="actions">
                  <a href={`tel:${h.phone}`}>Call hospital</a>
                  <a href={`https://www.google.com/maps/dir/?api=1&destination=${h.lat},${h.lng}`}
                    target="_blank" rel="noreferrer">Directions</a>
                </p>
                <BedRequest api={API} hospital={h.id} bedType={searchedBed} etaMin={h.travelMin} />
              </div>
            </motion.article>
          ))}
        </AnimatePresence>
      </main>
    </MotionConfig>
  );
}
