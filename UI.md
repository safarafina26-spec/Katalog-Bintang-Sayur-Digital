# User Interface & Design System Specification (UI.md)
## Sistem Informasi Katalog Bintang Sayur Digital

---

### 1. Desain Visual & Karakteristik Brand

Aplikasi mengusung konsep **"Modern Digital Vegetable Marketplace"** dengan tema **"Segar, Alami, Premium, dan Profesional"** (*Fresh, Natural, Premium & Rural Market Friendly*). Desain menggabungkan suasana pasar tradisional yang hangat dengan teknologi web modern, dirancang khusus agar nyaman dibaca di luar ruangan (*outdoor readable*) dengan target sentuhan jari minimal 48px (`>= 48px`).

#### 1.1 Aset Logo & Identitas Visual Orisinal (`assets/brand/`)
Seluruh aset identitas merek dipisahkan dalam direktori `assets/brand/` untuk memudahkan dokumentasi akademik dan pengajuan pencatatan **Hak Cipta**:
* `assets/brand/logo-icon.svg` — Varian ikon saja (gabungan bentuk bintang keemasan dan daun sayuran hijau segar; dipakai untuk favicon, header, modal, struk thermal, dan standing banner).
* `assets/brand/logo-full.svg` — Varian logo lengkap horizontal (ikon + tipografi tegas `BINTANG SAYUR` + `DIGITAL MARKETPLACE`).
* `assets/brand/logo-mono.svg` — Varian monokrom hitam-putih untuk dokumen resmi, cap, dan lampiran hak cipta.
* `assets/brand/hero-lapak.jpg` — Visual foto promosi realistis penjual sayur berapron hijau dengan aneka komoditas segar di pasar tradisional tertata modern.

---

### 2. Palet Warna (Color Palette)

| Kategori Warna | Kode HEX | Nama Token Tailwind | Penggunaan Utama |
| :--- | :--- | :--- | :--- |
| **Dark Forest Green** | `#14532d` / `#0f3d21` | `brand-900` / `brand-950` | Header gradasi utama, hero background overlay, teks judul kontras |
| **Fresh Leaf Green** | `#22c55e` | `brand-500` / `green-500` | Aksen tombol aksi segar, ikon daun, indikator aktif |
| **Emerald Green** | `#16a34a` / `#15803d` | `brand-600` / `brand-700` | Tombol `+ Keranjang`, tab aktif, highlight harga |
| **Golden Yellow** | `#eab308` / `#f59e0b` | `gold-500` / `amber-400` | Aksen premium pada bintang logo, CTA utama Hero, badge mitra/keranjang |
| **Warm White** | `#fafaf7` | `bg-[#fafaf7]` | Latar belakang utama aplikasi (bersih, nyaman di mata) |
| **Warning / Notice** | `#f59e0b` | `amber-500` | Badge stok menipis, jam penyiapan sayur |
| **Danger / Out** | `#ef4444` | `red-500` | Badge "Stok Habis", peringatan hapus item |
| **Card White** | `#ffffff` | `white` | Latar belakang kartu produk, drawer, KPI card, dan modal |
| **Text Dark (High)** | `#0f172a` | `slate-900` | Teks judul utama & harga rupiah (kontras tinggi) |
| **Text Muted** | `#64748b` | `slate-500` | Teks keterangan satuan ukur dan jam ambil |

---

### 3. Tipografi

* **Font Utama:** `Plus Jakarta Sans` / `Inter`, `sans-serif` (bersih, modern, dan sangat terbaca pada layar HP resolusi rendah maupun tinggi).
* **Font Struk Kasir:** `Courier New`, `ui-monospace`, `monospace` (memberikan tampilan bon kasir otentik dan presisi per karakter).
* **Skala Tipografi:**
  * **Header Lapak:** `20px` - `24px` (Semi-bold / Bold)
  * **Nama Sayur:** `16px` - `18px` (Semi-bold, 600)
  * **Harga Rupiah:** `16px` - `20px` (Bold, 700, Tabular Numbers)
  * **Label / Keterangan:** `12px` - `14px` (Regular / Medium)
  * **Badge Stok:** `11px` - `12px` (Bold, Uppercase)

---

### 4. Komponen Antarmuka Utama

#### 4.1 Header & Status Lapak
* **Elemen:**
  * Logo & Nama Lapak: *"Bintang Sayur Digital"*
  * Lokasi: *"Pasar Aengnyonok, Palengaan, Pamekasan"*
  * Status Toko: Badge Hijau *"Buka Hari Ini (04.30 - 11.00 WIB)"*
  * Switcher Mode: Tombol tab cepat untuk beralih antara tampilan **Katalog Belanja**, **Antrean Pekerja**, dan **Admin Owner**.
  * Tombol QR Banner Lapak untuk cetak brosur/standing banner.

#### 4.2 Bar Pencarian & Filter Kategori
* **Input Search:** Kolom pencarian dengan ikon kaca pembesar dan tombol reset instan.
* **Filter Pills Kategori:**
  * *Semua Sayuran* (Ikon Keranjang)
  * *Sayur Daun* (Bayam, Kangkung, Daun Bawang, Sawi, Seledri)
  * *Sayur Umbi & Buah* (Kentang, Wortel, Tomat, Labu Siam, Terong)
  * *Bumbu Dapur* (Cabai Rawit, Bawang Merah, Bawang Putih, Jahe, Kunyit)
  * *Paket Dapur MBG & Grosir* (Paket 10kg/20kg Dapur Sehat)
* **Toggle Tipe Pelanggan:** Tombol switch *Harga Eceran* vs *Harga Mitra / Sales / MBG* (potongan harga otomatis).

#### 4.3 Kartu Produk (Product Card)
* **Gambar Komoditas:** Rasio 4:3 dengan efek zoom halus, gambar tajam sayuran segar.
* **Badge Status:**
  * Hijau: `STOK TERSEDIA`
  * Kuning: `SISA SEDIKIT`
  * Merah: `HABIS` (tombol tambah terkunci)
* **Informasi:** Nama lokal sayur, harga per satuan (contoh: `Rp 22.000 / kg`), dan keterangan hemat harga mitra/grosir jika berlaku.
* **Tombol Aksi:** Tombol sentuh minimal 48px dengan ikon `+ Keranjang`. Jika sudah ada di keranjang, berubah menjadi pengatur kuantitas `[-] Qty [+]`.

#### 4.4 Bar Keranjang Melayang (Floating Cart Bar)
* Terletak di bagian bawah layar (*fixed bottom*).
* Menampilkan jumlah item terpilih, total estimasi rupiah, dan tombol hijau menyala: *"Lihat Keranjang & Checkout"* dengan animasi denyut (*subtle pulse*) saat ada item baru.

#### 4.5 Drawer Keranjang & Form Pemesanan
* **Daftar Item:** Kartu per item dengan thumbnail mini, tombol kurangi/tambah kuantitas, input catatan khusus item, dan tombol hapus.
* **Form Isian Pembeli:**
  * *Nama Lengkap / Instansi:* (Contoh: Ibu Siti / Dapur MBG SDN 1)
  * *Nomor WhatsApp:* (Format otomatis diawali 08...)
  * *Tipe Pelanggan:* Radio pill pilihan: `Konsumen Eceran`, `Mitra Sales Keliling`, `Pengelola Dapur MBG`.
  * *Estimasi Jam Ambil:* Pilihan jam (05:00, 06:00, 07:00, 08:00, 09:00, 10:00 WIB).
  * *Catatan Tambahan untuk Pekerja:* Textarea untuk permintaan khusus (misal: "tolong wortel yang besar-besar").
* **Ringkasan Biaya:** Subtotal harga, diskon kemitraan (jika ada), dan total tagihan bersih.
* **Tombol Aksi:** Tombol *"Kirim Pesanan ke WhatsApp Lapak"* berlatar hijau WhatsApp resmi dengan ikon pesan.

#### 4.6 WhatsApp Dispatcher & Dialog Konfirmasi
* Menampilkan pratinjau teks pesan yang telah disusun secara rapi.
* Tombol hijau: *"Buka Aplikasi WhatsApp Sekarang"* (memicu `window.open(waUrl)`).
* Tombol alternatif: *"Salin Teks Pesanan"* (untuk ditempel manual jika peramban memblokir pop-up).

#### 4.7 Panel Antrean Pekerja Lapak (Logistik & Kasir)
* **Papan Status Pesanan (Order Pipeline):**
  1. *Menunggu Packing* (Baru masuk via WhatsApp)
  2. *Sedang Ditimbang & Dikemas* (Pekerja sedang menyiapkan)
  3. *Siap Ambil di Lapak* (Paket siap di meja fast lane)
  4. *Selesai / Lunas* (Pembeli sudah ambil dan membayar)
* **Fitur Cetak Struk Kasir:** Tombol cetak langsung format struk thermal 58mm/80mm yang mencantumkan nama pelanggan, jam ambil, daftar timbangan, dan total harga.

#### 4.8 Panel Admin Owner (Update Subuh & Kontrol Stok)
* **Quick Stock & Price Editor:** Tabel interaktif harga sayur subuh lengkap dengan kolom pencarian admin (`#admin-search-input`) yang dapat diedit langsung dalam hitungan detik dengan umpan balik visual hijau saat tersimpan.
* **Tambah Sayur Baru:** Modal untuk menambahkan komoditas baru beserta foto dan kategori.
* **Pengaturan Kontak:** Formulir penggantian nomor WhatsApp lapak (default: kontak H. Khozairy `+6287797874750`), status buka/tutup lapak, dan pembaruan PIN Owner.
* **Publikasi & Sinkronisasi Multi-Perangkat:** Banner panduan publikasi publik lengkap dengan tombol ekspor **`products-data.js`** siap unggah ke GitHub, ekspor **CSV terbaru** dari tabel aktif, ekspor/impor backup JSON, reset data awal, serta auto-sync URL Google Sheets CSV.

#### 4.9 Modal Standing Banner & QR-Code
* Menampilkan QR-Code WhatsApp kontak mitra (`assets/wa_qr_bintang_sayur.png` - H. Khozairy) sesuai lampiran observasi lapangan.
* Menampilkan QR-Code Web Katalog Bintang Sayur (`https://safarafina26-spec.github.io/Katalog-Bintang-Sayur-Digital/`) untuk dicetak dalam ukuran standing banner A4/A3 di meja kasir.
* Tombol *"Cetak Standing Banner Lapak"* yang memicu print layout banner bersih dengan dua QR Code dan informasi lapak.

---

### 5. Prinsip Responsif & Aksesibilitas (Mobile-First)

* **Breakpoint Grid:**
  * Mobile (< 640px): 1 kolom atau 2 kolom kartu compact.
  * Tablet (640px - 1024px): 2 - 3 kolom.
  * Desktop / Laptop (> 1024px): 4 kolom dengan sidebar keranjang persisten.
* **Aksesibilitas:**
  * Kontras rasio teks terhadap latar belakang minimal 4.5:1 (WCAG AA).
  * Focus states jelas pada setiap tombol dan input teks.
  * Tombol navigasi dan kuantitas berukuran tinggi minimal 48px sehingga tidak meleset saat disentuh dengan ibu jari.
