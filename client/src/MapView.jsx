import { useEffect } from "react";
import { MapContainer, TileLayer, CircleMarker, Popup, useMap } from "react-leaflet";
import "leaflet/dist/leaflet.css";

function FitResults({ position, hospitals }) {
  const map = useMap();
  useEffect(() => {
    const points = [position, ...hospitals.map((h) => [h.lat, h.lng])];
    map.fitBounds(points, { padding: [28, 28], maxZoom: 12 });
  }, [map, position, hospitals]);
  return null;
}

export default function MapView({ position, hospitals }) {
  return (
    <section className="map-panel" aria-label="Map of your location and nearby hospitals">
      <MapContainer center={position} zoom={12} style={{ height: 320, margin: "1rem 0" }}>
        <FitResults position={position} hospitals={hospitals} />
        <TileLayer url="https://tile.openstreetmap.org/{z}/{x}/{y}.png"
          attribution="&copy; OpenStreetMap contributors" />
        <CircleMarker center={position} radius={8} pathOptions={{ color: "#1565c0" }}>
          <Popup>You</Popup>
        </CircleMarker>
        {hospitals.map((h) => (
          <CircleMarker key={h.id} center={[h.lat, h.lng]} radius={10} pathOptions={{ color: "#c62828" }}>
            <Popup>{h.name}: about {h.timeToCare} min to care</Popup>
          </CircleMarker>
        ))}
      </MapContainer>
      <div className="map-legend" aria-label="Map legend">
        <span><i className="map-key user-key" aria-hidden="true" />Your location</span>
        <span><i className="map-key hospital-key" aria-hidden="true" />Nearby hospitals</span>
      </div>
    </section>
  );
}
