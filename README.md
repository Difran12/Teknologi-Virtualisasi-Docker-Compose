# FoodOrder — Sistem Pemesanan Makanan Online (Multi-Container Docker Compose)

Proyek **Tugas 3 – Kelompok 3**: Implementasi aplikasi multi-container menggunakan **Docker Compose** dengan studi kasus **Sistem Pemesanan Makanan Online (FoodOrder)**.

## Ringkasan Arsitektur

Aplikasi terdiri dari 3 container yang terhubung melalui custom bridge network `foodorder-net`:

| Service | Container | Base Image | Port Internal | Port Host | Peran |
| :--- | :--- | :--- | :---: | :---: | :--- |
| `webserver` | `foodorder-web` | `nginx:alpine` | `80` | `5080` | Menyajikan antarmuka web statis & reverse proxy `/api/*` ke `backend:3000` |
| `backend` | `foodorder-backend` | `node:20-alpine` (build) | `3000` | Tidak diekspos | REST API Express.js & koneksi PostgreSQL via `pg` pool |
| `database` | `foodorder-db` | `postgres:16-alpine` | `5432` | Tidak diekspos | Penyimpanan persisten (`pg_data`), init skema & data menu awal |

```mermaid
flowchart LR
    Client["Browser / Client (Host Port 5080)"] -->|HTTP| Web["foodorder-web (Nginx:80)"]
    subgraph Net["Docker Network: foodorder-net (bridge)"]
        Web -->|"Reverse Proxy /api/*"| App["foodorder-backend (Node.js:3000)"]
        App -->|"TCP:5432 (pg pool)"| DB["foodorder-db (PostgreSQL:5432)"]
    end
    DB --- Vol[("Docker Volume: pg_data")]
```

## Struktur Direktori

```text
.
├── .env.example
├── .gitignore
├── docker-compose.yml
├── README.md
├── docs/
│   ├── DOKUMENTASI_KELOMPOK3.md
│   └── screenshots/
├── database/
│   └── init.sql
├── backend/
│   ├── Dockerfile
│   ├── package.json
│   └── server.js
└── nginx/
    ├── nginx.conf
    └── index.html
```

## Cara Menjalankan (Windows PowerShell)

Pastikan **Docker Desktop** sudah berjalan, lalu jalankan dari root folder proyek:

```powershell
# 1. Salin template environment dan sesuaikan kredensial lokal pada file .env
Copy-Item .env.example .env

# 2. Build image dan jalankan seluruh container di background
docker compose up -d --build

# 3. Cek status seluruh container
docker compose ps
```

> **Catatan Keamanan:** File `.env` berisi kredensial lokal database dan telah dikecualikan melalui `.gitignore` agar tidak ikut dibagikan atau di-commit ke repositori. Gunakan `.env.example` sebagai acuan variabel yang dibutuhkan.

Akses aplikasi melalui browser di: **http://localhost:5080**

Untuk menghentikan container:

```powershell
# Hentikan container (data volume pg_data tetap tersimpan)
docker compose down

# Hentikan container beserta volume database (reset data)
docker compose down -v
```

## Endpoint REST API

| Method | Endpoint | Deskripsi |
| :---: | :--- | :--- |
| `GET` | `/api/health` | Cek status koneksi backend dan PostgreSQL (`SELECT NOW()`) |
| `GET` | `/api/menu` | Mengambil seluruh daftar menu terurut berdasarkan `id ASC` |
| `GET` | `/api/orders` | Mengambil riwayat pesanan terbaru (`JOIN` dengan tabel `menu`) |
| `POST` | `/api/orders` | Membuat pesanan baru (`nama_pelanggan`, `menu_id`, `jumlah`) |

## Daftar Perintah Uji (Windows PowerShell)

```powershell
# TC-01: Build & startup stack
docker compose up -d --build

# TC-02: Cek 3 container aktif dan healthcheck DB
docker compose ps

# TC-03: Verifikasi Docker network foodorder-net
docker network inspect foodorder-net

# TC-04: Uji komunikasi internal web -> backend
docker exec foodorder-web wget -qO- http://backend:3000/api/health

# TC-05: Uji endpoint dari host
Invoke-RestMethod -Uri "http://localhost:5080/api/health"
Invoke-RestMethod -Uri "http://localhost:5080/api/menu"

# TC-06: Uji transaksi POST /api/orders dan verifikasi langsung di PostgreSQL
$body = @{ nama_pelanggan = "Budi Santoso"; menu_id = 1; jumlah = 2 } | ConvertTo-Json
Invoke-RestMethod -Uri "http://localhost:5080/api/orders" -Method Post -ContentType "application/json" -Body $body
docker exec foodorder-db psql -U admin -d foodorder_db -c "SELECT * FROM orders;"
```

Dokumentasi lengkap untuk keperluan laporan tersedia di [docs/DOKUMENTASI_KELOMPOK3.md](./docs/DOKUMENTASI_KELOMPOK3.md).
