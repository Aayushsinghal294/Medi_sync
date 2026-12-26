import { useEffect, useState } from "react";
import Search from "./Search.jsx";
import Dashboard from "./Dashboard.jsx";

export default function App() {
  const [hash, setHash] = useState(location.hash);
  useEffect(() => {
    const update = () => setHash(location.hash);
    addEventListener("hashchange", update);
    return () => removeEventListener("hashchange", update);
  }, []);
  return hash === "#admin" ? <Dashboard /> : <Search />;
}
