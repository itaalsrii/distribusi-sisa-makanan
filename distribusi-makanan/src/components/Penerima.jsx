import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import "./Penerima.css";

const ACCOUNTS_KEY = "surplus_accounts";

const PEMBAYARAN_KEY = "surplus_pembayaran";
const API_BASE_URL = (import.meta.env.VITE_API_URL || "http://localhost:3000")
  .replace(/\/+$/, "")
  .replace(/\/api$/i, "");

// seberapa besar isi halaman diperbesar (1 = ukuran asli, 1.15 = 15% lebih besar)
// kalau masih kurang pas, ganti angkanya: "1.1" (sedikit), "1.25" (besar)
// catatan: navbar dan isi halaman memakai skala yang sama supaya tetap sejajar
const SKALA_PENERIMA = "1.15";

// ukuran form klaim dan daftar klaim (pop-up). 1 = ukuran asli, 0.9 = lebih kecil
// kalau mau lebih kecil lagi: "0.8", kalau mau lebih besar: "1" atau "1.1"
const SKALA_FORM = "0.9";

// lebar minimal tiap kartu makanan. makin kecil angkanya, makin banyak kolom per baris
// contoh: "260px" (3 kolom seperti desain), "340px" (kartu lebih besar), "400px" (lebih besar lagi)
const LEBAR_MIN_KARTU = "340px";

const BANKS = ["BCA", "BNI", "BRI", "Mandiri"];

const METODE_PENGAMBILAN = ["Ambil sendiri", "GoSend"];

const METODE_PEMBAYARAN = ["QRIS", "Virtual Account"];

// Pilihan kategori disamakan PERSIS dengan KatalogMakanan.jsx milik Mitra.
const KATEGORI_MAKANAN = [
  "Makanan Berat",
  "Makanan Ringan",
  "Roti & Kue",
  "Minuman",
  "Lainnya",
];

const bacaData = (key) => {
  try {
    const data = JSON.parse(localStorage.getItem(key) || "[]");
    return Array.isArray(data) ? data : [];
  } catch {
    return [];
  }
};

// Pengaturan QRIS/Virtual Account sementara masih mengikuti penyimpanan lama
// Katalog Mitra sampai endpoint pembayaran dipindahkan ke backend.
const bacaPengaturanPembayaran = (namaUsaha) => {
  try {
    const data = JSON.parse(localStorage.getItem(PEMBAYARAN_KEY) || "{}");
    const kunci = String(namaUsaha || "").trim().toLowerCase();
    return data && typeof data === "object" ? data[kunci] || {} : {};
  } catch {
    return {};
  }
};

const formatJam = (nilai) => {
  if (!nilai) return "";
  const teks = String(nilai).trim();
  return /^\d{2}:\d{2}:\d{2}$/.test(teks) ? teks.slice(0, 5) : teks;
};

const formatGambar = (gambar) => {
  if (!gambar) return "";
  const teks = String(gambar).trim();
  if (!teks) return "";
  if (/^(data:image\/|https?:\/\/|blob:)/i.test(teks)) return teks;
  // Kolom gambar pada MySQL berisi teks base64.
  return `data:image/jpeg;base64,${teks}`;
};

// Menyesuaikan nama kolom tabel MySQL `makanan` dengan properti
// yang sudah digunakan oleh kartu dan modal pada halaman Penerima.
const normalisasiMakananApi = (item) => {
  const namaUsaha = item.nama_usaha || item.namaUsaha || item.restoran || "Mitra Surplus";
  const jam = formatJam(item.jam);
  const pengaturanBayar = bacaPengaturanPembayaran(namaUsaha);

  return {
    ...item,
    id: item.id,
    restoran: namaUsaha,
    namaUsaha,
    namaMitra: item.nama_pemilik || item.namaMitra || namaUsaha,
    makanan: item.nama_makanan || item.makanan || item.nama || "Nama makanan belum tersedia",
    porsi: Number(item.jumlah ?? item.porsi ?? 0),
    alamat: item.lokasi || item.alamat || "",
    harga: Number(item.harga ?? 0),
    kategori: String(item.kategori ?? "").trim(),
    jam,
    batas: jam ? `Hari ini, ${jam} WIB` : item.batas || "Belum ditentukan",
    deskripsi: item.deskripsi || "",
    gambar: formatGambar(item.gambar),
    virtualAccount: pengaturanBayar.virtualAccount || item.virtualAccount || {},
    qris: pengaturanBayar.qris || item.qris || null,
  };
};

const ambilMakananDariApi = async () => {
  const response = await fetch(`${API_BASE_URL}/api/makanan`);
  const hasil = await response.json().catch(() => null);

  if (!response.ok) {
    throw new Error(hasil?.message || `Gagal mengambil makanan (HTTP ${response.status}).`);
  }

  const daftar = Array.isArray(hasil) ? hasil : hasil?.data;
  if (!Array.isArray(daftar)) {
    throw new Error("Format data makanan dari server tidak sesuai.");
  }

  return daftar.map(normalisasiMakananApi);
};

// Ambil nama Mitra berdasarkan mitraId dari akun yang terdaftar.
// Jika data akun tidak ditemukan, gunakan nama Mitra/usaha yang tersimpan
// langsung pada data makanan sebagai fallback.
const ambilNamaMitra = (item) => {
  const akunMitra = bacaData(ACCOUNTS_KEY).find((akun) => {
    const idMitra = item.mitraId || item.idMitra || item.mitra?.id;
    if (!idMitra) return false;

    return [akun.id, akun.userId, akun.email].some(
      (nilai) => nilai && String(nilai) === String(idMitra)
    );
  });

  const namaDariAkun =
    akunMitra?.namaPemilik ||
    akunMitra?.namaUsaha ||
    akunMitra?.namaRestoran ||
    akunMitra?.nama;

  const namaDariMakanan =
    item.namaMitra ||
    item.mitraNama ||
    item.namaPemilik ||
    item.pemilik ||
    item.namaUsaha ||
    item.namaRestoran ||
    (typeof item.mitra === "string" ? item.mitra : item.mitra?.nama) ||
    item.restoran;

  return (
    namaDariAkun ||
    namaDariMakanan ||
    "Informasi Mitra belum tersedia"
  );
};

// Kategori disimpan Mitra pada properti `kategori`.
// Gunakan properti yang sama agar nama kategori tidak berubah di Penerima.
const ambilKategoriMakanan = (item) =>
  String(item?.kategori ?? "").trim();

const formatHarga = (harga) =>
  Number(harga) === 0
    ? "Gratis"
    : `Harga Rp ${Number(harga).toLocaleString("id-ID")}`;

// samakan format nomor WA: 0812..., +62812..., 62812..., 812... dianggap nomor yang sama
const normalisasiNomor = (nomor) => {
  const digit = String(nomor || "").replace(/\D/g, "");
  if (!digit) return "";
  if (digit.startsWith("62")) return `0${digit.slice(2)}`;
  if (digit.startsWith("0")) return digit;
  return `0${digit}`;
};

function LogoMakanan() {
  return (
    <svg viewBox="0 0 48 48" fill="none" aria-label="Logo Surplus">
      <path
        d="M17 5 C9 10 27 12 18 19 M29 5 C21 10 39 12 30 19 M23 2 C15 7 33 9 24 15"
        stroke="white"
        strokeWidth="2.5"
        strokeLinecap="round"
      />
      <path
        d="M7 31 C9 22 16 19 24 19 C32 19 39 22 41 31 Z"
        fill="white"
      />
      <path
        d="M5 34 H43 M12 38 H36"
        stroke="white"
        strokeWidth="2.5"
        strokeLinecap="round"
      />
    </svg>
  );
}

function LogoBanner() {
  return (
    <svg viewBox="0 0 100 100" fill="none" aria-label="Logo Surplus">
      <circle cx="50" cy="50" r="50" fill="#ffff" />
      <path
        d="M18 32 C27 42 35 22 49 28 C39 37 46 46 58 52 C73 60 67 77 49 84 C57 69 42 63 32 57 C23 52 27 43 18 32Z M65 19 C78 29 83 43 77 57 C72 49 64 42 66 34 C67 28 69 24 65 19Z M12 24 C18 14 28 8 39 6 C31 13 29 21 32 29 C24 25 18 25 12 24Z"
        fill="#29292c"
      />
    </svg>
  );
}

function Field({ label, htmlFor, children }) {
  return (
    <>
      <label htmlFor={htmlFor}>{label}</label>
      {children}
    </>
  );
}

export default function Penerima() {
  const [cari, setCari] = useState("");
  const [filter, setFilter] = useState("Semua");
  const [kategoriFilter, setKategoriFilter] = useState("Semua kategori");
  const [detailMakanan, setDetailMakanan] = useState(null);
  const [daftarKlaim, setDaftarKlaim] = useState([]);
  const [totalKlaimPerMakanan, setTotalKlaimPerMakanan] = useState({});
  const [makananMitra, setMakananMitra] = useState([]);
  const [makananLoading, setMakananLoading] = useState(true);
  const [makananError, setMakananError] = useState("");
  const [makananDipilih, setMakananDipilih] = useState(null);
  const [modalKlaimTerbuka, setModalKlaimTerbuka] = useState(false);
  const [modalDaftarTerbuka, setModalDaftarTerbuka] = useState(false);
  const [namaLengkap, setNamaLengkap] = useState("");
  const [whatsapp, setWhatsapp] = useState("");
  const [alamatPenerima, setAlamatPenerima] = useState("");
  const [jumlahPorsi, setJumlahPorsi] = useState(1);
  const [metodePengambilan, setMetodePengambilan] = useState("");
  const [metodePembayaran, setMetodePembayaran] = useState("");
  const [bankVA, setBankVA] = useState("BCA");
  const [buktiPembayaran, setBuktiPembayaran] = useState(null);
  const [previewBukti, setPreviewBukti] = useState("");
  const [pesanBukti, setPesanBukti] = useState("");
  // cek klaim pakai nomor WhatsApp
  const [nomorCek, setNomorCek] = useState("");
  const [nomorAktif, setNomorAktif] = useState("");
  const [pesanCek, setPesanCek] = useState("");
  const makananGratis = Number(makananDipilih?.harga) === 0;

  // navbar dan isi halaman memakai skala yang sama (lebar dan jarak diatur di Penerima.css)
  const skalaStyle = { zoom: SKALA_PENERIMA };

  // form pop-up memakai skala sendiri supaya ukurannya bisa diatur terpisah
  const formStyle = { zoom: SKALA_FORM };

  // kartu makanan: jumlah kolom menyesuaikan lebar layar (jarak antar kartu ada di Penerima.css)
  const gridStyle = {
    display: "grid",
    gridTemplateColumns: `repeat(auto-fill, minmax(${LEBAR_MIN_KARTU}, 1fr))`,
  };

  const muatMakananDariDatabase = async () => {
    setMakananLoading(true);
    setMakananError("");

    try {
      const daftar = await ambilMakananDariApi();
      setMakananMitra(daftar);
    } catch (error) {
      console.error("Gagal memuat makanan dari MySQL:", error);
      setMakananMitra([]);
      setMakananError(
        "Makanan belum dapat dimuat. Pastikan backend berjalan di http://localhost:3000 dan coba lagi."
      );
    } finally {
      setMakananLoading(false);
    }
  };

  const muatRekapKlaimDariDatabase = async () => {
    try {
      const response = await fetch(`${API_BASE_URL}/api/klaim?rekap=1`);
      const hasil = await response.json().catch(() => null);
      if (!response.ok) {
        throw new Error(hasil?.message || "Gagal mengambil rekap klaim.");
      }
      if (!Array.isArray(hasil)) {
        throw new Error("Format rekap klaim dari server tidak sesuai.");
      }
      const rekap = {};
      hasil.forEach((item) => {
        rekap[String(item.idMakanan)] = Number(item.totalDiklaim || 0);
      });
      setTotalKlaimPerMakanan(rekap);
    } catch (error) {
      console.error("Gagal memuat rekap klaim:", error);
    }
  };

  const muatKlaimBerdasarkanWhatsApp = async (nomor) => {
    const response = await fetch(
      `${API_BASE_URL}/api/klaim?whatsapp=${encodeURIComponent(normalisasiNomor(nomor))}`
    );
    const hasil = await response.json().catch(() => null);
    if (!response.ok) {
      throw new Error(hasil?.message || "Gagal mengambil riwayat klaim.");
    }
    if (!Array.isArray(hasil)) {
      throw new Error("Format riwayat klaim dari server tidak sesuai.");
    }
    setDaftarKlaim(hasil);
    return hasil;
  };

  useEffect(() => {
    const muatMakanan = () => { void muatMakananDariDatabase(); };
    const muatRekap = () => { void muatRekapKlaimDariDatabase(); };

    muatMakanan();
    muatRekap();

    window.addEventListener("surplus-makanan-updated", muatMakanan);
    return () => {
      window.removeEventListener("surplus-makanan-updated", muatMakanan);
    };
  }, []);

  const sisaPorsi = (item) => {
    const terpakai = Number(totalKlaimPerMakanan[String(item.id)] || 0);
    return Math.max(0, Number(item.porsi || 0) - terpakai);
  };
  const makananTampil = makananMitra.filter((item) => {
    const kata = cari.toLowerCase();
    const cocokCari =
      (item.restoran || "").toLowerCase().includes(kata) ||
      (item.makanan || "").toLowerCase().includes(kata) ||
      ambilNamaMitra(item).toLowerCase().includes(kata);
    const cocokFilter =
      filter === "Semua" ||
      (filter === "Gratis" && Number(item.harga) === 0) ||
      (filter === "Berbayar" && Number(item.harga) > 0);
    const cocokKategori =
      kategoriFilter === "Semua kategori" ||
      ambilKategoriMakanan(item).toLocaleLowerCase("id-ID") ===
        kategoriFilter.toLocaleLowerCase("id-ID");
    return cocokCari && cocokFilter && cocokKategori && sisaPorsi(item) > 0;
  });
  // klaim yang ditampilkan di "Klaim saya": hanya yang nomor WA-nya sama dengan nomor yang dicek
  const klaimSaya = nomorAktif
    ? daftarKlaim.filter(
        (k) => normalisasiNomor(k.whatsapp) === nomorAktif
      )
    : [];
  const resetPembayaran = () => {
    setBankVA("BCA");
    setBuktiPembayaran(null);
    setPreviewBukti("");
    setPesanBukti("");
  };
  const klaimMakanan = (item) => {
    setMakananDipilih(item);
    setNamaLengkap("");
    setWhatsapp("");
    setAlamatPenerima("");
    setJumlahPorsi(1);
    setMetodePengambilan("");
    setMetodePembayaran(Number(item.harga) === 0 ? "Gratis" : "");
    resetPembayaran();
    setModalKlaimTerbuka(true);
  };
  const pilihBuktiPembayaran = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const tipeDiizinkan = [
      "image/jpeg",
      "image/png",
      "image/webp",
      "application/pdf",
    ];
    if (
      !tipeDiizinkan.includes(file.type) ||
      file.size > 2 * 1024 * 1024
    ) {
      setPesanBukti(
        !tipeDiizinkan.includes(file.type)
          ? "Format file harus JPG, PNG, WEBP, atau PDF."
          : "Ukuran bukti maksimal 2 MB."
      );
      setBuktiPembayaran(null);
      setPreviewBukti("");
      e.target.value = "";
      return;
    }
    setBuktiPembayaran(file);
    setPesanBukti("");
    if (file.type.startsWith("image/")) {
      const reader = new FileReader();
      reader.onload = () => setPreviewBukti(reader.result);
      reader.onerror = () =>
        setPesanBukti("Gagal membaca gambar bukti pembayaran.");
      reader.readAsDataURL(file);
    } else {
      setPreviewBukti("");
    }
  };
  const konfirmasiKlaim = async (e) => {
    e.preventDefault();
    if (!makananDipilih) return;

    const pembayaran = makananGratis ? "Gratis" : metodePembayaran;
    const perluBukti = ["QRIS", "Virtual Account"].includes(pembayaran);

    if (
      !namaLengkap.trim() ||
      !whatsapp.trim() ||
      !alamatPenerima.trim() ||
      !metodePengambilan ||
      (!makananGratis && !metodePembayaran)
    ) {
      alert("Lengkapi semua data klaim terlebih dahulu.");
      return;
    }

    if (!/^[0-9+\-\s()]{8,20}$/.test(whatsapp.trim())) {
      alert("Masukkan nomor WhatsApp yang valid.");
      return;
    }

    const jumlah = Number(jumlahPorsi);
    if (
      !Number.isInteger(jumlah) ||
      jumlah < 1 ||
      jumlah > sisaPorsi(makananDipilih)
    ) {
      alert("Jumlah porsi melebihi stok yang tersedia.");
      return;
    }

    if (perluBukti && !buktiPembayaran) {
      alert("Upload bukti pembayaran terlebih dahulu.");
      return;
    }

    const nomorVA =
      pembayaran === "Virtual Account"
        ? makananDipilih.virtualAccount?.[bankVA] || ""
        : "";

    if (pembayaran === "Virtual Account" && !nomorVA) {
      alert(`Nomor VA ${bankVA} untuk ${makananDipilih.restoran} belum diatur.`);
      return;
    }

    try {
      let buktiData = null;
      if (buktiPembayaran && perluBukti) {
        buktiData = await new Promise((resolve, reject) => {
          const reader = new FileReader();
          reader.onload = () => resolve(reader.result);
          reader.onerror = () => reject(new Error("Gagal membaca bukti pembayaran."));
          reader.readAsDataURL(buktiPembayaran);
        });
      }

      const payload = {
        idMakanan: makananDipilih.id,
        nama: namaLengkap.trim(),
        whatsapp: whatsapp.trim(),
        alamatPenerima: alamatPenerima.trim(),
        jumlah,
        metodePengambilan,
        metodePembayaran: pembayaran,
        bankVA: pembayaran === "Virtual Account" ? bankVA : null,
        nomorVA: nomorVA || null,
        buktiPembayaran: buktiData,
        namaFileBukti: buktiPembayaran?.name || null,
      };

      const response = await fetch(`${API_BASE_URL}/api/klaim`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const hasil = await response.json().catch(() => null);

      if (!response.ok) {
        throw new Error(hasil?.message || `Klaim gagal disimpan (HTTP ${response.status}).`);
      }

      // Ambil ulang klaim dan rekap stok dari MySQL setelah berhasil disimpan.
      await Promise.all([
        muatKlaimBerdasarkanWhatsApp(whatsapp.trim()),
        muatRekapKlaimDariDatabase(),
      ]);

      setModalKlaimTerbuka(false);
      setNomorAktif(normalisasiNomor(whatsapp));
      setNomorCek("");
      setPesanCek("");
      setModalDaftarTerbuka(true);
      resetPembayaran();
    } catch (error) {
      console.error("Gagal mengirim klaim ke MySQL:", error);
      alert(error.message || "Klaim gagal disimpan. Silakan coba lagi.");
    }
  };
  // Chrome nge-blok link data: di tab baru, jadi diubah ke blob dulu baru dibuka
  const bukaBukti = (dataUrl) => {
    try {
      const [header, isi] = dataUrl.split(",");
      const tipe = header.match(/data:(.*?);base64/)[1];
      const biner = atob(isi);
      const bytes = new Uint8Array(biner.length);
      for (let i = 0; i < biner.length; i++) bytes[i] = biner.charCodeAt(i);
      const url = URL.createObjectURL(new Blob([bytes], { type: tipe }));
      window.open(url, "_blank");
    } catch {
      alert("Gagal membuka bukti pembayaran.");
    }
  };
  const salinNomorVA = async (nomor) => {
    try {
      await navigator.clipboard.writeText(nomor);
      alert("Nomor Virtual Account berhasil disalin.");
    } catch {
      alert("Gagal menyalin. Silakan salin nomor secara manual.");
    }
  };
  // tiap buka "Klaim saya" selalu minta nomor WA lagi
  const lihatKlaimSaya = () => {
    setDaftarKlaim([]);
    setNomorCek("");
    setNomorAktif("");
    setPesanCek("");
    setModalDaftarTerbuka(true);
  };
  const cekKlaim = async (e) => {
    e.preventDefault();
    const nomor = normalisasiNomor(nomorCek);
    if (nomor.length < 8) {
      setPesanCek("Masukkan nomor WhatsApp yang valid.");
      return;
    }
    try {
      await muatKlaimBerdasarkanWhatsApp(nomor);
      setPesanCek("");
      setNomorAktif(nomor);
    } catch (error) {
      console.error("Gagal mencari klaim:", error);
      setPesanCek(error.message || "Gagal mengambil data klaim. Coba lagi.");
    }
  };
  const gantiNomor = () => {
    setNomorAktif("");
    setNomorCek("");
    setPesanCek("");
  };
  const tutupDaftar = () => {
    setModalDaftarTerbuka(false);
    setNomorAktif("");
    setNomorCek("");
    setPesanCek("");
  };
  const tutupSemuaModal = () => {
    setModalKlaimTerbuka(false);
    tutupDaftar();
  };
  const tutupJikaLatar = (e, tutup) => {
    if (e.target === e.currentTarget) tutup();
  };
  return (
    <div className="penerima-page">
      <nav className="penerima-navbar" style={skalaStyle}>
        <Link to="/penerima" className="penerima-brand">
          <div className="brand-icon">
            <LogoMakanan />
          </div>
          <span>Surplus</span>
        </Link>
        <div className="navbar-actions">
          <Link to="/login" className="navbar-btn">
            Login 
          </Link>
          <button
            type="button"
            className="navbar-btn klaim-nav-btn"
            onClick={lihatKlaimSaya}
          >
            <span className="klaim-icon" aria-hidden="true">
              ▣
            </span>
            Klaim saya
          </button>
        </div>
      </nav>
      <main className="penerima-content" style={skalaStyle}>
        <section className="welcome-banner">
          <div className="welcome-logo">
            <LogoBanner />
          </div>
          <div className="welcome-text">
            <h1>Selamat Datang di Surplus!</h1>
            <p>Cari Makanan Layak Konsumsi Hari Ini</p>
          </div>
        </section>
        <section className="info-klaim" role="note">
          <div className="info-klaim-head">
            <div className="info-klaim-ikon">
              <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
                <circle cx="12" cy="12" r="9" stroke="currentColor" strokeWidth="1.8" />
                <path d="M12 11v5" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
                <circle cx="12" cy="7.8" r="1" fill="currentColor" />
              </svg>
            </div>
            <div>
              <h2 className="info-klaim-judul">Cara klaim makanan</h2>
              <p className="info-klaim-sub">
                Cukup 3 langkah, selesai dalam hitungan menit
              </p>
            </div>
            <span className="info-klaim-catatan">Tanpa login atau akun</span>
          </div>

          <ol className="info-klaim-langkah">
            <li className="langkah">
              <span className="langkah-angka" aria-hidden="true">1</span>
              <div className="langkah-atas">
                <span className="langkah-ikon">
                  <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
                    <path d="M5 3v8a3 3 0 0 0 3 3v7M8 3v6M11 3v8a3 3 0 0 1-3 3M17 3c-2 1.5-3 4-3 7 0 2 1 3 3 3v8" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
                  </svg>
                </span>
                <span className="langkah-label">Langkah 1</span>
              </div>
              <p>
                Pilih makanan yang tersedia, lalu klik{" "}
                <strong>Klaim makanan ini</strong>.
              </p>
            </li>

            <li className="langkah">
              <span className="langkah-angka" aria-hidden="true">2</span>
              <div className="langkah-atas">
                <span className="langkah-ikon">
                  <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
                    <rect x="5" y="4" width="14" height="17" rx="2.5" stroke="currentColor" strokeWidth="1.8" />
                    <path d="M9 3h6v3H9zM9 11h6M9 15h4" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
                  </svg>
                </span>
                <span className="langkah-label">Langkah 2</span>
              </div>
              <p>
                Isi formulir pengambilan. Untuk makanan berbayar, bayar di
                formulir yang sama.
              </p>
            </li>

            <li className="langkah">
              <span className="langkah-angka" aria-hidden="true">3</span>
              <div className="langkah-atas">
                <span className="langkah-ikon">
                  <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
                    <circle cx="12" cy="12" r="9" stroke="currentColor" strokeWidth="1.8" />
                    <path d="m8 12.5 2.8 2.8L16.5 9.5" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
                  </svg>
                </span>
                <span className="langkah-label">Langkah 3</span>
              </div>
              <p>
                Pantau statusnya kapan saja lewat tombol{" "}
                <strong>Klaim saya</strong> di pojok kanan atas.
              </p>
            </li>
          </ol>
        </section>
        <section className="search-filter">
          <div className="search-box">
            <svg
              className="search-icon"
              viewBox="0 0 24 24"
              fill="none"
              aria-hidden="true"
            >
              <circle
                cx="10.8"
                cy="10.8"
                r="6.8"
                stroke="currentColor"
                strokeWidth="2"
              />
              <path
                d="M16 16 L21 21"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
              />
            </svg>
            <input
              type="text"
              placeholder="Cari nama makanan, restoran, atau Mitra"
              value={cari}
              onChange={(e) => setCari(e.target.value)}
            />
          </div>
          <div className="category-filter">
            <select
              className="category-select"
              value={kategoriFilter}
              onChange={(e) => setKategoriFilter(e.target.value)}
              aria-label="Filter kategori makanan"
            >
              <option value="Semua kategori">Semua kategori</option>
              {KATEGORI_MAKANAN.map((kategori) => (
                <option key={kategori} value={kategori}>
                  {kategori}
                </option>
              ))}
            </select>
          </div>
          <div className="filter-buttons">
            {["Semua", "Gratis", "Berbayar"].map((item) => (
              <button
                key={item}
                type="button"
                className={`filter-btn ${
                  filter === item ? "filter-active" : ""
                }`}
                onClick={() => setFilter(item)}
              >
                {item === "Semua" ? "Semua makanan" : item}
              </button>
            ))}
          </div>
        </section>
        <section className="food-grid" id="daftar-makanan" style={gridStyle}>
          {makananLoading ? (
            <div className="empty-food">Sedang memuat data makanan...</div>
          ) : makananError ? (
            <div className="empty-food">
              {makananError}
              <button
                type="button"
                onClick={muatMakananDariDatabase}
                style={{
                  display: "block",
                  margin: "14px auto 0",
                  padding: "9px 18px",
                  border: 0,
                  borderRadius: "8px",
                  background: "#B71920",
                  color: "#FFFFFF",
                  cursor: "pointer",
                }}
              >
                Coba lagi
              </button>
            </div>
          ) : makananTampil.length ? (
            makananTampil.map((item) => (
              <article className="food-card" key={item.id}>
                <div className="food-image-wrapper">
                  <span
                    className={`food-price ${
                      Number(item.harga) === 0 ? "gratis" : ""
                    }`}
                  >
                    {formatHarga(item.harga)}
                  </span>
                  {item.gambar && (
                    <img
                      src={item.gambar}
                      alt={item.makanan}
                      className="food-image"
                    />
                  )}
                </div>
                <div className="food-details">
                  <h3>
                    <span className="detail-icon">♧</span>
                    {item.restoran || item.namaUsaha || "Mitra Surplus"}
                  </h3>

                  <p className="food-name">{item.makanan}</p>

                  <p className="food-mitra">
                    Nama Mitra: {ambilNamaMitra(item)}
                  </p>

                  <p>
                    <span className="detail-icon">▣</span>
                    Sisa: {sisaPorsi(item)} porsi
                  </p>

                  <p>
                    <span className="detail-icon">◷</span>
                    Batas pengambilan: {item.batas || item.jam || "Belum ditentukan"}
                  </p>

                  <p>
                    <span className="detail-icon">⌖</span>
                    {item.alamat || "Alamat belum tersedia"}
                  </p>

                  <p className="food-category">Kategori: {ambilKategoriMakanan(item) || "Belum dikategorikan"}</p>

                  <button
                    type="button"
                    className="detail-food-btn"
                    onClick={() => setDetailMakanan(item)}
                  >
                    Lihat detail makanan
                  </button>

                  <button
                    type="button"
                    className="claim-btn"
                    onClick={() => klaimMakanan(item)}
                    disabled={sisaPorsi(item) <= 0}
                  >
                    {sisaPorsi(item) <= 0
                      ? "Stok habis"
                      : "Klaim makanan ini"}
                  </button>
                </div>
              </article>
            ))
          ) : (
            <div className="empty-food">
              Makanan tidak ditemukan atau stok habis.
            </div>
          )}
        </section>
      </main>
      <footer className="penerima-footer">
        © 2026 Surplus - Platform Distribusi Makanan Berlebih.
      </footer>

      {/* Modal detail makanan dibuka melalui tombol "Lihat detail makanan" pada kartu. */}
      {detailMakanan && (
        <div
          className="klaim-overlay detail-food-overlay"
          onClick={(e) => tutupJikaLatar(e, () => setDetailMakanan(null))}
        >
          <section
            className="detail-food-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="judul-detail-makanan"
          >
            <button
              type="button"
              className="modal-close"
              onClick={() => setDetailMakanan(null)}
              aria-label="Tutup detail makanan"
            >
              &times;
            </button>

            <div className="detail-food-image">
              {detailMakanan.gambar ? (
                <img src={detailMakanan.gambar} alt={detailMakanan.makanan || "Foto makanan"} />
              ) : (
                <span>Foto makanan belum tersedia</span>
              )}
            </div>

            <div className="detail-food-heading">
              <span className={`detail-food-price ${Number(detailMakanan.harga) === 0 ? "gratis" : ""}`}>
                {formatHarga(detailMakanan.harga)}
              </span>
              <span className="detail-food-category">
                {ambilKategoriMakanan(detailMakanan) || "Belum dikategorikan"}
              </span>
            </div>

            <h2 id="judul-detail-makanan">
              {detailMakanan.makanan || detailMakanan.nama || "Nama makanan belum tersedia"}
            </h2>

            <p className="detail-food-merchant">
              Nama Mitra: <strong>{ambilNamaMitra(detailMakanan)}</strong>
            </p>
            <p className="detail-food-restaurant">
              Nama restoran/usaha: {detailMakanan.restoran || detailMakanan.namaUsaha || detailMakanan.namaRestoran || "-"}
            </p>

            <div className="detail-food-info">
              <div><span>Deskripsi</span><p>{detailMakanan.deskripsi || detailMakanan.keterangan || detailMakanan.detail || "Belum ada deskripsi makanan."}</p></div>
              <div><span>Stok tersedia</span><p>{sisaPorsi(detailMakanan)} porsi</p></div>
              <div><span>Jumlah awal</span><p>{Number(detailMakanan.porsi ?? detailMakanan.jumlah ?? 0)} porsi</p></div>
              <div><span>Batas pengambilan</span><p>{detailMakanan.batas || detailMakanan.jam || "Belum ditentukan"}</p></div>
              <div><span>Alamat Mitra</span><p>{detailMakanan.alamat || "Alamat belum tersedia"}</p></div>
            </div>

            <button
              type="button"
              className="detail-food-claim-btn"
              disabled={sisaPorsi(detailMakanan) <= 0}
              onClick={() => {
                const item = detailMakanan;
                setDetailMakanan(null);
                klaimMakanan(item);
              }}
            >
              {sisaPorsi(detailMakanan) <= 0 ? "Stok habis" : "Klaim makanan ini"}
            </button>
          </section>
        </div>
      )}

      {modalKlaimTerbuka && makananDipilih && (
        <div
          className="klaim-overlay"
          onClick={(e) =>
            tutupJikaLatar(e, () => setModalKlaimTerbuka(false))
          }
        >
          <section
            className="klaim-modal"
            style={formStyle}
            role="dialog"
            aria-modal="true"
            aria-labelledby="judul-form-klaim"
          >
            <button
              type="button"
              className="modal-close"
              onClick={() => setModalKlaimTerbuka(false)}
              aria-label="Tutup formulir"
            >
              &times;
            </button>
            <span className="modal-price">
              {formatHarga(makananDipilih.harga)}
            </span>
            <h2 id="judul-form-klaim">{makananDipilih.makanan}</h2>
            <p className="modal-restaurant">
              Mitra: {ambilNamaMitra(makananDipilih)}
              {makananDipilih.restoran
                ? ` · ${makananDipilih.restoran}`
                : ""}
            </p>
            <form onSubmit={konfirmasiKlaim}>
              <Field
                label="Nama Lengkap/Nama Lembaga"
                htmlFor="namaLengkap"
              >
                <input
                  id="namaLengkap"
                  type="text"
                  placeholder="cth: panti asuhan"
                  value={namaLengkap}
                  onChange={(e) => setNamaLengkap(e.target.value)}
                  required
                />
              </Field>
              <Field label="No WhatsApp Aktif" htmlFor="whatsapp">
                <input
                  id="whatsapp"
                  type="tel"
                  placeholder="cth: 081122334455"
                  value={whatsapp}
                  onChange={(e) => setWhatsapp(e.target.value)}
                  required
                />
              </Field>
              <Field
                label="Alamat Lengkap Penerima"
                htmlFor="alamatPenerima"
              >
                <textarea
                  id="alamatPenerima"
                  placeholder="Masukkan alamat lengkap penerima"
                  value={alamatPenerima}
                  onChange={(e) => setAlamatPenerima(e.target.value)}
                  rows={3}
                  required
                />
              </Field>
              <Field label="Jumlah Porsi" htmlFor="jumlahPorsi">
                <select
                  id="jumlahPorsi"
                  value={jumlahPorsi}
                  onChange={(e) =>
                    setJumlahPorsi(Number(e.target.value))
                  }
                  required
                >
                  {Array.from(
                    { length: sisaPorsi(makananDipilih) },
                    (_, i) => i + 1
                  ).map((jumlah) => (
                    <option key={jumlah} value={jumlah}>
                      {jumlah} porsi
                    </option>
                  ))}
                </select>
              </Field>
              <Field
                label="Metode Pengambilan"
                htmlFor="metodePengambilan"
              >
                <select
                  id="metodePengambilan"
                  value={metodePengambilan}
                  onChange={(e) =>
                    setMetodePengambilan(e.target.value)
                  }
                  required
                >
                  <option value="">Pilih metode pengambilan</option>
                  {METODE_PENGAMBILAN.map((metode) => (
                    <option key={metode} value={metode}>
                      {metode}
                    </option>
                  ))}
                </select>
              </Field>
              {!makananGratis && (
                <Field
                  label="Metode Pembayaran"
                  htmlFor="metodePembayaran"
                >
                  <select
                    id="metodePembayaran"
                    value={metodePembayaran}
                    onChange={(e) => {
                      setMetodePembayaran(e.target.value);
                      resetPembayaran();
                    }}
                    required
                  >
                    <option value="">Pilih metode pembayaran</option>
                    {METODE_PEMBAYARAN.map((metode) => (
                      <option key={metode} value={metode}>
                        {metode}
                      </option>
                    ))}
                  </select>
                </Field>
              )}
              {makananGratis && (
                <div className="pembayaran-box">
                  <h3>Pembayaran: Gratis</h3>
                  <p>Makanan ini dapat diklaim tanpa pembayaran.</p>
                </div>
              )}
              {!makananGratis && metodePembayaran === "QRIS" && (
                <div className="pembayaran-box">
                  <h3>Pembayaran QRIS</h3>
                  <p>
                    Scan QRIS resmi milik Mitra, lalu upload bukti
                    pembayaran.
                  </p>
                  <img
                    src={makananDipilih.qris || "/images/qris-merchant.png"}
                    alt="QRIS Mitra"
                    className="qris-image"
                    onError={(e) => {
                      e.currentTarget.style.display = "none";
                    }}
                  />
                  <p className="pembayaran-catatan">
                    Pastikan QRIS dan nominal pembayaran benar sebelum
                    melakukan transfer.
                  </p>
                </div>
              )}
              {!makananGratis &&
                metodePembayaran === "Virtual Account" && (
                  <div className="pembayaran-box">
                    <h3>Pembayaran Virtual Account</h3>
                    <Field label="Pilih Bank" htmlFor="bankVA">
                      <select
                        id="bankVA"
                        value={bankVA}
                        onChange={(e) => setBankVA(e.target.value)}
                      >
                        {BANKS.map((bank) => (
                          <option key={bank} value={bank}>
                            {bank}
                          </option>
                        ))}
                      </select>
                    </Field>
                    <label>Nomor Virtual Account Mitra</label>
                    <div className="va-display">
                      <span>
                        {makananDipilih.virtualAccount?.[bankVA] ||
                          `Nomor VA ${bankVA} belum didaftarkan oleh Mitra`}
                      </span>
                      {makananDipilih.virtualAccount?.[bankVA] && (
                        <button
                          type="button"
                          onClick={() =>
                            salinNomorVA(
                              makananDipilih.virtualAccount[bankVA]
                            )
                          }
                        >
                          Salin
                        </button>
                      )}
                    </div>
                    <p className="pembayaran-catatan">
                      Nomor ditampilkan sesuai bank dan Mitra pemilik
                      makanan yang dipilih.
                    </p>
                  </div>
                )}
              {!makananGratis &&
                ["QRIS", "Virtual Account"].includes(
                  metodePembayaran
                ) && (
                  <div className="pembayaran-box">
                    <Field
                      label="Upload Bukti Pembayaran"
                      htmlFor="buktiPembayaran"
                    >
                      <input
                        id="buktiPembayaran"
                        type="file"
                        accept="image/jpeg,image/png,image/webp,application/pdf"
                        onChange={pilihBuktiPembayaran}
                        required
                      />
                    </Field>
                    {previewBukti && (
                      <img
                        src={previewBukti}
                        alt="Preview bukti pembayaran"
                        className="bukti-preview"
                      />
                    )}
                    {buktiPembayaran && (
                      <p className="pembayaran-catatan">
                        File: {buktiPembayaran.name}
                      </p>
                    )}
                    {pesanBukti && (
                      <p className="pembayaran-error">{pesanBukti}</p>
                    )}
                  </div>
                )}
              <button type="submit" className="konfirmasi-btn">
                Konfirmasi klaim makanan
              </button>
            </form>
          </section>
        </div>
      )}
      {modalDaftarTerbuka && (
        <div
          className="klaim-overlay"
          onClick={(e) => tutupJikaLatar(e, tutupDaftar)}
        >
          <section
            className="daftar-klaim-modal"
            style={formStyle}
            role="dialog"
            aria-modal="true"
            aria-labelledby="judul-daftar-klaim"
          >
            <button
              type="button"
              className="modal-close"
              onClick={tutupDaftar}
              aria-label="Tutup daftar klaim"
            >
              &times;
            </button>
            <h2
              className="daftar-klaim-title"
              id="judul-daftar-klaim"
            >
              <span className="daftar-klaim-icon">▣</span>
              Daftar Klaim Makanan Anda
            </h2>
            {!nomorAktif ? (
              <form onSubmit={cekKlaim} style={{ margin: "8px 0 12px" }}>
                <p style={{ margin: "0 0 12px", opacity: 0.8 }}>
                  Masukkan nomor WhatsApp yang Anda pakai saat klaim untuk
                  melihat status klaim Anda.
                </p>
                <input
                  type="tel"
                  placeholder="cth: 081122334455"
                  value={nomorCek}
                  onChange={(e) => {
                    setNomorCek(e.target.value);
                    setPesanCek("");
                  }}
                  style={{
                    width: "100%",
                    boxSizing: "border-box",
                    padding: "12px 14px",
                    marginBottom: "12px",
                    borderRadius: "10px",
                    border: "1px solid #38383c",
                    backgroundColor: "#16171a",
                    color: "#fff",
                    fontSize: "1rem",
                  }}
                />
                {pesanCek && (
                  <p className="pembayaran-error">{pesanCek}</p>
                )}
                <button type="submit" className="konfirmasi-btn">
                  Cek klaim saya
                </button>
              </form>
            ) : (
              <>
                <p style={{ margin: "0 0 12px", opacity: 0.8 }}>
                  Klaim untuk nomor {nomorAktif}.{" "}
                  <button
                    type="button"
                    onClick={gantiNomor}
                    style={{
                      background: "none",
                      border: "none",
                      padding: 0,
                      font: "inherit",
                      cursor: "pointer",
                      textDecoration: "underline",
                      color: "inherit",
                    }}
                  >
                    Ganti nomor
                  </button>
                </p>
                {klaimSaya.length ? (
                  <div className="daftar-klaim-list">
                    {[...klaimSaya].reverse().map((klaim) => (
                      <article
                        className="daftar-klaim-card"
                        key={klaim.id}
                      >
                        <div className="daftar-klaim-header">
                          <div>
                            <h3>{klaim.makanan}</h3>
                            <p className="klaim-restoran">
                              ♧ {klaim.restoran}
                            </p>
                          </div>
                          <span className="klaim-status">
                            {klaim.status}
                          </span>
                        </div>
                        <div className="daftar-klaim-info">
                          <span>Jumlah: {klaim.jumlah} porsi</span>
                          <span>
                            Pengambilan:{" "}
                            {klaim.metodePengambilan ||
                              klaim.metode ||
                              "-"}
                          </span>
                          <span>
                            Pembayaran:{" "}
                            {klaim.metodePembayaran ||
                              (Number(klaim.harga) === 0
                                ? "Gratis"
                                : "-")}
                          </span>
                        </div>
                        <div className="klaim-detail-tambahan">
                          <p>Nama: {klaim.nama}</p>
                          <p>WhatsApp: {klaim.whatsapp}</p>
                          <p>
                            Alamat Penerima:{" "}
                            {klaim.alamatPenerima || "-"}
                          </p>
                          <p>Alamat Restoran: {klaim.alamat || "-"}</p>
                          {klaim.bankVA && (
                            <>
                              <p>Bank: {klaim.bankVA}</p>
                              <p>Nomor VA: {klaim.nomorVA || "-"}</p>
                            </>
                          )}
                          <p>
                            Status pembayaran:{" "}
                            {klaim.statusPembayaran || "-"}
                          </p>
                          {klaim.namaFileBukti && (
                            <p>File bukti: {klaim.namaFileBukti}</p>
                          )}
                          {klaim.buktiPembayaran && (
                            <button
                              type="button"
                              className="lihat-bukti-link"
                              onClick={() =>
                                bukaBukti(klaim.buktiPembayaran)
                              }
                              style={{
                                background: "none",
                                border: "none",
                                padding: 0,
                                font: "inherit",
                                cursor: "pointer",
                                textDecoration: "underline",
                              }}
                            >
                              Lihat bukti pembayaran
                            </button>
                          )}
                        </div>
                      </article>
                    ))}
                  </div>
                ) : (
                  <div className="klaim-kosong">
                    <p>Belum ada klaim dengan nomor ini.</p>
                    <button
                      type="button"
                      className="konfirmasi-btn"
                      onClick={tutupSemuaModal}
                    >
                      Cari makanan
                    </button>
                  </div>
                )}
              </>
            )}
            <button
              type="button"
              className="tutup-daftar-btn"
              onClick={tutupDaftar}
            >
              Tutup
            </button>
          </section>
        </div>
      )}
    </div>
  );
}