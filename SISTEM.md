# Dokumentasi Sistem (SISTEM.md)
## Katalog Bintang Sayur Digital - Pasar Aengnyonok

---

### 1. Identitas Sistem & Proyek
* **Nama Sistem:** Katalog Bintang Sayur Digital (Web-Catalog & WhatsApp Ordering Engine)
* **Mitra Usaha:** UMKM Bintang Sayur (Pemilik: H. Khozairy)
* **Lokasi Lapak:** Jl. Pasar Aengnyonok, Desa Banyupelle, Kecamatan Palengaan, Kabupaten Pamekasan, Madura
* **Jam Operasional:** Buka Subuh `04.30 - 11.00 WIB`
* **Kontak WhatsApp Lapak:** `+6287797874750`
* **Tim Pengembang (Kelompok 5 - S1 Sistem Informasi, Universitas Islam Madura, 2026):**
  * **Fahri Amir** (`20241230017`) — Project Manager & System Analyst
  * **Safinatus Safara** (`20241230018`) — UI/UX Designer & Frontend Developer
  * **Sohibah** (`20241230019`) — Tester & Financial Analyst
* **Dosen Pengampu:** Sitti Mukamilah, M.Pd. (Kewirausahaan dan Bisnis SI / MKB020215)

---

### 2. Arsitektur & Komponen Sistem

Aplikasi dibangun dengan pendekatan **Lightweight Serverless Single Page Application (SPA)** tanpa server backend berbayar, sehingga ringan diakses pada jaringan seluler pasar tradisional dan tetap responsif di desktop maupun smartphone.

1. **Presentation Tier (`index.html`, `style.css`):**
   * Tailwind CSS + custom CSS (`Outfit`, `Plus Jakarta Sans`, `JetBrains Mono`).
   * Header gradasi hijau organik (`#05552b` → `#239644`) dengan overlay gelombang SVG, sudut bawah membulat, navigasi 3 tab utama (`Katalog`, `Antrean Pekerja`, `Panel Owner`), serta tombol cepat (`Masuk / Login`, `Bagikan Link Web`, `QR Lapak`, `Keranjang`).
   * Hero Section promosi dengan foto penjual sayur (`assets/brand/hero-lapak.jpg`), logo resmi lapak (`assets/logo_bintang_sayur.jpg`), tautan web publik, dan ringkasan keunggulan layanan.
2. **Application Logic Tier (`app.js`, `products-data.js`):**
   * Manajemen state pelanggan (`Eceran Pasar`, `Mitra Sales Keliling`, `Dapur MBG`) dengan kalkulasi harga eceran & grosir otomatis.
   * Keranjang belanja interaktif dan generator pesan WhatsApp terformat rapi (`https://wa.me/6287797874750?text=...`).
   * Dual-Role Authentication (Pelanggan & Owner/Admin).
   * Antrean Pekerja Lapak (status pesanan: menunggu, disiapkan, siap ambil, selesai) serta fitur cetak struk thermal 58mm/80mm dan banner QR Code.
3. **Cloud Sync & Persistence Tier (Firebase Realtime Database + LocalStorage):**
   * Endpoint Firebase RTDB: `https://bintang-sayur-apk-default-rtdb.asia-southeast1.firebasedatabase.app`
   * Sinkronisasi katalog (`bintang_sayur/catalog.json`), pengaturan lapak, dan pesanan secara *real-time* lintas perangkat (perubahan harga/produk oleh Owner langsung tersinkron ke perangkat pelanggan lain).

---

### 3. Struktur Folder `katalog bintang sayur digital`

```text
katalog bintang sayur digital/
├── index.html                  # Halaman utama SPA (Header, Hero, Katalog, Antrean, Panel Owner, Modal)
├── style.css                   # Desain sistem, variabel warna, animasi, dan style cetak struk thermal
├── app.js                      # Logika aplikasi, keranjang, WhatsApp engine, auth, dan sync Firebase
├── products-data.js            # Data awal katalog sayuran (18 komoditas & paket), kategori, dan konfigurasi
├── bintang_sayur_katalog.csv   # Cadangan data katalog dalam format CSV
├── README.md                   # Ringkasan proyek
├── PRD.md                      # Product Requirements Document
├── DESIGN.md                   # Arsitektur teknis, ERD, dan DFD
├── UI.md                       # Panduan antarmuka pengguna & komponen visual
├── SISTEM.md                   # Dokumentasi sistem menyeluruh (dokumen ini)
└── assets/
    ├── logo_bintang_sayur.jpg  # Logo resmi Bintang Sayur
    ├── wa_qr_bintang_sayur.png # QR Code WhatsApp lapak
    ├── brand/
    │   ├── hero-lapak.jpg      # Foto penjual sayur realistis untuk Hero Section
    │   ├── logo-icon.svg       # Ikon logo vektor
    │   ├── logo-full.svg       # Logo lengkap vektor
    │   └── logo-mono.svg       # Logo monokrom vektor
    └── ...                     # Foto komoditas sayuran (kentang, wortel, cabai, sawi, dll.)
```

---

### 4. Hak Akses & Alur Pengguna

| Peran | Fitur yang Dapat Diakses |
| :--- | :--- |
| **Pelanggan (Eceran / Sales / MBG)** | Melihat katalog & stok riil, memfilter kategori, mencari sayur, memilih skema harga, menambah ke keranjang, mengirim pesanan ke WhatsApp lapak, dan melihat riwayat belanja. |
| **Pekerja Lapak** | Memantau tab **Antrean Pekerja**, melihat rincian item pesanan masuk, menandai proses penimbangan/packing, serta mencetak struk thermal. |
| **Pemilik Lapak (Owner / Admin)** | Login ke **Panel Owner**, melihat ringkasan KPI lapak, mengubah harga/stok/status produk, menambah produk baru, serta mempublikasikan perubahan ke Firebase agar langsung tampil di semua perangkat pelanggan. |

---

### 5. Menjalankan Secara Lokal & Publikasi Online

* **Menjalankan Lokal:**
  Jalankan server HTTP statis dari folder `katalog bintang sayur digital`:
  ```bash
  python -m http.server 8080 --bind 127.0.0.1
  ```
  Lalu buka `http://127.0.0.1:8080/` di browser.
* **Publikasi Online (GitHub Pages):**
  Upload seluruh isi folder `katalog bintang sayur digital` (termasuk `index.html`, `style.css`, `app.js`, `products-data.js`, dan seluruh folder `assets/`) ke repositori GitHub Pages (`https://safarafina26-spec.github.io/Katalog-Bintang-Sayur-Digital/`).
