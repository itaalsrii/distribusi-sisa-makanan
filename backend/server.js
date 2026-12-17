const express = require('express');
const cors = require('cors');
const bcrypt = require('bcrypt');
const db = require('./db');

const app = express();
const PORT = 3000;

app.use(cors());
// limit dinaikkan supaya foto (base64) bisa terkirim
app.use(express.json({ limit: '5mb' }));

app.get('/', (req, res) => {
  res.send('Backend distribusi makanan jalan!');
});

// ================= MAKANAN =================

// Ambil data makanan (bisa difilter: /api/makanan?nama_usaha=xxx)
app.get('/api/makanan', (req, res) => {
  const { nama_usaha } = req.query;

  let sql = 'SELECT * FROM makanan';
  const params = [];

  if (nama_usaha) {
    sql += ' WHERE nama_usaha = ?';
    params.push(nama_usaha);
  }

  sql += ' ORDER BY id DESC';

  db.query(sql, params, (err, results) => {
    if (err) {
      console.error(err);
      return res.status(500).json({ message: 'Gagal ambil data' });
    }
    res.json(results);
  });
});

// Tambah data makanan baru
app.post('/api/makanan', (req, res) => {
  const {
    nama_usaha, nama_makanan, jumlah, lokasi, tanggal_kadaluarsa,
    kategori, harga, jam, deskripsi, gambar
  } = req.body;

  if (!nama_makanan || !jumlah || !lokasi) {
    return res.status(400).json({ message: 'Nama, jumlah, dan lokasi wajib diisi' });
  }

  const sql = `INSERT INTO makanan
    (nama_usaha, nama_makanan, jumlah, lokasi, tanggal_kadaluarsa,
     kategori, harga, jam, deskripsi, gambar)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`;

  const data = [
    nama_usaha || null, nama_makanan, jumlah, lokasi, tanggal_kadaluarsa || null,
    kategori || null, harga || 0, jam || null, deskripsi || null, gambar || null
  ];

  db.query(sql, data, (err, result) => {
    if (err) {
      console.error(err);
      return res.status(500).json({ message: 'Gagal nambah data' });
    }
    res.status(201).json({ message: 'Data berhasil ditambah', id: result.insertId });
  });
});

// Edit data makanan
app.put('/api/makanan/:id', (req, res) => {
  const {
    nama_usaha, nama_makanan, jumlah, lokasi,
    kategori, harga, jam, deskripsi, gambar
  } = req.body;

  if (!nama_usaha || !nama_makanan || !jumlah || !lokasi) {
    return res.status(400).json({ message: 'Data belum lengkap' });
  }

  const sql = `UPDATE makanan SET
    nama_makanan = ?, jumlah = ?, lokasi = ?, kategori = ?,
    harga = ?, jam = ?, deskripsi = ?, gambar = ?
    WHERE id = ? AND nama_usaha = ?`;

  const data = [
    nama_makanan, jumlah, lokasi, kategori || null,
    harga || 0, jam || null, deskripsi || null, gambar || null,
    req.params.id, nama_usaha
  ];

  db.query(sql, data, (err, result) => {
    if (err) {
      console.error(err);
      return res.status(500).json({ message: 'Gagal edit data' });
    }
    if (result.affectedRows === 0) {
      return res.status(404).json({ message: 'Makanan tidak ditemukan' });
    }
    res.json({ message: 'Data berhasil diubah' });
  });
});

// Hapus data makanan
app.delete('/api/makanan/:id', (req, res) => {
  const { nama_usaha } = req.query;

  const sql = 'DELETE FROM makanan WHERE id = ? AND nama_usaha = ?';

  db.query(sql, [req.params.id, nama_usaha || ''], (err, result) => {
    if (err) {
      console.error(err);
      return res.status(500).json({ message: 'Gagal hapus data' });
    }
    if (result.affectedRows === 0) {
      return res.status(404).json({ message: 'Makanan tidak ditemukan' });
    }
    res.json({ message: 'Data berhasil dihapus' });
  });
});

// ================= AUTH =================

// Registrasi mitra baru
app.post('/api/register', async (req, res) => {
  const { nama_usaha, nama_pemilik, username, email, no_hp, alamat, password } = req.body;

  if (!nama_usaha || !nama_pemilik || !username || !email || !no_hp || !alamat || !password) {
    return res.status(400).json({ message: 'Semua kolom wajib diisi' });
  }

  if (password.length < 8) {
    return res.status(400).json({ message: 'Kata sandi minimal 8 karakter' });
  }

  try {
    const hashedPassword = await bcrypt.hash(password, 10);

    const sql = `INSERT INTO users
      (nama_usaha, nama_pemilik, username, email, no_hp, alamat, password)
      VALUES (?, ?, ?, ?, ?, ?, ?)`;

    db.query(
      sql,
      [nama_usaha, nama_pemilik, username, email, no_hp, alamat, hashedPassword],
      (err, result) => {
        if (err) {
          if (err.code === 'ER_DUP_ENTRY') {
            return res.status(409).json({ message: 'Username atau email sudah terdaftar' });
          }
          console.error(err);
          return res.status(500).json({ message: 'Gagal registrasi' });
        }
        res.status(201).json({ message: 'Registrasi berhasil', id: result.insertId });
      }
    );
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: 'Terjadi kesalahan server' });
  }
});

// Login Admin dan Mitra menggunakan username atau email
app.post('/api/login', (req, res) => {
  const { username, password } = req.body;

  if (!username || !password) {
    return res.status(400).json({ message: 'Username dan kata sandi wajib diisi' });
  }

  const identitas = String(username).trim();
  const sql = `SELECT id, nama_usaha, nama_pemilik, username, email,
                      no_hp, alamat, password, role, created_at
               FROM users
               WHERE username = ? OR email = ?
               LIMIT 1`;

  db.query(sql, [identitas, identitas], async (err, results) => {
    if (err) {
      console.error('Gagal mencari akun untuk login:', err);
      return res.status(500).json({ message: 'Terjadi kesalahan server' });
    }

    if (results.length === 0) {
      return res.status(401).json({ message: 'Username/email atau kata sandi salah' });
    }

    const user = results[0];

    try {
      const cocok = await bcrypt.compare(password, user.password);
      if (!cocok) {
        return res.status(401).json({ message: 'Username/email atau kata sandi salah' });
      }

      // Jangan pernah mengirim hash password ke frontend.
      const { password: passwordHash, ...dataUser } = user;
      return res.json({ message: 'Login berhasil', user: dataUser });
    } catch (error) {
      console.error('Gagal memeriksa kata sandi:', error);
      return res.status(500).json({ message: 'Terjadi kesalahan server' });
    }
  });
});

app.listen(PORT, () => {
  console.log(`Server jalan di http://localhost:${PORT}`);
});
