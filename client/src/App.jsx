import { useEffect, useState } from "react";
import Search from "./Search.jsx";
import Dashboard from "./Dashboard.jsx";
import Portal from "./Portal.jsx";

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
        <a className="brand" href="#" aria-label="MediSync home">
          <span className="brand-mark" aria-hidden="true">M</span>
          <span>MediSync</span>
        </a>
        <nav className="main-nav" aria-label="Main navigation">
          <a href="#" aria-current={page === "#search" ? "page" : undefined}>Find care</a>
          <a href="#portal" aria-current={page === "#portal" ? "page" : undefined}>Patient &amp; doctor</a>
          <a href="#admin" aria-current={page === "#admin" ? "page" : undefined}>Hospital portal</a>
        </nav>
      </header>
      <div className="page-content">
        {page === "#admin" ? <Dashboard /> : page === "#portal" ? <Portal /> : <Search />}
      </div>
      <footer className="site-footer">
        <span>Hospital availability can change. Please confirm directly before travelling.</span>
        <a href="tel:108">Emergency? Call 108</a>
      </footer>
    </div>
  );
}
