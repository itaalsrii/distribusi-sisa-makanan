import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import "./Login.css";

const API_BASE_URL = import.meta.env.VITE_API_URL || "http://localhost:3000";

function EyeIcon({ open }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7-10-7-10-7z" />
      <circle cx="12" cy="12" r="3" />
      {!open && <line x1="3" y1="3" x2="21" y2="21" />}
    </svg>
  );
}

function Login() {
  const navigate = useNavigate();
  const [form, setForm] = useState({ username: "", password: "" });
  const [error, setError] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);

  const handleChange = (e) => {
    const { name, value } = e.target;
    setForm((previous) => ({ ...previous, [name]: value }));
    if (error) setError("");
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");

    const username = form.username.trim();
    const password = form.password;

    if (!username || !password) {
      setError("Username/email dan password wajib diisi.");
      return;
    }

    setLoading(true);

    try {
      const response = await fetch(`${API_BASE_URL}/api/login`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ username, password }),
      });

      const data = await response.json().catch(() => ({}));

      if (!response.ok) {
        setError(data.message || "Username/email atau password salah.");
        return;
      }

      if (!data.user) {
        setError("Login gagal: data pengguna tidak diterima dari server.");
        return;
      }

      const user = data.user;
      const role = String(user.role || "").trim().toLowerCase();

      if (role !== "admin" && role !== "mitra") {
        setError("Role akun tidak dikenali. Hubungi Admin.");
        return;
      }

      // Simpan format nama dalam dua bentuk agar kompatibel dengan halaman lama.
      const namaUsaha = user.nama_usaha || user.namaUsaha || "";
      const namaPemilik = user.nama_pemilik || user.namaPemilik || "";
      const session = {
        id: user.id,
        username: user.username || username,
        email: user.email || "",
        nama: namaPemilik || namaUsaha || user.username || username,
        namaPemilik,
        namaUsaha,
        nama_usaha: namaUsaha,
        noHp: user.no_hp || user.noHp || "",
        alamat: user.alamat || "",
        role,
      };

      localStorage.setItem("surplus_session", JSON.stringify(session));

      if (role === "admin") {
        navigate("/admin", { replace: true });
      } else {
        navigate("/mitra", { replace: true });
      }
    } catch (err) {
      console.error("Login error:", err);
      setError(
        "Tidak dapat terhubung ke server. Pastikan backend berjalan di http://localhost:3000."
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="login-page">
      <div className="login-card">
        <div className="login-header">
          <div className="login-logo">
            <svg viewBox="0 0 48 48" fill="none" aria-hidden="true">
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
          </div>
          <h1 className="login-brand">Surplus</h1>
          <p className="login-title">MASUK KE AKUN</p>
          <p className="login-subtitle">Masuk untuk melanjutkan ke Surplus</p>
        </div>

        <form onSubmit={handleSubmit}>
          <div className="form-group">
            <label htmlFor="username">Username atau Email</label>
            <input
              id="username"
              type="text"
              name="username"
              placeholder="Masukkan username atau email"
              value={form.username}
              onChange={handleChange}
              autoComplete="username"
              required
            />
          </div>

          <div className="form-group">
            <label htmlFor="password">Password</label>
            <div className="password-wrap">
              <input
                id="password"
                type={showPassword ? "text" : "password"}
                name="password"
                placeholder="Masukkan password"
                value={form.password}
                onChange={handleChange}
                autoComplete="current-password"
                required
              />
              <button
                type="button"
                className="toggle-eye"
                onClick={() => setShowPassword((previous) => !previous)}
                aria-label={showPassword ? "Sembunyikan password" : "Tampilkan password"}
              >
                <EyeIcon open={showPassword} />
              </button>
            </div>
          </div>

          {error && (
            <p className="form-error" role="alert">
              {error}
            </p>
          )}

          <button type="submit" className="btn-login" disabled={loading}>
            {loading ? "Memproses..." : "Masuk"}
          </button>
        </form>

        <p className="login-footer">
          Belum punya akun Mitra? <Link to="/register">Daftar Sekarang</Link>
        </p>
      </div>
    </div>
  );
}

export default Login;
