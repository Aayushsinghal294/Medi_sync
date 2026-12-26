import { useEffect, useRef, useState } from "react";
import { io } from "socket.io-client";
import BedRequest from "./BedRequest.jsx";
import { AnimatePresence, motion, MotionConfig } from "framer-motion";
import Hero from "./Hero.jsx";
import MapView from "./MapView.jsx";

const SERVER = import.meta.env.VITE_API_URL || "http://localhost:5000";
const API = `${SERVER}/api`;

function bedTypeLabel(type) {
  return type === "icu" ? "ICU" : type === "ventilator" ? "ventilator" : "general";
}

export default function Search({ onContextChange, searchRequest, onSearchRequestHandled }) {
  const [treatment, setTreatment] = useState("");
  const [bed, setBed] = useState("general");
  const [results, setResults] = useState(null);
  const [message, setMessage] = useState("");
  const [liveStatus, setLiveStatus] = useState("");
  const [searchedBed, setSearchedBed] = useState("general");
  const [position, setPosition] = useState(null);
  const [hasSearched, setHasSearched] = useState(false);
  const [patientName] = useState(() => {
    try {
      const patient = JSON.parse(sessionStorage.getItem("portal") || "null");
      return patient?.role === "patient" ? patient.name : "";
    } catch {
      return "";
    }
  });

  const lastQuery = useRef(null);
  const resultsRef = useRef(null);
  const scrollAfterSearchRef = useRef(false);

  useEffect(() => {
    const status = message === "Searching…"
      ? "searching"
      : results !== null
        ? "complete"
        : hasSearched
          ? "failed"
          : "idle";
    onContextChange({
      search: {
        status,
        hasSearched,
        count: results?.length || 0,
        results: (results || []).slice(0, 3).map((hospital) => ({
          name: hospital.name,
          rankingScore: hospital.rankingScore,
          timeToCare: hospital.timeToCare
        }))
      }
    });
  }, [hasSearched, message, onContextChange, results]);

  useEffect(() => {
    if (results !== null && scrollAfterSearchRef.current) {
      resultsRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
      scrollAfterSearchRef.current = false;
    }
  }, [results]);

  // Refresh the shown results when a hospital changes its data
  useEffect(() => {
    const socket = io(SERVER);
    socket.on("connect", () => setLiveStatus(""));
    socket.on("connect_error", () => setLiveStatus("Live refresh is unavailable. You can search again for current results."));
    socket.on("updated", async () => {
      if (!lastQuery.current) return;
      try {
        const res = await fetch(`${API}/search?${lastQuery.current}`);
        if (!res.ok) throw new Error("Refresh failed");
        const data = await res.json();
        setResults(data);
        setMessage(data.length ? "" : "No match found. In an emergency, call 108 or 112.");
        setLiveStatus("");
      } catch {
        setLiveStatus("Could not refresh results. Search again to check current availability.");
      }
    });
    return () => socket.disconnect();
  }, []);

  function executeSearch(searchTreatment, searchBed, fromAssistant = false) {
    scrollAfterSearchRef.current = fromAssistant;
    lastQuery.current = null;
    setHasSearched(true);
    setResults(null);
    setSearchedBed(searchBed);
    if (!navigator.geolocation) {
      setMessage("This browser cannot share your location. In an emergency, call 108 or 112.");
      return;
    }
    setMessage("Searching…");
    navigator.geolocation.getCurrentPosition(
      async ({ coords }) => {
        try {
          const query = new URLSearchParams({
            lat: coords.latitude, lng: coords.longitude, treatment: searchTreatment, bed: searchBed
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
      (error) => {
        const reason = error.code === error.PERMISSION_DENIED
          ? "Please allow location access."
          : error.code === error.TIMEOUT
            ? "Location lookup timed out. Please try again."
            : "Your location is unavailable. Please try again.";
        setMessage(`${reason} In an emergency, call 108 or 112.`);
      },
      { enableHighAccuracy: false, timeout: 12000, maximumAge: 60000 }
    );
  }

  function search(e) {
    e.preventDefault();
    executeSearch(treatment, bed);
  }

  useEffect(() => {
    if (!searchRequest) return;
    setTreatment(searchRequest.treatment);
    setBed(searchRequest.bed);
    executeSearch(searchRequest.treatment, searchRequest.bed, true);
    onSearchRequestHandled();
  }, [searchRequest]);

  const busy = message === "Searching…";

  return (
    <MotionConfig reducedMotion="user">
      <a className="emergency" href="tel:108">Emergency? Call ambulance 108</a>
      <Hero busy={busy} />
      <main className="patient">
        <form className="search" onSubmit={search}>
          <div className="search-heading">
            <div>
              <p className="eyebrow">PERSONALISED NEARBY SEARCH</p>
              <h2>What kind of care do you need?</h2>
            </div>
            <p className="location-note">
              <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 21s7-6.1 7-12a7 7 0 1 0-14 0c0 5.9 7 12 7 12Z" /><circle cx="12" cy="9" r="2.3" /></svg>
              Your location helps find nearby care
            </p>
          </div>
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
          <button className="search-button" disabled={busy}>
            {busy ? "Searching…" : "Find hospitals"}
            {!busy && <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12h13M13 6l6 6-6 6" /></svg>}
          </button>
        </form>
        <p className="search-status" role="status" aria-live="polite">{busy ? "" : message}</p>
        {liveStatus && <p className="live-status" role="status" aria-live="polite">{liveStatus}</p>}
        <div ref={resultsRef} id="search-results" className="search-results">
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
                {h.source?.provider === "openstreetmap" && <p className="source-attribution">
                  Directory listing from <a href="https://www.openstreetmap.org/copyright"
                    target="_blank" rel="noreferrer">© OpenStreetMap contributors (ODbL)</a>.
                </p>}
                <section className="match-breakdown" aria-label={`Why ${h.name} matches`}>
                  <div className="match-heading">
                    <h3>Why this matches</h3>
                    <strong>{h.rankingScore}/100 match score</strong>
                  </div>
                  <p>Verified hospital with {h.departmentName} care and an on-duty doctor.</p>
                  <p>
                    {h.bedsAvailable > 0
                      ? `${bedTypeLabel(h.bedType)} bed currently listed as available.`
                      : `${bedTypeLabel(h.bedType)} bed wait estimate: ${h.bedWaitMin} min.`}
                    {" "}Doctor wait estimate: {h.doctorWaitMin} min.
                  </p>
                  <ul>
                    {h.rankingFactors.map((factor) => (
                      <li key={factor.name}>
                        <span>{factor.name}: {factor.detail}</span>
                        <b>{factor.points}/{factor.maxPoints}</b>
                      </li>
                    ))}
                  </ul>
                </section>
                <p className="actions">
                  {h.phone
                    ? <a href={`tel:${h.phone}`}>Call hospital</a>
                    : <span>Phone not listed</span>}
                  <a href={`https://www.google.com/maps/dir/?api=1&destination=${h.lat},${h.lng}`}
                    target="_blank" rel="noreferrer">Directions</a>
                </p>
                <BedRequest api={API} hospital={h.id} bedType={searchedBed}
                  etaMin={h.travelMin} patientName={patientName} />
              </div>
            </motion.article>
            ))}
          </AnimatePresence>
        </div>
      </main>
    </MotionConfig>
  );
}
