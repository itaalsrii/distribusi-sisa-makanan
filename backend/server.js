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


// ================= KLAIM UNTUK MITRA =================

// Mengambil klaim yang terkait dengan makanan milik Mitra tertentu.
// Catatan: endpoint ini memakai nama usaha sebagai filter, belum memakai token autentikasi.
app.get('/api/klaim/mitra', (req, res) => {
  const namaUsaha = String(req.query.nama_usaha || '').trim();

  if (!namaUsaha) {
    return res.status(400).json({ message: 'Nama usaha wajib diisi' });
  }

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
    WHERE LOWER(TRIM(nama_usaha)) = LOWER(TRIM(?))
    ORDER BY waktu_klaim DESC, id DESC
  `;

  db.query(sql, [namaUsaha], (err, results) => {
    if (err) {
      console.error('Gagal mengambil klaim Mitra:', err);
      return res.status(500).json({ message: 'Gagal mengambil klaim Mitra' });
    }
    return res.json(results);
  });
});

// Mitra memperbarui status klaim dan status pembayaran milik usahanya.
app.patch('/api/klaim/:id/status', (req, res) => {
  const id = Number(req.params.id);
  const namaUsaha = String(req.body.nama_usaha || '').trim();
  const status = req.body.status == null ? null : String(req.body.status).trim();
  const statusPembayaran = req.body.status_pembayaran == null
    ? null
    : String(req.body.status_pembayaran).trim();

  const statusDiizinkan = [
    'Menunggu Konfirmasi',
    'Disetujui',
    'Ditolak',
    'Diproses',
    'Siap Diambil/Dikirim',
    'Selesai'
  ];
  const statusPembayaranDiizinkan = [
    'Menunggu Verifikasi',
    'Terverifikasi',
    'Ditolak',
    'Tidak Memerlukan Pembayaran Online'
  ];

  if (!Number.isInteger(id) || id < 1 || !namaUsaha || (!status && !statusPembayaran)) {
    return res.status(400).json({ message: 'Data perubahan klaim belum lengkap' });
  }

  if (status && !statusDiizinkan.includes(status)) {
    return res.status(400).json({ message: 'Status klaim tidak valid' });
  }

  if (statusPembayaran && !statusPembayaranDiizinkan.includes(statusPembayaran)) {
    return res.status(400).json({ message: 'Status pembayaran tidak valid' });
  }

  const cekSql = `
    SELECT id, status, status_pembayaran, metode_pembayaran
    FROM klaim
    WHERE id = ? AND LOWER(TRIM(nama_usaha)) = LOWER(TRIM(?))
    LIMIT 1
  `;

  db.query(cekSql, [id, namaUsaha], (cekError, rows) => {
    if (cekError) {
      console.error('Gagal memeriksa klaim:', cekError);
      return res.status(500).json({ message: 'Gagal memeriksa klaim' });
    }

    if (rows.length === 0) {
      return res.status(404).json({ message: 'Klaim tidak ditemukan untuk Mitra ini' });
    }

    const klaimSaatIni = rows[0];
    if (klaimSaatIni.status === 'Selesai') {
      return res.status(409).json({ message: 'Klaim yang sudah Selesai tidak dapat diubah lagi' });
    }

    if (
      status === 'Selesai' &&
      ['QRIS', 'Virtual Account'].includes(klaimSaatIni.metode_pembayaran) &&
      klaimSaatIni.status_pembayaran !== 'Terverifikasi'
    ) {
      return res.status(400).json({ message: 'Verifikasi pembayaran dulu sebelum pengajuan diselesaikan' });
    }

    const kolom = [];
    const nilai = [];
    if (status) {
      kolom.push('status = ?');
      nilai.push(status);
    }
    if (statusPembayaran) {
      kolom.push('status_pembayaran = ?');
      nilai.push(statusPembayaran);
    }

    const updateSql = `
      UPDATE klaim
      SET ${kolom.join(', ')}
      WHERE id = ? AND LOWER(TRIM(nama_usaha)) = LOWER(TRIM(?))
    `;
    nilai.push(id, namaUsaha);

    db.query(updateSql, nilai, (updateError, result) => {
      if (updateError) {
        console.error('Gagal memperbarui klaim:', updateError);
        return res.status(500).json({ message: 'Gagal memperbarui klaim' });
      }

      if (result.affectedRows === 0) {
        return res.status(404).json({ message: 'Klaim tidak ditemukan atau tidak berubah' });
      }

      return res.json({
        message: 'Data klaim berhasil diperbarui',
        id,
        ...(status ? { status } : {}),
        ...(statusPembayaran ? { status_pembayaran: statusPembayaran } : {})
      });
    });
  });
});

app.get('/api/admin/dashboard', (req, res) => {
  const queryAsync = (sql, params = []) => new Promise((resolve, reject) => {
    db.query(sql, params, (err, results) => {
      if (err) reject(err);
      else resolve(results);
    });
  });

  Promise.all([
    // Total porsi makanan yang dicatat Mitra.
    queryAsync(`
      SELECT COALESCE(SUM(jumlah), 0) AS totalMakanan
      FROM makanan
    `),

    // Jumlah akun dengan role Mitra.
    queryAsync(`
      SELECT COUNT(*) AS totalMitra
      FROM users
      WHERE LOWER(TRIM(role)) = 'mitra'
    `),

    // Penerima manfaat unik berdasarkan nomor WhatsApp yang pernah klaim.
    queryAsync(`
      SELECT COUNT(DISTINCT whatsapp) AS totalPenerima
      FROM klaim
      WHERE whatsapp IS NOT NULL AND TRIM(whatsapp) <> ''
    `),

    // Lima aktivitas klaim terbaru.
    queryAsync(`
      SELECT
        id,
        nama_usaha AS mitra,
        nama_penerima AS penerima,
        nama_makanan AS makanan,
        status,
        waktu_klaim AS waktuKlaim
      FROM klaim
      ORDER BY waktu_klaim DESC, id DESC
      LIMIT 5
    `),

    // Jumlah klaim per tanggal untuk tujuh hari terakhir (termasuk hari ini).
    queryAsync(`
      SELECT
        DATE_FORMAT(waktu_klaim, '%Y-%m-%d') AS tanggal,
        COUNT(*) AS jumlah
      FROM klaim
      WHERE waktu_klaim >= CURDATE() - INTERVAL 6 DAY
        AND waktu_klaim < CURDATE() + INTERVAL 1 DAY
      GROUP BY DATE_FORMAT(waktu_klaim, '%Y-%m-%d')
      ORDER BY tanggal ASC
    `),
  ])
    .then(([makananRows, mitraRows, penerimaRows, aktivitas, grafik]) => {
      return res.json({
        totalMakanan: Number(makananRows[0]?.totalMakanan || 0),
        totalMitra: Number(mitraRows[0]?.totalMitra || 0),
        totalPenerima: Number(penerimaRows[0]?.totalPenerima || 0),
        aktivitas,
        grafik: grafik.map((item) => ({
          tanggal: item.tanggal,
          jumlah: Number(item.jumlah || 0),
        })),
      });
    })
    .catch((err) => {
      console.error('Gagal mengambil data Dashboard Admin:', err);
      return res.status(500).json({
        message: 'Gagal mengambil data Dashboard Admin dari database',
      });
    });
});

// ================= DATA PENGGUNA ADMIN =================

// Ambil akun Admin/Mitra dan daftar Penerima unik berdasarkan WhatsApp.
app.get('/api/admin/pengguna', (req, res) => {
  const sqlAkun = `
    SELECT
      id,
      nama_usaha,
      nama_pemilik,
      username,
      email,
      no_hp,
      role,
      status
    FROM users
    ORDER BY id DESC
  `;

  const sqlPenerima = `
    SELECT
      whatsapp,
      MAX(nama_penerima) AS nama,
      COUNT(*) AS jumlah_klaim,
      MAX(waktu_klaim) AS terakhir_klaim
    FROM klaim
    WHERE whatsapp IS NOT NULL AND TRIM(whatsapp) <> ''
    GROUP BY whatsapp
    ORDER BY terakhir_klaim DESC
  `;

  db.query(sqlAkun, (errAkun, accounts) => {
    if (errAkun) {
      console.error('Gagal mengambil akun pengguna:', errAkun);
      return res.status(500).json({ message: 'Gagal mengambil data akun pengguna' });
    }

    db.query(sqlPenerima, (errPenerima, recipients) => {
      if (errPenerima) {
        console.error('Gagal mengambil data penerima:', errPenerima);
        return res.status(500).json({ message: 'Gagal mengambil data penerima' });
      }

      return res.json({ accounts, recipients });
    });
  });
});

// Edit akun Admin/Mitra.
app.put('/api/admin/pengguna/:id', (req, res) => {
  const { nama, email, kontak, role, status } = req.body;
  const id = Number(req.params.id);
  const peran = String(role || '').trim().toLowerCase();
  const statusAkun = String(status || 'Aktif').trim();

  if (!Number.isInteger(id) || id < 1 || !nama?.trim() || !email?.trim() || !kontak?.trim()) {
    return res.status(400).json({ message: 'Nama, email, dan kontak wajib diisi' });
  }

  if (!['admin', 'mitra', 'penerima'].includes(peran)) {
    return res.status(400).json({ message: 'Peran pengguna tidak valid' });
  }

  if (!['Aktif', 'Nonaktif'].includes(statusAkun)) {
    return res.status(400).json({ message: 'Status pengguna tidak valid' });
  }

  const sql = `
    UPDATE users
    SET nama_pemilik = ?, email = ?, no_hp = ?, role = ?, status = ?
    WHERE id = ?
  `;

  db.query(sql, [nama.trim(), email.trim(), kontak.trim(), peran, statusAkun, id], (err, result) => {
    if (err) {
      if (err.code === 'ER_DUP_ENTRY') {
        return res.status(409).json({ message: 'Email sudah digunakan akun lain' });
      }
      console.error('Gagal mengubah akun pengguna:', err);
      return res.status(500).json({ message: 'Gagal menyimpan perubahan akun pengguna' });
    }

    if (result.affectedRows === 0) {
      return res.status(404).json({ message: 'Akun pengguna tidak ditemukan' });
    }

    return res.json({ message: 'Data akun berhasil diperbarui' });
  });
});

// Hapus akun Admin/Mitra dari tabel users.
app.delete('/api/admin/pengguna/:id', (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id < 1) {
    return res.status(400).json({ message: 'ID pengguna tidak valid' });
  }

  db.query('DELETE FROM users WHERE id = ?', [id], (err, result) => {
    if (err) {
      console.error('Gagal menghapus akun pengguna:', err);
      return res.status(500).json({ message: 'Gagal menghapus akun pengguna' });
    }
    if (result.affectedRows === 0) {
      return res.status(404).json({ message: 'Akun pengguna tidak ditemukan' });
    }
    return res.json({ message: 'Akun pengguna berhasil dihapus' });
  });
});

// Perbarui nama/nomor penerima pada semua riwayat klaim dengan nomor lama.
app.patch('/api/admin/penerima', (req, res) => {
  const { whatsappLama, nama, whatsapp } = req.body;
  const normalisasiWA = (nilai) => {
    const digit = String(nilai || '').replace(/\D/g, '');
    if (digit.startsWith('62')) return `0${digit.slice(2)}`;
    if (digit.startsWith('0')) return digit;
    return digit ? `0${digit}` : '';
  };

  const nomorLama = normalisasiWA(whatsappLama);
  const nomorBaru = normalisasiWA(whatsapp);

  if (!nomorLama || !nomorBaru || !nama?.trim()) {
    return res.status(400).json({ message: 'Nama dan nomor WhatsApp wajib diisi' });
  }

  const sql = `
    UPDATE klaim
    SET nama_penerima = ?, whatsapp = ?
    WHERE whatsapp = ?
  `;

  db.query(sql, [nama.trim(), nomorBaru, nomorLama], (err, result) => {
    if (err) {
      console.error('Gagal mengubah data penerima:', err);
      return res.status(500).json({ message: 'Gagal menyimpan perubahan data penerima' });
    }
    if (result.affectedRows === 0) {
      return res.status(404).json({ message: 'Data penerima tidak ditemukan' });
    }
    return res.json({ message: 'Data penerima berhasil diperbarui' });
  });
});

app.delete('/api/admin/penerima', (req, res) => {
  const digit = String(req.query.whatsapp || '').replace(/\D/g, '');
  const nomor = digit.startsWith('62')
    ? `0${digit.slice(2)}`
    : digit.startsWith('0')
      ? digit
      : digit ? `0${digit}` : '';

  if (!nomor) {
    return res.status(400).json({ message: 'Nomor WhatsApp wajib diisi' });
  }

  db.query('DELETE FROM klaim WHERE whatsapp = ?', [nomor], (err, result) => {
    if (err) {
      console.error('Gagal menghapus data penerima:', err);
      return res.status(500).json({ message: 'Gagal menghapus data penerima' });
    }
    if (result.affectedRows === 0) {
      return res.status(404).json({ message: 'Data penerima tidak ditemukan' });
    }
    return res.json({ message: 'Data penerima dan riwayat klaim berhasil dihapus' });
  });
});

// ================= ADMIN - DATA MAKANAN =================
app.get('/api/admin/makanan', (req, res) => {
  const sql = `
    SELECT
      m.id,
      m.nama_makanan AS nama,
      m.nama_usaha AS mitra,
      m.harga,
      m.jumlah,
      CONCAT(m.jumlah, ' porsi') AS ketersediaan,
      m.lokasi AS alamat,
      m.status,
      COALESCE(k.total_tersalurkan, 0) AS tersalurkan
    FROM makanan AS m
    LEFT JOIN (
      SELECT
        id_makanan,
        SUM(jumlah) AS total_tersalurkan
      FROM klaim
      WHERE LOWER(TRIM(status)) = 'selesai'
      GROUP BY id_makanan
    ) AS k ON k.id_makanan = m.id
    ORDER BY m.id DESC
  `;

  db.query(sql, (err, results) => {
    if (err) {
      console.error('Gagal mengambil data makanan Admin:', err);
      return res.status(500).json({
        message: 'Gagal mengambil data makanan dari database'
      });
    }

    return res.json(results);
  });
});

// Edit makanan dari halaman Admin.
app.put('/api/admin/makanan/:id', (req, res) => {
  const id = Number(req.params.id);
  const namaMakanan = String(req.body.nama_makanan || '').trim();
  const lokasi = String(req.body.lokasi || '').trim();
  const harga = Number(req.body.harga);
  const jumlah = Number(req.body.jumlah);

  if (!Number.isInteger(id) || id < 1) {
    return res.status(400).json({ message: 'ID makanan tidak valid' });
  }

  if (!namaMakanan || !lokasi) {
    return res.status(400).json({
      message: 'Nama makanan dan alamat wajib diisi'
    });
  }

  if (!Number.isInteger(harga) || harga < 0) {
    return res.status(400).json({
      message: 'Harga harus berupa bilangan bulat 0 atau lebih'
    });
  }

  if (!Number.isInteger(jumlah) || jumlah < 0) {
    return res.status(400).json({
      message: 'Jumlah makanan harus berupa bilangan bulat 0 atau lebih'
    });
  }

  db.query(
    'SELECT id FROM makanan WHERE id = ? LIMIT 1',
    [id],
    (cekErr, cekRows) => {
      if (cekErr) {
        console.error('Gagal memeriksa makanan sebelum edit:', cekErr);
        return res.status(500).json({
          message: 'Gagal memeriksa data makanan'
        });
      }

      if (cekRows.length === 0) {
        return res.status(404).json({
          message: 'Data makanan tidak ditemukan'
        });
      }

      // Semua klaim selain Ditolak masih menggunakan jatah stok.
      db.query(
        `SELECT COALESCE(SUM(jumlah), 0) AS total_dipesan
         FROM klaim
         WHERE id_makanan = ?
           AND COALESCE(LOWER(TRIM(status)), '') <> 'ditolak'`,
        [id],
        (klaimErr, klaimRows) => {
          if (klaimErr) {
            console.error('Gagal memeriksa stok klaim:', klaimErr);
            return res.status(500).json({
              message: 'Gagal memeriksa jumlah klaim makanan'
            });
          }

          const totalDipesan = Number(klaimRows[0].total_dipesan || 0);

          if (jumlah < totalDipesan) {
            return res.status(409).json({
              message: `Jumlah makanan tidak boleh kurang dari ${totalDipesan} porsi karena masih ada klaim yang menggunakan stok tersebut.`
            });
          }

          const sql = `
            UPDATE makanan
            SET nama_makanan = ?, harga = ?, jumlah = ?, lokasi = ?
            WHERE id = ?
          `;

          db.query(
            sql,
            [namaMakanan, harga, jumlah, lokasi, id],
            (updateErr) => {
              if (updateErr) {
                console.error('Gagal memperbarui makanan Admin:', updateErr);
                return res.status(500).json({
                  message: 'Gagal memperbarui data makanan'
                });
              }

              return res.json({
                message: 'Data makanan berhasil diperbarui'
              });
            }
          );
        }
      );
    }
  );
});

app.delete('/api/admin/makanan/:id', (req, res) => {
  const id = Number(req.params.id);

  if (!Number.isInteger(id) || id < 1) {
    return res.status(400).json({ message: 'ID makanan tidak valid' });
  }

  db.query(
    'SELECT id FROM makanan WHERE id = ? LIMIT 1',
    [id],
    (cekErr, cekRows) => {
      if (cekErr) {
        console.error('Gagal memeriksa makanan sebelum hapus:', cekErr);
        return res.status(500).json({
          message: 'Gagal memeriksa data makanan'
        });
      }

      if (cekRows.length === 0) {
        return res.status(404).json({
          message: 'Data makanan tidak ditemukan'
        });
      }

      db.query(
        'SELECT COUNT(*) AS total FROM klaim WHERE id_makanan = ?',
        [id],
        (klaimErr, klaimRows) => {
          if (klaimErr) {
            console.error('Gagal memeriksa riwayat klaim:', klaimErr);
            return res.status(500).json({
              message: 'Gagal memeriksa riwayat klaim makanan'
            });
          }

          if (Number(klaimRows[0].total) > 0) {
            return res.status(409).json({
              message: 'Makanan ini sudah memiliki riwayat klaim sehingga tidak dapat dihapus. Riwayat distribusi tetap dipertahankan.'
            });
          }

          db.query(
            'DELETE FROM makanan WHERE id = ?',
            [id],
            (hapusErr, hasil) => {
              if (hapusErr) {
                console.error('Gagal menghapus makanan Admin:', hapusErr);
                return res.status(500).json({
                  message: 'Gagal menghapus data makanan'
                });
              }

              if (hasil.affectedRows === 0) {
                return res.status(404).json({
                  message: 'Data makanan tidak ditemukan'
                });
              }

              return res.json({
                message: 'Data makanan berhasil dihapus'
              });
            }
          );
        }
      );
    }
  );
});

app.get("/api/admin/laporan", (req, res) => {
  const sql = `
    SELECT
      k.id AS id,
      COALESCE(NULLIF(k.nama_penerima, ''), '-') AS penerima,
      COALESCE(NULLIF(k.nama_usaha, ''), '-') AS namaMitra,
      COALESCE(NULLIF(k.nama_makanan, ''), NULLIF(m.nama_makanan, ''), '-') AS makanan,
      COALESCE(k.harga, m.harga, 0) AS harga,
      COALESCE(k.jumlah, 0) AS jumlah,
      COALESCE(m.jumlah, 0) AS jumlahTersedia,
      COALESCE(NULLIF(k.lokasi_makanan, ''), NULLIF(m.lokasi, ''), '-') AS alamat,
      k.waktu_klaim AS waktuKlaim
    FROM klaim AS k
    LEFT JOIN makanan AS m ON m.id = k.id_makanan
    ORDER BY k.waktu_klaim DESC, k.id DESC
  `;

  db.query(sql, (error, results) => {
    if (error) {
      console.error("Gagal mengambil laporan Admin:", error);
      return res.status(500).json({
        message: "Gagal mengambil data laporan Admin dari database",
      });
    }

    return res.json(results);
  });
});


app.listen(PORT, () => {
  console.log(`Server jalan di http://localhost:${PORT}`);
});
