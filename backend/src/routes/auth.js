import { Router } from 'express';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { pool } from '../db/pool.js';
import { requireAuth } from '../middleware/auth.js';

const router = Router();

function isEmail(value) {
  return typeof value === 'string' && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);
}

function publicUser(user) {
  return {
    user_id: user.user_id,
    full_name: user.full_name,
    email: user.email,
    role: user.role,
    phone: user.phone || ''
  };
}

router.post('/register', async (req, res, next) => {
  try {
    const { full_name: name, email: rawEmail, password } = req.body;
    const email = typeof rawEmail === 'string' ? rawEmail.trim().toLowerCase() : '';
    if (typeof name !== 'string' || name.trim().length < 2 || name.trim().length > 100) {
      return res.status(400).json({ error: 'Nama harus terdiri dari 2–100 karakter.' });
    }
    if (!isEmail(email)) return res.status(400).json({ error: 'Alamat email tidak valid.' });
    if (typeof password !== 'string' || password.length < 8 || password.length > 128) {
      return res.status(400).json({ error: 'Kata sandi harus terdiri dari 8–128 karakter.' });
    }

    const passwordHash = await bcrypt.hash(password, 12);
    const [result] = await pool.execute(
      'INSERT INTO users (full_name, email, password_hash, role) VALUES (?, ?, ?, ?)',
      [name.trim(), email, passwordHash, 'USER']
    );
    const user = { user_id: result.insertId, full_name: name.trim(), email, role: 'USER' };
    const token = jwt.sign(
      { user_id: user.user_id, role: user.role, email: user.email },
      process.env.JWT_SECRET,
      { expiresIn: process.env.JWT_EXPIRES_IN || '7d' }
    );
    return res.status(201).json({ token, user: publicUser(user) });
  } catch (error) {
    if (error.code === 'ER_DUP_ENTRY') {
      return res.status(409).json({ error: 'Email tersebut sudah terdaftar.' });
    }
    return next(error);
  }
});

router.post('/login', async (req, res, next) => {
  try {
    const email = typeof req.body.email === 'string' ? req.body.email.trim().toLowerCase() : '';
    const { password } = req.body;
    if (!isEmail(email) || typeof password !== 'string') {
      return res.status(400).json({ error: 'Email dan kata sandi wajib diisi.' });
    }

    const [rows] = await pool.execute(
      'SELECT user_id, full_name, email, role, phone, password_hash, is_active FROM users WHERE email = ? LIMIT 1',
      [email]
    );
    const user = rows[0];
    if (!user || !user.password_hash || !(await bcrypt.compare(password, user.password_hash))) {
      return res.status(401).json({ error: 'Email atau kata sandi tidak cocok.' });
    }
    if (!user.is_active) return res.status(403).json({ error: 'Akun ini sedang dinonaktifkan.' });

    const token = jwt.sign(
      { user_id: user.user_id, role: user.role, email: user.email },
      process.env.JWT_SECRET,
      { expiresIn: process.env.JWT_EXPIRES_IN || '7d' }
    );
    return res.json({ token, user: publicUser(user) });
  } catch (error) {
    return next(error);
  }
});

router.get('/me', requireAuth, async (req, res, next) => {
  try {
    const [rows] = await pool.execute(
      'SELECT user_id, full_name, email, role, phone, is_active FROM users WHERE user_id = ?',
      [req.user.user_id]
    );
    if (!rows[0] || !rows[0].is_active) return res.status(401).json({ error: 'Akun tidak tersedia.' });
    return res.json({ user: publicUser(rows[0]) });
  } catch (error) {
    return next(error);
  }
});

router.patch('/me', requireAuth, async (req, res, next) => {
  try {
    const { full_name: name, phone } = req.body;
    if (typeof name !== 'string' || name.trim().length < 2 || name.trim().length > 100) {
      return res.status(400).json({ error: 'Nama harus terdiri dari 2–100 karakter.' });
    }
    if (phone !== undefined && (typeof phone !== 'string' || phone.length > 30)) {
      return res.status(400).json({ error: 'Nomor telepon tidak valid.' });
    }
    await pool.execute(
      'UPDATE users SET full_name = ?, phone = ? WHERE user_id = ?',
      [name.trim(), phone?.trim() || null, req.user.user_id]
    );
    const [rows] = await pool.execute(
      'SELECT user_id, full_name, email, role, phone FROM users WHERE user_id = ?',
      [req.user.user_id]
    );
    return res.json({ user: publicUser(rows[0]) });
  } catch (error) {
    return next(error);
  }
});

export default router;
