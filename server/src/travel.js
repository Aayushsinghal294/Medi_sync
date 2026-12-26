const cache = new Map();   // key -> { min, at }
const TTL_MS = 2 * 60 * 1000;

// Returns minutes with live traffic, or null if TomTom is unavailable
export async function trafficMinutes(from, to) {
  const key = process.env.TOMTOM_KEY;
  if (!key) return null;
  const route = `${from.lat.toFixed(4)},${from.lng.toFixed(4)}:${to.lat},${to.lng}`;
  const hit = cache.get(route);
  if (hit && Date.now() - hit.at < TTL_MS) return hit.min;
  try {
    const res = await fetch(
      `https://api.tomtom.com/routing/1/calculateRoute/${route}/json?traffic=true&routeRepresentation=summaryOnly&key=${key}`,
      { signal: AbortSignal.timeout(4000) }
    );
    if (!res.ok) throw new Error(`TomTom ${res.status}`);
    const data = await res.json();
    const min = Math.round(data.routes[0].summary.travelTimeInSeconds / 60);
    if (cache.size > 1000) cache.clear();
    cache.set(route, { min, at: Date.now() });
    return min;
  } catch (err) {
    console.error("Traffic lookup failed:", err.message);
    return null;
  }
}
