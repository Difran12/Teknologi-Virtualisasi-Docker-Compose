const express = require('express');
const { Pool } = require('pg');

const app = express();
const PORT = parseInt(process.env.PORT || '3000', 10);

if (!process.env.DB_PASSWORD) {
  console.error('FATAL: Environment variable DB_PASSWORD wajib diset melalui file .env.');
  process.exit(1);
}

const pool = new Pool({
  host: process.env.DB_HOST || 'database',
  port: parseInt(process.env.DB_PORT || '5432', 10),
  user: process.env.DB_USER || 'admin',
  password: process.env.DB_PASSWORD,
  database: process.env.DB_NAME || 'foodorder_db',
});

app.use(express.json());

// Tangani payload JSON tidak valid
app.use((err, _req, res, next) => {
  if (err instanceof SyntaxError && err.status === 400 && 'body' in err) {
    return res.status(400).json({ error: 'Format JSON tidak valid.' });
  }
  return next(err);
});

// GET /api/health - Cek status koneksi backend & PostgreSQL
app.get('/api/health', async (_req, res) => {
  try {
    const result = await pool.query('SELECT NOW() AS waktu_server');
    return res.status(200).json({
      status: 'ok',
      database: 'connected',
      waktu_server: result.rows[0].waktu_server,
    });
  } catch (err) {
    console.error('[GET /api/health] Database error:', err.message);
    return res.status(500).json({
      status: 'error',
      database: 'disconnected',
      error: 'Gagal terhubung ke database PostgreSQL.',
    });
  }
});

// GET /api/menu - Ambil daftar seluruh menu terurut berdasarkan id ASC
app.get('/api/menu', async (_req, res) => {
  try {
    const result = await pool.query(
      'SELECT id, nama, harga FROM menu ORDER BY id ASC'
    );
    return res.status(200).json(result.rows);
  } catch (err) {
    console.error('[GET /api/menu] Database error:', err.message);
    return res.status(500).json({
      error: 'Gagal mengambil daftar menu dari database.',
    });
  }
});

// GET /api/orders - Ambil riwayat pesanan terbaru (JOIN dengan tabel menu)
app.get('/api/orders', async (_req, res) => {
  try {
    const result = await pool.query(
      `SELECT
         o.id,
         o.nama_pelanggan,
         m.nama AS nama_menu,
         o.jumlah,
         o.total_harga,
         o.created_at
       FROM orders o
       JOIN menu m ON o.menu_id = m.id
       ORDER BY o.id DESC`
    );
    return res.status(200).json(result.rows);
  } catch (err) {
    console.error('[GET /api/orders] Database error:', err.message);
    return res.status(500).json({
      error: 'Gagal mengambil riwayat pesanan dari database.',
    });
  }
});

// POST /api/orders - Buat pesanan baru dengan validasi dan kalkulasi total di server
app.post('/api/orders', async (req, res) => {
  const { nama_pelanggan, menu_id, jumlah } = req.body || {};

  if (typeof nama_pelanggan !== 'string' || nama_pelanggan.trim().length === 0) {
    return res.status(400).json({
      error: 'Nama pelanggan wajib diisi.',
    });
  }

  const trimmedName = nama_pelanggan.trim();
  if (trimmedName.length > 100) {
    return res.status(400).json({
      error: 'Nama pelanggan maksimal 100 karakter.',
    });
  }

  const parsedMenuId = Number(menu_id);
  if (!Number.isInteger(parsedMenuId) || parsedMenuId <= 0) {
    return res.status(400).json({
      error: 'menu_id harus berupa bilangan bulat positif.',
    });
  }

  const parsedJumlah = Number(jumlah);
  if (!Number.isInteger(parsedJumlah) || parsedJumlah <= 0) {
    return res.status(400).json({
      error: 'jumlah harus berupa bilangan bulat lebih dari 0.',
    });
  }

  try {
    const menuResult = await pool.query(
      'SELECT id, nama, harga FROM menu WHERE id = $1',
      [parsedMenuId]
    );

    if (menuResult.rows.length === 0) {
      return res.status(404).json({
        error: `Menu dengan id ${parsedMenuId} tidak ditemukan.`,
      });
    }

    const menuItem = menuResult.rows[0];
    const totalHarga = menuItem.harga * parsedJumlah;

    const insertResult = await pool.query(
      `INSERT INTO orders (nama_pelanggan, menu_id, jumlah, total_harga)
       VALUES ($1, $2, $3, $4)
       RETURNING id, nama_pelanggan, menu_id, jumlah, total_harga, created_at`,
      [trimmedName, parsedMenuId, parsedJumlah, totalHarga]
    );

    return res.status(201).json(insertResult.rows[0]);
  } catch (err) {
    console.error('[POST /api/orders] Database error:', err.message);
    return res.status(500).json({
      error: 'Gagal menyimpan pesanan ke database.',
    });
  }
});

// Fallback 404 untuk endpoint tidak dikenal
app.use((_req, res) => {
  res.status(404).json({ error: 'Endpoint tidak ditemukan.' });
});

const server = app.listen(PORT, '0.0.0.0', () => {
  console.log(`FoodOrder Backend berjalan pada port ${PORT}`);
});

const shutdown = async () => {
  console.log('Menghentikan server FoodOrder Backend...');
  server.close(async () => {
    await pool.end();
    process.exit(0);
  });
};

process.on('SIGTERM', shutdown);
process.on('SIGINT', shutdown);
