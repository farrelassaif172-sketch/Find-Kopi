import jwt from 'jsonwebtoken';
import { pool } from '../db/pool.js';

export async function requireAuth(req, res, next) {
  const token = req.headers.authorization?.replace(/^Bearer\s+/i, '');
  if (!token) return res.status(401).json({ error: 'Silakan masuk untuk melanjutkan.' });

  let claims;
  try {
    claims = jwt.verify(token, process.env.JWT_SECRET);
  } catch {
    return res.status(401).json({ error: 'Sesi tidak valid atau sudah berakhir. Silakan masuk kembali.' });
  }

  try {
    const [rows] = await pool.execute(
      'SELECT user_id, email, role, is_active FROM users WHERE user_id = ?',
      [claims.user_id]
    );
    if (!rows[0] || !rows[0].is_active) {
      return res.status(401).json({ error: 'Akun tidak tersedia. Silakan masuk kembali.' });
    }
    req.user = {
      user_id: rows[0].user_id,
      email: rows[0].email,
      role: rows[0].role
    };
    return next();
  } catch (error) {
    return next(error);
  }
}

export function requireAdmin(req, res, next) {
  if (req.user?.role !== 'ADMIN') {
    return res.status(403).json({ error: 'Akses ini hanya tersedia untuk administrator.' });
  }
  return next();
}

