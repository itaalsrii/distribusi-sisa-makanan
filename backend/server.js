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


// ================= KLAIM MAKANAN =================

// Membuat klaim baru dari halaman Penerima
app.post('/api/klaim', async (req, res) => {
  const {
    idMakanan,
    nama,
    whatsapp,
    alamatPenerima,
    jumlah,
    metodePengambilan,
    metodePembayaran,
    bankVA,
    nomorVA,
    buktiPembayaran,
    namaFileBukti
  } = req.body;

  if (
    !idMakanan ||
    !nama?.trim() ||
    !whatsapp?.trim() ||
    !alamatPenerima?.trim() ||
    !metodePengambilan ||
    !jumlah
  ) {
    return res.status(400).json({
      message: 'Data klaim belum lengkap'
    });
  }

  const jumlahKlaim = Number(jumlah);

  if (!Number.isInteger(jumlahKlaim) || jumlahKlaim < 1) {
    return res.status(400).json({
      message: 'Jumlah porsi tidak valid'
    });
  }

  // Menyamakan format nomor WhatsApp, misalnya 62812 menjadi 0812.
  const digitWA = String(whatsapp).replace(/\D/g, '');
  const nomorWA = digitWA.startsWith('62')
    ? `0${digitWA.slice(2)}`
    : digitWA.startsWith('0')
      ? digitWA
      : `0${digitWA}`;

  let connection;
  let transaksiDimulai = false;

  const queryAsync = (sql, params = []) => {
    return new Promise((resolve, reject) => {
      connection.query(sql, params, (err, results) => {
        if (err) reject(err);
        else resolve(results);
      });
    });
  };

  try {
    connection = await new Promise((resolve, reject) => {
      db.getConnection((err, conn) => {
        if (err) reject(err);
        else resolve(conn);
      });
    });

    await new Promise((resolve, reject) => {
      connection.beginTransaction((err) => {
        if (err) reject(err);
        else resolve();
      });
    });

    transaksiDimulai = true;

    // Ambil data makanan dan kunci baris selama proses klaim.
    const daftarMakanan = await queryAsync(
      'SELECT * FROM makanan WHERE id = ? FOR UPDATE',
      [idMakanan]
    );

    if (daftarMakanan.length === 0) {
      throw new Error('Makanan tidak ditemukan');
    }

    const makanan = daftarMakanan[0];

    // Hitung jumlah porsi yang sudah diklaim dan belum ditolak.
    const hasilKlaim = await queryAsync(
      `SELECT COALESCE(SUM(jumlah), 0) AS total
       FROM klaim
       WHERE id_makanan = ? AND status <> 'Ditolak'`,
      [idMakanan]
    );

    const sudahDiklaim = Number(hasilKlaim[0].total);
    const sisaStok = Number(makanan.jumlah) - sudahDiklaim;

    if (jumlahKlaim > sisaStok) {
      throw new Error('Stok makanan tidak mencukupi');
    }

    const harga = Number(makanan.harga || 0);
    const pembayaran = harga === 0 ? 'Gratis' : metodePembayaran;

    if (
      harga > 0 &&
      !['QRIS', 'Virtual Account'].includes(pembayaran)
    ) {
      throw new Error('Metode pembayaran tidak valid');
    }

    if (pembayaran === 'Gratis' && harga > 0) {
      throw new Error('Makanan ini tidak gratis');
    }

    if (
      pembayaran === 'QRIS' ||
      pembayaran === 'Virtual Account'
    ) {
      if (!buktiPembayaran) {
        throw new Error('Bukti pembayaran wajib diunggah');
      }
    }

    if (
      pembayaran === 'Virtual Account' &&
      (!bankVA || !nomorVA)
    ) {
      throw new Error('Data Virtual Account belum lengkap');
    }

    const totalHarga = harga * jumlahKlaim;

    const statusPembayaran =
      pembayaran === 'Gratis'
        ? 'Tidak Memerlukan Pembayaran Online'
        : 'Menunggu Verifikasi';

    const sql = `INSERT INTO klaim (
      id_makanan,
      nama_usaha,
      nama_makanan,
      kategori,
      harga,
      lokasi_makanan,
      nama_penerima,
      whatsapp,
      alamat_penerima,
      jumlah,
      metode_pengambilan,
      metode_pembayaran,
      bank_va,
      nomor_va,
      bukti_pembayaran,
      nama_file_bukti,
      total_harga,
      status,
      status_pembayaran
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`;

    const data = [
      makanan.id,
      makanan.nama_usaha,
      makanan.nama_makanan,
      makanan.kategori,
      harga,
      makanan.lokasi,
      nama.trim(),
      nomorWA,
      alamatPenerima.trim(),
      jumlahKlaim,
      metodePengambilan,
      pembayaran,
      pembayaran === 'Virtual Account' ? bankVA : null,
      pembayaran === 'Virtual Account' ? nomorVA : null,
      buktiPembayaran || null,
      namaFileBukti || null,
      totalHarga,
      'Menunggu Konfirmasi',
      statusPembayaran
    ];

    const hasilInsert = await queryAsync(sql, data);

    await new Promise((resolve, reject) => {
      connection.commit((err) => {
        if (err) reject(err);
        else resolve();
      });
    });

    transaksiDimulai = false;

    res.status(201).json({
      message: 'Klaim berhasil disimpan',
      id: hasilInsert.insertId
    });

  } catch (error) {
    if (connection && transaksiDimulai) {
      await new Promise((resolve) => {
        connection.rollback(() => resolve());
      });
    }

    console.error('Gagal menyimpan klaim:', error);

    const pesan = error.message || 'Terjadi kesalahan server';

    const statusHTTP = [
      'Makanan tidak ditemukan',
      'Stok makanan tidak mencukupi',
      'Data klaim belum lengkap',
      'Jumlah porsi tidak valid',
      'Metode pembayaran tidak valid',
      'Makanan ini tidak gratis',
      'Bukti pembayaran wajib diunggah',
      'Data Virtual Account belum lengkap'
    ].includes(pesan) ? 400 : 500;

    res.status(statusHTTP).json({
      message: pesan
    });

  } finally {
    if (connection) {
      connection.release();
    }
  }
});



app.get('/api/klaim', (req, res) => {
  const { whatsapp } = req.query;

  // Rekap jumlah porsi yang sudah diklaim.
  if (req.query.rekap === '1') {
    const sql = `
      SELECT
        id_makanan AS idMakanan,
        COALESCE(SUM(jumlah), 0) AS totalDiklaim
      FROM klaim
      WHERE status <> 'Ditolak'
      GROUP BY id_makanan
    `;

    db.query(sql, (err, results) => {
      if (err) {
        console.error('Gagal mengambil rekap klaim:', err);
        return res.status(500).json({
          message: 'Gagal mengambil rekap klaim'
        });
      }

      return res.json(results);
    });

    // Penting: jangan mengembalikan objek Query ke Express.
    return;
  }

  // Riwayat klaim berdasarkan nomor WhatsApp.
  if (!whatsapp) {
    return res.status(400).json({
      message: 'Nomor WhatsApp wajib diisi'
    });
  }

  const digitWA = String(whatsapp).replace(/\D/g, '');
  const nomorWA = digitWA.startsWith('62')
    ? `0${digitWA.slice(2)}`
    : digitWA.startsWith('0')
      ? digitWA
      : `0${digitWA}`;

  const sql = `
    SELECT
      id,
      id_makanan AS idMakanan,
      nama_usaha AS restoran,
      nama_makanan AS makanan,
      kategori,
      harga,
      lokasi_makanan AS alamat,
      nama_penerima AS nama,
      whatsapp,
      alamat_penerima AS alamatPenerima,
      jumlah,
      metode_pengambilan AS metodePengambilan,
      metode_pembayaran AS metodePembayaran,
      bank_va AS bankVA,
      nomor_va AS nomorVA,
      bukti_pembayaran AS buktiPembayaran,
      nama_file_bukti AS namaFileBukti,
      total_harga AS totalHarga,
      status,
      status_pembayaran AS statusPembayaran,
      waktu_klaim AS waktuKlaim
    FROM klaim
    WHERE whatsapp = ?
    ORDER BY id DESC
  `;

  db.query(sql, [nomorWA], (err, results) => {
    if (err) {
      console.error('Gagal mengambil riwayat klaim:', err);
      return res.status(500).json({
        message: 'Gagal mengambil riwayat klaim'
      });
    }

    return res.json(results);
  });
});


app.listen(PORT, () => {
  console.log(`Server jalan di http://localhost:${PORT}`);
});
