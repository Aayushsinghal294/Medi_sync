import { useEffect, useState } from "react";
import Search from "./Search.jsx";
import Dashboard from "./Dashboard.jsx";
import PatientAccount from "./PatientAccount.jsx";

export default function App() {
  const [hash, setHash] = useState(location.hash);
  useEffect(() => {
    const update = () => setHash(location.hash);
    addEventListener("hashchange", update);
    return () => removeEventListener("hashchange", update);
  }, []);
  const page = hash || "#search";

  return (
    <div className="app-shell">
      <header className="site-header">
        <a className="brand" href="#search" aria-label="MediSync home">
          <span className="brand-mark" aria-hidden="true">M</span>
          <span>MediSync</span>
        </a>
        <nav className="site-nav" aria-label="Main navigation">
          <a href="#search" aria-current={page === "#search" ? "page" : undefined}>Find care</a>
          <a href="#account" aria-current={page === "#account" ? "page" : undefined}>Patient account</a>
          <a href="#admin" aria-current={page === "#admin" ? "page" : undefined}>Hospital portal</a>
        </nav>
      </header>

      {page === "#admin"
        ? <Dashboard />
        : page === "#account"
          ? <PatientAccount />
          : <Search />}

      <footer className="site-footer">
        <span>Availability can change. Please call the hospital before travelling.</span>
        <a href="tel:108">Emergency? Call 108</a>
      </footer>
    </div>
  );
}
