# Product Requirements Document (PRD)
## Sistem Informasi Katalog Bintang Sayur Digital (Web & WhatsApp Ordering System)

---

### 1. Informasi Dokumen & Proyek
* **Nama Produk:** Katalog Bintang Sayur Digital (Web-Catalog & WhatsApp Ordering Engine)
* **Mitra Usaha:** UMKM Bintang Sayur (Pemilik: H. Khozairy)
* **Lokasi Operasional:** Jl. Pasar Aengnyonok, Desa Banyupelle, Kecamatan Palengaan, Kabupaten Pamekasan, Madura
* **Disusun Oleh:** Kelompok 5 (Fahri Amir - 20241230017 / PM & System Analyst, Safinatus Safara - 20241230018 / UI/UX Designer & Frontend Dev, Sohibah - 20241230019 / Tester & Financial Analyst)
* **Dosen Pengampu:** Sitti Mukamilah, M.Pd.
* **Mata Kuliah:** Kewirausahaan dan Bisnis SI (MKB020215, 3 SKS), Program Studi S1 Sistem Informasi, Fakultas Teknik, Universitas Islam Madura (2026)
* **Versi Dokumen:** 1.1.0 (Status: Tervalidasi Mitra & Siap Implementasi)

---

### 2. Latar Belakang & Pernyataan Masalah

#### 2.1 Konteks Lapangan
UMKM Bintang Sayur beroperasi sejak tahun 2018 di Pasar Aengnyonok melayani tiga segmen pembeli utama:
1. **Mitra Pedagang Sayur Keliling (Sales):** Membeli sayuran segar dalam jumlah besar/partai pada subuh/pagi hari untuk dijual kembali keliling desa.
2. **Pengelola Dapur Makan Bergizi Gratis (MBG):** Memerlukan pasokan sayuran dalam jumlah konsisten, terjadwal, dan tepat waktu untuk menu makan bergizi sekolah/komunitas.
3. **Konsumen Eceran Rumah Tangga:** Pembeli harian warga sekitar pasar.

#### 2.2 Masalah Utama (As-Is)
1. **Antrean Fisik Padat pada Jam Sibuk (Pukul 05.00 - 08.00 WIB):** Pelanggan harus menunggu lama di depan lapak untuk menyebutkan satu per satu daftar belanjaan, menunggu penimbangan manual, dan menunggu perhitungan manual.
2. **Kualitas Sayuran Menurun Akibat Display Tercecer:** Pembeli memilah dan membongkar tumpukan sayur di meja pajang secara berulang, menyebabkan sayuran memar, layu, dan tercecer.
3. **Kesalahan Perhitungan & Pencatatan Transaksi:** Penggunaan kalkulator fisik dan bon kertas rentan salah hitung subtotal/diskon grosir serta mempersulit rekapitulasi omzet dan piutang harian.

#### 2.3 Solusi Terpilih (To-Be)
Aplikasi Web Katalog Digital Responsif (Mobile-First SPA) terintegrasi WhatsApp Deep Link Engine (`wa.me` URI scheme) yang memungkinkan pelanggan mengecek ketersediaan stok riil, harga harian, memilih belanjaan ke keranjang, dan mengirim pesanan otomatis berformat rapi langsung ke WhatsApp lapak UMKM Bintang Sayur. Pekerja lapak dapat menyiapkan (*pre-pack & weighing*) barang sebelum pembeli tiba, sehingga proses di lapak berubah menjadi pengambilan cepat (*fast pickup lane*).

---

### 3. Keterkaitan dengan Model Bisnis (BMC)

| Blok BMC | Kondisi Mitra | Peran Sistem Informasi |
| :--- | :--- | :--- |
| **Customer Segments** | Pedagang keliling (sales), Dapur MBG, Pembeli eceran pasar | Filter tampilan pesanan eceran dan paket grosir/partai |
| **Value Propositions** | Belanja cepat tanpa antre, transparansi harga harian, kepastian pasokan | Menampilkan harga real-time, status stok (Ready/Habis), draf pesan WA otomatis |
| **Channels** | Lapak fisik Pasar Aengnyonok, status WA, QR-Code standing banner | Tautan web katalog dan QR-Code WhatsApp di lapak |
| **Customer Relationships** | Pelayanan ramah, komunikasi personal chat WA | Pesan terstruktur memudahkan konfirmasi cepat dan nota digital |
| **Revenue Streams** | Penjualan sayur eceran & partai grosir rutin | Otomasi subtotal mencegah kebocoran harga & salah hitung |
| **Key Resources** | Owner (H. Khozairy), 2 pekerja lapak, stok sayuran segar, smartphone | Mengubah smartphone menjadi kasir & etalase terpadu Rp0 biaya lisensi |
| **Key Activities** | Kulakan subuh, update harga harian, penimbangan & packing, kasir | Pembaruan harga & stok cepat via panel admin / Google Sheets |
| **Key Partnerships** | Petani/pengepul sayur lokal, mitra sales, pengelola dapur MBG | Rekap kuantitas pesanan menjadi dasar acuan kulakan subuh yang presisi |
| **Cost Structure** | Kulakan sayur, upah 2 pekerja, kuota internet lapak | Arsitektur web static/serverless tanpa biaya server bulanan (Rp0 hosting) |

---

### 4. Profil Pengguna & Personas

1. **Owner / Pengelola Utama (H. Khozairy):**
   * *Kebutuhan:* Memperbarui harga harian saat kulakan subuh (pukul 04.30 WIB), mengaktifkan/menonaktifkan stok sayur, memantau total omzet harian.
2. **Pekerja Lapak (2 Orang):**
   * *Kebutuhan:* Menerima rincian pesanan berformat rapi di WhatsApp, melakukan sortir dan penimbangan (*packing*), mencentang barang yang sudah siap, serta mencetak struk nota pesanan.
3. **Mitra Sales Keliling & Dapur MBG:**
   * *Kebutuhan:* Memesan partai besar pada malam/subuh sebelum pasar buka, mendapatkan potongan harga grosir (potongan Rp500/kg atau diskon kuantitas), dan kepastian jam siap ambil.
4. **Konsumen Eceran:**
   * *Kebutuhan:* Akses katalog ringan langsung dari browser tanpa instalasi aplikasi berat, melihat foto dan harga jelas, serta checkout instan ke WA.

---

### 5. Kebutuhan Fungsional (Functional Requirements)

| ID | Modul | Deskripsi Kebutuhan | Aktor | Prioritas |
| :--- | :--- | :--- | :--- | :--- |
| **KF-00** | Autentikasi & Login Dual-Role | Fitur login untuk dua jenis pengguna: (1) **Customer/Pelanggan** (Nama, No WA, tipe pelanggan, auto-fill checkout & pantau riwayat belanja), dan (2) **Pemilik/Owner Bintang Sayur** (Autentikasi PIN keamanan untuk proteksi akses Panel Owner & Antrean Lapak). | Semua Aktor | **Wajib (P0)** |
| **KF-01** | Etalase Katalog | Menampilkan daftar komoditas sayur lengkap dengan foto, nama lokal, harga per satuan (kg, ikat, bungkus), badge stok (Tersedia, Menipis, Habis). | Semua Aktor | **Wajib (P0)** |
| **KF-02** | Filter & Pencarian | Menyediakan input pencarian instan berdasarkan nama sayur dan filter kategori (Semua, Sayur Daun, Sayur Umbi & Buah, Bumbu Dapur, Paket MBG/Grosir). | Pelanggan | **Wajib (P0)** |
| **KF-03** | Mode Tipe Pelanggan | Beralih antara mode *Harga Eceran* dan *Harga Grosir/Mitra* (potongan harga otomatis untuk pesanan partai/sales/MBG). | Pelanggan & Admin | **Tinggi (P1)** |
| **KF-04** | Keranjang Interaktif | Menambah/mengurangi kuantitas sayur, menghitung subtotal & grand total secara real-time, memberi catatan khusus per item, serta menghapus item. | Pelanggan | **Wajib (P0)** |
| **KF-05** | Form Pemesanan | Mengisi data pemesan: Nama Lengkap, Nomor WhatsApp, Tipe Pelanggan (Eceran, Sales Keliling, Dapur MBG), Jam Pengambilan (05.00 - 11.00 WIB), Catatan Pengemasan. | Pelanggan | **Wajib (P0)** |
| **KF-06** | WhatsApp Dispatcher | Mengonversi data keranjang menjadi teks pesanan terstruktur lengkap dengan emoji, salam pembuka, rincian barang, total rupiah, dan membuka link `wa.me` ke nomor WhatsApp UMKM Bintang Sayur (+ opsi salin teks). | Pelanggan | **Wajib (P0)** |
| **KF-07** | Admin: Manajemen Stok & Publikasi | Panel khusus bagi Owner untuk mengubah harga harian, pencarian tabel admin, toggle status stok (Ready / Sold Out / Stok Menipis), menambah/mengedit produk baru, ekspor `products-data.js` & CSV terbaru untuk publikasi multi-perangkat, serta auto-sync Google Sheets saat halaman dimuat. | Owner / Admin | **Wajib (P0)** |
| **KF-08** | Pekerja Lapak: Order Kanban | Halaman/tab bagi pekerja lapak untuk melihat daftar pesanan masuk, menandai status persiapan (Menunggu Packing -> Sedang Dikemas -> Siap Diambil -> Selesai), dan verifikasi pembayaran. | Pekerja Lapak | **Wajib (P0)** |
| **KF-09** | Cetak Struk Nota Digital | Fitur cetak nota pesanan format struk belanja (thermal printer 58mm/80mm compatible) untuk diselipkan ke kresek/paket sayur pelanggan. | Pekerja Lapak / Admin | **Tinggi (P1)** |
| **KF-10** | QR-Code & Info Lapak | Menampilkan QR-Code WhatsApp kontak mitra (H. Khozairy / +6287797874750) & QR-Code akses katalog web untuk dicetak sebagai standing banner lapak. | Semua Aktor | **Tinggi (P1)** |

---

### 6. Kebutuhan Non-Fungsional (Non-Functional Requirements)

1. **Usability (Kemudahan Penggunaan):**
   * Desain *Mobile-First*, responsif di semua ukuran layar smartphone Android & iPhone.
   * Target sentuh (*touch target*) minimal 48 x 48 px untuk memudahkan interaksi dengan jari di pasar.
   * Kontras warna tinggi (*High contrast green & white/dark theme*) agar layar mudah dibaca di bawah pencahayaan pasar terbuka.
2. **Kinerja (Performance):**
   * Waktu muat awal (*First Contentful Paint*) < 1.5 detik pada koneksi internet seluler pedesaan (4G/3G).
   * Bobot aset web ringan (< 1.5 MB), memanfaatkan SVG icons dan WebP/Unsplash compressed images.
3. **Ketersediaan & Biaya:**
   * Arsitektur tanpa server berbayar (*Serverless Client-Side SPA*), dapat di-deploy di GitHub Pages, Vercel, atau Netlify dengan biaya bulanan Rp0.
   * Penyimpanan lokal (*LocalStorage*) persisten untuk menjaga keranjang belanja dan data pesanan tidak hilang saat koneksi terputus.
4. **Keamanan & Privasi Data:**
   * Tidak menyimpan nomor rekening / kartu kredit pelanggan.
   * Transaksi finansial dituntaskan melalui verifikasi langsung di lapak (Tunai atau QRIS Statis).
   * Jalur WhatsApp aman terenkripsi *end-to-end*.

---

### 7. Alur Pengguna (User Flows)

```
[Buka Web Katalog / Scan QR Lapak]
           │
           ▼
[Cari / Filter Kategori Sayur]
           │
           ▼
[Pilih Sayur & Atur Jumlah (Kg / Ikat / Bungkus)]
           │
           ▼
[Periksa Keranjang & Total Belanja]
           │
           ▼
[Isi Formulir: Nama, Nomor WA, Tipe Pelanggan & Jam Ambil]
           │
           ▼
[Klik "Kirim Pesanan via WhatsApp"]
           │
           ▼
[Pesan Otomatis Terbuka di WhatsApp Lapak H. Khozairy (+6287797874750)]
           │
           ▼
[Pekerja Lapak Menyiapkan & Menimbang Sayur Sesuai Nota]
           │
           ▼
[Pelanggan Tiba di Lapak: Fast Pickup & Bayar Tunai/QRIS]
```

---

### 8. Kriteria Penerimaan (Acceptance Criteria)

* **AC-01:** Saat pengguna mengetik nama sayur di pencarian, hasil katalog langsung terfilter secara instan (< 100ms) tanpa reload halaman.
* **AC-02:** Saat kuantitas item diubah di keranjang, subtotal per item dan grand total langsung terkalkulasi secara akurat.
* **AC-03:** Tombol "Pesan via WhatsApp" menghasilkan link `https://wa.me/{nomor}?text={encodedText}` yang memuat salam, identitas pelanggan, daftar item belanjaan dengan harga, dan jam pengambilan barang.
* **AC-04:** Produk dengan status "Stok Habis" menampilkan badge merah dan tombol "Tambah" terkunci (disabled) agar tidak dapat dipesan.
* **AC-05:** Panel manajemen harga & stok dapat diakses dengan mudah oleh Owner (PIN default `1234`), perubahan harga langsung tercermin pada katalog dan keranjang tanpa perlu mengunggah ulang source code, dan sinkronisasi versi katalog memperbarui master harga terbaru secara otomatis.
* **AC-06:** Mode cetak struk menghasilkan tata letak nota kasir rapi (lebar 58mm/80mm) yang mencantumkan nama UMKM Bintang Sayur, waktu transaksi, dan rincian item.
