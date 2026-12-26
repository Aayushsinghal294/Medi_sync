import { MapContainer, TileLayer, CircleMarker, Popup } from "react-leaflet";
import "leaflet/dist/leaflet.css";

export default function MapView({ position, hospitals }) {
  return (
    <MapContainer center={position} zoom={12} style={{ height: 320, margin: "1rem 0" }}>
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
  );
}
