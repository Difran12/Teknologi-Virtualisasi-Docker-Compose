# Dokumentasi UAS Teknologi Virtualisasi – Kelompok 3
## Implementasi Multi-Container Application Menggunakan Docker Compose

---

## 1. Identitas Penyusun (Kelompok 3)

| No | Nama Anggota | NPM | Peran & Kontribusi Utama |
| :---: | :--- | :---: | :--- |
| 1 | **Frenky Gusman** | `24010013` | Full-Stack Developer, DevOps & Dokumentasi — Perancangan arsitektur sistem, `docker-compose.yml`, konfigurasi `.env` & `.env.example`, jaringan `foodorder-net`, pembuatan `Dockerfile`, `server.js`, `init.sql`, konfigurasi `nginx.conf` & `index.html`, eksekusi pengujian TC-01 s.d. TC-07, pengambilan screenshot bukti, dan penyusunan laporan UAS. |

> **Catatan:** Proyek UAS ini dikerjakan secara mandiri oleh **Frenky Gusman (24010013)** sebagai perwakilan **Kelompok 3**.

* **Program Studi**: Informatika (S1), Fakultas Ilmu Komputer, Universitas Dehasen Bengkulu
* **Mata Kuliah**: Teknologi Virtualisasi (P01B)
* **Dosen Pengampu**: Ibu Desi Mahdalena, M.Kom
* **Studi Kasus**: Sistem Pemesanan Makanan Online (**FoodOrder**)
* **Lingkungan Implementasi**: Windows (PowerShell), Docker Desktop, Docker Compose v2

---

## 2. Deskripsi Studi Kasus

**FoodOrder** adalah aplikasi web **Sistem Pemesanan Makanan Online** sederhana yang dirancang dengan arsitektur *multi-container* menggunakan Docker Compose. Pengguna dapat:

1. Memantau status koneksi *real-time* antara web server, backend API, dan database PostgreSQL.
2. Melihat daftar menu makanan dan minuman yang diambil secara dinamis dari PostgreSQL.
3. Mengirim pesanan baru dengan memilih menu serta jumlah porsi, di mana kalkulasi total harga dilakukan secara aman di sisi server.
4. Melihat riwayat pesanan terbaru yang tersimpan secara persisten di dalam database.

Arsitektur ini memisahkan tanggung jawab (*separation of concerns*) ke dalam tiga container independen yang berkomunikasi melalui jaringan internal terisolasi.

---

## 3. Diagram Arsitektur Sistem

```mermaid
flowchart LR
    Client["Browser / Client (Host Port 5080)"] -->|HTTP| Web["Container 1: foodorder-web (Nginx:80)"]
    subgraph Net["Docker Network: foodorder-net (bridge)"]
        Web -->|"Reverse Proxy /api/*"| App["Container 2: foodorder-backend (Node.js:3000)"]
        App -->|"TCP:5432 (pg pool)"| DB["Container 3: foodorder-db (PostgreSQL:5432)"]
    end
    DB --- Vol[("Docker Volume: pg_data")]
```

### Alur Komunikasi

1. **Client → Nginx (`foodorder-web`)**: Pengguna mengakses `http://localhost:5080` dari browser host. Nginx melayani file statis `index.html` untuk path `/` dan meneruskan seluruh permintaan `/api/*` ke `http://backend:3000`.
2. **Nginx → Backend (`foodorder-backend`)**: Permintaan API diteruskan secara internal melalui DNS Docker (`backend:3000`) beserta header `Host`, `X-Real-IP`, dan `X-Forwarded-For`.
3. **Backend → PostgreSQL (`foodorder-db`)**: Aplikasi Express.js terhubung ke PostgreSQL menggunakan connection pool `pg` melalui hostname service `database` pada port `5432`.

---

## 4. Penjelasan Container, Network, Volume, dan Keamanan Kredensial

### 4.1 Peran Tiap Container

| Service | Container Name | Image / Build | Port Internal | Port Host | Dependensi | Peran Utama |
| :--- | :--- | :--- | :---: | :---: | :--- | :--- |
| `database` | `foodorder-db` | `postgres:16-alpine` | `5432` | Tidak diekspos | - | Menyimpan tabel `menu` dan `orders`, menjalankan inisialisasi awal (`database/init.sql`), serta menyediakan healthcheck `pg_isready`. |
| `backend` | `foodorder-backend` | Build `./backend` (`node:20-alpine`) | `3000` | Tidak diekspos | `database` (`service_healthy`) | Menyediakan REST API (`GET /api/health`, `GET /api/menu`, `GET /api/orders`, `POST /api/orders`), validasi input, dan kalkulasi total harga di server. |
| `webserver` | `foodorder-web` | `nginx:alpine` | `80` | `5080` | `backend` | Melayani antarmuka web (`nginx/index.html`) dan bertindak sebagai reverse proxy untuk `/api/` menuju `http://backend:3000`. |

### 4.2 Konfigurasi Docker Network (`foodorder-net`)

* Jaringan menggunakan driver `bridge` dengan nama eksplisit `foodorder-net`.
* Hanya container `foodorder-web` yang mengekspos port ke host (`${WEB_PORT:-5080}:80`).
* Port `3000` (`foodorder-backend`) dan `5432` (`foodorder-db`) **tidak** dipetakan ke host sehingga hanya dapat diakses dari dalam jaringan `foodorder-net` menggunakan resolusi nama service Docker (`backend` dan `database`).

### 4.3 Konfigurasi Docker Volume (`pg_data`)

* Named volume `pg_data` di-mount ke `/var/lib/postgresql/data` pada container `foodorder-db` agar seluruh data menu dan pesanan tetap bertahan meskipun container di-restart.
* File `./database/init.sql` di-mount secara *read-only* ke `/docker-entrypoint-initdb.d/init.sql:ro` untuk membuat skema tabel `menu` dan `orders` beserta 6 data menu awal secara otomatis saat inisialisasi pertama kali.

### 4.4 Keamanan Konfigurasi Kredensial (`.env` & `.env.example`)

* Tidak ada password database yang ditulis langsung (*hardcoded*) di dalam `docker-compose.yml` maupun `backend/server.js`.
* Seluruh kredensial database (`POSTGRES_USER`, `POSTGRES_PASSWORD`, `POSTGRES_DB`) dimuat melalui *environment variable* dari file `.env` lokal yang dikecualikan melalui `.gitignore`.
* Template konfigurasi aman disediakan pada file `.env.example` dengan nilai contoh (`POSTGRES_PASSWORD=CHANGE_ME_STRONG_PASSWORD`).
* `backend/server.js` melakukan validasi *fail-fast* saat startup apabila `DB_PASSWORD` tidak tersedia.

---

## 5. Hasil Eksekusi Pengujian (TC-01 s.d. TC-07)

Pengujian dilakukan langsung pada lingkungan Windows PowerShell menggunakan Docker Desktop dan Docker Compose v2 dengan konfigurasi `.env`.

### Ringkasan Status Pengujian

| ID | Skenario Pengujian | Status | Bukti Screenshot | Ringkasan Hasil Nyata |
| :---: | :--- | :---: | :--- | :--- |
| **TC-01** | Build & startup stack | **PASS** | [01_build_startup_tc01.png](./screenshots/01_build_startup_tc01.png) | `docker compose up -d --build` berhasil membangun image backend, membuat network `foodorder-net`, volume `pg_data`, dan menjalankan 3 container tanpa error. |
| **TC-02** | Minimal 3 container aktif | **PASS** | [02_docker_compose_ps_tc02.png](./screenshots/02_docker_compose_ps_tc02.png) | `foodorder-db` berstatus `Up (healthy)`, `foodorder-backend` `Up`, dan `foodorder-web` `Up` pada port `0.0.0.0:5080->80/tcp`. |
| **TC-03** | Konfigurasi Docker network | **PASS** | [03_docker_network_inspect_tc03.png](./screenshots/03_docker_network_inspect_tc03.png) | Ketiga container berada pada `foodorder-net` (`bridge`, subnet `172.19.0.0/16`): `foodorder-db` (`172.19.0.2`), `foodorder-backend` (`172.19.0.3`), `foodorder-web` (`172.19.0.4`). |
| **TC-04** | Komunikasi Nginx → Backend → PostgreSQL | **PASS** | [04_komunikasi_nginx_backend_db_tc04.png](./screenshots/04_komunikasi_nginx_backend_db_tc04.png) | `wget` dari dalam `foodorder-web` ke `http://backend:3000/api/health` mengembalikan `status: "ok"` dan `database: "connected"`, didukung log backend aktif dan query `/api/menu`. |
| **TC-05** | Akses aplikasi via browser & host | **PASS** | [05_aplikasi_browser_tc05.png](./screenshots/05_aplikasi_browser_tc05.png) | Browser `http://localhost:5080` menampilkan badge hijau **Backend & Database Terhubung** dan 6 item menu dari PostgreSQL. |
| **TC-06** | Transaksi simpan & baca kembali dari DB | **PASS** | [06_transaksi_ui_riwayat_tc06.png](./screenshots/06_transaksi_ui_riwayat_tc06.png) & [07_verifikasi_psql_orders_tc06.png](./screenshots/07_verifikasi_psql_orders_tc06.png) | Pesanan `Budi Santoso` (2x Nasi Goreng Spesial, `Rp 50.000`) dan `Siti Rahma` (1x Ayam Bakar Madu, `Rp 32.000`) tersimpan di PostgreSQL, tampil kembali di UI, dan terverifikasi lewat `psql SELECT * FROM orders;`. |
| **TC-07** | Dokumentasi, diagram & keamanan `.env` | **PASS** | Seluruh berkas di repo | `README.md`, `docs/DOKUMENTASI_KELOMPOK3.md`, `.env.example`, dan laporan DOCX/PDF lengkap tanpa password hardcoded. |

### Bukti Visual & Log Output Pengujian Nyata

#### TC-01: Build & Startup Stack
![TC-01 Build dan Startup](./screenshots/01_build_startup_tc01.png)

#### TC-02: Status 3 Container Aktif (`docker compose ps`)
![TC-02 Docker Compose PS](./screenshots/02_docker_compose_ps_tc02.png)

#### TC-03: Inspeksi Docker Network (`docker network inspect foodorder-net`)
![TC-03 Docker Network Inspect](./screenshots/03_docker_network_inspect_tc03.png)

#### TC-04: Komunikasi Internal Nginx → Backend → PostgreSQL
![TC-04 Komunikasi Internal dan API](./screenshots/04_komunikasi_nginx_backend_db_tc04.png)

#### TC-05: Tampilan Aplikasi Web di Browser (`http://localhost:5080`)
![TC-05 Aplikasi Web di Browser](./screenshots/05_aplikasi_browser_tc05.png)

#### TC-06: Transaksi Pesanan Tampil di UI & Terverifikasi di PostgreSQL
![TC-06 Riwayat Pesanan di UI Browser](./screenshots/06_transaksi_ui_riwayat_tc06.png)

![TC-06 Verifikasi Query PostgreSQL](./screenshots/07_verifikasi_psql_orders_tc06.png)

---

## 6. Checklist Bukti Screenshot Lampiran Laporan

- [x] **Screenshot 1 — Proses Build & Startup (TC-01)**: [01_build_startup_tc01.png](./screenshots/01_build_startup_tc01.png)
- [x] **Screenshot 2 — Status 3 Container Aktif (TC-02)**: [02_docker_compose_ps_tc02.png](./screenshots/02_docker_compose_ps_tc02.png)
- [x] **Screenshot 3 — Inspeksi Docker Network (TC-03)**: [03_docker_network_inspect_tc03.png](./screenshots/03_docker_network_inspect_tc03.png)
- [x] **Screenshot 4 — Uji Komunikasi Internal Nginx → Backend → PostgreSQL (TC-04)**: [04_komunikasi_nginx_backend_db_tc04.png](./screenshots/04_komunikasi_nginx_backend_db_tc04.png)
- [x] **Screenshot 5 — Tampilan Aplikasi Web di Browser (TC-05)**: [05_aplikasi_browser_tc05.png](./screenshots/05_aplikasi_browser_tc05.png)
- [x] **Screenshot 6 — Riwayat Pesanan Terbaca Kembali di UI Browser (TC-06)**: [06_transaksi_ui_riwayat_tc06.png](./screenshots/06_transaksi_ui_riwayat_tc06.png)
- [x] **Screenshot 7 — Verifikasi Query PostgreSQL `SELECT * FROM orders;` (TC-06)**: [07_verifikasi_psql_orders_tc06.png](./screenshots/07_verifikasi_psql_orders_tc06.png)
