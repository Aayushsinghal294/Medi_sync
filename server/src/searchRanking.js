function pointsFor(value, thresholds) {
  for (const [limit, points] of thresholds) {
    if (value <= limit) return points;
  }
  return 0;
}

export function rankHospital({ updatedMinAgo, travelMin, waitMin, bedsAvailable, bedsTotal }) {
  const freshness = pointsFor(updatedMinAgo, [[15, 30], [60, 20], [180, 10]]);
  const travel = pointsFor(travelMin, [[15, 30], [30, 20], [45, 10]]);
  const wait = pointsFor(waitMin, [[15, 25], [30, 18], [60, 10]]);
  const bedAvailability = bedsTotal > 0
    ? Math.round(15 * Math.max(0, Math.min(bedsAvailable / bedsTotal, 1)))
    : 0;
  const rankingFactors = [
    { name: "Freshness", points: freshness, maxPoints: 30, detail: `Updated ${updatedMinAgo} min ago` },
    { name: "Drive estimate", points: travel, maxPoints: 30, detail: `${travelMin} min` },
    { name: "Estimated wait", points: wait, maxPoints: 25, detail: `${waitMin} min` },
    {
      name: "Bed availability",
      points: bedAvailability,
      maxPoints: 15,
      detail: `${bedsAvailable} of ${bedsTotal} beds free`
    }
  ];

  return {
    rankingScore: rankingFactors.reduce((total, factor) => total + factor.points, 0),
    rankingFactors
  };
}

export function compareRankedHospitals(a, b) {
  return b.rankingScore - a.rankingScore ||
    a.timeToCare - b.timeToCare ||
    a.travelMin - b.travelMin;
}
