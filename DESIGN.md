# Technical Architecture & System Design (DESIGN.md)
## Sistem Informasi Katalog Bintang Sayur Digital (Web & WhatsApp)

---

### 1. Arsitektur Sistem Tingkat Tinggi

Sistem dirancang menggunakan arsitektur **Lightweight Serverless Single Page Application (SPA)** dengan pendekatan *offline-resilient* dan *zero-cost maintenance*, disesuaikan secara khusus untuk kebutuhan operasional UMKM pasar tradisional.

```
┌─────────────────────────────────────────────────────────────────────────────┐
│                            PRESENTATION TIER                                │
│                                                                             │
│  ┌────────────────────────┐  ┌────────────────────────┐  ┌────────────────┐ │
│  │   Katalog & Filter     │  │   Keranjang Belanja    │  │ WhatsApp Engine│ │
│  │  (Responsive Tailwind) │  │  (Auto Subtotal & Fee) │  │ (wa.me scheme) │ │
│  └───────────┬────────────┘  └───────────┬────────────┘  └───────┬────────┘ │
│              │                           │                       │          │
│  ┌───────────┴────────────┐  ┌───────────┴────────────┐          │          │
│  │   Panel Owner (CMS)    │  │   Antrean Pekerja      │          │          │
│  │   (Update Harga/Stok)  │  │   (Checklist & Struk)  │          │          │
│  └───────────┬────────────┘  └───────────┬────────────┘          │          │
└──────────────┼───────────────────────────┼───────────────────────┼──────────┘
               │                           │                       │
               ▼                           ▼                       ▼
┌────────────────────────────────────────────────────────┐ ┌──────────────────┐
│                   CLIENT STATE TIER                    │ │ EXTERNAL SERVICE │
│                                                        │ │                  │
│  • AppState Manager (Reactive ES6 / LocalStorage Sync) │ │  WhatsApp App /  │
│  • Cart Store (Items, Qty, Discounts, Notes)           │ │  Web Protocol    │
│  • Catalog Store (Products, Categories, Search Index)  │ │  (wa.me / chat)  │
│  • Orders Store (In-Memory & Persistent Orders Log)    │ │                  │
└──────────────────────────┬─────────────────────────────┘ └──────────────────┘
                           │
                           ▼
┌────────────────────────────────────────────────────────┐
│             DATA & INTEGRATION TIER (CLOUD)            │
│                                                        │
│  • Google Sheets API / CSV Headless CMS (Owner Portal) │
│  • Web Storage API (Local Persistence & Cache)         │
│  • Static Asset CDN (Tailwind CSS, Lucide Icons)       │
└────────────────────────────────────────────────────────┘
```

---

### 2. Skema Relasi Data (Entity Relationship Diagram - ERD)

```
┌──────────────────┐       1:N        ┌─────────────────────────┐
│     KATEGORI     ├─────────────────►│         PRODUK          │
├──────────────────┤                  ├─────────────────────────┤
│ PK  id_kategori  │                  │ PK  id_produk           │
│     nama_kategori│                  │ FK  id_kategori         │
│     icon         │                  │     nama_sayur          │
│     deskripsi    │                  │     harga_satuan        │
└──────────────────┘                  │     harga_grosir        │
                                      │     satuan_ukur         │
                                      │     status_stok         │
                                      │     url_gambar          │
                                      │     deskripsi_manfaat   │
                                      └────────────┬────────────┘
                                                   │
                                                   │ 1:N
                                                   ▼
┌──────────────────┐       1:N        ┌─────────────────────────┐
│     PESANAN      ├─────────────────►│      ITEM_PESANAN       │
├──────────────────┤                  ├─────────────────────────┤
│ PK  id_pesanan   │                  │ PK  id_item             │
│     nama_pemesan │                  │ FK  id_pesanan          │
│     no_whatsapp  │                  │ FK  id_produk           │
│     tipe_klien   │                  │     nama_sayur_snapshot │
│     jam_ambil    │                  │     harga_snapshot      │
│     catatan      │                  │     jumlah              │
│     total_bayar  │                  │     subtotal            │
│     status_order │                  │     catatan_item        │
│     waktu_pesan  │                  └─────────────────────────┘
└──────────────────┘
```

---

### 3. Struktur Kamus Data & Model Objek (JSON Schema)

#### 3.1 Model `Produk`
```json
{
  "id": "prod-001",
  "categoryId": "umbi-buah",
  "name": "Kentang Dieng Super",
  "priceRetail": 22000,
  "priceWholesale": 20500,
  "unit": "kg",
  "stockStatus": "ready", // "ready" | "low" | "out"
  "image": "assets/vegetables/kentang.jpg",
  "description": "Kentang Dieng pilihan, umbi mulus, padat, minim kadar air. Sangat cocok untuk kentang goreng, rendang, dan mustofa.",
  "origin": "Dieng / Kulakan Subuh",
  "wholesaleMinQty": 5
}
```

#### 3.2 Model `Pesanan` (Order)
```json
{
  "id": "BS-20261129-001",
  "customerName": "Dapur MBG SDN 2 Banyupelle",
  "customerPhone": "085231998877",
  "clientType": "mbg", // "eceran" | "sales" | "mbg"
  "pickupTime": "06:30 WIB",
  "notes": "Daun bawang dan seledri tolong dibungkus terpisah, wortel yang bersih tanahnya.",
  "items": [
    {
      "productId": "prod-001",
      "productName": "Kentang Dieng Super",
      "price": 20500,
      "qty": 10,
      "unit": "kg",
      "subtotal": 205000,
      "itemNote": "Pilih sedang-besar",
      "checked": false
    }
  ],
  "discountAmount": 11500,
  "totalAmount": 193500,
  "status": "pending", // "pending" | "packing" | "ready" | "completed"
  "paymentStatus": "Belum Lunas (Bayar di Lapak)"
}
```

---

### 4. Algoritma WhatsApp Dispatcher Engine

Modul WhatsApp Dispatcher bertanggung jawab mengompilasi item pesanan dalam keranjang belanja menjadi format draf teks yang terstruktur, ramah dibaca pekerja, dan langsung membuka aplikasi WhatsApp via skema deep link.

#### 4.1 Logika Pembentukan Format Teks
```javascript
function generateWhatsAppMessage(order, settings) {
  const lineDivider = "--------------------------------";
  const itemsText = order.items.map((item, index) => {
    const noteText = item.itemNote ? `\n   ↳ Catatan: _${item.itemNote}_` : '';
    return `${index + 1}. *${item.productName}*\n   ${item.qty} ${item.unit} x Rp ${item.price.toLocaleString('id-ID')} = Rp ${item.subtotal.toLocaleString('id-ID')}${noteText}`;
  }).join('\n\n');

  const discountText = order.discountAmount > 0 
    ? `\n*Potongan Mitra:* -Rp ${order.discountAmount.toLocaleString('id-ID')}` 
    : '';

  const rawMessage = `*PESANAN BARU - BINTANG SAYUR DIGITAL* 🥕🥬
${lineDivider}
📅 *Tanggal:* ${order.orderDate}
⏰ *Estimasi Ambil:* *${order.pickupTime}*
👤 *Nama Pemesan:* *${order.customerName}*
📱 *No. WhatsApp:* ${order.customerPhone}
🏷️ *Tipe Pelanggan:* ${order.clientTypeLabel}
${lineDivider}
📦 *DAFTAR SAYURAN DIPESAN:*

${itemsText}
${lineDivider}${discountText}
💰 *TOTAL PEMBAYARAN: Rp ${order.totalAmount.toLocaleString('id-ID')}*
${lineDivider}
📝 *Catatan Tambahan:*
_${order.notes || 'Tidak ada catatan tambahan'}_

Mohon pesanan disiapkan dan ditimbang sebelum jam *${order.pickupTime}*. Terima kasih! 🙏`;

  const encodedUrl = `https://wa.me/${settings.whatsappNumber}?text=${encodeURIComponent(rawMessage)}`;
  return { rawMessage, encodedUrl };
}
```

---

### 5. Mesin Cetak Struk Nota Digital (Thermal Receipt 58mm/80mm)

Untuk mendukung pekerja lapak dalam menempelkan bon pada tas belanja pelanggan, sistem menyediakan CSS `@media print` khusus yang mengubah antarmuka menjadi struk POS belanja:
* Lebar halaman otomatis diatur ke `58mm` atau `80mm` dengan margin `0`.
* Font monospaced berkontras tinggi (*Courier / Roboto Mono*).
* Mencantumkan barcode/QR pesanan untuk verifikasi kasir.
* Menampilkan daftar item, kuantitas timbangan, subtotal, dan metode pembayaran (Tunai / QRIS).

---

### 6. Desain Sinkronisasi Google Sheets & LocalStorage

1. **Google Sheets Auto-Sync (CMS Ringan Multi-Perangkat):**
   * Owner dapat memasukkan URL Google Sheets CSV (dipublikasikan ke web dalam format CSV dengan struktur kolom sesuai `bintang_sayur_katalog.csv`).
   * Saat `googleSheetsCsvUrl` tersimpan di `INITIAL_SETTINGS` (`products-data.js`), aplikasi otomatis melakukan *client-side fetch* di latar belakang (`autoSyncGoogleSheets()`) setiap kali pelanggan membuka katalog sehingga harga dan stok terbaru langsung tampil di semua perangkat.
   * Web katalog mengurai CSV menggunakan parser RFC-4180 (aman terhadap tanda koma di dalam deskripsi).
   * Jika URL Google Sheets tidak diatur atau gagal diambil, sistem tetap menampilkan master database lokal yang tersimpan di browser (`localStorage.getItem('bintang_sayur_catalog')`).
2. **Firebase Realtime Database Cloud Sync (Multi-Perangkat Real-Time):**
   * `firebaseDatabaseUrl` pada `INITIAL_SETTINGS` (`products-data.js`) menghubungkan aplikasi secara langsung ke Firebase Realtime Database (`https://bintang-sayur-apk-default-rtdb.asia-southeast1.firebasedatabase.app`) melalui REST API (`fetch` + `PUT`).
   * Saat halaman dibuka (`autoSyncFirebase()`), seluruh perangkat pelanggan otomatis mengambil data `catalog.json`, `settings.json`, dan `orders.json` terbaru dari Firebase.
   * Setiap kali Owner mengubah harga, stok, menambah/menghapus produk, atau mengubah info lapak di Panel Owner, perubahan otomatis dikirim ke Firebase (`pushCatalogToFirebase`, `pushSettingsToFirebase`), dan setiap checkout pelanggan mengirim pesanan baru ke `orders/${order.id}.json` (`pushOrderToFirebase`).
3. **Publikasi Master Data 1-Klik (`exportProductsDataJS` & `exportCatalogCSV`):**
   * Karena GitHub Pages bersifat statis (`localStorage` hanya tersimpan di browser perangkat Admin), Panel Owner menyediakan tombol **Unduh `products-data.js`** dan **Unduh CSV Terbaru** untuk mengekspor seluruh harga terbaru dari tabel Admin beserta stempel `CATALOG_DATA_VERSION` baru agar siap diunggah ke GitHub Pages atau diimpor ke Google Sheets.
4. **Offline-First & Versioned Persistence:**
   * Setiap perubahan harga harian yang dilakukan di panel Owner langsung disimpan ke `localStorage` dan menyinkronkan harga pada keranjang belanja aktif.
   * Penanda versi master (`CATALOG_DATA_VERSION` / `bintang_sayur_catalog_version`) memastikan pembaruan harga bawaan di kode sumber langsung masuk ke perangkat pengunjung lama tanpa menghapus produk kustom atau riwayat pesanan.
   * Keranjang belanja pengguna, profil autentikasi, dan checklist penyiapan pekerja lapak otomatis dipersistensikan di `localStorage`.

---

### 7. Keamanan dan Batas Sistem

* **Autentikasi Owner Ringan:** Panel Admin Owner dilindungi oleh PIN otorisasi sederhana (default: `1234` atau dapat disesuaikan) agar tidak diakses sembarang pengunjung lapak.
* **Tidak Ada Transaksi Rekening di Web:** Mengurangi risiko keamanan dengan meniadakan input data finansial sensitif; pelanggan melakukan verifikasi fisik atau QRIS saat *fast pickup* di lapak Pasar Aengnyonok.
* **Protokol Standar WhatsApp:** Komunikasi data pesanan ditransmisikan melalui protokol aman WhatsApp Business mitra (H. Khozairy / `+6287797874750`).
