export function isIndianRegion(relation) {
  return typeof relation?.tags?.["ISO3166-2"] === "string" &&
    /^IN-[A-Z0-9-]+$/.test(relation.tags["ISO3166-2"]);
}

export function mapOsmHospital(element, regionName) {
  const tags = element?.tags || {};
  const latitude = element?.lat ?? element?.center?.lat;
  const longitude = element?.lon ?? element?.center?.lon;
  const name = typeof tags.name === "string" ? tags.name.trim() : "";
  if (!name || !Number.isFinite(latitude) || !Number.isFinite(longitude)) return null;
  if (!["node", "way", "relation"].includes(element.type) || element.id == null) return null;

  const street = [tags["addr:housenumber"], tags["addr:street"]].filter(Boolean).join(" ");
  const addressParts = [
    street,
    tags["addr:suburb"] || tags["addr:city"] || tags["addr:district"],
    tags["addr:state"] || regionName,
    tags["addr:postcode"],
    "India"
  ].filter(Boolean);
  const address = tags["addr:full"]?.trim() || [...new Set(addressParts)].join(", ");

  return {
    name,
    address: address || `Address not listed, ${regionName}, India`,
    phone: tags.phone || tags["contact:phone"] || "",
    location: { type: "Point", coordinates: [longitude, latitude] },
    source: {
      provider: "openstreetmap",
      osmType: element.type,
      osmId: String(element.id)
    }
  };
}
