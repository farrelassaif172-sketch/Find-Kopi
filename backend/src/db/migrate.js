import bcrypt from 'bcryptjs';
import { pool } from './pool.js';

async function ensureUserColumns() {
  const [tables] = await pool.query(
    `SELECT TABLE_NAME FROM information_schema.TABLES
     WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'users'`
  );
  if (tables.length === 0) {
    throw new Error('Tabel users tidak ditemukan. Import backend/database/seed_geospatial.sql terlebih dahulu.');
  }

  const [columns] = await pool.query(
    `SELECT COLUMN_NAME FROM information_schema.COLUMNS
     WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'users'`
  );
  const existing = new Set(columns.map((column) => column.COLUMN_NAME));
  const additions = [
    ['password_hash', 'VARCHAR(255) NULL'],
    ['phone', 'VARCHAR(30) NULL'],
    ['is_active', 'TINYINT(1) NOT NULL DEFAULT 1']
  ];

  for (const [name, definition] of additions) {
    if (!existing.has(name)) {
      await pool.query(`ALTER TABLE users ADD COLUMN ${name} ${definition}`);
    }
  }

  await pool.query(
    `ALTER TABLE users MODIFY role ENUM('USER','OWNER','ADMIN') NOT NULL DEFAULT 'USER'`
  );
}

async function runSqlFile() {
  const { readFile } = await import('node:fs/promises');
  const { fileURLToPath } = await import('node:url');
  const path = fileURLToPath(new URL('./migration.sql', import.meta.url));
  const contents = await readFile(path, 'utf8');
  const statements = contents.split(/;\s*(?:\r?\n|$)/).map((statement) => statement.trim()).filter(Boolean);

  for (const statement of statements) {
    await pool.query(statement);
  }
}

async function seedCatalog() {
  const categories = [
    ['Kopi Susu', 'kopi-susu', 'Kopi susu dan racikan kekinian'],
    ['Specialty Coffee', 'specialty-coffee', 'Kopi pilihan dan metode seduh manual'],
    ['Warkop', 'warkop', 'Tempat santai dengan pilihan kopi dan camilan'],
    ['Cafe & Dessert', 'cafe-dessert', 'Kafe dengan makanan dan hidangan manis']
  ];
  for (const category of categories) {
    await pool.execute(
      'INSERT INTO categories (name, slug, description) VALUES (?, ?, ?) ON DUPLICATE KEY UPDATE name = VALUES(name)',
      category
    );
  }

  const [shopCount] = await pool.query('SELECT COUNT(*) AS count FROM coffee_shops');
  if (shopCount[0].count > 0) return;

  const [categoryRows] = await pool.query('SELECT category_id, slug FROM categories');
  const categoryIds = new Map(categoryRows.map((row) => [row.slug, row.category_id]));
  const [districtRows] = await pool.query('SELECT district_id, district_name FROM districts');
  const districts = new Map(districtRows.map((row) => [row.district_name, row.district_id]));
  const shops = [
    ['Kedai Kopi Taman Sari', 'kedai-kopi-taman-sari', 'Kopi lokal, ruang nyaman, dan suasana santai di pusat kota.', 'Jl. Masjid Jamik, Taman Sari', 'MID', '08.00–23.00', 'Cafe & Dessert', 'Taman Sari', -2.1290, 106.1090, 'https://images.unsplash.com/photo-1442512595331-e89e73853f31?auto=format&fit=crop&w=1200&q=85'],
    ['Ruang Seduh Pangkalpinang', 'ruang-seduh-pangkalpinang', 'Tempat ngopi tenang dengan pilihan espresso dan manual brew.', 'Jl. Jenderal Sudirman, Taman Sari', 'HIGH', '09.00–22.00', 'Specialty Coffee', 'Taman Sari', -2.1282, 106.1120, 'https://images.unsplash.com/photo-1495474472287-4d71bcdd2085?auto=format&fit=crop&w=1200&q=85'],
    ['Kopi Sudut Kampak', 'kopi-sudut-kampak', 'Kopi susu favorit dekat area kampus dan tempat kumpul.', 'Jl. Kampak, Gerunggang', 'LOW', '10.00–00.00', 'Kopi Susu', 'Gerunggang', -2.1050, 106.0910, 'https://images.unsplash.com/photo-1501339847302-ac426a4a7cbb?auto=format&fit=crop&w=1200&q=85'],
    ['Warkop Pagi Rangkui', 'warkop-pagi-rangkui', 'Warkop sederhana untuk kopi pagi dan obrolan sore.', 'Jl. Rangkui, Rangkui', 'LOW', '06.00–23.00', 'Warkop', 'Rangkui', -2.1330, 106.1040, 'https://images.unsplash.com/photo-1509042239860-f550ce710b93?auto=format&fit=crop&w=1200&q=85'],
    ['Senja Coffee Air Itam', 'senja-coffee-air-itam', 'Kopi dan kudapan dengan area duduk terbuka.', 'Jl. Air Itam, Bukit Intan', 'MID', '11.00–23.00', 'Kopi Susu', 'Bukit Intan', -2.1480, 106.1250, 'https://images.unsplash.com/photo-1511920170033-f8396924c348?auto=format&fit=crop&w=1200&q=85'],
    ['Bumi Kopi Gerunggang', 'bumi-kopi-gerunggang', 'Kopi pilihan dan suasana hangat untuk kerja maupun bersantai.', 'Jl. Gerunggang, Pangkalpinang', 'MID', '09.00–22.00', 'Specialty Coffee', 'Gerunggang', -2.1110, 106.1010, 'https://images.unsplash.com/photo-1554118811-1e0d58224f24?auto=format&fit=crop&w=1200&q=85']
  ];

  for (const shop of shops) {
    const [name, slug, description, address, price, hours, category, district, lat, lng, image] = shop;
    await pool.execute(
      `INSERT INTO coffee_shops
        (category_id, district_id, name, slug, description, address, price_range, opening_hours, latitude, longitude, location, image_url)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ST_GeomFromText(?, 4326, 'axis-order=long-lat'), ?)`,
      [
        categoryIds.get(category.toLowerCase().replaceAll(' ', '-')) || categoryIds.get({
          'Cafe & Dessert': 'cafe-dessert',
          'Specialty Coffee': 'specialty-coffee',
          'Kopi Susu': 'kopi-susu',
          Warkop: 'warkop'
        }[category]),
        districts.get(district) || null,
        name,
        slug,
        description,
        address,
        price,
        hours,
        lat,
        lng,
        `POINT(${lng} ${lat})`,
        image
      ]
    );
  }

  const [shopRows] = await pool.query('SELECT shop_id FROM coffee_shops ORDER BY shop_id');
  const menus = [
    [shopRows[0].shop_id, 'Es Kopi Susu Aren', 22000],
    [shopRows[0].shop_id, 'Americano', 18000],
    [shopRows[1].shop_id, 'V60 Single Origin', 32000],
    [shopRows[1].shop_id, 'Flat White', 28000],
    [shopRows[2].shop_id, 'Kopi Susu Kampak', 16000],
    [shopRows[3].shop_id, 'Kopi Hitam', 10000],
    [shopRows[4].shop_id, 'Es Kopi Senja', 20000],
    [shopRows[5].shop_id, 'Espresso', 20000]
  ];
  for (const menu of menus) {
    await pool.execute('INSERT INTO menus (shop_id, name, price) VALUES (?, ?, ?)', menu);
  }
}

async function seedAdmin() {
  const email = process.env.ADMIN_EMAIL?.trim().toLowerCase();
  const password = process.env.ADMIN_PASSWORD;
  if (!email || !password) return;
  if (password.length < 12) {
    throw new Error('ADMIN_PASSWORD harus memiliki setidaknya 12 karakter.');
  }
  const [existing] = await pool.execute('SELECT user_id FROM users WHERE email = ?', [email]);
  const passwordHash = await bcrypt.hash(password, 12);
  if (existing.length > 0) {
    const [account] = await pool.execute(
      'SELECT role, password_hash FROM users WHERE user_id = ?',
      [existing[0].user_id]
    );
    if (account[0].role !== 'ADMIN') {
      throw new Error(`ADMIN_EMAIL ${email} sudah terdaftar sebagai akun non-admin; gunakan email admin yang berbeda.`);
    }
    if (!account[0].password_hash) {
      await pool.execute(
        'UPDATE users SET password_hash = ? WHERE user_id = ?',
        [passwordHash, existing[0].user_id]
      );
      console.log(`Kata sandi awal administrator ${email} telah diatur.`);
    }
    return;
  }

  await pool.execute(
    'INSERT INTO users (full_name, email, password_hash, role) VALUES (?, ?, ?, ?)',
    [process.env.ADMIN_NAME || 'Administrator', email, passwordHash, 'ADMIN']
  );
  console.log(`Administrator awal dibuat untuk ${email}.`);
}

export async function migrateDatabase() {
  await ensureUserColumns();
  await runSqlFile();
  await seedCatalog();
  await seedAdmin();
}

