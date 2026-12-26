import test from "node:test";
import assert from "node:assert/strict";
import { isIndianRegion, mapOsmHospital } from "../src/osmHospitalMapper.js";
import { schemas } from "../src/validate.js";

test("accepts only India state and union-territory OSM boundaries", () => {
  assert.equal(isIndianRegion({ tags: { "ISO3166-2": "IN-DL" } }), true);
  assert.equal(isIndianRegion({ tags: { "ISO3166-2": "CN-XZ" } }), false);
  assert.equal(isIndianRegion({ tags: {} }), false);
});

test("maps a named OSM hospital to an unverified import record", () => {
  const hospital = mapOsmHospital({
    type: "way",
    id: 123,
    center: { lat: 28.6, lon: 77.2 },
    tags: {
      name: "  Example Hospital ",
      "addr:street": "Main Road",
      "addr:city": "Delhi",
      phone: "+91 12345678"
    }
  }, "Delhi");

  assert.deepEqual(hospital, {
    name: "Example Hospital",
    address: "Main Road, Delhi, India",
    phone: "+91 12345678",
    location: { type: "Point", coordinates: [77.2, 28.6] },
    source: { provider: "openstreetmap", osmType: "way", osmId: "123" }
  });
});

test("skips unnamed or ungeolocated OSM elements rather than inventing details", () => {
  assert.equal(mapOsmHospital({
    type: "node", id: 1, lat: 28.6, lon: 77.2, tags: {}
  }, "Delhi"), null);
  assert.equal(mapOsmHospital({
    type: "relation", id: 2, tags: { name: "Unnamed coordinates" }
  }, "Delhi"), null);
});

test("hospital validation accepts listings without a published phone number", () => {
  const hospital = mapOsmHospital({
    type: "node",
    id: 456,
    lat: 28.6,
    lon: 77.2,
    tags: { name: "Phone not listed hospital" }
  }, "Delhi");
  const result = schemas.hospital.safeParse({ ...hospital, verified: false });

  assert.equal(result.success, true);
});
