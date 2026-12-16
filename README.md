# Aplikasi Katalog Bintang Sayur Digital (Web & WhatsApp Ordering System)

Aplikasi Web Responsif Sistem Informasi Katalog Produk Digital dan Otomasi Pemesanan Chat Instan WhatsApp untuk **UMKM Bintang Sayur**, Pasar Aengnyonok, Desa Banyupelle, Kecamatan Palengaan, Kabupaten Pamekasan, Madura.

---

## 📁 Struktur Berkas Proyek

* `PRD.md` — *Product Requirements Document* lengkap mencakup latar belakang, BMC, profil pengguna, kebutuhan fungsional (KF-01 s/d KF-05), kebutuhan non-fungsional, dan kriteria penerimaan.
* `DESIGN.md` — Rancangan arsitektur teknis sistem (*Client-Side Single Page Application*), ERD 4 entitas, JSON Schema, algoritma WhatsApp Dispatcher, cetak struk kasir thermal, dan sinkronisasi Google Sheets.
* `UI.md` — Spesifikasi antarmuka, *Design System*, palet warna kontras pasar (*Emerald Green & Slate*), tipografi, komponen tombol sentuh >= 48px, dan tata letak responsif.
* `index.html` — Halaman web utama terintegrasi Tailwind CSS.
* `style.css` — Pengaturan gaya kustom, animasi denyut keranjang, mode kontras pasar, dan `@media print` format struk thermal POS 58mm/80mm.
* `products-data.js` — Master data awal aneka sayuran segar lokal (kentang, daun bawang, seledri, wortel, labu siam, cabai, bawang merah, sayur daun, hingga paket MBG).
* `app.js` — Logika aplikasi reaktif, penyimpanan persisten `localStorage`, kalkulasi harga grosir/eceran, pembuat teks WhatsApp, papan antrean pekerja (*Kanban*), dan panel admin owner.
* `assets/brand/` — Aset identitas merek orisinal siap dokumentasi hak cipta:
  * `logo-icon.svg` (ikon bintang & daun), `logo-full.svg` (logo lengkap), `logo-mono.svg` (monokrom resmi), dan `hero-lapak.jpg` (visual hero penjual sayur & sayuran segar).
* `assets/wa_qr_bintang_sayur.png` — Kode QR / barcode WhatsApp resmi UMKM Bintang Sayur.

---

## 🚀 Cara Menjalankan Aplikasi

Aplikasi dibangun murni berbasis standar web (HTML5, CSS3, JavaScript ES6) tanpa dependensi kompilasi server yang rumit:

1. **Buka Langsung di Peramban (Browser):**
   * Cukup klik ganda atau buka berkas `index.html` di Google Chrome, Safari, Mozilla Firefox, atau Microsoft Edge.
2. **Menjalankan via Local HTTP Server (Opsional):**
   ```bash
   # Menggunakan Python
   python -m http.server 8080

   # Atau menggunakan Node.js npx
   npx serve .
   ```
   Lalu buka `http://localhost:8080` di browser komputer atau smartphone Anda.

---

## ✨ Fitur-Fitur Utama yang Aktif & Berfungsi

1. **🔑 Fitur Login Dual-Role (Customer & Pemilik Bintang Sayur):**
   * **Login Pelanggan (Customer):** Masuk dengan Nama dan Nomor WhatsApp. Sistem mengingat profil pelanggan, mengisi otomatis formulir pemesanan saat checkout, dan menyediakan menu **"Riwayat Belanja Saya"** untuk memantau status pesanan.
   * **Login Pemilik Lapak (Owner):** Dilindungi dengan PIN keamanan (default: `1234`). Memberikan akses penuh ke tab **Antrean Pekerja Lapak** dan **Panel Owner**. Jika pengguna belum login sebagai Pemilik, klik menu tersebut akan memunculkan formulir input PIN secara otomatis.
2. **🛍️ Katalog Sayuran Real-Time (KF-01, KF-02):**
   * Menampilkan foto sayur segar, nama komoditas, harga satuan, dan badge ketersediaan (*Tersedia, Sisa Sedikit, Habis*).
   * Fitur pencarian instan nama sayuran dan filter kategori (*Semua, Sayur Daun, Umbi & Buah, Bumbu Dapur, Paket MBG & Grosir*).
   * Filter khusus "Hanya Stok Tersedia".
2. **🏷️ Tipe Pelanggan & Skema Harga Grosir (KF-03):**
   * Toggle pilihan: **Eceran Pasar**, **Mitra Sales Keliling**, dan **Dapur MBG**.
   * Harga sayur otomatis beralih ke harga partai yang lebih hemat serta diskon volume otomatis untuk pesanan >20 kg.
3. **🛒 Keranjang Interaktif & Catatan Khusus (KF-04):**
   * Tambah, kurangi kuantitas, hapus item, dan input catatan spesifik per sayuran (contoh: *"pilih yang masih muda/segar"*).
   * Bar melayang (*Floating Cart*) di bagian bawah layar HP memudahkan navigasi checkout.
4. **📲 WhatsApp Dispatcher Otomatis (KF-05):**
   * Mengonversi isi keranjang menjadi teks pesanan chat yang rapi dan profesional lengkap dengan salam, rincian barang, total rupiah, dan jam penjemputan.
   * Terintegrasi langsung dengan link `wa.me` ke nomor lapak H. Khozairy (`+6287797874750`) + opsi salin teks manual.
5. **📦 Papan Antrean & Penimbangan Pekerja Lapak (Logistik & Kasir):**
   * Papan alur pesanan: *Menunggu Packing ⏳* ➔ *Sedang Dikemas 📦* ➔ *Siap di Fast Lane 🥕* ➔ *Selesai & Lunas ✅*.
   * Checklist interaktif per item agar pekerja lapak tidak melewatkan sayur yang sudah ditimbang.
   * Tombol cetak **Bon Kasir Thermal (58mm/80mm)** yang siap dicetak dan disematkan pada kantong belanjaan.
6. **⚙️ Panel Admin & Owner (Pembaruan Subuh & Publikasi):**
   * Meja edit cepat harga sayuran subuh lengkap dengan pencarian admin (`#admin-search-input`).
   * Pengubah status stok langsung (*Ready / Menipis / Habis*) dan status lapak (*Buka / Tutup*).
   * Tambah komoditas baru, edit informasi toko, serta ganti PIN Owner.
   * Ekspor **`products-data.js`** siap unggah ke GitHub dan ekspor **CSV terbaru** agar perubahan harga Admin dapat dilihat pelanggan di semua perangkat, plus auto-sync Google Sheets CSV saat halaman dibuka.
7. **📱 Modal QR Lapak & Cetak Banner:**
   * Menampilkan QR kontak WhatsApp H. Khozairy (`assets/wa_qr_bintang_sayur.png`) dan banner promosi yang siap dicetak untuk dipajang di lapak pasar.
