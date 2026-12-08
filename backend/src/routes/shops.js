import { Router } from 'express';
import { pool } from '../db/pool.js';
import { requireAuth } from '../middleware/auth.js';

const router = Router();
const priceRanges = new Set(['LOW', 'MID', 'HIGH']);

const shopSelect = `
  SELECT s.shop_id, s.name, s.slug, s.description, s.address, s.phone, s.price_range,
    s.opening_hours, s.latitude, s.longitude, s.image_url, s.district_id,
    d.district_name, c.name AS category_name, c.slug AS category_slug,
    COALESCE(AVG(CASE WHEN r.status = 'PUBLISHED' THEN r.rating END), 0) AS average_rating,
    COUNT(CASE WHEN r.status = 'PUBLISHED' THEN r.review_id END) AS review_count
  FROM coffee_shops s
  LEFT JOIN districts d ON d.district_id = s.district_id
  LEFT JOIN categories c ON c.category_id = s.category_id
  LEFT JOIN reviews r ON r.shop_id = s.shop_id
`;

router.get('/categories', async (_req, res, next) => {
  try {
    const [rows] = await pool.query(
      `SELECT c.category_id, c.name, c.slug, c.description, COUNT(s.shop_id) AS shop_count
       FROM categories c LEFT JOIN coffee_shops s ON s.category_id = c.category_id AND s.is_active = 1
       GROUP BY c.category_id ORDER BY c.name`
    );
    return res.json({ categories: rows });
  } catch (error) {
    return next(error);
  }
});

router.get('/shops', async (req, res, next) => {
  try {
    const where = ['s.is_active = 1'];
    const params = [];
    if (typeof req.query.q === 'string' && req.query.q.trim()) {
      where.push('(s.name LIKE ? OR s.address LIKE ? OR s.description LIKE ?)');
      const term = `%${req.query.q.trim().slice(0, 100)}%`;
      params.push(term, term, term);
    }
    if (typeof req.query.category === 'string' && req.query.category) {
      where.push('c.slug = ?');
      params.push(req.query.category);
    }
    if (typeof req.query.district === 'string' && req.query.district) {
      where.push('d.district_name = ?');
      params.push(req.query.district);
    }
    if (priceRanges.has(req.query.price)) {
      where.push('s.price_range = ?');
      params.push(req.query.price);
    }
    if (req.query.min_rating !== undefined) {
      const rating = Number(req.query.min_rating);
      if (!Number.isFinite(rating) || rating < 0 || rating > 5) {
        return res.status(400).json({ error: 'Filter rating harus berada pada rentang 0–5.' });
      }
    }
    const limit = Math.min(Math.max(Number(req.query.limit) || 24, 1), 100);
    const sql = `${shopSelect}
      WHERE ${where.join(' AND ')}
      GROUP BY s.shop_id, d.district_name, c.name, c.slug
      HAVING COALESCE(AVG(CASE WHEN r.status = 'PUBLISHED' THEN r.rating END), 0) >= ?
      ORDER BY average_rating DESC, review_count DESC, s.name ASC
      LIMIT ?`;
    params.push(Number(req.query.min_rating) || 0, limit);
    const [shops] = await pool.execute(sql, params);
    return res.json({ shops });
  } catch (error) {
    return next(error);
  }
});

router.get('/shops/:shopId', async (req, res, next) => {
  try {
    const shopId = Number(req.params.shopId);
    if (!Number.isInteger(shopId) || shopId < 1) return res.status(400).json({ error: 'ID kedai tidak valid.' });
    const [shops] = await pool.execute(
      `${shopSelect}
       WHERE s.shop_id = ? AND s.is_active = 1
       GROUP BY s.shop_id, d.district_name, c.name, c.slug`,
      [shopId]
    );
    if (shops.length === 0) return res.status(404).json({ error: 'Kedai tidak ditemukan.' });
    const [[menus], [reviews]] = await Promise.all([
      pool.execute('SELECT menu_id, name, description, price FROM menus WHERE shop_id = ? AND is_available = 1 ORDER BY name', [shopId]),
      pool.execute(
        `SELECT r.review_id, r.rating, r.comment, r.created_at, u.full_name
         FROM reviews r JOIN users u ON u.user_id = r.user_id
         WHERE r.shop_id = ? AND r.status = 'PUBLISHED'
         ORDER BY r.created_at DESC LIMIT 20`,
        [shopId]
      )
    ]);
    return res.json({ shop: { ...shops[0], menus, reviews } });
  } catch (error) {
    return next(error);
  }
});

router.get('/recommendations', async (_req, res, next) => {
  try {
    const [shops] = await pool.query(
      `${shopSelect}
       WHERE s.is_active = 1
       GROUP BY s.shop_id, d.district_name, c.name, c.slug
       ORDER BY average_rating DESC, review_count DESC, s.created_at DESC
       LIMIT 6`
    );
    return res.json({ shops });
  } catch (error) {
    return next(error);
  }
});

router.get('/districts', async (_req, res, next) => {
  try {
    const [districts] = await pool.query(
      'SELECT district_id, district_name FROM districts ORDER BY district_name'
    );
    return res.json({ districts });
  } catch (error) {
    return next(error);
  }
});

router.get('/promotions', async (_req, res, next) => {
  try {
    const [promotions] = await pool.query(
      `SELECT p.promo_id, p.title, p.description, p.discount_label, p.starts_at, p.ends_at,
        s.name AS shop_name
       FROM promotions p LEFT JOIN coffee_shops s ON s.shop_id = p.shop_id
       WHERE p.is_active = 1 AND p.starts_at <= NOW() AND p.ends_at >= NOW()
       ORDER BY p.ends_at LIMIT 6`
    );
    return res.json({ promotions });
  } catch (error) {
    return next(error);
  }
});

router.post('/shops/:shopId/reviews', requireAuth, async (req, res, next) => {
  try {
    const shopId = Number(req.params.shopId);
    const rating = Number(req.body.rating);
    const comment = typeof req.body.comment === 'string' ? req.body.comment.trim() : '';
    if (!Number.isInteger(shopId) || shopId < 1 || !Number.isInteger(rating) || rating < 1 || rating > 5) {
      return res.status(400).json({ error: 'Kedai atau rating tidak valid.' });
    }
    if (comment.length > 2000) return res.status(400).json({ error: 'Ulasan maksimal 2.000 karakter.' });
    const [result] = await pool.execute(
      'INSERT INTO reviews (shop_id, user_id, rating, comment) VALUES (?, ?, ?, ?)',
      [shopId, req.user.user_id, rating, comment || null]
    );
    return res.status(201).json({ review_id: result.insertId, message: 'Terima kasih, ulasan Anda sudah dikirim.' });
  } catch (error) {
    if (error.code === 'ER_DUP_ENTRY') {
      return res.status(409).json({ error: 'Anda sudah memberi ulasan untuk kedai ini.' });
    }
    if (error.code === 'ER_NO_REFERENCED_ROW_2') {
      return res.status(404).json({ error: 'Kedai tidak ditemukan.' });
    }
    return next(error);
  }
});

router.get('/favorites', requireAuth, async (req, res, next) => {
  try {
    const [shops] = await pool.execute(
      `${shopSelect}
       JOIN favorites f ON f.shop_id = s.shop_id AND f.user_id = ?
       WHERE s.is_active = 1
       GROUP BY s.shop_id, d.district_name, c.name, c.slug
       ORDER BY s.created_at DESC`,
      [req.user.user_id]
    );
    return res.json({ shops });
  } catch (error) {
    return next(error);
  }
});

router.post('/favorites/:shopId', requireAuth, async (req, res, next) => {
  try {
    const shopId = Number(req.params.shopId);
    if (!Number.isInteger(shopId) || shopId < 1) return res.status(400).json({ error: 'ID kedai tidak valid.' });
    await pool.execute('INSERT IGNORE INTO favorites (user_id, shop_id) VALUES (?, ?)', [req.user.user_id, shopId]);
    return res.status(201).json({ saved: true });
  } catch (error) {
    if (error.code === 'ER_NO_REFERENCED_ROW_2') return res.status(404).json({ error: 'Kedai tidak ditemukan.' });
    return next(error);
  }
});

router.delete('/favorites/:shopId', requireAuth, async (req, res, next) => {
  try {
    const shopId = Number(req.params.shopId);
    if (!Number.isInteger(shopId) || shopId < 1) return res.status(400).json({ error: 'ID kedai tidak valid.' });
    await pool.execute('DELETE FROM favorites WHERE user_id = ? AND shop_id = ?', [req.user.user_id, shopId]);
    return res.json({ saved: false });
  } catch (error) {
    return next(error);
  }
});

export default router;
