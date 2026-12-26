export default function Hero({ busy }) {
  return (
    <header className={`hero ${busy ? "busy" : ""}`}>
      <div className="hero-copy">
        <p className="hero-eyebrow"><span className="hero-spark" aria-hidden="true" />CARE, CLOSER TO YOU</p>
        <h1>Find the right care, sooner.</h1>
        <p>See nearby hospital beds, on-duty doctors, and estimated travel time in one place.</p>
        <div className="hero-points" aria-label="What you can compare">
          <span><b>01</b> Bed availability</span>
          <span><b>02</b> Doctors on duty</span>
          <span><b>03</b> Travel estimates</span>
        </div>
      </div>
      <svg viewBox="0 0 400 90" role="img" aria-label="An ambulance driving to a hospital">
        <rect x="320" y="14" width="66" height="58" rx="4" fill="#fff" />
        <path className="beat" d="M346 24h14v12h12v14h-12v12h-14V50h-12V36h12z" fill="#D7263D" />
        <rect y="72" width="400" height="18" fill="#06262F" />
        <path className="lane" d="M0 81H400" stroke="#F4A300" strokeWidth="2" strokeDasharray="18 14" />
        <g className="van">
          <path d="M0 38h50l18 14v18H0z" fill="#fff" />
          <path d="M49 42l13 11H49z" fill="#0B3C49" />
          <rect y="59" width="68" height="5" fill="#D7263D" />
          <path d="M19 43h7v5h5v7h-5v5h-7v-5h-5v-7h5z" fill="#D7263D" />
          <rect className="siren" x="36" y="32" width="10" height="6" rx="2" />
          {[15, 53].map((x) => (
            <g key={x} className="wheel">
              <circle cx={x} cy="70" r="8" fill="#17252a" />
              <path d={`M${x - 5} 70h10M${x} 65v10`} stroke="#fff" strokeWidth="1.5" />
            </g>
          ))}
        </g>
      </svg>
    </header>
  );
}
