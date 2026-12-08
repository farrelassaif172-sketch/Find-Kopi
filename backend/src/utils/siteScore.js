export function scoreCandidate({ nearbyCompetitors, nearestPoiMeters, monthlyRent }) {
  const competitionPenalty = Math.min(40, nearbyCompetitors * 10);
  const poiBonus = nearestPoiMeters === null
    ? 0
    : nearestPoiMeters < 300
      ? 20
      : nearestPoiMeters < 750
        ? 15
        : nearestPoiMeters < 1500
          ? 8
          : 0;
  const rentPenalty = Math.min(20, Math.max(0, (monthlyRent - 3000000) / 500000));
  const score = Math.round(Math.max(0, Math.min(100, 80 - competitionPenalty + poiBonus - rentPenalty)) * 100) / 100;
  return {
    score,
    factors: {
      nearby_competitors_500m: nearbyCompetitors,
      nearest_poi_meters: nearestPoiMeters === null ? null : Math.round(nearestPoiMeters),
      monthly_rent: monthlyRent,
      competition_penalty: competitionPenalty,
      poi_access_bonus: poiBonus,
      rent_penalty: rentPenalty
    }
  };
}
