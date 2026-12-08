import test from 'node:test';
import assert from 'node:assert/strict';
import { scoreCandidate } from './siteScore.js';

test('site score accounts for nearby competitors, POI access, and rent', () => {
  const result = scoreCandidate({
    nearbyCompetitors: 2,
    nearestPoiMeters: 200,
    monthlyRent: 4000000
  });
  assert.equal(result.score, 78);
  assert.deepEqual(result.factors, {
    nearby_competitors_500m: 2,
    nearest_poi_meters: 200,
    monthly_rent: 4000000,
    competition_penalty: 20,
    poi_access_bonus: 20,
    rent_penalty: 2
  });
});

test('site score remains within 0–100 when inputs are at extremes', () => {
  assert.equal(scoreCandidate({ nearbyCompetitors: 20, nearestPoiMeters: 5000, monthlyRent: 90000000 }).score, 20);
  assert.equal(scoreCandidate({ nearbyCompetitors: 0, nearestPoiMeters: 0, monthlyRent: 0 }).score, 100);
});
