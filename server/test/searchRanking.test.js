import test from "node:test";
import assert from "node:assert/strict";
import { compareRankedHospitals, rankHospital } from "../src/searchRanking.js";

test("ranking is transparent and rewards fresher data, faster care, and bed availability", () => {
  const stronger = rankHospital({
    updatedMinAgo: 5,
    travelMin: 12,
    waitMin: 10,
    bedsAvailable: 4,
    bedsTotal: 8
  });
  const weaker = rankHospital({
    updatedMinAgo: 181,
    travelMin: 46,
    waitMin: 61,
    bedsAvailable: 0,
    bedsTotal: 8
  });

  assert.equal(stronger.rankingScore, 93);
  assert.equal(weaker.rankingScore, 0);
  assert.deepEqual(stronger.rankingFactors.map(({ points, maxPoints }) => [points, maxPoints]), [
    [30, 30], [30, 30], [25, 25], [8, 15]
  ]);
});

test("ranking ties are resolved by time to care then travel time", () => {
  const candidates = [
    { rankingScore: 70, timeToCare: 20, travelMin: 15, id: "farther" },
    { rankingScore: 70, timeToCare: 15, travelMin: 10, id: "faster-care" },
    { rankingScore: 70, timeToCare: 20, travelMin: 10, id: "shorter-trip" }
  ];

  assert.deepEqual(candidates.sort(compareRankedHospitals).map(({ id }) => id), [
    "faster-care", "shorter-trip", "farther"
  ]);
});
