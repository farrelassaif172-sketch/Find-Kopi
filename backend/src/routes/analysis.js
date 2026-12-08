import { Router } from 'express';
import { pool } from '../db/pool.js';
import { requireAuth } from '../middleware/auth.js';
import { scoreCandidate } from '../utils/siteScore.js';

const router = Router();
router.use(requireAuth);

function validCoordinate(lat, lng) {
  return Number.isFinite(lat) && lat >= -90 && lat <= 90
    && Number.isFinite(lng) && lng >= -180 && lng <= 180;
}

router.get('/districts', async (_req, res, next) => {
  try {
    const [districts] = await pool.query(
      'SELECT district_id, district_name, population, income_level FROM districts ORDER BY district_name'
    );
    return res.json({ districts });
  } catch (error) {
    return next(error);
  }
});

router.get('/map-data', async (req, res, next) => {
  try {
    const [competitors] = await pool.query(
      `SELECT competitor_id, district_id, shop_name, price_range, rating,
        ST_Longitude(location) AS longitude,
        ST_Latitude(location) AS latitude
       FROM competitors ORDER BY shop_name`
    );
    const [poiPlaces] = await pool.query(
      `SELECT poi_id, district_id, poi_name, poi_type,
        ST_Longitude(location) AS longitude,
        ST_Latitude(location) AS latitude
       FROM poi_places ORDER BY poi_name`
    );
    const [districts] = await pool.query(
      `SELECT district_id, district_name, ST_AsGeoJSON(boundary, 7, 0) AS boundary_geojson
       FROM districts ORDER BY district_name`
    );
    const ownClause = req.user.role === 'ADMIN' ? '' : 'WHERE cs.user_id = ?';
    const values = req.user.role === 'ADMIN' ? [] : [req.user.user_id];
    const [candidateSites] = await pool.execute(
      `SELECT cs.site_id, cs.site_name, cs.district_id, cs.monthly_rent, cs.suitability_score,
        ST_Longitude(cs.location) AS longitude,
        ST_Latitude(cs.location) AS latitude
       FROM candidate_sites cs ${ownClause} ORDER BY cs.created_at DESC`,
      values
    );
    return res.json({ districts, competitors, poi_places: poiPlaces, candidate_sites: candidateSites });
  } catch (error) {
    return next(error);
  }
});

router.get('/candidates', async (req, res, next) => {
  try {
    const ownClause = req.user.role === 'ADMIN' ? '' : 'WHERE cs.user_id = ?';
    const values = req.user.role === 'ADMIN' ? [] : [req.user.user_id];
    const [candidateSites] = await pool.execute(
      `SELECT cs.site_id, cs.site_name, cs.district_id, d.district_name,
        cs.monthly_rent, cs.suitability_score, cs.created_at,
        ST_Longitude(cs.location) AS longitude,
        ST_Latitude(cs.location) AS latitude
       FROM candidate_sites cs JOIN districts d ON d.district_id = cs.district_id
       ${ownClause} ORDER BY cs.created_at DESC`,
      values
    );
    return res.json({ candidate_sites: candidateSites });
  } catch (error) {
    return next(error);
  }
});

router.post('/candidates', async (req, res, next) => {
  try {
    const districtId = Number(req.body.district_id);
    const latitude = Number(req.body.latitude);
    const longitude = Number(req.body.longitude);
    const monthlyRent = Number(req.body.monthly_rent);
    const name = typeof req.body.site_name === 'string' ? req.body.site_name.trim() : '';
    if (!Number.isInteger(districtId) || districtId < 1 || name.length < 2 || name.length > 100) {
      return res.status(400).json({ error: 'Nama lokasi dan kecamatan wajib diisi.' });
    }
    if (!validCoordinate(latitude, longitude)) {
      return res.status(400).json({ error: 'Koordinat latitude/longitude tidak valid.' });
    }
    if (!Number.isFinite(monthlyRent) || monthlyRent < 0 || monthlyRent > 100000000000) {
      return res.status(400).json({ error: 'Biaya sewa bulanan tidak valid.' });
    }

    const pointWkt = `POINT(${longitude} ${latitude})`;
    const pointSql = `ST_GeomFromText(?, 4326, 'axis-order=long-lat')`;
    const [districts] = await pool.execute(
      `SELECT district_id,
        ST_Contains(boundary, ${pointSql}) AS contains_location
       FROM districts WHERE district_id = ?`,
      [pointWkt, districtId]
    );
    if (districts.length === 0) return res.status(404).json({ error: 'Kecamatan tidak ditemukan.' });
    if (!districts[0].contains_location) {
      return res.status(400).json({ error: 'Titik yang dipilih berada di luar batas kecamatan tersebut.' });
    }

    const [[competition]] = await pool.execute(
      `SELECT COUNT(*) AS count FROM competitors
       WHERE district_id = ? AND ST_Distance_Sphere(${pointSql}, location) <= 500`,
      [districtId, pointWkt]
    );
    const [[poi]] = await pool.execute(
      `SELECT MIN(ST_Distance_Sphere(${pointSql}, location)) AS distance
       FROM poi_places WHERE district_id = ?`,
      [pointWkt, districtId]
    );
    const nearestPoiMeters = poi.distance === null ? null : Number(poi.distance);
    const analysis = scoreCandidate({
      nearbyCompetitors: Number(competition.count),
      nearestPoiMeters,
      monthlyRent
    });

    const [result] = await pool.execute(
      `INSERT INTO candidate_sites
        (district_id, user_id, site_name, monthly_rent, location, suitability_score)
       VALUES (?, ?, ?, ?, ${pointSql}, ?)`,
      [districtId, req.user.user_id, name, monthlyRent, pointWkt, analysis.score]
    );
    return res.status(201).json({
      site_id: result.insertId,
      suitability_score: analysis.score,
      factors: analysis.factors
    });
  } catch (error) {
    return next(error);
  }
});

export default router;
