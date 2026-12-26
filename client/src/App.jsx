import { lazy, Suspense, useEffect, useState } from "react";
import Search from "./Search.jsx";
import Portal from "./Portal.jsx";

const CareAssistant = lazy(() => import("./CareAssistant.jsx"));
const Dashboard = lazy(() => import("./Dashboard.jsx"));

export default function App() {
  const [hash, setHash] = useState(location.hash);
  const [assistantContext, setAssistantContext] = useState({});
  const [assistantSearchRequest, setAssistantSearchRequest] = useState(null);
  useEffect(() => {
    const update = () => {
      setHash(location.hash);
      setAssistantContext({});
    };
    addEventListener("hashchange", update);
    return () => removeEventListener("hashchange", update);
  }, []);
  const page = hash || "#search";
  function requestAssistantSearch(searchRequest) {
    setAssistantContext({ search: { status: "searching", count: 0, results: [] } });
    setAssistantSearchRequest(searchRequest);
    if (page === "#portal") location.hash = "#";
  }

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
        <Suspense fallback={null}>
          {page === "#admin" ? <Dashboard /> : page === "#portal"
            ? <Portal onContextChange={setAssistantContext} />
            : <Search
              onContextChange={setAssistantContext}
              searchRequest={assistantSearchRequest}
              onSearchRequestHandled={() => setAssistantSearchRequest(null)}
            />}
        </Suspense>
      </div>
      {page !== "#admin" && (
        <Suspense fallback={null}>
          <CareAssistant
            page={page === "#portal" ? "portal" : "search"}
            context={assistantContext}
            onSearchRequest={requestAssistantSearch}
          />
        </Suspense>
      )}
      <footer className="site-footer">
        <span>Hospital availability can change. Please confirm directly before travelling.</span>
        <a href="tel:108">Emergency? Call 108</a>
      </footer>
    </div>
  );
}
