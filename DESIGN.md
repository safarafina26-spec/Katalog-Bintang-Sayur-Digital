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
  "categoryId": "cat-umbi",
  "name": "Kentang Dieng Super",
  "priceRetail": 16000,
  "priceWholesale": 15000,
  "unit": "kg",
  "stockStatus": "ready", // "ready" | "low" | "out"
  "image": "https://images.unsplash.com/photo-1518977676601-b53f82aba655?w=500&auto=format&fit=crop&q=60",
  "description": "Kentang Dieng grade A, ukuran sedang-besar, cocok untuk kentang mustofa & rendang.",
  "wholesaleMinQty": 5
}
```

#### 3.2 Model `Pesanan` (Order)
```json
{
  "id": "BS-20261129-001",
  "customerName": "Ibu Hj. Aminah (Dapur MBG)",
  "customerPhone": "081938123456",
  "clientType": "mbg", // "eceran" | "sales" | "mbg"
  "pickupTime": "06:30 WIB",
  "notes": "Tolong pisahkan daun bawang dan seledri jangan ditumpuk wortel",
  "items": [
    {
      "productId": "prod-001",
      "productName": "Kentang Dieng Super",
      "price": 15000,
      "qty": 10,
      "unit": "kg",
      "subtotal": 150000,
      "itemNote": "Pilih yang utuh"
    }
  ],
  "totalAmount": 150000,
  "status": "pending", // "pending" | "packing" | "ready" | "completed"
  "createdAt": "2026-11-29T05:15:00+08:00"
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

1. **Google Sheets Sync (CMS Ringan):**
   * Owner dapat memasukkan URL Google Sheets CSV (dipublikasikan ke web dalam format CSV).
   * Web katalog mengambil data secara *client-side fetch*.
   * Jika URL Google Sheets tidak diatur atau gagal diambil, sistem secara *seamless fallback* ke master database lokal yang tersimpan di browser (`localStorage.getItem('bintang_sayur_catalog')`).
2. **Offline-First Persistence:**
   * Setiap perubahan harga harian yang dilakukan di panel Owner langsung disimpan ke `localStorage`.
   * Keranjang belanja pengguna otomatis dipersistensikan sehingga tidak hilang jika halaman tidak sengaja tertutup.
   * Riwayat pesanan masuk disimpan di penyimpanan lokal browser pekerja lapak untuk penyiapan barang dan arsip harian.

---

### 7. Keamanan dan Batas Sistem

* **Autentikasi Owner Ringan:** Panel Admin Owner dilindungi oleh PIN otorisasi sederhana (default: `1234` atau dapat disesuaikan) agar tidak diakses sembarang pengunjung lapak.
* **Tidak Ada Transaksi Rekening di Web:** Mengurangi risiko keamanan dengan meniadakan input data finansial sensitif; pelanggan melakukan verifikasi fisik atau QRIS saat *fast pickup* di lapak Pasar Aengnyonok.
* **Protokol Standar WhatsApp:** Komunikasi data pesanan ditransmisikan melalui protokol aman WhatsApp Business mitra (Waiz Al-Qorni).
