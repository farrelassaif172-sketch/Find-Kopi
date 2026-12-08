import { Router } from 'express';
import { pool } from '../db/pool.js';
import { requireAdmin, requireAuth } from '../middleware/auth.js';

const router = Router();
router.use(requireAuth, requireAdmin);

function validId(value) {
  const id = Number(value);
  return Number.isInteger(id) && id > 0 ? id : null;
}

function validShopBody(body) {
  const latitude = Number(body.latitude);
  const longitude = Number(body.longitude);
  if (typeof body.name !== 'string' || body.name.trim().length < 2 || body.name.trim().length > 120) {
    return 'Nama kedai harus terdiri dari 2–120 karakter.';
  }
  if (typeof body.address !== 'string' || !body.address.trim() || body.address.length > 255) {
    return 'Alamat kedai wajib diisi (maksimal 255 karakter).';
  }
  if (!Number.isFinite(latitude) || latitude < -90 || latitude > 90 || !Number.isFinite(longitude) || longitude < -180 || longitude > 180) {
    return 'Koordinat latitude/longitude tidak valid.';
  }
  if (!['LOW', 'MID', 'HIGH'].includes(body.price_range || 'MID')) {
    return 'Rentang harga tidak valid.';
  }
  return null;
}

function slugify(value) {
  return value.trim().toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 140);
}

router.get('/dashboard', async (_req, res, next) => {
  try {
    const [[shops], [users], [reviews], [promotions], [rating]] = await Promise.all([
      pool.query('SELECT COUNT(*) AS total FROM coffee_shops WHERE is_active = 1'),
      pool.query('SELECT COUNT(*) AS total FROM users'),
      pool.query("SELECT COUNT(*) AS total FROM reviews WHERE status = 'PUBLISHED'"),
      pool.query('SELECT COUNT(*) AS total FROM promotions WHERE is_active = 1 AND ends_at >= NOW()'),
      pool.query("SELECT COALESCE(AVG(rating), 0) AS average FROM reviews WHERE status = 'PUBLISHED'")
    ]);
    return res.json({
      stats: {
        shops: shops[0].total,
        users: users[0].total,
        reviews: reviews[0].total,
        promotions: promotions[0].total,
        average_rating: Number(rating[0].average)
      }
    });
  } catch (error) {
    return next(error);
  }
});

router.get('/categories', async (_req, res, next) => {
  try {
    const [categories] = await pool.query(
      'SELECT category_id, name, slug, description FROM categories ORDER BY name'
    );
    return res.json({ categories });
  } catch (error) {
    return next(error);
  }
});

router.post('/categories', async (req, res, next) => {
  try {
    const name = typeof req.body.name === 'string' ? req.body.name.trim() : '';
    const description = typeof req.body.description === 'string' ? req.body.description.trim() : null;
    if (name.length < 2 || name.length > 80) return res.status(400).json({ error: 'Nama kategori harus terdiri dari 2–80 karakter.' });
    const [result] = await pool.execute(
      'INSERT INTO categories (name, slug, description) VALUES (?, ?, ?)',
      [name, slugify(name), description || null]
    );
    return res.status(201).json({ category_id: result.insertId });
  } catch (error) {
    if (error.code === 'ER_DUP_ENTRY') return res.status(409).json({ error: 'Kategori dengan nama tersebut sudah ada.' });
    return next(error);
  }
});

router.patch('/categories/:categoryId', async (req, res, next) => {
  try {
    const categoryId = validId(req.params.categoryId);
    const name = typeof req.body.name === 'string' ? req.body.name.trim() : '';
    const description = typeof req.body.description === 'string' ? req.body.description.trim() : null;
    if (!categoryId) return res.status(400).json({ error: 'ID kategori tidak valid.' });
    if (name.length < 2 || name.length > 80) return res.status(400).json({ error: 'Nama kategori harus terdiri dari 2–80 karakter.' });
    const [result] = await pool.execute(
      'UPDATE categories SET name = ?, slug = ?, description = ? WHERE category_id = ?',
      [name, slugify(name), description || null, categoryId]
    );
    if (!result.affectedRows) return res.status(404).json({ error: 'Kategori tidak ditemukan.' });
    return res.json({ updated: true });
  } catch (error) {
    if (error.code === 'ER_DUP_ENTRY') return res.status(409).json({ error: 'Kategori dengan nama tersebut sudah ada.' });
    return next(error);
  }
});

router.delete('/categories/:categoryId', async (req, res, next) => {
  try {
    const categoryId = validId(req.params.categoryId);
    if (!categoryId) return res.status(400).json({ error: 'ID kategori tidak valid.' });
    const [result] = await pool.execute('DELETE FROM categories WHERE category_id = ?', [categoryId]);
    if (!result.affectedRows) return res.status(404).json({ error: 'Kategori tidak ditemukan.' });
    return res.json({ deleted: true });
  } catch (error) {
    return next(error);
  }
});

router.get('/shops', async (_req, res, next) => {
  try {
    const [shops] = await pool.query(
      `SELECT s.shop_id, s.category_id, s.district_id, s.name, s.slug, s.description,
        s.address, s.phone, s.price_range, s.opening_hours, s.image_url, s.is_active,
        s.latitude, s.longitude, c.name AS category_name, d.district_name
       FROM coffee_shops s
       LEFT JOIN categories c ON c.category_id = s.category_id
       LEFT JOIN districts d ON d.district_id = s.district_id
       ORDER BY s.created_at DESC`
    );
    return res.json({ shops });
  } catch (error) {
    return next(error);
  }
});

router.post('/shops', async (req, res, next) => {
  try {
    const issue = validShopBody(req.body);
    if (issue) return res.status(400).json({ error: issue });
    const name = req.body.name.trim();
    const latitude = Number(req.body.latitude);
    const longitude = Number(req.body.longitude);
    const slug = `${slugify(name)}-${Date.now().toString(36)}`;
    const [result] = await pool.execute(
      `INSERT INTO coffee_shops
        (category_id, district_id, name, slug, description, address, phone, price_range,
         opening_hours, latitude, longitude, location, image_url, is_active)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ST_GeomFromText(?, 4326, 'axis-order=long-lat'), ?, ?)`,
      [
        validId(req.body.category_id),
        validId(req.body.district_id),
        name,
        slug,
        typeof req.body.description === 'string' ? req.body.description.trim() || null : null,
        req.body.address.trim(),
        typeof req.body.phone === 'string' ? req.body.phone.trim() || null : null,
        req.body.price_range || 'MID',
        typeof req.body.opening_hours === 'string' ? req.body.opening_hours.trim() || null : null,
        latitude,
        longitude,
        `POINT(${longitude} ${latitude})`,
        typeof req.body.image_url === 'string' ? req.body.image_url.trim() || null : null,
        req.body.is_active === false ? 0 : 1
      ]
    );
    return res.status(201).json({ shop_id: result.insertId });
  } catch (error) {
    return next(error);
  }
});

router.patch('/shops/:shopId', async (req, res, next) => {
  try {
    const shopId = validId(req.params.shopId);
    if (!shopId) return res.status(400).json({ error: 'ID kedai tidak valid.' });
    const [currentRows] = await pool.execute('SELECT * FROM coffee_shops WHERE shop_id = ?', [shopId]);
    if (!currentRows[0]) return res.status(404).json({ error: 'Kedai tidak ditemukan.' });
    const current = currentRows[0];
    const body = { ...current, ...req.body };
    const issue = validShopBody(body);
    if (issue) return res.status(400).json({ error: issue });
    const latitude = Number(body.latitude);
    const longitude = Number(body.longitude);
    const [result] = await pool.execute(
      `UPDATE coffee_shops SET
        category_id = ?, district_id = ?, name = ?, description = ?, address = ?, phone = ?,
        price_range = ?, opening_hours = ?, latitude = ?, longitude = ?,
        location = ST_GeomFromText(?, 4326, 'axis-order=long-lat'), image_url = ?, is_active = ?
       WHERE shop_id = ?`,
      [
        validId(body.category_id),
        validId(body.district_id),
        body.name.trim(),
        typeof body.description === 'string' ? body.description.trim() || null : null,
        body.address.trim(),
        typeof body.phone === 'string' ? body.phone.trim() || null : null,
        body.price_range || 'MID',
        typeof body.opening_hours === 'string' ? body.opening_hours.trim() || null : null,
        latitude,
        longitude,
        `POINT(${longitude} ${latitude})`,
        typeof body.image_url === 'string' ? body.image_url.trim() || null : null,
        body.is_active === false || body.is_active === 0 ? 0 : 1,
        shopId
      ]
    );
    return res.json({ updated: Boolean(result.affectedRows) });
  } catch (error) {
    return next(error);
  }
});

router.delete('/shops/:shopId', async (req, res, next) => {
  try {
    const shopId = validId(req.params.shopId);
    if (!shopId) return res.status(400).json({ error: 'ID kedai tidak valid.' });
    const [result] = await pool.execute(
      'UPDATE coffee_shops SET is_active = 0 WHERE shop_id = ?',
      [shopId]
    );
    if (!result.affectedRows) return res.status(404).json({ error: 'Kedai tidak ditemukan.' });
    return res.json({ deactivated: true });
  } catch (error) {
    return next(error);
  }
});

router.get('/shops/:shopId/menus', async (req, res, next) => {
  try {
    const shopId = validId(req.params.shopId);
    if (!shopId) return res.status(400).json({ error: 'ID kedai tidak valid.' });
    const [menus] = await pool.execute(
      'SELECT menu_id, name, description, price, is_available FROM menus WHERE shop_id = ? ORDER BY name',
      [shopId]
    );
    return res.json({ menus });
  } catch (error) {
    return next(error);
  }
});

router.post('/shops/:shopId/menus', async (req, res, next) => {
  try {
    const shopId = validId(req.params.shopId);
    const name = typeof req.body.name === 'string' ? req.body.name.trim() : '';
    const price = Number(req.body.price);
    if (!shopId || name.length < 2 || name.length > 120 || !Number.isFinite(price) || price < 0) {
      return res.status(400).json({ error: 'Nama menu, kedai, atau harga tidak valid.' });
    }
    const [result] = await pool.execute(
      'INSERT INTO menus (shop_id, name, description, price) VALUES (?, ?, ?, ?)',
      [shopId, name, typeof req.body.description === 'string' ? req.body.description.trim() || null : null, price]
    );
    return res.status(201).json({ menu_id: result.insertId });
  } catch (error) {
    if (error.code === 'ER_NO_REFERENCED_ROW_2') return res.status(404).json({ error: 'Kedai tidak ditemukan.' });
    return next(error);
  }
});

router.patch('/menus/:menuId', async (req, res, next) => {
  try {
    const menuId = validId(req.params.menuId);
    const name = typeof req.body.name === 'string' ? req.body.name.trim() : '';
    const price = Number(req.body.price);
    if (!menuId || name.length < 2 || name.length > 120 || !Number.isFinite(price) || price < 0) {
      return res.status(400).json({ error: 'Nama menu, ID, atau harga tidak valid.' });
    }
    const [result] = await pool.execute(
      'UPDATE menus SET name = ?, description = ?, price = ?, is_available = ? WHERE menu_id = ?',
      [
        name,
        typeof req.body.description === 'string' ? req.body.description.trim() || null : null,
        price,
        req.body.is_available === false ? 0 : 1,
        menuId
      ]
    );
    if (!result.affectedRows) return res.status(404).json({ error: 'Menu tidak ditemukan.' });
    return res.json({ updated: true });
  } catch (error) {
    return next(error);
  }
});

router.delete('/menus/:menuId', async (req, res, next) => {
  try {
    const menuId = validId(req.params.menuId);
    if (!menuId) return res.status(400).json({ error: 'ID menu tidak valid.' });
    const [result] = await pool.execute('DELETE FROM menus WHERE menu_id = ?', [menuId]);
    if (!result.affectedRows) return res.status(404).json({ error: 'Menu tidak ditemukan.' });
    return res.json({ deleted: true });
  } catch (error) {
    return next(error);
  }
});

router.get('/users', async (_req, res, next) => {
  try {
    const [users] = await pool.query(
      'SELECT user_id, full_name, email, role, phone, is_active, created_at FROM users ORDER BY created_at DESC LIMIT 500'
    );
    return res.json({ users });
  } catch (error) {
    return next(error);
  }
});

router.patch('/users/:userId', async (req, res, next) => {
  try {
    const userId = validId(req.params.userId);
    const allowedRoles = new Set(['USER', 'OWNER', 'ADMIN']);
    if (!userId || !allowedRoles.has(req.body.role) || typeof req.body.is_active !== 'boolean') {
      return res.status(400).json({ error: 'Role atau status pengguna tidak valid.' });
    }
    if (userId === req.user.user_id && (req.body.role !== 'ADMIN' || !req.body.is_active)) {
      return res.status(400).json({ error: 'Anda tidak dapat menonaktifkan atau menurunkan role akun sendiri.' });
    }
    const [result] = await pool.execute(
      'UPDATE users SET role = ?, is_active = ? WHERE user_id = ?',
      [req.body.role, req.body.is_active ? 1 : 0, userId]
    );
    if (!result.affectedRows) return res.status(404).json({ error: 'Pengguna tidak ditemukan.' });
    return res.json({ updated: true });
  } catch (error) {
    return next(error);
  }
});

router.get('/reviews', async (_req, res, next) => {
  try {
    const [reviews] = await pool.query(
      `SELECT r.review_id, r.rating, r.comment, r.status, r.created_at,
        u.full_name, s.name AS shop_name
       FROM reviews r
       JOIN users u ON u.user_id = r.user_id
       JOIN coffee_shops s ON s.shop_id = r.shop_id
       ORDER BY r.created_at DESC LIMIT 500`
    );
    return res.json({ reviews });
  } catch (error) {
    return next(error);
  }
});

router.patch('/reviews/:reviewId', async (req, res, next) => {
  try {
    const reviewId = validId(req.params.reviewId);
    if (!reviewId || !['PUBLISHED', 'HIDDEN'].includes(req.body.status)) {
      return res.status(400).json({ error: 'Status ulasan tidak valid.' });
    }
    const [result] = await pool.execute(
      'UPDATE reviews SET status = ? WHERE review_id = ?',
      [req.body.status, reviewId]
    );
    if (!result.affectedRows) return res.status(404).json({ error: 'Ulasan tidak ditemukan.' });
    return res.json({ updated: true });
  } catch (error) {
    return next(error);
  }
});

router.get('/promotions', async (_req, res, next) => {
  try {
    const [promotions] = await pool.query(
      `SELECT p.promo_id, p.shop_id, p.title, p.description, p.discount_label,
        p.starts_at, p.ends_at, p.is_active, s.name AS shop_name
       FROM promotions p LEFT JOIN coffee_shops s ON s.shop_id = p.shop_id
       ORDER BY p.created_at DESC LIMIT 500`
    );
    return res.json({ promotions });
  } catch (error) {
    return next(error);
  }
});

router.post('/promotions', async (req, res, next) => {
  try {
    const { title, starts_at: startsAt, ends_at: endsAt } = req.body;
    const start = new Date(startsAt);
    const end = new Date(endsAt);
    if (typeof title !== 'string' || title.trim().length < 2 || title.length > 120 || Number.isNaN(start.getTime()) || Number.isNaN(end.getTime()) || end <= start) {
      return res.status(400).json({ error: 'Judul dan rentang waktu promo tidak valid.' });
    }
    const [result] = await pool.execute(
      `INSERT INTO promotions (shop_id, title, description, discount_label, starts_at, ends_at)
       VALUES (?, ?, ?, ?, ?, ?)`,
      [
        validId(req.body.shop_id),
        title.trim(),
        typeof req.body.description === 'string' ? req.body.description.trim() || null : null,
        typeof req.body.discount_label === 'string' ? req.body.discount_label.trim() || null : null,
        start,
        end
      ]
    );
    return res.status(201).json({ promo_id: result.insertId });
  } catch (error) {
    return next(error);
  }
});

router.patch('/promotions/:promoId', async (req, res, next) => {
  try {
    const promoId = validId(req.params.promoId);
    if (!promoId || typeof req.body.is_active !== 'boolean') {
      return res.status(400).json({ error: 'ID promo atau status tidak valid.' });
    }
    const [result] = await pool.execute(
      'UPDATE promotions SET is_active = ? WHERE promo_id = ?',
      [req.body.is_active ? 1 : 0, promoId]
    );
    if (!result.affectedRows) return res.status(404).json({ error: 'Promo tidak ditemukan.' });
    return res.json({ updated: true });
  } catch (error) {
    return next(error);
  }
});

router.delete('/promotions/:promoId', async (req, res, next) => {
  try {
    const promoId = validId(req.params.promoId);
    if (!promoId) return res.status(400).json({ error: 'ID promo tidak valid.' });
    const [result] = await pool.execute('DELETE FROM promotions WHERE promo_id = ?', [promoId]);
    if (!result.affectedRows) return res.status(404).json({ error: 'Promo tidak ditemukan.' });
    return res.json({ deleted: true });
  } catch (error) {
    return next(error);
  }
});

export default router;
