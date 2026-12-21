import { useEffect, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import "./DataPenggunaAdmin.css";
import AdminProfile from "./AdminProfile";

const API_ADMIN_PENGGUNA = "http://localhost:3000/api/admin/pengguna";
const API_ADMIN_PENERIMA = "http://localhost:3000/api/admin/penerima";

const normalisasi = (nilai) => String(nilai ?? "").trim().toLowerCase();

const normalisasiWhatsApp = (nilai) => {
  const digit = String(nilai ?? "").replace(/\D/g, "");
  if (digit.startsWith("62")) return `0${digit.slice(2)}`;
  if (digit.startsWith("0")) return digit;
  return digit ? `0${digit}` : "";
};

const namaPeran = (role) => {
  const nilai = normalisasi(role);
  if (nilai === "mitra") return "Mitra";
  if (nilai === "admin") return "Admin";
  if (nilai === "penerima") return "Penerima";
  return role || "Pengguna";
};

async function ambilDataPengguna() {
  const response = await fetch(API_ADMIN_PENGGUNA);
  const hasil = await response.json().catch(() => ({}));

  if (!response.ok) {
    throw new Error(hasil.message || "Gagal mengambil data pengguna dari database.");
  }

  const dataAkun = (Array.isArray(hasil.accounts) ? hasil.accounts : []).map((account) => ({
    id: account.id,
    nama: account.nama_pemilik || account.nama_usaha || account.username || "-",
    email: account.email || "-",
    kontak: account.no_hp || "-",
    peran: namaPeran(account.role),
    status: account.status || "Aktif",
    sumber: "akun",
    accountId: account.id,
    namaUsahaAsli: account.nama_usaha || "",
  }));

  const dataPenerima = (Array.isArray(hasil.recipients) ? hasil.recipients : []).map((penerima) => ({
    id: `penerima-${penerima.whatsapp}`,
    nama: penerima.nama || "-",
    email: "-",
    kontak: penerima.whatsapp || "-",
    peran: "Penerima",
    status: "Aktif",
    sumber: "klaim",
    whatsappAsli: penerima.whatsapp || "",
  }));

  return [...dataAkun, ...dataPenerima];
}

async function kirimPermintaan(url, method, body) {
  const options = { method, headers: {} };
  if (body !== undefined) {
    options.headers["Content-Type"] = "application/json";
    options.body = JSON.stringify(body);
  }

  const response = await fetch(url, options);
  const hasil = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new Error(hasil.message || "Permintaan ke server gagal.");
  }
  return hasil;
}

function LogoSurplus() {
  return (
    <svg viewBox="0 0 48 48" fill="none" aria-label="Logo Surplus">
      <path
        d="M17 7 C9 12 27 14 18 20 M29 7 C21 12 39 14 30 20 M23 4 C15 9 33 11 24 17"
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

function UserIcon() {
  return (
    <svg viewBox="0 0 48 48" fill="currentColor" aria-hidden="true">
      <circle cx="24" cy="14" r="11" />
      <path d="M5 43v-5c0-8 8-13 19-13s19 5 19 13v5H5z" />
    </svg>
  );
}

function SearchIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <circle
        cx="10.8"
        cy="10.8"
        r="7"
        stroke="currentColor"
        strokeWidth="2"
      />
      <path
        d="m16 16 5 5"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
      />
    </svg>
  );
}

function EditIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path
        d="M12 4H5a2 2 0 0 0-2 2v13h13a2 2 0 0 0 2-2v-6"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
      />
      <path
        d="m10 14 1-4L19 2l3 3-8 8-4 1Z"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function DeleteIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path
        d="M3 6h18M9 6V4h6v2m-9 0 1 15h10l1-15M10 10v7m4-7v7"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function DataPengguna() {
  const [search, setSearch] = useState("");
  const [pengguna, setPengguna] = useState([]);
  const [editId, setEditId] = useState(null);
  const [formEdit, setFormEdit] = useState({});
  const [pesan, setPesan] = useState("");

  // Pengguna yang sedang menunggu konfirmasi hapus (null = tidak ada)
  const [hapusTarget, setHapusTarget] = useState(null);

  const location = useLocation();

  const menu = [
    { label: "Beranda", to: "/admin" },
    { label: "Data Pengguna", to: "/admin/pengguna" },
    { label: "Data Makanan", to: "/admin/makanan" },
    { label: "Laporan", to: "/admin/laporan" },
  ];

  // Mengambil data akun dan penerima langsung dari MySQL melalui API.
  useEffect(() => {
    let aktif = true;

    const muatDataPengguna = async () => {
      try {
        const data = await ambilDataPengguna();
        if (aktif) setPengguna(data);
      } catch (error) {
        console.error("Gagal mengambil data pengguna:", error);
        if (aktif) setPesan(error.message || "Gagal mengambil data pengguna dari database.");
      }
    };

    muatDataPengguna();
    window.addEventListener("storage", muatDataPengguna);
    window.addEventListener("surplus-claims-updated", muatDataPengguna);

    return () => {
      aktif = false;
      window.removeEventListener("storage", muatDataPengguna);
      window.removeEventListener("surplus-claims-updated", muatDataPengguna);
    };
  }, []);

  // Tombol Esc menutup kotak konfirmasi hapus
  useEffect(() => {
    if (!hapusTarget) return undefined;

    const tutupDenganEsc = (event) => {
      if (event.key === "Escape") setHapusTarget(null);
    };

    window.addEventListener("keydown", tutupDenganEsc);

    return () => window.removeEventListener("keydown", tutupDenganEsc);
  }, [hapusTarget]);

  const hasilPencarian = pengguna.filter((item) =>
    `${item.nama} ${item.email} ${item.kontak} ${item.peran} ${item.status}`
      .toLowerCase()
      .includes(search.toLowerCase())
  );

  const mulaiEdit = (item) => {
    setEditId(item.id);
    setFormEdit({ ...item });
    setPesan("");
  };

  // Menyimpan perubahan akun atau data penerima ke MySQL melalui API.
  const simpanEdit = async (e) => {
    e.preventDefault();

    const dataBaru = {
      ...formEdit,
      nama: String(formEdit.nama || "").trim(),
      email: String(formEdit.email || "").trim(),
      kontak: String(formEdit.kontak || "").trim(),
    };

    if (!dataBaru.nama || !dataBaru.kontak) {
      setPesan("Nama dan kontak wajib diisi.");
      return;
    }

    try {
      if (dataBaru.sumber === "akun") {
        await kirimPermintaan(
          `${API_ADMIN_PENGGUNA}/${encodeURIComponent(dataBaru.accountId ?? editId)}`,
          "PUT",
          {
            nama: dataBaru.nama,
            email: dataBaru.email,
            kontak: dataBaru.kontak,
            role: String(dataBaru.peran || "Mitra").toLowerCase(),
            status: dataBaru.status || "Aktif",
          }
        );
      } else if (dataBaru.sumber === "klaim") {
        await kirimPermintaan(API_ADMIN_PENERIMA, "PATCH", {
          whatsappLama: dataBaru.whatsappAsli || dataBaru.kontak,
          nama: dataBaru.nama,
          whatsapp: normalisasiWhatsApp(dataBaru.kontak),
        });
      }

      const dataTerbaru = await ambilDataPengguna();
      setPengguna(dataTerbaru);
      setEditId(null);
      setPesan("Data pengguna berhasil diperbarui.");
      window.dispatchEvent(new Event("surplus-claims-updated"));
    } catch (error) {
      console.error("Gagal menyimpan perubahan pengguna:", error);
      setPesan(error.message || "Gagal menyimpan perubahan pengguna.");
    }
  };

  // Klik tombol hapus: tampilkan kotak konfirmasi sendiri
  // (bukan window.confirm yang menampilkan tulisan "localhost")
  const hapusPengguna = (item) => {
    setHapusTarget(item);
  };

  // Menghapus akun dari users atau seluruh riwayat klaim nomor penerima.
  const konfirmasiHapus = async () => {
    const item = hapusTarget;
    if (!item) return;

    try {
      if (item.sumber === "akun") {
        await kirimPermintaan(
          `${API_ADMIN_PENGGUNA}/${encodeURIComponent(item.accountId ?? item.id)}`,
          "DELETE"
        );
      } else if (item.sumber === "klaim") {
        const nomor = normalisasiWhatsApp(item.whatsappAsli || item.kontak);
        await kirimPermintaan(
          `${API_ADMIN_PENERIMA}?whatsapp=${encodeURIComponent(nomor)}`,
          "DELETE"
        );
      }

      const dataTerbaru = await ambilDataPengguna();
      setPengguna(dataTerbaru);
      setPesan("Data pengguna berhasil dihapus.");
      window.dispatchEvent(new Event("surplus-claims-updated"));
    } catch (error) {
      console.error("Gagal menghapus data pengguna:", error);
      setPesan(error.message || "Gagal menghapus data pengguna.");
    } finally {
      setHapusTarget(null);
    }
  };

  return (
    <div className="users-page">
      <header className="users-navbar">
        <Link to="/admin" className="users-brand">
          <div className="users-brand-icon">
            <LogoSurplus />
          </div>
          <span>Surplus</span>
        </Link>

        <nav className="users-nav">
          {menu.map((item) => (
            <Link
              key={item.label}
              to={item.to}
              className={`users-nav-link ${
                location.pathname === item.to ? "active" : ""
              }`}
            >
              {item.label}
            </Link>
          ))}

          <AdminProfile />
        </nav>
      </header>

      <section className="users-heading">
        <div className="users-heading-icon">
          <UserIcon />
        </div>

        <div>
          <h1>Kelola Data Pengguna</h1>
          <p>Kelola data pengguna dan search</p>
        </div>
      </section>

      <main className="users-main">
        <div className="users-toolbar">
          <label className="users-search">
            <SearchIcon />
            <input
              type="search"
              placeholder="Search..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              aria-label="Cari data pengguna"
            />
          </label>
        </div>

        {pesan && (
          <p className="users-message" role="status">
            {pesan}
          </p>
        )}

        <div className="users-table-wrapper">
          <table className="users-table">
            <thead>
              <tr>
                <th>Nama</th>
                <th>Email</th>
                <th>Kontak</th>
                <th>Peran</th>
                <th>Status</th>
                <th>Aksi</th>
              </tr>
            </thead>

            <tbody>
              {hasilPencarian.map((item) => (
                <tr key={item.id}>
                  <td>{item.nama}</td>
                  <td>
                    {item.email !== "-" ? (
                      <a href={`mailto:${item.email}`}>
                        {item.email}
                      </a>
                    ) : (
                      item.email
                    )}
                  </td>
                  <td>{item.kontak}</td>
                  <td>{item.peran}</td>
                  <td>{item.status}</td>
                  <td>
                    <div className="users-actions">
                      <button
                        type="button"
                        className="users-action-btn"
                        title="Edit pengguna"
                        aria-label={`Edit ${item.nama}`}
                        onClick={() => mulaiEdit(item)}
                      >
                        <EditIcon />
                      </button>

                      <button
                        type="button"
                        className="users-action-btn"
                        title="Hapus pengguna"
                        aria-label={`Hapus ${item.nama}`}
                        onClick={() => hapusPengguna(item)}
                      >
                        <DeleteIcon />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}

              {hasilPencarian.length === 0 && (
                <tr>
                  <td colSpan="6" className="users-empty">
                    Data pengguna tidak ditemukan.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </main>

      {editId !== null && (
        <div className="users-modal-backdrop">
          <form className="users-modal" onSubmit={simpanEdit}>
            <h2>Edit Data Pengguna</h2>

            <label>
              Nama
              <input
                value={formEdit.nama || ""}
                onChange={(e) =>
                  setFormEdit({
                    ...formEdit,
                    nama: e.target.value,
                  })
                }
                required
              />
            </label>

            <label>
              Email
              <input
                type="email"
                value={formEdit.email === "-" ? "" : formEdit.email || ""}
                onChange={(e) =>
                  setFormEdit({
                    ...formEdit,
                    email: e.target.value,
                  })
                }
                required={formEdit.sumber === "akun"}
              />
            </label>

            <label>
              Kontak
              <input
                value={formEdit.kontak || ""}
                onChange={(e) =>
                  setFormEdit({
                    ...formEdit,
                    kontak: e.target.value,
                  })
                }
                required
              />
            </label>

            <label>
              Peran
              <select
                value={formEdit.peran || "Mitra"}
                onChange={(e) =>
                  setFormEdit({
                    ...formEdit,
                    peran: e.target.value,
                  })
                }
                disabled={formEdit.sumber === "klaim"}
              >
                <option value="Admin">Admin</option>
                <option value="Mitra">Mitra</option>
                <option value="Penerima">Penerima</option>
              </select>
            </label>

            <label>
              Status
              <select
                value={formEdit.status || "Aktif"}
                onChange={(e) =>
                  setFormEdit({
                    ...formEdit,
                    status: e.target.value,
                  })
                }
              >
                <option value="Aktif">Aktif</option>
                <option value="Nonaktif">Nonaktif</option>
              </select>
            </label>

            <div className="users-modal-actions">
              <button type="button" onClick={() => setEditId(null)}>
                Batal
              </button>
              <button type="submit">Simpan</button>
            </div>
          </form>
        </div>
      )}

      {hapusTarget && (
        <div
          className="users-modal-backdrop"
          onClick={(e) => {
            if (e.target === e.currentTarget) setHapusTarget(null);
          }}
        >
          <div
            className="users-modal users-confirm"
            role="alertdialog"
            aria-modal="true"
            aria-labelledby="judul-hapus-pengguna"
            aria-describedby="isi-hapus-pengguna"
          >
            <div className="users-confirm-icon" aria-hidden="true">
              <DeleteIcon />
            </div>

            <h2 id="judul-hapus-pengguna">Hapus pengguna?</h2>

            <p id="isi-hapus-pengguna">
              Apakah kamu yakin ingin menghapus{" "}
              <strong>{hapusTarget.nama}</strong>?
            </p>

            {hapusTarget.sumber === "klaim" && (
              <p className="users-confirm-note">
                Semua riwayat klaim dengan nomor yang sama ikut terhapus.
              </p>
            )}

            <div className="users-modal-actions users-confirm-actions">
              <button type="button" onClick={() => setHapusTarget(null)}>
                Batal
              </button>
              <button
                type="button"
                className="danger"
                onClick={konfirmasiHapus}
                autoFocus
              >
                Hapus
              </button>
            </div>
          </div>
        </div>
      )}

      <footer className="users-footer">
        © 2026 Surplus - Platform Distribusi Makanan Berlebih.
      </footer>
    </div>
  );
}

export default DataPengguna;