import "dotenv/config";
import mongoose from "mongoose";
import Hospital from "./models/Hospital.js";
import { isIndianRegion, mapOsmHospital } from "./osmHospitalMapper.js";

const OVERPASS_URL = process.env.OSM_OVERPASS_URL || "https://overpass-api.de/api/interpreter";
const USER_AGENT = "MediSync OSM directory importer (https://github.com/Aayushsinghal294/Medi_sync)";
const BATCH_SIZE = 500;
const REGION_DELAY_MS = 3000;
const RETRIES = 4;

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

async function overpass(query, description) {
  for (let attempt = 1; attempt <= RETRIES; attempt += 1) {
    try {
      const response = await fetch(OVERPASS_URL, {
        method: "POST",
        headers: {
          "Content-Type": "application/x-www-form-urlencoded;charset=UTF-8",
          "User-Agent": USER_AGENT
        },
        body: new URLSearchParams({ data: query }),
        signal: AbortSignal.timeout(120000)
      });
      if (!response.ok) {
        const retryable = response.status === 429 || response.status >= 500;
        if (!retryable || attempt === RETRIES) {
          const error = new Error(`OpenStreetMap Overpass returned HTTP ${response.status} for ${description}`);
          error.retryable = retryable;
          throw error;
        }
        const retryAfter = Number(response.headers.get("retry-after"));
        await sleep(Number.isFinite(retryAfter) && retryAfter > 0
          ? retryAfter * 1000
          : attempt * 5000);
        continue;
      }

      const data = await response.json();
      if (data.remark || !Array.isArray(data.elements)) {
        throw new Error(`OpenStreetMap Overpass returned invalid data for ${description}: ${data.remark || "missing elements"}`);
      }
      return data.elements;
    } catch (error) {
      if (error.retryable === false || attempt === RETRIES) throw error;
      await sleep(attempt * 5000);
    }
  }
  throw new Error(`OpenStreetMap import failed for ${description}`);
}

function regionQuery(relationId) {
  const areaId = 3600000000 + Number(relationId);
  return `[out:json][timeout:90];area(${areaId})->.region;(nwr["amenity"="hospital"]["name"](area.region);nwr["healthcare"="hospital"]["name"](area.region););out center tags;`;
}

async function saveRegion(elements, regionName) {
  const records = new Map();
  for (const element of elements) {
    const record = mapOsmHospital(element, regionName);
    if (record) records.set(`${record.source.osmType}/${record.source.osmId}`, record);
  }

  const hospitals = [...records.values()];
  for (let offset = 0; offset < hospitals.length; offset += BATCH_SIZE) {
    const batch = hospitals.slice(offset, offset + BATCH_SIZE);
    const updateExisting = batch.map((hospital) => ({
      updateOne: {
        filter: {
          "source.provider": "openstreetmap",
          "source.osmType": hospital.source.osmType,
          "source.osmId": hospital.source.osmId,
          verified: false
        },
        update: {
          $set: {
            name: hospital.name,
            address: hospital.address,
            phone: hospital.phone,
            location: hospital.location,
            "source.lastImportedAt": new Date()
          }
        }
      }
    }));
    const insertOrMarkSeen = batch.map((hospital) => ({
      updateOne: {
        filter: {
          "source.provider": "openstreetmap",
          "source.osmType": hospital.source.osmType,
          "source.osmId": hospital.source.osmId
        },
        update: {
          $set: { "source.lastImportedAt": new Date() },
          $setOnInsert: {
            name: hospital.name,
            address: hospital.address,
            phone: hospital.phone,
            location: hospital.location,
            verified: false,
            "source.provider": hospital.source.provider,
            "source.osmType": hospital.source.osmType,
            "source.osmId": hospital.source.osmId
          }
        },
        upsert: true
      }
    }));

    await Hospital.bulkWrite(updateExisting, { ordered: false });
    await Hospital.bulkWrite(insertOrMarkSeen, { ordered: false });
  }
  return hospitals.length;
}

async function main() {
  if (!process.env.MONGO_URI) throw new Error("MONGO_URI must be set in server/.env");
  await mongoose.connect(process.env.MONGO_URI);

  const regions = await overpass(
    '[out:json][timeout:60];area["ISO3166-1"="IN"][admin_level="2"]->.india;relation(area.india)["boundary"="administrative"]["admin_level"="4"]["ISO3166-2"~"^IN-"];out ids tags;',
    "India state and union-territory boundaries"
  );
  const states = regions
    .filter((relation) => isIndianRegion(relation) &&
      relation.tags.name && Number.isFinite(Number(relation.id)))
    .sort((a, b) => a.tags.name.localeCompare(b.tags.name));
  if (!states.length) throw new Error("No India state or union-territory boundaries were returned by OpenStreetMap");

  let imported = 0;
  const failures = [];
  console.log(`Importing named OSM hospitals in ${states.length} India regions. Existing verified entries will not be overwritten.`);
  for (let index = 0; index < states.length; index += 1) {
    const state = states[index];
    if (index > 0) await sleep(REGION_DELAY_MS);
    try {
      const elements = await overpass(regionQuery(state.id), state.tags.name);
      const count = await saveRegion(elements, state.tags.name);
      imported += count;
      console.log(`${state.tags.name}: ${count} named hospital listings processed`);
    } catch (error) {
      failures.push(state.tags.name);
      console.error(`${state.tags.name}: ${error.message}`);
    }
  }

  console.log(`Processed ${imported} named OSM hospital listings.`);
  if (failures.length) {
    throw new Error(`Import was incomplete for: ${failures.join(", ")}. Rerun the command to retry those regions.`);
  }
}

main()
  .catch((error) => {
    console.error(`OpenStreetMap import failed: ${error.message}`);
    process.exitCode = 1;
  })
  .finally(async () => {
    if (mongoose.connection.readyState !== 0) await mongoose.disconnect();
  });
