import 'dotenv/config';
import { app } from './app.js';
import { migrateDatabase } from './db/migrate.js';
import { pool } from './db/pool.js';

async function start() {
  if (!process.env.JWT_SECRET || process.env.JWT_SECRET.length < 32) {
    throw new Error('JWT_SECRET wajib diisi dengan minimal 32 karakter di backend/.env.');
  }
  await pool.query('SELECT 1');
  await migrateDatabase();
  const port = Number(process.env.PORT || 4000);
  const server = app.listen(port, () => {
    console.log(`Find Kopi API berjalan di http://localhost:${port}`);
  });

  const shutdown = () => {
    server.close(async () => {
      await pool.end();
      process.exit(0);
    });
  };
  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);
}

start().catch(async (error) => {
  console.error('Gagal menjalankan Find Kopi API:', error.message);
  await pool.end();
  process.exitCode = 1;
});
