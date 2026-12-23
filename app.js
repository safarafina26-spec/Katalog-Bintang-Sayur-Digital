// Logic and State Management for Katalog Bintang Sayur Digital
// UMKM Bintang Sayur - Pasar Aengnyonok, Palengaan, Pamekasan

class BintangSayurApp {
  constructor() {
    this.catalog = [];
    this.categories = [];
    this.cart = [];
    this.orders = [];
    this.settings = {};
    
    // UI state
    this.currentView = 'catalog'; // 'catalog' | 'orders' | 'admin'
    this.selectedCategory = 'all';
    this.searchQuery = '';
    this.adminSearchQuery = '';
    this.stockFilter = 'all'; // 'all' | 'ready_only'
    this.clientType = 'eceran'; // 'eceran' | 'sales' | 'mbg'
    this.currentOrderToPrint = null;
    this.activeOrderChecklist = {};
    this.currentUser = null; // { role: 'customer' | 'owner', name: string, phone: string, clientType: string, address?: string }

    this.init();
  }

  init() {
    try { this.loadState(); } catch (e) { console.error('Error in loadState:', e); }
    try { this.loadAuthState(); } catch (e) { console.error('Error in loadAuthState:', e); }
    try { this.bindEvents(); } catch (e) { console.error('Error in bindEvents:', e); }
    try { this.renderHeader(); } catch (e) { console.error('Error in renderHeader:', e); }
    try { this.renderAuthUI(); } catch (e) { console.error('Error in renderAuthUI:', e); }
    try { this.renderCategories(); } catch (e) { console.error('Error in renderCategories:', e); }
    try { this.renderCatalog(); } catch (e) { console.error('Error in renderCatalog:', e); }
    try { this.renderCartUI(); } catch (e) { console.error('Error in renderCartUI:', e); }
    try { this.renderOrdersUI(); } catch (e) { console.error('Error in renderOrdersUI:', e); }
    try { this.renderAdminUI(); } catch (e) { console.error('Error in renderAdminUI:', e); }
    try { this.checkOperatingStatus(); } catch (e) { console.error('Error in checkOperatingStatus:', e); }

    // Parse URL parameter pencarian / pembagian katalog
    try {
      const urlParams = new URLSearchParams(window.location.search);
      const searchParam = urlParams.get('search') || urlParams.get('sayur') || urlParams.get('q');
      if (searchParam) {
        this.searchQuery = searchParam.trim().toLowerCase();
        const searchInput = document.getElementById('search-input');
        if (searchInput) searchInput.value = searchParam;
        this.renderCatalog();
        this.showToast(`Menampilkan sayuran: ${searchParam}`, 'info');
      }
    } catch (e) {
      console.error('Error parsing URL params:', e);
    }

    // Sinkronisasi otomatis dari Firebase Realtime Database (jika dikonfigurasi) & Google Sheets CSV
    this.autoSyncFirebase();
    this.autoSyncGoogleSheets();
  }

  // Load state from localStorage or fallback to defaults
  loadState() {
    try {
      const defaultSettings = (typeof INITIAL_SETTINGS !== 'undefined') ? INITIAL_SETTINGS : {};
      const storedSettings = localStorage.getItem('bintang_sayur_settings');
      this.settings = storedSettings ? JSON.parse(storedSettings) : { ...defaultSettings };
      if (this.settings.ownerName === 'Waiz Al-Qorni' || this.settings.ownerName === 'Bintang Sayur' || !this.settings.ownerName) {
        this.settings.ownerName = 'H. Khozairy';
        this.saveSettings();
      }
      if (this.settings.whatsappNumber === '6281234567890' || !this.settings.whatsappNumber) {
        this.settings.whatsappNumber = '6287797874750';
        this.saveSettings();
      }
      if (!this.settings.firebaseDatabaseUrl && defaultSettings.firebaseDatabaseUrl) {
        this.settings.firebaseDatabaseUrl = defaultSettings.firebaseDatabaseUrl;
        this.saveSettings();
      }
      if (!localStorage.getItem('bintang_sayur_pin_v20261222') || !this.settings.adminPin || this.settings.adminPin === '1234' || this.settings.adminPin === '12345') {
        this.settings.adminPin = 'BINTANG18';
        this.saveSettings();
        localStorage.setItem('bintang_sayur_pin_v20261222', '1');
      }

      const defaultProducts = (typeof INITIAL_PRODUCTS !== 'undefined' && Array.isArray(INITIAL_PRODUCTS)) ? INITIAL_PRODUCTS : [];
      const expectedVersion = (typeof CATALOG_DATA_VERSION !== 'undefined') ? CATALOG_DATA_VERSION : '1.0';
      const storedVersion = localStorage.getItem('bintang_sayur_catalog_version');
      const storedCatalog = localStorage.getItem('bintang_sayur_catalog');
      let loadedCatalog = null;
      if (storedCatalog) {
        try {
          loadedCatalog = JSON.parse(storedCatalog);
        } catch (e) {
          loadedCatalog = null;
        }
      }
      
      // Jika localStorage kosong, terhapus, atau bukan array, kembalikan ke produk awal lengkap
      if (!Array.isArray(loadedCatalog) || loadedCatalog.length === 0) {
        loadedCatalog = defaultProducts.map(p => ({ ...p }));
      } else if (storedVersion !== expectedVersion) {
        // Sinkronisasi otomatis harga & data master terbaru saat versi katalog diperbarui,
        // sambil mempertahankan produk tambahan milik owner dan foto upload kustom (data:).
        const mergedCatalog = loadedCatalog.map(item => {
          const updatedMaster = defaultProducts.find(p => p.id === item.id);
          if (!updatedMaster) return item;
          const keepCustomImage = item.image && item.image.startsWith('data:') ? item.image : updatedMaster.image;
          return {
            ...item,
            name: updatedMaster.name,
            categoryId: updatedMaster.categoryId,
            priceRetail: updatedMaster.priceRetail,
            priceWholesale: updatedMaster.priceWholesale,
            unit: updatedMaster.unit,
            image: keepCustomImage,
            description: updatedMaster.description,
            origin: updatedMaster.origin
          };
        });
        defaultProducts.forEach(masterItem => {
          if (!mergedCatalog.some(p => p.id === masterItem.id)) {
            mergedCatalog.push({ ...masterItem });
          }
        });
        loadedCatalog = mergedCatalog;
      }
      localStorage.setItem('bintang_sayur_catalog_version', expectedVersion);
      
      // Sinkronisasi cerdas: JANGAN PERNAH menimpa foto yang diunggah pemilik lapak (data URL / custom)!
      loadedCatalog = loadedCatalog.map(item => {
        // 1. Jika foto diunggah langsung (Base64 Data URL) atau foto kustom lokal, PERTAHANKAN 100%!
        if (item.image && (item.image.startsWith('data:') || item.image.startsWith('assets/vegetables/'))) {
          return item;
        }

        // 2. Jika foto masih menggunakan link eksternal Unsplash lama yang tidak presisi:
        const initProd = defaultProducts.find(p => p.id === item.id);
        if (initProd && initProd.image) {
          item.image = initProd.image;
        } else {
          // 3. Untuk sayur baru yang belum punya gambar, gunakan foto sayur lokal presisi
          item.image = this.getVegetableImageByName(item.name, item.categoryId, item.image);
        }
        return item;
      });
      this.catalog = loadedCatalog;
      this.saveCatalog();

      const defaultCategories = (typeof INITIAL_CATEGORIES !== 'undefined' && Array.isArray(INITIAL_CATEGORIES)) ? INITIAL_CATEGORIES : [];
      this.categories = [ ...defaultCategories ];

      const storedCart = localStorage.getItem('bintang_sayur_cart');
      let loadedCart = storedCart ? JSON.parse(storedCart) : [];
      loadedCart = loadedCart.map(item => {
        const prod = this.catalog.find(p => p.id === item.productId);
        if (prod) item.image = prod.image;
        return item;
      });
      this.cart = loadedCart;
      this.syncCartWithCatalog();
      this.saveCart();

      const storedOrders = localStorage.getItem('bintang_sayur_orders');
      if (storedOrders) {
        this.orders = JSON.parse(storedOrders);
      } else {
        // Sample orders for first run demonstration
        this.orders = [
          {
            id: 'BS-20261129-001',
            customerName: 'Dapur MBG SDN 2 Banyupelle',
            customerPhone: '085231998877',
            clientType: 'mbg',
            pickupTime: '06:30 WIB',
            orderDate: '29 Nov 2026, 05:15 WIB',
            notes: 'Daun bawang dan seledri tolong dibungkus terpisah, wortel yang bersih tanahnya.',
            items: [
              { productId: 'prod-001', productName: 'Kentang Dieng Super', price: 15000, qty: 10, unit: 'kg', subtotal: 150000, itemNote: 'Pilih sedang-besar' },
              { productId: 'prod-004', productName: 'Wortel Manis Berastagi', price: 11000, qty: 10, unit: 'kg', subtotal: 110000, itemNote: 'Segar renyah' },
              { productId: 'prod-002', productName: 'Daun Bawang Segar', price: 12500, qty: 3, unit: 'kg', subtotal: 37500, itemNote: '' }
            ],
            discountAmount: 11500,
            totalAmount: 286000,
            status: 'packing', // 'pending' | 'packing' | 'ready' | 'completed'
            paymentStatus: 'Belum Lunas (Bayar di Lapak)'
          },
          {
            id: 'BS-20261129-002',
            customerName: 'Pak Hasan (Sales Keliling)',
            customerPhone: '087750112233',
            clientType: 'sales',
            pickupTime: '05:30 WIB',
            orderDate: '29 Nov 2026, 04:50 WIB',
            notes: 'Siapkan sebelum jam 05.30 mau langsung keliling desa.',
            items: [
              { productId: 'prod-006', productName: 'Cabai Rawit Merah (Sret)', price: 36000, qty: 3, unit: 'kg', subtotal: 108000, itemNote: '' },
              { productId: 'prod-008', productName: 'Bawang Merah Probolinggo Super', price: 30000, qty: 5, unit: 'kg', subtotal: 150000, itemNote: 'Kering super' },
              { productId: 'prod-012', productName: 'Sawi Hijau / Caisim', price: 2500, qty: 15, unit: 'ikat', subtotal: 37500, itemNote: '' }
            ],
            discountAmount: 0,
            totalAmount: 295500,
            status: 'ready',
            paymentStatus: 'Lunas (QRIS Lapak)'
          }
        ];
        this.saveOrders();
      }
    } catch (e) {
      console.error('Error loading state from localStorage:', e);
      this.settings = { ...INITIAL_SETTINGS };
      this.catalog = INITIAL_PRODUCTS.map(p => ({ ...p }));
      this.categories = INITIAL_CATEGORIES.map(c => ({ ...c }));
      this.cart = [];
      this.orders = [];
    }
  }

  saveSettings() {
    localStorage.setItem('bintang_sayur_settings', JSON.stringify(this.settings));
  }

  saveCatalog(syncToCloud = false) {
    this.syncCartWithCatalog();
    try {
      localStorage.setItem('bintang_sayur_catalog', JSON.stringify(this.catalog));
    } catch (e) {
      console.warn('Gagal menyimpan katalog ke localStorage (kemungkinan kuota penuh):', e);
      try {
        // Jika kuota browser penuh, bersihkan cart lama atau cache orders lalu coba lagi
        localStorage.removeItem('bintang_sayur_cart');
        localStorage.setItem('bintang_sayur_catalog', JSON.stringify(this.catalog));
      } catch (err2) {
        console.error('Penyimpanan lokal penuh:', err2);
      }
    }
    this.renderCartUI();
    if (syncToCloud) {
      this.pushCatalogToFirebase();
    }
  }

  syncCartWithCatalog() {
    if (!Array.isArray(this.cart) || !Array.isArray(this.catalog)) return;
    let changed = false;
    this.cart = this.cart.filter(item => {
      const prod = this.catalog.find(p => p.id === item.productId);
      if (!prod || prod.stockStatus === 'out') {
        changed = true;
        return false;
      }
      if (
        item.priceRetail !== prod.priceRetail ||
        item.priceWholesale !== prod.priceWholesale ||
        item.productName !== prod.name ||
        item.unit !== prod.unit ||
        item.image !== prod.image
      ) {
        item.priceRetail = prod.priceRetail;
        item.priceWholesale = prod.priceWholesale;
        item.productName = prod.name;
        item.unit = prod.unit;
        item.image = prod.image;
        changed = true;
      }
      return true;
    });
    if (changed) {
      this.saveCart();
    }
  }

  saveCart() {
    localStorage.setItem('bintang_sayur_cart', JSON.stringify(this.cart));
  }

  saveOrders() {
    localStorage.setItem('bintang_sayur_orders', JSON.stringify(this.orders));
  }

  loadAuthState() {
    try {
      const stored = localStorage.getItem('bintang_sayur_auth');
      this.currentUser = stored ? JSON.parse(stored) : null;
      if (this.currentUser?.role === 'customer' && this.currentUser.clientType) {
        this.clientType = this.currentUser.clientType;
      }
    } catch (e) {
      this.currentUser = null;
    }
  }

  saveAuthState() {
    if (this.currentUser) {
      localStorage.setItem('bintang_sayur_auth', JSON.stringify(this.currentUser));
    } else {
      localStorage.removeItem('bintang_sayur_auth');
    }
  }

  // Bind main DOM event listeners
  bindEvents() {
    // Auth Modal & Profile events
    document.getElementById('desktop-login-btn')?.addEventListener('click', () => this.handleAuthButtonClick());
    document.getElementById('mobile-auth-btn')?.addEventListener('click', () => this.handleAuthButtonClick());
    document.getElementById('close-auth-modal')?.addEventListener('click', () => this.closeAuthModal());
    document.getElementById('tab-auth-customer')?.addEventListener('click', () => this.switchAuthTab('customer'));
    document.getElementById('tab-auth-owner')?.addEventListener('click', () => this.switchAuthTab('owner'));

    document.getElementById('form-auth-customer')?.addEventListener('submit', (e) => {
      e.preventDefault();
      this.handleCustomerLoginSubmit();
    });

    document.getElementById('form-auth-owner')?.addEventListener('submit', (e) => {
      e.preventDefault();
      this.handleOwnerLoginSubmit();
    });

    document.getElementById('toggle-owner-pin-btn')?.addEventListener('click', () => {
      const input = document.getElementById('auth-owner-pin');
      if (input) {
        input.type = input.type === 'password' ? 'text' : 'password';
      }
    });

    document.getElementById('btn-view-my-orders')?.addEventListener('click', () => this.openCustomerOrdersModal());
    document.getElementById('close-cust-orders-modal')?.addEventListener('click', () => this.closeCustomerOrdersModal());
    document.getElementById('close-product-detail-modal')?.addEventListener('click', () => this.closeProductDetailModal());
    document.getElementById('product-detail-modal')?.addEventListener('click', (e) => {
      if (e.target.id === 'product-detail-modal') this.closeProductDetailModal();
    });
    document.getElementById('btn-user-logout')?.addEventListener('click', () => this.logout());

    // Tab switching
    document.getElementById('nav-catalog-btn')?.addEventListener('click', () => this.switchView('catalog'));
    document.getElementById('nav-orders-btn')?.addEventListener('click', () => this.switchView('orders'));
    document.getElementById('nav-admin-btn')?.addEventListener('click', () => this.switchView('admin'));

    // Customer Type Toggles (Catalog & Checkout Drawer synced)
    document.querySelectorAll('input[name="clientTypeToggle"]').forEach(radio => {
      radio.addEventListener('change', (e) => {
        this.clientType = e.target.value;
        const checkoutRadio = document.querySelector(`input[name="checkoutClientType"][value="${this.clientType}"]`);
        if (checkoutRadio) checkoutRadio.checked = true;
        this.renderCatalog();
        this.renderCartUI();
        this.showToast(`Mode harga dialihkan ke: ${this.getClientTypeLabel(this.clientType)}`, 'info');
      });
    });

    document.querySelectorAll('input[name="checkoutClientType"]').forEach(radio => {
      radio.addEventListener('change', (e) => {
        this.clientType = e.target.value;
        const catalogRadio = document.querySelector(`input[name="clientTypeToggle"][value="${this.clientType}"]`);
        if (catalogRadio) catalogRadio.checked = true;
        this.renderCatalog();
        this.renderCartUI();
      });
    });

    // Search and filters
    const searchInput = document.getElementById('search-input');
    searchInput?.addEventListener('input', (e) => {
      this.searchQuery = e.target.value.trim().toLowerCase();
      this.renderCatalog();
    });

    const resetSearchBtn = document.getElementById('reset-search-btn');
    resetSearchBtn?.addEventListener('click', () => {
      if (searchInput) searchInput.value = '';
      this.searchQuery = '';
      this.renderCatalog();
    });

    const stockFilterSelect = document.getElementById('stock-filter-select');
    stockFilterSelect?.addEventListener('change', (e) => {
      this.stockFilter = e.target.value;
      this.renderCatalog();
    });

    // Cart Drawer Toggle
    document.getElementById('open-cart-btn')?.addEventListener('click', () => this.openCartDrawer());
    document.getElementById('desktop-open-cart-btn')?.addEventListener('click', () => this.openCartDrawer());
    document.getElementById('floating-cart-bar')?.addEventListener('click', () => this.openCartDrawer());
    document.getElementById('close-cart-btn')?.addEventListener('click', () => this.closeCartDrawer());
    document.getElementById('cart-backdrop')?.addEventListener('click', () => this.closeCartDrawer());

    // Backdrop & Escape key modal dismissal
    [
      ['whatsapp-dispatcher-modal', () => this.closeWhatsAppModal()],
      ['qr-banner-modal', () => this.closeQRModal()],
      ['product-form-modal', () => this.closeProductModal()],
      ['auth-modal', () => this.closeAuthModal()],
      ['customer-orders-modal', () => this.closeCustomerOrdersModal()]
    ].forEach(([modalId, closeFn]) => {
      const modalEl = document.getElementById(modalId);
      modalEl?.addEventListener('click', (e) => {
        if (e.target === modalEl) closeFn();
      });
    });

    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') {
        this.closeCartDrawer();
        this.closeWhatsAppModal();
        this.closeQRModal();
        this.closeProductModal();
        this.closeAuthModal();
        this.closeCustomerOrdersModal();
      }
    });

    // Clear Cart
    document.getElementById('clear-cart-btn')?.addEventListener('click', () => {
      if (confirm('Kosongkan semua sayuran dari keranjang belanja?')) {
        this.cart = [];
        this.saveCart();
        this.renderCartUI();
        this.renderCatalog();
        this.showToast('Keranjang belanja telah dikosongkan', 'info');
      }
    });

    // Checkout Form Submit -> WhatsApp Dispatcher
    document.getElementById('checkout-form')?.addEventListener('submit', (e) => {
      e.preventDefault();
      this.handleCheckoutSubmit();
    });

    // Dispatcher Modal Actions
    document.getElementById('btn-open-wa')?.addEventListener('click', () => this.executeWhatsAppRedirect());
    document.getElementById('btn-copy-wa')?.addEventListener('click', () => this.copyWhatsAppText());
    document.getElementById('close-wa-modal')?.addEventListener('click', () => this.closeWhatsAppModal());

    // QR Modal
    document.getElementById('btn-open-qr-modal')?.addEventListener('click', () => this.openQRModal());
    document.getElementById('close-qr-modal')?.addEventListener('click', () => this.closeQRModal());
    document.getElementById('btn-print-banner')?.addEventListener('click', () => this.printBanner());

    // Admin Forms & Buttons
    document.getElementById('btn-add-product')?.addEventListener('click', () => this.openProductModal());
    document.getElementById('product-form')?.addEventListener('submit', (e) => {
      e.preventDefault();
      this.handleProductFormSubmit();
    });
    document.getElementById('close-product-modal')?.addEventListener('click', () => this.closeProductModal());

    // Preset Image Cepat & Upload Preview Listeners
    document.querySelectorAll('#photo-preset-container [data-preset-img]').forEach(btn => {
      btn.addEventListener('click', (e) => {
        const imgUrl = e.currentTarget.getAttribute('data-preset-img');
        const imgName = e.currentTarget.getAttribute('data-preset-name');
        const input = document.getElementById('form-product-image');
        const preview = document.getElementById('form-image-preview');
        if (input) input.value = imgUrl;
        if (preview) preview.src = imgUrl;

        // Auto-fill nama jika masih kosong
        const nameInput = document.getElementById('form-product-name');
        if (nameInput && !nameInput.value.trim()) {
          nameInput.value = imgName;
        }
        this.showToast(`Gambar asli ${imgName} dipilih!`, 'info');
      });
    });

    // Auto-detect gambar saat pemilik mengetik nama sayuran (misal ketik 'daun bawang')
    document.getElementById('form-product-name')?.addEventListener('input', (e) => {
      const val = e.target.value.trim();
      const editId = document.getElementById('form-product-id')?.value;
      if (val.length >= 3 && !editId) {
        const matchedImg = this.getVegetableImageByName(val);
        if (matchedImg) {
          const input = document.getElementById('form-product-image');
          const preview = document.getElementById('form-image-preview');
          if (input) input.value = matchedImg;
          if (preview) preview.src = matchedImg;
        }
      }
    });

    // Update preview saat link gambar diketik
    document.getElementById('form-product-image')?.addEventListener('input', (e) => {
      const preview = document.getElementById('form-image-preview');
      if (preview && e.target.value.trim()) {
        preview.src = e.target.value.trim();
      }
    });

    // Upload foto langsung dari galeri HP / PC dengan kompresi otomatis (agar permanen tersimpan di localStorage)
    document.getElementById('form-product-file')?.addEventListener('change', (e) => {
      const file = e.target.files[0];
      if (file) {
        const reader = new FileReader();
        reader.onload = (evt) => {
          const rawData = evt.target.result;
          const img = new Image();
          img.onload = () => {
            // Kompresi resolusi gambar maksimum 480x480 pixel kualitas 0.8
            // Ini membuat ukuran gambar dari kamera HP (biasanya 5MB+) menjadi sangat ringan (~25-45 KB)
            // sehingga 100% aman dan tidak pernah hilang saat aplikasi ditutup/dibuka kembali!
            const canvas = document.createElement('canvas');
            const MAX_SIZE = 480;
            let width = img.width;
            let height = img.height;

            if (width > height) {
              if (width > MAX_SIZE) {
                height = Math.round((height * MAX_SIZE) / width);
                width = MAX_SIZE;
              }
            } else {
              if (height > MAX_SIZE) {
                width = Math.round((width * MAX_SIZE) / height);
                height = MAX_SIZE;
              }
            }

            canvas.width = width;
            canvas.height = height;
            const ctx = canvas.getContext('2d');
            ctx.drawImage(img, 0, 0, width, height);
            const optimizedDataUrl = canvas.toDataURL('image/jpeg', 0.82);

            const input = document.getElementById('form-product-image');
            const preview = document.getElementById('form-image-preview');
            if (input) input.value = optimizedDataUrl;
            if (preview) preview.src = optimizedDataUrl;
            this.showToast('Foto sayuran berhasil dioptimalkan & tersimpan permanen!', 'success');
          };
          img.onerror = () => {
            const input = document.getElementById('form-product-image');
            const preview = document.getElementById('form-image-preview');
            if (input) input.value = rawData;
            if (preview) preview.src = rawData;
            this.showToast('Foto berhasil dimuat!', 'info');
          };
          img.src = rawData;
        };
        reader.readAsDataURL(file);
      }
    });

    document.getElementById('settings-form')?.addEventListener('submit', (e) => {
      e.preventDefault();
      this.handleSettingsFormSubmit();
    });

    document.getElementById('btn-reset-data')?.addEventListener('click', () => {
      if (confirm('Kembalikan semua katalog sayur dan pengaturan ke data awal bawaan?')) {
        this.catalog = INITIAL_PRODUCTS.map(p => ({ ...p }));
        this.settings = { ...INITIAL_SETTINGS };
        this.saveCatalog(true);
        this.saveSettings();
        this.pushSettingsToFirebase();
        this.renderHeader();
        this.checkOperatingStatus();
        this.renderCatalog();
        this.renderAdminUI();
        this.showToast('Data berhasil dikembalikan ke standar awal', 'success');
      }
    });

    document.getElementById('btn-export-products-js')?.addEventListener('click', () => this.exportProductsDataJS());
    document.getElementById('btn-banner-export-js')?.addEventListener('click', () => this.exportProductsDataJS());
    document.getElementById('btn-download-current-csv')?.addEventListener('click', () => this.exportCatalogCSV());
    document.getElementById('btn-export-json')?.addEventListener('click', () => this.exportDataJSON());
    document.getElementById('import-json-input')?.addEventListener('change', (e) => this.importDataJSON(e));

    document.getElementById('admin-search-input')?.addEventListener('input', (e) => {
      this.adminSearchQuery = e.target.value.trim().toLowerCase();
      this.renderAdminProductTable();
    });

    document.getElementById('btn-sync-firebase')?.addEventListener('click', () => this.syncFirebase({ silent: false, pushLocalIfEmpty: true }));
    document.getElementById('btn-sync-sheets')?.addEventListener('click', () => this.syncGoogleSheets());

    // High-contrast toggle
    document.getElementById('toggle-contrast-btn')?.addEventListener('click', () => {
      document.body.classList.toggle('high-contrast');
      const isHigh = document.body.classList.contains('high-contrast');
      this.showToast(isHigh ? 'Mode Kontras Pasar Terang Diaktifkan' : 'Mode Normal Diaktifkan', 'info');
    });

    // Public Link Copy Buttons (untuk dibagikan ke orang lain / pelanggan)
    const handleCopyPublicLink = () => {
      const url = this.getPublicAppUrl();
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(url).then(() => {
          this.showToast('Tautan web publik berhasil disalin! Siap dibagikan ke pelanggan/orang lain.', 'success');
        }).catch(() => {
          prompt('Salin tautan web publik resmi berikut untuk dibagikan:', url);
        });
      } else {
        prompt('Salin tautan web publik resmi berikut untuk dibagikan:', url);
      }
    };

    document.getElementById('btn-copy-public-link')?.addEventListener('click', handleCopyPublicLink);
    document.getElementById('btn-copy-hero-link')?.addEventListener('click', handleCopyPublicLink);
    document.getElementById('btn-copy-hero-icon')?.addEventListener('click', handleCopyPublicLink);
    document.getElementById('btn-copy-modal-web-link')?.addEventListener('click', handleCopyPublicLink);
  }

  // Generate URL aplikasi publik resmi agar dapat dibuka oleh siapa pun di HP / Laptop lain
  getPublicAppUrl(searchQuery = '') {
    const defaultPublicUrl = 'https://safarafina26-spec.github.io/Katalog-Bintang-Sayur-Digital/';
    let base = defaultPublicUrl;

    // Jika sedang dibuka di domain web publik (bukan localhost / 127.0.0.1)
    if (typeof window !== 'undefined' && window.location) {
      const host = window.location.hostname;
      if (host.includes('github.io') || (!host.includes('localhost') && !host.includes('127.0.0.1') && window.location.protocol.startsWith('http'))) {
        base = `${window.location.origin}${window.location.pathname}`;
      }
    }

    if (searchQuery) {
      const sep = base.includes('?') ? '&' : '?';
      return `${base}${sep}search=${encodeURIComponent(searchQuery)}`;
    }
    return base;
  }

  // Switch between views
  switchView(viewName) {
    // Protected views for Owner
    if ((viewName === 'admin' || viewName === 'orders') && this.currentUser?.role !== 'owner') {
      this.openAuthModal('owner');
      this.showToast('Silakan masuk sebagai Pemilik Lapak untuk mengakses menu ini', 'warning');
      return;
    }

    this.currentView = viewName;
    const catalogSection = document.getElementById('view-catalog');
    const ordersSection = document.getElementById('view-orders');
    const adminSection = document.getElementById('view-admin');

    const navCatalogBtn = document.getElementById('nav-catalog-btn');
    const navOrdersBtn = document.getElementById('nav-orders-btn');
    const navAdminBtn = document.getElementById('nav-admin-btn');

    [catalogSection, ordersSection, adminSection].forEach(el => el?.classList.add('hidden'));
    [navCatalogBtn, navOrdersBtn, navAdminBtn].forEach(btn => {
      btn?.classList.remove('bg-brand-600', 'bg-emerald-600', 'text-white', 'shadow-sm', 'font-bold');
      btn?.classList.add('text-brand-100', 'hover:bg-brand-700/50', 'font-medium');
    });

    if (viewName === 'catalog') {
      catalogSection?.classList.remove('hidden');
      navCatalogBtn?.classList.add('bg-brand-600', 'text-white', 'shadow-sm', 'font-bold');
      navCatalogBtn?.classList.remove('text-brand-100', 'hover:bg-brand-700/50', 'font-medium');
    } else if (viewName === 'orders') {
      ordersSection?.classList.remove('hidden');
      navOrdersBtn?.classList.add('bg-brand-600', 'text-white', 'shadow-sm', 'font-bold');
      navOrdersBtn?.classList.remove('text-brand-100', 'hover:bg-brand-700/50', 'font-medium');
      this.renderOrdersUI();
    } else if (viewName === 'admin') {
      adminSection?.classList.remove('hidden');
      navAdminBtn?.classList.add('bg-brand-600', 'text-white', 'shadow-sm', 'font-bold');
      navAdminBtn?.classList.remove('text-brand-100', 'hover:bg-brand-700/50', 'font-medium');
      this.renderAdminUI();
    }

    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  // Render Header Details
  renderHeader() {
    const storeNameEl = document.getElementById('header-store-name');
    const storeLocationEl = document.getElementById('header-store-location');
    const storeHoursEl = document.getElementById('header-store-hours');
    const waDisplayEl = document.getElementById('header-wa-display');

    if (storeNameEl) storeNameEl.textContent = this.settings.storeName;
    if (storeLocationEl) storeLocationEl.textContent = `${this.settings.marketName}, Palengaan`;
    if (storeHoursEl) storeHoursEl.textContent = `Buka Subuh: ${this.settings.openHours}`;
    if (waDisplayEl) waDisplayEl.textContent = `WA Lapak: +${this.settings.whatsappNumber} (${this.settings.ownerName})`;
  }

  checkOperatingStatus() {
    const statusBadge = document.getElementById('store-status-badge');
    if (!statusBadge) return;
    if (this.settings.storeStatus === 'open') {
      statusBadge.className = 'hidden sm:inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-emerald-100 text-emerald-800 border border-emerald-300 shrink-0';
      statusBadge.innerHTML = `<span class="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse"></span> Lapak Buka`;
    } else {
      statusBadge.className = 'hidden sm:inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-rose-100 text-rose-800 border border-rose-300 shrink-0';
      statusBadge.innerHTML = `<span class="w-1.5 h-1.5 rounded-full bg-rose-500"></span> Lapak Tutup`;
    }
  }

  // ==========================================
  // AUTHENTICATION & PROFILE SYSTEM
  // ==========================================
  handleAuthButtonClick() {
    if (this.currentUser) {
      if (this.currentUser.role === 'customer') {
        this.openCustomerOrdersModal();
      } else {
        this.switchView('admin');
      }
    } else {
      this.openAuthModal('customer');
    }
  }

  openAuthModal(defaultTab = 'customer') {
    const modal = document.getElementById('auth-modal');
    this.switchAuthTab(defaultTab);
    modal?.classList.remove('hidden');
    document.body.classList.add('overflow-hidden');
  }

  closeAuthModal() {
    const modal = document.getElementById('auth-modal');
    modal?.classList.add('hidden');
    document.body.classList.remove('overflow-hidden');
  }

  switchAuthTab(tabName) {
    const tabCust = document.getElementById('tab-auth-customer');
    const tabOwner = document.getElementById('tab-auth-owner');
    const formCust = document.getElementById('form-auth-customer');
    const formOwner = document.getElementById('form-auth-owner');

    if (tabName === 'customer') {
      tabCust?.classList.add('bg-white', 'text-emerald-700', 'shadow-sm');
      tabCust?.classList.remove('text-slate-600');
      tabOwner?.classList.remove('bg-white', 'text-emerald-700', 'shadow-sm');
      tabOwner?.classList.add('text-slate-600');
      formCust?.classList.remove('hidden');
      formOwner?.classList.add('hidden');
      document.getElementById('auth-cust-name')?.focus();
    } else {
      tabOwner?.classList.add('bg-white', 'text-slate-900', 'shadow-sm');
      tabOwner?.classList.remove('text-slate-600');
      tabCust?.classList.remove('bg-white', 'text-emerald-700', 'shadow-sm');
      tabCust?.classList.add('text-slate-600');
      formOwner?.classList.remove('hidden');
      formCust?.classList.add('hidden');
      document.getElementById('auth-owner-pin')?.focus();
    }
  }

  handleCustomerLoginSubmit() {
    const name = document.getElementById('auth-cust-name')?.value.trim();
    const phone = document.getElementById('auth-cust-phone')?.value.trim();
    const clientType = document.querySelector('input[name="authCustType"]:checked')?.value || 'eceran';
    const address = document.getElementById('auth-cust-address')?.value.trim() || '';

    if (!name || !phone) {
      this.showToast('Harap lengkapi Nama dan Nomor WhatsApp!', 'warning');
      return;
    }

    this.currentUser = {
      role: 'customer',
      name,
      phone,
      clientType,
      address,
      loginTime: new Date().toISOString()
    };

    this.clientType = clientType;
    this.saveAuthState();
    this.renderAuthUI();
    this.renderCatalog();
    this.renderCartUI();
    this.closeAuthModal();
    this.showToast(`Selamat datang, ${name}! Profil pelanggan aktif.`, 'success');
  }

  handleOwnerLoginSubmit() {
    const pin = document.getElementById('auth-owner-pin')?.value.trim();
    const expectedPin = this.settings.adminPin || 'BINTANG18';

    if (pin === expectedPin || (expectedPin === 'BINTANG18' && pin && pin.toUpperCase() === 'BINTANG18')) {
      this.currentUser = {
        role: 'owner',
        name: this.settings.ownerName || 'Bintang Sayur',
        loginTime: new Date().toISOString()
      };
      this.saveAuthState();
      this.renderAuthUI();
      this.closeAuthModal();
      this.showToast('Login Berhasil! Selamat bertugas, Pemilik Bintang Sayur.', 'success');
      this.switchView('admin');
    } else {
      this.showToast('Sandi / PIN Pemilik salah! Silakan periksa kembali.', 'warning');
      const input = document.getElementById('auth-owner-pin');
      if (input) {
        input.value = '';
        input.focus();
      }
    }
  }

  logout() {
    const prevRole = this.currentUser?.role;
    this.currentUser = null;
    this.saveAuthState();
    this.renderAuthUI();
    if (prevRole === 'owner' && (this.currentView === 'admin' || this.currentView === 'orders')) {
      this.switchView('catalog');
    }
    this.showToast('Anda telah keluar dari akun.', 'info');
  }

  renderAuthUI() {
    const desktopContainer = document.getElementById('desktop-auth-container');
    const mobileBtn = document.getElementById('mobile-auth-btn');
    const mobileIcon = document.getElementById('mobile-auth-icon');
    const mobileLabel = document.getElementById('mobile-auth-label');

    const statusStrip = document.getElementById('user-status-strip');
    const statusAvatar = document.getElementById('user-status-avatar');
    const statusName = document.getElementById('user-status-name');
    const statusRoleBadge = document.getElementById('user-status-role-badge');
    const statusDesc = document.getElementById('user-status-desc');
    const viewMyOrdersBtn = document.getElementById('btn-view-my-orders');

    // Auto-fill checkout fields if customer
    if (this.currentUser?.role === 'customer') {
      const checkoutName = document.getElementById('checkout-name');
      const checkoutPhone = document.getElementById('checkout-phone');
      if (checkoutName) checkoutName.value = this.currentUser.name;
      if (checkoutPhone) checkoutPhone.value = this.currentUser.phone;
      const clientTypeRadio = document.querySelector(`input[name="checkoutClientType"][value="${this.currentUser.clientType}"]`);
      if (clientTypeRadio) clientTypeRadio.checked = true;

      // Update segment radio toggle in View 1
      const segRadio = document.querySelector(`input[name="clientTypeToggle"][value="${this.currentUser.clientType}"]`);
      if (segRadio) segRadio.checked = true;
    }

    if (!this.currentUser) {
      // Guest state
      if (desktopContainer) {
        desktopContainer.innerHTML = `
          <button 
            id="desktop-login-btn"
            type="button" 
            onclick="if(window.bintangSayurApp) window.bintangSayurApp.openAuthModal('customer')" 
            class="px-3 py-1.5 rounded-lg bg-emerald-800 hover:bg-emerald-900 text-white text-xs font-semibold flex items-center gap-1.5 border border-emerald-600 touch-target shadow-sm"
          >
            <span>🔑</span>
            <span>Masuk / Login</span>
          </button>
        `;
      }
      if (mobileIcon) mobileIcon.textContent = '🔑';
      if (mobileLabel) mobileLabel.textContent = 'Masuk';
      statusStrip?.classList.add('hidden');
      return;
    }

    if (this.currentUser.role === 'customer') {
      // Customer Logged In
      const countCustOrders = this.orders.filter(o => o.customerPhone === this.currentUser.phone).length;

      if (desktopContainer) {
        desktopContainer.innerHTML = `
          <div class="flex items-center gap-1 bg-emerald-800/90 py-1 px-2.5 rounded-xl border border-emerald-600 text-xs text-white">
            <span class="font-bold truncate max-w-[120px]">👤 ${this.currentUser.name}</span>
            <button 
              type="button" 
              onclick="window.bintangSayurApp.openCustomerOrdersModal()" 
              class="px-2 py-0.5 rounded bg-emerald-700 hover:bg-emerald-600 text-[11px] font-medium transition-colors"
              title="Lihat Riwayat Pesanan Saya"
            >
              Pesanan (${countCustOrders})
            </button>
            <button 
              type="button" 
              onclick="window.bintangSayurApp.logout()" 
              class="text-emerald-200 hover:text-white p-1 text-[11px]"
              title="Keluar"
            >
              ✕
            </button>
          </div>
        `;
      }
      if (mobileIcon) mobileIcon.textContent = '👤';
      if (mobileLabel) {
        const shortName = this.currentUser.name.split(' ')[0] || 'User';
        mobileLabel.textContent = shortName.length > 8 ? shortName.substring(0, 7) + '..' : shortName;
      }

      // Status Strip
      if (statusStrip) {
        statusStrip.classList.remove('hidden');
        if (statusAvatar) statusAvatar.textContent = '👤';
        if (statusName) statusName.textContent = this.currentUser.name;
        if (statusRoleBadge) {
          statusRoleBadge.className = 'bg-emerald-200 text-emerald-900 text-[10px] font-bold px-2 py-0.5 rounded-full';
          statusRoleBadge.textContent = this.getClientTypeLabel(this.currentUser.clientType);
        }
        if (statusDesc) statusDesc.textContent = `WA: ${this.currentUser.phone} | Form pemesanan otomatis terisi`;
        if (viewMyOrdersBtn) {
          viewMyOrdersBtn.classList.remove('hidden');
          viewMyOrdersBtn.innerHTML = `<span>📋 Riwayat Belanja (${countCustOrders})</span>`;
        }
      }
    } else if (this.currentUser.role === 'owner') {
      // Owner Logged In
      if (desktopContainer) {
        desktopContainer.innerHTML = `
          <div class="flex items-center gap-1.5 bg-amber-500 text-slate-900 font-bold py-1 px-2.5 rounded-xl text-xs shadow-sm">
            <span>👑 Pemilik Lapak</span>
            <button 
              type="button" 
              onclick="window.bintangSayurApp.logout()" 
              class="bg-amber-600 hover:bg-amber-700 text-white rounded px-1.5 py-0.5 text-[10px]"
              title="Keluar dari sesi Owner"
            >
              Keluar
            </button>
          </div>
        `;
      }
      if (mobileIcon) mobileIcon.textContent = '👑';
      if (mobileLabel) mobileLabel.textContent = 'Owner';

      // Status Strip
      if (statusStrip) {
        statusStrip.classList.remove('hidden');
        if (statusAvatar) statusAvatar.textContent = '👑';
        if (statusName) statusName.textContent = 'Pemilik Lapak Bintang Sayur';
        if (statusRoleBadge) {
          statusRoleBadge.className = 'bg-amber-200 text-amber-900 text-[10px] font-bold px-2 py-0.5 rounded-full';
          statusRoleBadge.textContent = 'Akses Penuh Owner Aktif';
        }
        if (statusDesc) statusDesc.textContent = 'Anda dapat mengakses Antrean Pekerja Lapak dan Panel Owner';
        if (viewMyOrdersBtn) viewMyOrdersBtn.classList.add('hidden');
      }
    }
  }

  // Customer order history modal
  openCustomerOrdersModal() {
    const modal = document.getElementById('customer-orders-modal');
    this.renderCustomerOrdersUI();
    modal?.classList.remove('hidden');
  }

  closeCustomerOrdersModal() {
    const modal = document.getElementById('customer-orders-modal');
    modal?.classList.add('hidden');
  }

  renderCustomerOrdersUI() {
    const list = document.getElementById('cust-orders-list');
    const subtitle = document.getElementById('cust-orders-modal-subtitle');
    if (!list) return;

    let custOrders = [];
    if (this.currentUser?.role === 'customer' && this.currentUser.phone) {
      custOrders = this.orders.filter(o => o.customerPhone === this.currentUser.phone);
    } else {
      custOrders = this.orders;
    }

    if (subtitle) {
      subtitle.textContent = `${custOrders.length} pesanan tercatat`;
    }

    if (custOrders.length === 0) {
      list.innerHTML = `
        <div class="text-center py-12 bg-slate-50 rounded-2xl border border-dashed border-slate-200">
          <div class="text-3xl mb-2">📦</div>
          <h4 class="font-bold text-slate-700 text-sm">Belum Ada Riwayat Pesanan</h4>
          <p class="text-xs text-slate-500 mt-1">Pesanan Anda yang dikirim via WhatsApp akan muncul di sini.</p>
        </div>
      `;
      return;
    }

    list.innerHTML = custOrders.map(order => {
      let statusBadge = '';
      if (order.status === 'pending') {
        statusBadge = `<span class="bg-amber-100 text-amber-800 text-[10px] font-bold px-2 py-0.5 rounded">⏳ Menunggu Packing</span>`;
      } else if (order.status === 'packing') {
        statusBadge = `<span class="bg-blue-100 text-blue-800 text-[10px] font-bold px-2 py-0.5 rounded">📦 Sedang Ditimbang</span>`;
      } else if (order.status === 'ready') {
        statusBadge = `<span class="bg-purple-100 text-purple-800 text-[10px] font-bold px-2 py-0.5 rounded">🥕 Siap Ambil di Lapak</span>`;
      } else {
        statusBadge = `<span class="bg-emerald-100 text-emerald-800 text-[10px] font-bold px-2 py-0.5 rounded">✅ Selesai / Lunas</span>`;
      }

      return `
        <div class="bg-slate-50 border border-slate-200 rounded-2xl p-3.5 space-y-2">
          <div class="flex items-start justify-between gap-2">
            <div>
              <span class="font-mono text-xs font-bold text-slate-700">${order.id}</span>
              <span class="text-[11px] text-slate-500 block">${order.orderDate}</span>
            </div>
            ${statusBadge}
          </div>

          <div class="bg-white p-2.5 rounded-xl border border-slate-100 text-xs space-y-1">
            <div class="text-slate-700 font-semibold mb-1">Rincian Belanja:</div>
            <ul class="text-[11px] text-slate-600 space-y-0.5">
              ${order.items.map(item => `
                <li class="flex items-center justify-between">
                  <span>${item.productName} (${item.qty} ${item.unit})</span>
                  <span class="font-mono">Rp ${item.subtotal.toLocaleString('id-ID')}</span>
                </li>
              `).join('')}
            </ul>
            <div class="flex items-center justify-between font-bold text-slate-800 pt-1.5 border-t border-slate-100 text-xs">
              <span>Total:</span>
              <span class="text-emerald-700 tabular-nums">Rp ${order.totalAmount.toLocaleString('id-ID')}</span>
            </div>
          </div>

          <div class="flex items-center justify-between pt-1">
            <span class="text-[11px] text-slate-600">Jam Ambil: <strong>${order.pickupTime}</strong></span>
            <button 
              type="button" 
              onclick="window.bintangSayurApp.printThermalReceipt('${order.id}')"
              class="px-2.5 py-1 bg-white hover:bg-slate-100 text-slate-700 text-[11px] font-semibold rounded-lg border border-slate-200 shadow-sm flex items-center gap-1"
            >
              <span>🖨️ Cetak Struk</span>
            </button>
          </div>
        </div>
      `;
    }).join('');
  }

  // Render Category Filter Pills
  renderCategories() {
    const container = document.getElementById('category-pills-container');
    if (!container) return;

    container.innerHTML = this.categories.map(cat => {
      const isActive = this.selectedCategory === cat.id;
      const activeClass = isActive 
        ? 'bg-emerald-600 text-white shadow-md font-bold' 
        : 'bg-white text-slate-700 hover:bg-slate-100 border border-slate-200 shadow-sm font-semibold';
      
      return `
        <button 
          type="button" 
          data-category="${cat.id}"
          class="category-pill-btn shrink-0 whitespace-nowrap px-4 py-2 rounded-full text-xs sm:text-sm flex items-center gap-1.5 transition-all duration-200 ${activeClass}"
        >
          <span>${cat.name}</span>
        </button>
      `;
    }).join('');

    container.querySelectorAll('.category-pill-btn').forEach(btn => {
      btn.addEventListener('click', (e) => {
        const catId = e.currentTarget.getAttribute('data-category');
        this.selectedCategory = catId;
        this.renderCategories();
        this.renderCatalog();
      });
    });
  }

  // Render Vegetable Catalog Grid
  renderCatalog() {
    const grid = document.getElementById('product-grid');
    const emptyState = document.getElementById('catalog-empty-state');
    const countBadge = document.getElementById('catalog-product-count');

    if (!grid) return;

    let filtered = this.catalog.filter(prod => {
      // Category match
      const matchCategory = this.selectedCategory === 'all' || prod.categoryId === this.selectedCategory;
      // Search match
      const matchSearch = !this.searchQuery || 
        prod.name.toLowerCase().includes(this.searchQuery) ||
        (prod.origin && prod.origin.toLowerCase().includes(this.searchQuery)) ||
        (prod.description && prod.description.toLowerCase().includes(this.searchQuery));
      // Stock filter match
      const matchStock = this.stockFilter === 'all' || 
        (this.stockFilter === 'ready_only' && prod.stockStatus !== 'out');

      return matchCategory && matchSearch && matchStock;
    });

    if (countBadge) {
      countBadge.textContent = `${filtered.length} Sayuran Ditemukan`;
    }

    if (filtered.length === 0) {
      grid.innerHTML = '';
      emptyState?.classList.remove('hidden');
      return;
    }

    emptyState?.classList.add('hidden');

    grid.innerHTML = filtered.map(prod => {
      const inCartItem = this.cart.find(item => item.productId === prod.id);
      const isOutOfStock = prod.stockStatus === 'out';
      const isWholesale = this.clientType === 'sales' || this.clientType === 'mbg';
      const displayPrice = isWholesale ? prod.priceWholesale : prod.priceRetail;

      // Status badge
      let badgeHTML = '';
      if (prod.stockStatus === 'ready') {
        badgeHTML = `<span class="bg-emerald-500/90 backdrop-blur-sm text-white text-[11px] font-bold px-2.5 py-1 rounded-md shadow-sm">TERSEDIA</span>`;
      } else if (prod.stockStatus === 'low') {
        badgeHTML = `<span class="bg-amber-500/90 backdrop-blur-sm text-white text-[11px] font-bold px-2.5 py-1 rounded-md shadow-sm">SISA SEDIKIT</span>`;
      } else {
        badgeHTML = `<span class="bg-rose-500/90 backdrop-blur-sm text-white text-[11px] font-bold px-2.5 py-1 rounded-md shadow-sm">HABIS</span>`;
      }

      const fallbackImg = this.getVegetableImageByName(prod.name, prod.categoryId);
      const safeImage = (prod.image && (prod.image.startsWith('http') || prod.image.startsWith('data:') || prod.image.startsWith('assets/'))) ? prod.image : fallbackImg;
      const safeName = this.escapeHtml(prod.name);
      const safeOrigin = this.escapeHtml(prod.origin || '');
      const safeDesc = this.escapeHtml(prod.description || 'Sayuran segar harian Pasar Aengnyonok.');

      return `
        <div class="bg-white rounded-2xl border border-slate-200/90 shadow-sm hover:shadow-lg hover:border-emerald-300 bs-card-hover overflow-hidden flex flex-col justify-between group">
          <div>
            <!-- Image & Badge Container -->
            <div class="relative w-full h-44 bg-slate-100 overflow-hidden cursor-pointer" data-detail-id="${prod.id}">
              <img 
                src="${safeImage}" 
                alt="${safeName}" 
                class="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                loading="lazy"
                onerror="this.onerror=null; this.src='${fallbackImg}'"
              />
              <div class="absolute top-2.5 left-2.5">
                ${badgeHTML}
              </div>
              <button 
                type="button" 
                data-share-prod-id="${prod.id}" 
                data-share-prod-name="${safeName}"
                class="absolute top-2.5 right-2.5 w-8 h-8 rounded-full bg-white/90 backdrop-blur-sm hover:bg-white text-slate-700 hover:text-emerald-700 shadow-md flex items-center justify-center text-xs transition-transform active:scale-90"
                title="Salin Tautan Sayur untuk Dibagikan"
              >
                🔗
              </button>
              ${safeOrigin ? `
                <div class="absolute bottom-2 left-2.5 bg-black/60 backdrop-blur-sm text-white text-[10px] font-medium px-2 py-0.5 rounded">
                  📍 ${safeOrigin}
                </div>
              ` : ''}
            </div>

            <!-- Product Details -->
            <div class="p-4">
              <div class="cursor-pointer" data-detail-id="${prod.id}" title="Klik untuk lihat keterangan lengkap & isi paket">
                <h3 class="font-bold text-slate-800 text-base line-clamp-1 group-hover:text-emerald-700 transition-colors">
                  ${safeName}
                </h3>
                <p class="text-xs text-slate-500 mt-1 line-clamp-2 leading-relaxed">
                  ${safeDesc}
                </p>
                <span class="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-700 hover:text-emerald-800 mt-1">
                  <span>Lihat detail &amp; isi paket</span>
                  <span aria-hidden="true">→</span>
                </span>
              </div>

              <!-- Pricing Section -->
              <div class="mt-3 pt-3 border-t border-slate-100 flex items-baseline justify-between">
                <div>
                  <span class="text-xs text-slate-500 block">
                    ${isWholesale ? 'Harga Partai/Mitra:' : 'Harga Eceran:'}
                  </span>
                  <div class="flex items-baseline gap-1">
                    <span class="text-lg font-extrabold text-emerald-700 tabular-nums">
                      Rp ${displayPrice.toLocaleString('id-ID')}
                    </span>
                    <span class="text-xs text-slate-500 font-medium">/ ${prod.unit}</span>
                  </div>
                </div>

                ${isWholesale && prod.priceRetail > prod.priceWholesale ? `
                  <div class="text-right">
                    <span class="text-[10px] text-slate-400 line-through tabular-nums block">
                      Rp ${prod.priceRetail.toLocaleString('id-ID')}
                    </span>
                    <span class="text-[10px] font-bold text-amber-600 bg-amber-50 px-1.5 py-0.5 rounded border border-amber-200">
                      Hemat Rp ${(prod.priceRetail - prod.priceWholesale).toLocaleString('id-ID')}
                    </span>
                  </div>
                ` : ''}
              </div>
            </div>
          </div>

          <!-- Action Footer -->
          <div class="p-4 pt-0">
            ${isOutOfStock ? `
              <button disabled class="w-full py-3 px-4 rounded-xl bg-slate-100 text-slate-400 font-medium text-sm cursor-not-allowed text-center touch-target">
                Stok Habis Hari Ini
              </button>
            ` : inCartItem ? `
              <div class="flex items-center justify-between bg-emerald-50 border border-emerald-300 rounded-xl p-1.5 shadow-inner">
                <button 
                  type="button" 
                  data-decrease-id="${prod.id}"
                  class="w-10 h-10 rounded-lg bg-white border border-emerald-300 text-emerald-700 hover:bg-emerald-100 active:scale-95 flex items-center justify-center font-bold text-lg shadow-sm touch-target"
                  title="Kurangi kuantitas"
                >
                  -
                </button>
                <div class="text-center px-2">
                  <span class="font-bold text-emerald-900 text-base tabular-nums">${inCartItem.qty}</span>
                  <span class="text-[10px] text-emerald-700 block">${prod.unit}</span>
                </div>
                <button 
                  type="button" 
                  data-increase-id="${prod.id}"
                  class="w-10 h-10 rounded-lg bg-emerald-600 text-white hover:bg-emerald-700 active:scale-95 flex items-center justify-center font-bold text-lg shadow-sm touch-target"
                  title="Tambah kuantitas"
                >
                  +
                </button>
              </div>
            ` : `
              <button 
                type="button" 
                data-add-id="${prod.id}"
                class="w-full py-3 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-700 active:scale-[0.98] text-white font-semibold text-sm flex items-center justify-center gap-2 shadow-sm transition-all touch-target"
              >
                <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="8" cy="21" r="1"/><circle cx="19" cy="21" r="1"/><path d="M2.05 2.05h2l2.66 12.42a2 2 0 0 0 2 1.58h9.78a2 2 0 0 0 1.95-1.57l1.65-7.43H5.12"/></svg>
                <span>+ Keranjang</span>
              </button>
            `}
          </div>
        </div>
      `;
    }).join('');

    // Attach button listeners
    grid.querySelectorAll('[data-add-id]').forEach(btn => {
      btn.addEventListener('click', (e) => {
        const id = e.currentTarget.getAttribute('data-add-id');
        this.addToCart(id, 1);
      });
    });

    grid.querySelectorAll('[data-increase-id]').forEach(btn => {
      btn.addEventListener('click', (e) => {
        const id = e.currentTarget.getAttribute('data-increase-id');
        this.addToCart(id, 1);
      });
    });

    grid.querySelectorAll('[data-decrease-id]').forEach(btn => {
      btn.addEventListener('click', (e) => {
        const id = e.currentTarget.getAttribute('data-decrease-id');
        this.removeFromCart(id, 1);
      });
    });

    // Open product detail modal when clicking image, title, or description
    grid.querySelectorAll('[data-detail-id]').forEach(el => {
      el.addEventListener('click', () => {
        const id = el.getAttribute('data-detail-id');
        if (id) this.openProductDetailModal(id);
      });
    });

    // Share link for each vegetable (selalu gunakan public URL agar dapat dibuka orang lain)
    grid.querySelectorAll('[data-share-prod-id]').forEach(btn => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        const name = e.currentTarget.getAttribute('data-share-prod-name');
        const shareUrl = this.getPublicAppUrl(name);
        if (navigator.clipboard && navigator.clipboard.writeText) {
          navigator.clipboard.writeText(shareUrl).then(() => {
            this.showToast(`Tautan sayur ${name} berhasil disalin! Siap dibagikan ke orang lain.`, 'success');
          }).catch(() => {
            prompt('Salin tautan sayur publik berikut:', shareUrl);
          });
        } else {
          prompt('Salin tautan sayur publik berikut:', shareUrl);
        }
      });
    });
  }

  openProductDetailModal(productId) {
    const prod = this.catalog.find(p => p.id === productId);
    const modal = document.getElementById('product-detail-modal');
    if (!prod || !modal) return;

    const isWholesale = this.clientType === 'sales' || this.clientType === 'mbg';
    const displayPrice = isWholesale ? prod.priceWholesale : prod.priceRetail;
    const isOutOfStock = prod.stockStatus === 'out';
    const fallbackImg = this.getVegetableImageByName(prod.name, prod.categoryId);
    const safeImage = (prod.image && (prod.image.startsWith('http') || prod.image.startsWith('data:') || prod.image.startsWith('assets/'))) ? prod.image : fallbackImg;

    const imgEl = document.getElementById('detail-modal-image');
    const badgeEl = document.getElementById('detail-modal-badge');
    const originEl = document.getElementById('detail-modal-origin');
    const nameEl = document.getElementById('detail-modal-name');
    const priceEl = document.getElementById('detail-modal-price');
    const unitEl = document.getElementById('detail-modal-unit');
    const descEl = document.getElementById('detail-modal-desc');
    const addBtn = document.getElementById('detail-modal-add-btn');

    if (imgEl) {
      imgEl.src = safeImage;
      imgEl.alt = prod.name || '';
      imgEl.onerror = () => {
        imgEl.onerror = null;
        imgEl.src = fallbackImg;
      };
    }

    if (badgeEl) {
      if (prod.stockStatus === 'ready') {
        badgeEl.innerHTML = `<span class="bg-emerald-600/90 backdrop-blur-sm text-white text-[11px] font-bold px-2.5 py-1 rounded-md shadow-sm">READY PAGI INI</span>`;
      } else if (prod.stockStatus === 'low') {
        badgeEl.innerHTML = `<span class="bg-amber-500/90 backdrop-blur-sm text-white text-[11px] font-bold px-2.5 py-1 rounded-md shadow-sm">SISA SEDIKIT</span>`;
      } else {
        badgeEl.innerHTML = `<span class="bg-rose-500/90 backdrop-blur-sm text-white text-[11px] font-bold px-2.5 py-1 rounded-md shadow-sm">HABIS</span>`;
      }
    }

    if (originEl) {
      if (prod.origin) {
        originEl.textContent = `📍 ${prod.origin}`;
        originEl.classList.remove('hidden');
      } else {
        originEl.classList.add('hidden');
      }
    }

    if (nameEl) nameEl.textContent = prod.name || '';
    if (priceEl) priceEl.textContent = `Rp ${Number(displayPrice || 0).toLocaleString('id-ID')}`;
    if (unitEl) unitEl.textContent = `/ ${prod.unit || 'unit'}`;

    if (descEl) {
      const rawDesc = (prod.description || 'Sayuran segar harian Pasar Aengnyonok.').trim();
      const parts = rawDesc
        .split(/\r?\n|\s+-\s+|^\s*-\s*/)
        .map(s => s.trim())
        .filter(Boolean);

      if (parts.length > 1) {
        descEl.innerHTML = parts
          .map(item => `<div class="flex items-start gap-2"><span class="text-emerald-600 font-bold">•</span><span>${this.escapeHtml(item)}</span></div>`)
          .join('');
      } else {
        descEl.innerHTML = `<p class="whitespace-pre-line">${this.escapeHtml(rawDesc)}</p>`;
      }
    }

    if (addBtn) {
      addBtn.disabled = isOutOfStock;
      addBtn.textContent = isOutOfStock ? 'Stok Habis Hari Ini' : '+ Tambah ke Keranjang';
      addBtn.className = isOutOfStock
        ? 'w-full py-3 px-4 rounded-xl bg-slate-100 text-slate-400 font-medium text-sm cursor-not-allowed text-center touch-target'
        : 'w-full py-3 px-4 rounded-xl bg-brand-600 hover:bg-brand-700 active:scale-[0.99] text-white font-bold text-sm shadow-sm touch-target';
      addBtn.onclick = () => {
        if (isOutOfStock) return;
        this.addToCart(prod.id, 1);
        this.closeProductDetailModal();
        this.showToast(`${prod.name} ditambahkan ke keranjang!`, 'success');
      };
    }

    modal.classList.remove('hidden');
    document.body.classList.add('overflow-hidden');
  }

  closeProductDetailModal() {
    document.getElementById('product-detail-modal')?.classList.add('hidden');
    document.body.classList.remove('overflow-hidden');
  }

  // Cart operations
  addToCart(productId, qtyToAdd = 1) {
    const prod = this.catalog.find(p => p.id === productId);
    if (!prod || prod.stockStatus === 'out') return;

    const existingIndex = this.cart.findIndex(item => item.productId === productId);
    if (existingIndex > -1) {
      this.cart[existingIndex].qty += qtyToAdd;
    } else {
      this.cart.push({
        productId: prod.id,
        productName: prod.name,
        priceRetail: prod.priceRetail,
        priceWholesale: prod.priceWholesale,
        unit: prod.unit,
        image: prod.image,
        qty: qtyToAdd,
        itemNote: ''
      });
    }

    this.saveCart();
    this.renderCartUI();
    this.renderCatalog();
    this.triggerCartBumpAnimation();
  }

  removeFromCart(productId, qtyToRemove = 1) {
    const existingIndex = this.cart.findIndex(item => item.productId === productId);
    if (existingIndex === -1) return;

    if (this.cart[existingIndex].qty > qtyToRemove) {
      this.cart[existingIndex].qty -= qtyToRemove;
    } else {
      this.cart.splice(existingIndex, 1);
    }

    this.saveCart();
    this.renderCartUI();
    this.renderCatalog();
  }

  deleteCartItem(productId) {
    this.cart = this.cart.filter(item => item.productId !== productId);
    this.saveCart();
    this.renderCartUI();
    this.renderCatalog();
    this.showToast('Item dihapus dari keranjang', 'info');
  }

  updateItemNote(productId, note) {
    const item = this.cart.find(i => i.productId === productId);
    if (item) {
      item.itemNote = note;
      this.saveCart();
    }
  }

  triggerCartBumpAnimation() {
    const floatingBar = document.getElementById('floating-cart-bar');
    if (floatingBar) {
      floatingBar.classList.add('cart-bump');
      setTimeout(() => floatingBar.classList.remove('cart-bump'), 300);
    }
  }

  // Calculate cart totals
  calculateCartTotals() {
    const isWholesale = this.clientType === 'sales' || this.clientType === 'mbg';
    let subtotal = 0;
    let totalItems = 0;
    let totalWeightKg = 0;

    const itemsDetail = this.cart.map(item => {
      const unitPrice = isWholesale ? item.priceWholesale : item.priceRetail;
      const itemSubtotal = unitPrice * item.qty;
      subtotal += itemSubtotal;
      totalItems += item.qty;
      if (item.unit === 'kg') {
        totalWeightKg += item.qty;
      }
      return {
        ...item,
        currentUnitPrice: unitPrice,
        itemSubtotal: itemSubtotal
      };
    });

    // Special wholesale bulk bonus discount:
    // If buying > 20kg as Mitra Sales or MBG, give additional Rp 500 / kg discount
    let discountAmount = 0;
    if (isWholesale && totalWeightKg >= this.settings.wholesaleDiscountThresholdKg) {
      discountAmount = totalWeightKg * this.settings.wholesaleDiscountPerKg;
    }

    const totalAmount = Math.max(0, subtotal - discountAmount);

    return {
      subtotal,
      totalItems,
      totalWeightKg,
      discountAmount,
      totalAmount,
      itemsDetail,
      isWholesale
    };
  }

  // Render Cart Drawer & Floating Bar
  renderCartUI() {
    const { subtotal, totalItems, totalWeightKg, discountAmount, totalAmount, itemsDetail, isWholesale } = this.calculateCartTotals();

    // Floating Cart Bar (at bottom of screen)
    const floatingBar = document.getElementById('floating-cart-bar');
    const floatingBadge = document.getElementById('floating-cart-count');
    const floatingTotal = document.getElementById('floating-cart-total');

    if (floatingBar) {
      if (this.cart.length > 0 && this.currentView === 'catalog') {
        floatingBar.classList.remove('hidden');
        if (floatingBadge) floatingBadge.textContent = `${totalItems} Item`;
        if (floatingTotal) floatingTotal.textContent = `Rp ${totalAmount.toLocaleString('id-ID')}`;
      } else {
        floatingBar.classList.add('hidden');
      }
    }

    // Header badges (Mobile & Desktop)
    ['header-cart-badge', 'desktop-cart-badge'].forEach(badgeId => {
      const badgeEl = document.getElementById(badgeId);
      if (badgeEl) {
        badgeEl.textContent = totalItems;
        if (totalItems > 0) {
          badgeEl.classList.remove('hidden');
        } else {
          badgeEl.classList.add('hidden');
        }
      }
    });

    // Inside Drawer
    const drawerList = document.getElementById('cart-items-list');
    const drawerEmpty = document.getElementById('cart-drawer-empty');
    const drawerFooter = document.getElementById('cart-drawer-footer');
    const drawerSubtotal = document.getElementById('cart-summary-subtotal');
    const drawerDiscountRow = document.getElementById('cart-summary-discount-row');
    const drawerDiscount = document.getElementById('cart-summary-discount');
    const drawerGrandTotal = document.getElementById('cart-summary-grandtotal');
    const drawerItemsCount = document.getElementById('cart-items-count-label');

    if (drawerItemsCount) drawerItemsCount.textContent = `${totalItems} Sayuran Dipilih`;

    if (this.cart.length === 0) {
      if (drawerList) drawerList.innerHTML = '';
      drawerEmpty?.classList.remove('hidden');
      drawerFooter?.classList.add('hidden');
      return;
    }

    drawerEmpty?.classList.add('hidden');
    drawerFooter?.classList.remove('hidden');

    if (drawerList) {
      drawerList.innerHTML = itemsDetail.map(item => `
        <div class="bg-white border border-slate-200 rounded-xl p-3 shadow-sm hover:border-emerald-300 transition-all flex flex-col gap-2">
          <div class="flex items-start gap-3">
            <img 
              src="${item.image || this.getVegetableImageByName(item.productName)}" 
              alt="${item.productName}" 
              class="w-16 h-16 rounded-lg object-cover bg-slate-100 flex-shrink-0"
              onerror="this.onerror=null; this.src='${this.getVegetableImageByName(item.productName)}'"
            />
            <div class="flex-1 min-w-0">
              <div class="flex items-start justify-between gap-1">
                <h4 class="font-bold text-slate-800 text-sm truncate">${item.productName}</h4>
                <button 
                  type="button" 
                  data-delete-cart-id="${item.productId}"
                  class="text-slate-400 hover:text-rose-600 transition-colors p-1"
                  title="Hapus dari keranjang"
                >
                  <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 6h18"/><path d="M19 6v14c0 1-1 2-2 2H7c-1 0-2-1-2-2V6"/><path d="M8 6V4c0-1 1-2 2-2h4c1 0 2 1 2 2v2"/></svg>
                </button>
              </div>

              <div class="text-xs text-slate-500 mt-0.5">
                Rp ${item.currentUnitPrice.toLocaleString('id-ID')} / ${item.unit}
              </div>

              <div class="flex items-center justify-between mt-2 pt-2 border-t border-slate-100">
                <!-- Qty buttons -->
                <div class="flex items-center gap-2">
                  <button 
                    type="button" 
                    data-decrease-cart-id="${item.productId}"
                    class="w-8 h-8 rounded-lg bg-slate-100 hover:bg-slate-200 active:scale-95 text-slate-700 flex items-center justify-center font-bold text-base touch-target"
                  >
                    -
                  </button>
                  <span class="font-bold text-slate-800 text-sm tabular-nums w-8 text-center">${item.qty}</span>
                  <button 
                    type="button" 
                    data-increase-cart-id="${item.productId}"
                    class="w-8 h-8 rounded-lg bg-emerald-100 hover:bg-emerald-200 active:scale-95 text-emerald-800 flex items-center justify-center font-bold text-base touch-target"
                  >
                    +
                  </button>
                </div>

                <!-- Item subtotal -->
                <div class="text-right font-extrabold text-emerald-700 text-sm tabular-nums">
                  Rp ${item.itemSubtotal.toLocaleString('id-ID')}
                </div>
              </div>
            </div>
          </div>

          <!-- Item Specific Note -->
          <div class="mt-1">
            <input 
              type="text" 
              placeholder="Catatan sayur ini (misal: daun segar, jangan layu)" 
              value="${item.itemNote || ''}" 
              data-item-note-id="${item.productId}"
              class="w-full text-xs px-2.5 py-1.5 rounded-lg border border-slate-200 focus:outline-none focus:ring-1 focus:ring-emerald-500 text-slate-700 bg-slate-50/50"
            />
          </div>
        </div>
      `).join('');

      // Attach drawer listeners
      drawerList.querySelectorAll('[data-increase-cart-id]').forEach(btn => {
        btn.addEventListener('click', (e) => {
          const id = e.currentTarget.getAttribute('data-increase-cart-id');
          this.addToCart(id, 1);
        });
      });

      drawerList.querySelectorAll('[data-decrease-cart-id]').forEach(btn => {
        btn.addEventListener('click', (e) => {
          const id = e.currentTarget.getAttribute('data-decrease-cart-id');
          this.removeFromCart(id, 1);
        });
      });

      drawerList.querySelectorAll('[data-delete-cart-id]').forEach(btn => {
        btn.addEventListener('click', (e) => {
          const id = e.currentTarget.getAttribute('data-delete-cart-id');
          this.deleteCartItem(id);
        });
      });

      drawerList.querySelectorAll('[data-item-note-id]').forEach(input => {
        input.addEventListener('change', (e) => {
          const id = e.currentTarget.getAttribute('data-item-note-id');
          this.updateItemNote(id, e.target.value.trim());
        });
      });
    }

    if (drawerSubtotal) drawerSubtotal.textContent = `Rp ${subtotal.toLocaleString('id-ID')}`;
    
    if (drawerDiscountRow && drawerDiscount) {
      if (discountAmount > 0) {
        drawerDiscountRow.classList.remove('hidden');
        drawerDiscount.textContent = `-Rp ${discountAmount.toLocaleString('id-ID')} (Potongan >${this.settings.wholesaleDiscountThresholdKg}kg)`;
      } else {
        drawerDiscountRow.classList.add('hidden');
      }
    }

    if (drawerGrandTotal) drawerGrandTotal.textContent = `Rp ${totalAmount.toLocaleString('id-ID')}`;
  }

  openCartDrawer() {
    const drawer = document.getElementById('cart-drawer');
    const backdrop = document.getElementById('cart-backdrop');
    
    // Sync selected client type into checkout drawer
    const activeTypeRadio = document.querySelector(`input[name="checkoutClientType"][value="${this.clientType}"]`);
    if (activeTypeRadio) activeTypeRadio.checked = true;

    // Auto-fill checkout fields if customer is logged in
    if (this.currentUser?.role === 'customer') {
      const nameInput = document.getElementById('checkout-name');
      const phoneInput = document.getElementById('checkout-phone');
      if (nameInput && !nameInput.value) nameInput.value = this.currentUser.name;
      if (phoneInput && !phoneInput.value) phoneInput.value = this.currentUser.phone;
    }

    drawer?.classList.remove('translate-x-full');
    backdrop?.classList.remove('hidden');
    document.body.classList.add('overflow-hidden');
  }

  closeCartDrawer() {
    const drawer = document.getElementById('cart-drawer');
    const backdrop = document.getElementById('cart-backdrop');
    drawer?.classList.add('translate-x-full');
    backdrop?.classList.add('hidden');
    document.body.classList.remove('overflow-hidden');
  }

  // Handle Checkout & WhatsApp Generation
  handleCheckoutSubmit() {
    if (this.cart.length === 0) {
      this.showToast('Keranjang masih kosong, pilih sayuran terlebih dahulu!', 'warning');
      return;
    }

    const customerName = document.getElementById('checkout-name')?.value.trim();
    const customerPhone = document.getElementById('checkout-phone')?.value.trim();
    const clientType = document.querySelector('input[name="checkoutClientType"]:checked')?.value || this.clientType;
    const pickupTime = document.getElementById('checkout-pickup-time')?.value;
    const orderNotes = document.getElementById('checkout-notes')?.value.trim();

    if (!customerName) {
      this.showToast('Silakan isi Nama Pemesan!', 'warning');
      document.getElementById('checkout-name')?.focus();
      return;
    }

    if (!customerPhone) {
      this.showToast('Silakan isi Nomor WhatsApp!', 'warning');
      document.getElementById('checkout-phone')?.focus();
      return;
    }

    const totals = this.calculateCartTotals();
    const orderId = `BS-${new Date().toISOString().slice(0,10).replace(/-/g,'')}-${String(this.orders.length + 1).padStart(3, '0')}`;
    const orderDate = new Date().toLocaleDateString('id-ID', { 
      day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' 
    }) + ' WIB';

    const orderData = {
      id: orderId,
      customerName,
      customerPhone,
      clientType,
      clientTypeLabel: this.getClientTypeLabel(clientType),
      pickupTime: pickupTime || '06:00 WIB',
      orderDate,
      notes: orderNotes,
      items: totals.itemsDetail.map(i => ({
        productId: i.productId,
        productName: i.productName,
        price: i.currentUnitPrice,
        qty: i.qty,
        unit: i.unit,
        subtotal: i.itemSubtotal,
        itemNote: i.itemNote
      })),
      discountAmount: totals.discountAmount,
      totalAmount: totals.totalAmount,
      status: 'pending', // 'pending' -> 'packing' -> 'ready' -> 'completed'
      paymentStatus: 'Belum Lunas (Bayar di Lapak)'
    };

    // Save to Orders list
    this.orders.unshift(orderData);
    this.saveOrders();
    this.pushOrderToFirebase(orderData);

    // Auto-remember customer profile if guest checked out
    if (!this.currentUser && customerName && customerPhone) {
      this.currentUser = {
        role: 'customer',
        name: customerName,
        phone: customerPhone,
        clientType: clientType,
        loginTime: new Date().toISOString()
      };
      this.saveAuthState();
      this.renderAuthUI();
    }

    // Prepare WhatsApp Message
    const { rawMessage, encodedUrl } = this.buildWhatsAppPayload(orderData);
    this.currentPendingOrder = orderData;
    this.currentWaUrl = encodedUrl;
    this.currentWaText = rawMessage;

    // Show Dispatcher Modal
    this.showWhatsAppModal(rawMessage, encodedUrl, orderData);

    // Empty cart and close drawer
    this.cart = [];
    this.saveCart();
    this.renderCartUI();
    this.renderCatalog();
    this.closeCartDrawer();
  }

  // Format WhatsApp message
  buildWhatsAppPayload(order) {
    const line = "━━━━━━━━━━━━━━━━━━━━";
    const itemsFormatted = order.items.map((item, idx) => {
      const noteStr = item.itemNote ? `\n   ↳ _Catatan: ${item.itemNote}_` : '';
      return `${idx + 1}. *${item.productName}*\n   ${item.qty} ${item.unit} × Rp ${item.price.toLocaleString('id-ID')} = *Rp ${item.subtotal.toLocaleString('id-ID')}*${noteStr}`;
    }).join('\n\n');

    const discountStr = order.discountAmount > 0 
      ? `\n🎉 *Potongan Kemitraan:* -Rp ${order.discountAmount.toLocaleString('id-ID')}` 
      : '';

    const rawMessage = `*PESANAN BARU - BINTANG SAYUR DIGITAL* 🥕🥬
${line}
🆔 *No. Pesanan:* \`${order.id}\`
📅 *Waktu Pesan:* ${order.orderDate}
⏰ *Jam Ambil:* *${order.pickupTime}*
👤 *Nama Pemesan:* *${order.customerName}*
📱 *No. WhatsApp:* ${order.customerPhone}
🏷️ *Tipe Klien:* ${order.clientTypeLabel}
${line}
📦 *DAFTAR SAYURAN:*

${itemsFormatted}
${line}${discountStr}
💰 *TOTAL BELANJA: Rp ${order.totalAmount.toLocaleString('id-ID')}*
${line}
📝 *Catatan Tambahan:*
_${order.notes || 'Tidak ada catatan tambahan'}_

Mohon lapak Bintang Sayur (Pasar Aengnyonok) menyiapkan dan menimbang pesanan sebelum jam *${order.pickupTime}*. Terima kasih! 🙏`;

    const encodedUrl = `https://wa.me/${this.settings.whatsappNumber}?text=${encodeURIComponent(rawMessage)}`;
    return { rawMessage, encodedUrl };
  }

  showWhatsAppModal(messageText, waUrl, order) {
    const modal = document.getElementById('whatsapp-dispatcher-modal');
    const previewEl = document.getElementById('wa-message-preview');
    const orderIdEl = document.getElementById('wa-modal-order-id');

    if (orderIdEl) orderIdEl.textContent = order.id;
    if (previewEl) previewEl.textContent = messageText;
    modal?.classList.remove('hidden');
  }

  closeWhatsAppModal() {
    const modal = document.getElementById('whatsapp-dispatcher-modal');
    modal?.classList.add('hidden');
  }

  executeWhatsAppRedirect() {
    if (this.currentWaUrl) {
      window.open(this.currentWaUrl, '_blank');
      this.showToast('Membuka WhatsApp...', 'success');
      this.closeWhatsAppModal();
      this.switchView('orders');
    }
  }

  copyWhatsAppText() {
    if (this.currentWaText) {
      navigator.clipboard.writeText(this.currentWaText).then(() => {
        this.showToast('Teks pesanan berhasil disalin ke clipboard!', 'success');
      }).catch(() => {
        this.showToast('Gagal menyalin otomatis, silakan blok teks di layar.', 'warning');
      });
    }
  }

  // QR Modal
  openQRModal() {
    const modal = document.getElementById('qr-banner-modal');
    modal?.classList.remove('hidden');
  }

  closeQRModal() {
    const modal = document.getElementById('qr-banner-modal');
    modal?.classList.add('hidden');
  }

  printBanner() {
    const bannerContainer = document.getElementById('printable-banner-container');
    const publicUrl = this.getPublicAppUrl();
    const qrApiUrl = `https://api.qrserver.com/v1/create-qr-code/?size=260x260&data=${encodeURIComponent(publicUrl)}`;

    if (bannerContainer) {
      bannerContainer.innerHTML = `
        <div style="max-width: 680px; margin: 0 auto; border: 3px solid #15803d; border-radius: 24px; padding: 28px; text-align: center; font-family: 'Plus Jakarta Sans', sans-serif;">
          <img src="assets/logo_bintang_sayur.jpg" alt="Logo Bintang Sayur" style="width: 76px; height: 76px; object-fit: contain; margin: 0 auto 10px; border-radius: 14px; border: 1px solid #dcfce7; padding: 4px;" />
          <h1 style="font-size: 26px; font-weight: 800; color: #15803d; margin: 0;">${this.escapeHtml(this.settings.storeName)}</h1>
          <p style="font-size: 14px; color: #475569; margin: 4px 0 6px;">${this.escapeHtml(this.settings.marketName)} • ${this.escapeHtml(this.settings.villageName)}</p>
          <p style="font-size: 13px; font-weight: 700; color: #0f172a; margin: 0 0 20px;">Buka Subuh: ${this.escapeHtml(this.settings.openHours)} | WA: +${this.escapeHtml(this.settings.whatsappNumber)}</p>

          <div style="display: flex; justify-content: center; gap: 24px; flex-wrap: wrap; margin-bottom: 20px;">
            <div style="border: 2px solid #bbf7d0; border-radius: 16px; padding: 16px; width: 250px; background: #f0fdf4;">
              <div style="font-weight: 800; font-size: 13px; color: #166534; margin-bottom: 8px;">1. SCAN KATALOG SAYUR</div>
              <img src="${qrApiUrl}" alt="QR Web Katalog" style="width: 180px; height: 180px; margin: 0 auto; display: block; background: #fff; padding: 6px; border-radius: 10px;" />
              <div style="font-size: 10px; color: #15803d; margin-top: 8px; word-break: break-all;">${publicUrl}</div>
            </div>
            <div style="border: 2px solid #e2e8f0; border-radius: 16px; padding: 16px; width: 250px; background: #f8fafc;">
              <div style="font-weight: 800; font-size: 13px; color: #1e293b; margin-bottom: 8px;">2. SCAN WHATSAPP LAPAK</div>
              <img src="assets/wa_qr_bintang_sayur.png" alt="QR WhatsApp" style="width: 180px; height: 180px; object-fit: contain; margin: 0 auto; display: block; background: #fff; padding: 6px; border-radius: 10px;" />
              <div style="font-size: 11px; color: #475569; margin-top: 8px;">Pemilik: ${this.escapeHtml(this.settings.ownerName)}</div>
            </div>
          </div>

          <div style="background: #15803d; color: #fff; padding: 12px 16px; border-radius: 12px; font-weight: 700; font-size: 14px;">
            Belanja Sayuran Segar Tanpa Antre • Pesan dari HP, Ambil Cepat di Lapak!
          </div>
        </div>
      `;
    }

    document.body.classList.add('printing-banner');
    const cleanup = () => document.body.classList.remove('printing-banner');
    window.addEventListener('afterprint', cleanup, { once: true });
    window.print();
    setTimeout(cleanup, 1500);
  }

  // ==========================================
  // ORDER PIPELINE & WORKER LAPAK MANAGEMENT
  // ==========================================
  renderOrdersUI() {
    const pendingList = document.getElementById('orders-column-pending');
    const packingList = document.getElementById('orders-column-packing');
    const readyList = document.getElementById('orders-column-ready');
    const completedList = document.getElementById('orders-column-completed');

    const countPending = document.getElementById('count-pending');
    const countPacking = document.getElementById('count-packing');
    const countReady = document.getElementById('count-ready');
    const countCompleted = document.getElementById('count-completed');

    if (!pendingList) return;

    // Filter by columns
    const pOrders = this.orders.filter(o => o.status === 'pending');
    const kOrders = this.orders.filter(o => o.status === 'packing');
    const rOrders = this.orders.filter(o => o.status === 'ready');
    const cOrders = this.orders.filter(o => o.status === 'completed');

    if (countPending) countPending.textContent = pOrders.length;
    if (countPacking) countPacking.textContent = kOrders.length;
    if (countReady) countReady.textContent = rOrders.length;
    if (countCompleted) countCompleted.textContent = cOrders.length;

    pendingList.innerHTML = this.renderOrderCards(pOrders);
    packingList.innerHTML = this.renderOrderCards(kOrders);
    readyList.innerHTML = this.renderOrderCards(rOrders);
    completedList.innerHTML = this.renderOrderCards(cOrders);

    this.bindOrderCardEvents();
  }

  renderOrderCards(ordersArray) {
    if (ordersArray.length === 0) {
      return `<div class="p-6 text-center text-xs text-slate-400 bg-slate-50/70 rounded-xl border border-dashed border-slate-200">Tidak ada pesanan pada kolom ini</div>`;
    }

    return ordersArray.map(order => {
      let statusBadge = '';
      let nextActionBtn = '';

      if (order.status === 'pending') {
        statusBadge = `<span class="bg-amber-100 text-amber-800 text-[10px] font-bold px-2 py-0.5 rounded">Menunggu Packing</span>`;
        nextActionBtn = `
          <button 
            type="button" 
            data-order-action="packing" 
            data-order-id="${order.id}" 
            class="w-full py-2 px-3 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-semibold text-xs flex items-center justify-center gap-1.5 touch-target"
          >
            📦 Mulai Timbang & Kemas
          </button>
        `;
      } else if (order.status === 'packing') {
        statusBadge = `<span class="bg-blue-100 text-blue-800 text-[10px] font-bold px-2 py-0.5 rounded">Sedang Dikemas</span>`;
        nextActionBtn = `
          <button 
            type="button" 
            data-order-action="ready" 
            data-order-id="${order.id}" 
            class="w-full py-2 px-3 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white font-semibold text-xs flex items-center justify-center gap-1.5 touch-target"
          >
            ✅ Tandai Siap Ambil di Lapak
          </button>
        `;
      } else if (order.status === 'ready') {
        statusBadge = `<span class="bg-purple-100 text-purple-800 text-[10px] font-bold px-2 py-0.5 rounded">Siap Ambil di Fast Lane</span>`;
        nextActionBtn = `
          <button 
            type="button" 
            data-order-action="completed" 
            data-order-id="${order.id}" 
            class="w-full py-2 px-3 rounded-lg bg-slate-800 hover:bg-black text-white font-semibold text-xs flex items-center justify-center gap-1.5 touch-target"
          >
            🤝 Pembeli Ambil & Selesai
          </button>
        `;
      } else {
        statusBadge = `<span class="bg-slate-200 text-slate-700 text-[10px] font-bold px-2 py-0.5 rounded">Selesai / Lunas</span>`;
        nextActionBtn = `
          <div class="text-center text-[11px] font-medium text-emerald-700 bg-emerald-50 py-1 rounded border border-emerald-200">
            ✓ Transaksi Sukses
          </div>
        `;
      }

      return `
        <div class="bg-white border border-slate-200 rounded-xl p-3.5 shadow-sm hover:shadow-md transition-all flex flex-col gap-3">
          <div class="flex items-start justify-between gap-2">
            <div>
              <span class="text-[10px] font-mono text-slate-500 font-bold block">${order.id}</span>
              <h4 class="font-bold text-slate-800 text-sm mt-0.5">${order.customerName}</h4>
              <span class="text-xs text-slate-500">📱 ${order.customerPhone}</span>
            </div>
            ${statusBadge}
          </div>

          <div class="bg-slate-50 rounded-lg p-2.5 text-xs border border-slate-100">
            <div class="flex items-center justify-between text-slate-600 mb-1">
              <span>⏰ Jam Siap:</span>
              <span class="font-bold text-slate-800">${order.pickupTime}</span>
            </div>
            <div class="flex items-center justify-between text-slate-600 mb-1">
              <span>🏷️ Kategori Klien:</span>
              <span class="font-semibold text-emerald-700">${order.clientTypeLabel || order.clientType}</span>
            </div>
            <div class="flex items-center justify-between text-slate-700 font-bold pt-1 border-t border-slate-200/80">
              <span>Total Tagihan:</span>
              <span class="text-emerald-700 tabular-nums">Rp ${order.totalAmount.toLocaleString('id-ID')}</span>
            </div>
          </div>

          <!-- Items Accordion / Summary -->
          <div class="text-xs text-slate-600">
            <div class="font-semibold text-slate-700 mb-1">Daftar Sayuran (${order.items.length} item):</div>
            <ul class="space-y-1 max-h-32 overflow-y-auto pr-1">
              ${order.items.map((item, idx) => `
                <li class="flex items-center justify-between text-[11px] py-0.5 border-b border-slate-100 last:border-0">
                  <label class="flex items-center gap-1.5 cursor-pointer ${item.checked ? 'line-through text-slate-400' : ''}">
                    <input type="checkbox" data-order-check-id="${order.id}" data-item-idx="${idx}" ${item.checked ? 'checked' : ''} class="rounded text-emerald-600 focus:ring-0 cursor-pointer" />
                    <span>${this.escapeHtml(item.productName)}</span>
                  </label>
                  <span class="font-mono text-slate-700 font-semibold">${item.qty} ${item.unit}</span>
                </li>
              `).join('')}
            </ul>
          </div>

          ${order.notes ? `
            <div class="text-[11px] bg-amber-50 text-amber-800 p-2 rounded border border-amber-200">
              <strong>Catatan:</strong> ${order.notes}
            </div>
          ` : ''}

          <!-- Action buttons -->
          <div class="space-y-2 pt-1 border-t border-slate-100">
            ${nextActionBtn}
            
            <div class="flex items-center gap-2">
              <button 
                type="button" 
                data-print-receipt-id="${order.id}" 
                class="flex-1 py-1.5 px-2 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold flex items-center justify-center gap-1 touch-target"
                title="Cetak Struk Kasir Thermal"
              >
                <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="6 9 6 2 18 2 18 9"/><path d="M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2"/><rect x="6" y="14" width="12" height="8"/></svg>
                <span>Cetak Bon Thermal</span>
              </button>

              <button 
                type="button" 
                data-delete-order-id="${order.id}" 
                class="py-1.5 px-2 rounded-lg text-slate-400 hover:text-rose-600 text-xs font-semibold hover:bg-rose-50 transition-colors"
                title="Hapus Pesanan"
              >
                Hapus
              </button>
            </div>
          </div>
        </div>
      `;
    }).join('');
  }

  bindOrderCardEvents() {
    // Packing checklist persistence
    document.querySelectorAll('[data-order-check-id]').forEach(chk => {
      chk.addEventListener('change', (e) => {
        const orderId = e.currentTarget.getAttribute('data-order-check-id');
        const idx = Number(e.currentTarget.getAttribute('data-item-idx'));
        const order = this.orders.find(o => o.id === orderId);
        if (order && order.items && order.items[idx]) {
          order.items[idx].checked = e.currentTarget.checked;
          this.saveOrders();
          this.renderOrdersUI();
        }
      });
    });

    // Action status transitions
    document.querySelectorAll('[data-order-action]').forEach(btn => {
      btn.addEventListener('click', (e) => {
        const orderId = e.currentTarget.getAttribute('data-order-id');
        const nextStatus = e.currentTarget.getAttribute('data-order-action');
        this.updateOrderStatus(orderId, nextStatus);
      });
    });

    // Thermal Receipt Print
    document.querySelectorAll('[data-print-receipt-id]').forEach(btn => {
      btn.addEventListener('click', (e) => {
        const orderId = e.currentTarget.getAttribute('data-print-receipt-id');
        this.printThermalReceipt(orderId);
      });
    });

    // Delete order
    document.querySelectorAll('[data-delete-order-id]').forEach(btn => {
      btn.addEventListener('click', (e) => {
        const orderId = e.currentTarget.getAttribute('data-delete-order-id');
        if (confirm(`Hapus data pesanan ${orderId}?`)) {
          this.orders = this.orders.filter(o => o.id !== orderId);
          this.saveOrders();
          this.renderOrdersUI();
          this.showToast('Pesanan berhasil dihapus', 'info');
        }
      });
    });
  }

  updateOrderStatus(orderId, newStatus) {
    const order = this.orders.find(o => o.id === orderId);
    if (!order) return;

    order.status = newStatus;
    if (newStatus === 'completed') {
      order.paymentStatus = 'Lunas (Kasir Lapak)';
    }

    this.saveOrders();
    this.pushOrderToFirebase(order);
    this.renderOrdersUI();
    this.showToast(`Status pesanan ${orderId} diubah menjadi: ${newStatus.toUpperCase()}`, 'success');
  }

  // Print POS Thermal Receipt (58mm/80mm)
  printThermalReceipt(orderId) {
    const order = this.orders.find(o => o.id === orderId);
    if (!order) return;

    const receiptContainer = document.getElementById('thermal-receipt-container');
    if (!receiptContainer) return;

    receiptContainer.innerHTML = `
      <div class="receipt-header" style="text-align: center;">
        <img src="assets/logo_bintang_sayur.jpg" style="max-width: 55px; height: auto; margin: 0 auto 6px; display: block; border-radius: 8px;" alt="Logo Bintang Sayur" />
        <h2>${this.settings.storeName}</h2>
        <div>${this.settings.marketName}</div>
        <div>${this.settings.villageName}</div>
        <div>WA: +${this.settings.whatsappNumber}</div>
      </div>

      <div class="receipt-meta">
        <div><strong>No:</strong> ${order.id}</div>
        <div><strong>Tgl:</strong> ${order.orderDate}</div>
        <div><strong>Plg:</strong> ${order.customerName} (${order.clientTypeLabel || order.clientType})</div>
        <div><strong>Ambil:</strong> ${order.pickupTime}</div>
      </div>

      <table class="receipt-table">
        <thead>
          <tr>
            <th>Item</th>
            <th style="text-align:center;">Qty</th>
            <th style="text-align:right;">Subtotal</th>
          </tr>
        </thead>
        <tbody>
          ${order.items.map(item => `
            <tr>
              <td>
                ${item.productName}
                ${item.itemNote ? `<br/><small>(${item.itemNote})</small>` : ''}
              </td>
              <td style="text-align:center;">${item.qty} ${item.unit}</td>
              <td style="text-align:right;">${item.subtotal.toLocaleString('id-ID')}</td>
            </tr>
          `).join('')}
        </tbody>
      </table>

      <div class="receipt-divider"></div>

      <div class="receipt-totals">
        ${order.discountAmount > 0 ? `
          <div style="display:flex; justify-content:space-between;">
            <span>Potongan:</span>
            <span>-Rp ${order.discountAmount.toLocaleString('id-ID')}</span>
          </div>
        ` : ''}
        <div style="display:flex; justify-content:space-between; font-size:12px; margin-top:2px;">
          <span>TOTAL:</span>
          <span>Rp ${order.totalAmount.toLocaleString('id-ID')}</span>
        </div>
        <div style="font-size:9px; margin-top:2px;">
          Status: ${order.paymentStatus || 'Bayar di Lapak'}
        </div>
      </div>

      <div class="receipt-footer">
        <div>*** TERIMA KASIH ***</div>
        <div>Sayur Segar Subuh Tanpa Antre</div>
        <div>Katalog: Bintang Sayur Digital</div>
      </div>
    `;

    window.print();
  }

  // ==========================================
  // ADMIN & OWNER CMS MANAGEMENT
  // ==========================================
  renderAdminUI() {
    this.renderAdminKPIs();
    this.renderAdminProductTable();
    this.populateSettingsForm();
  }

  renderAdminKPIs() {
    const totalProdEl = document.getElementById('kpi-total-products');
    const lowStockEl = document.getElementById('kpi-low-stock');
    const totalOrdersEl = document.getElementById('kpi-total-orders');
    const totalRevEl = document.getElementById('kpi-total-revenue');

    const totalProducts = this.catalog.length;
    const lowOrOut = this.catalog.filter(p => p.stockStatus === 'low' || p.stockStatus === 'out').length;
    const totalOrders = this.orders.length;
    const totalRevenue = this.orders.reduce((sum, o) => sum + (Number(o.totalAmount) || 0), 0);

    if (totalProdEl) totalProdEl.textContent = totalProducts;
    if (lowStockEl) lowStockEl.textContent = lowOrOut;
    if (totalOrdersEl) totalOrdersEl.textContent = totalOrders;
    if (totalRevEl) totalRevEl.textContent = `Rp ${totalRevenue.toLocaleString('id-ID')}`;
  }

  renderAdminProductTable() {
    const tbody = document.getElementById('admin-product-tbody');
    if (!tbody) return;

    const filteredCatalog = this.adminSearchQuery
      ? this.catalog.filter(p =>
          p.name.toLowerCase().includes(this.adminSearchQuery) ||
          p.id.toLowerCase().includes(this.adminSearchQuery) ||
          this.getCategoryName(p.categoryId).toLowerCase().includes(this.adminSearchQuery)
        )
      : this.catalog;

    if (filteredCatalog.length === 0) {
      tbody.innerHTML = `<tr><td colspan="6" class="p-6 text-center text-slate-400 text-xs">Tidak ada sayuran yang cocok dengan pencarian "${this.escapeHtml(this.adminSearchQuery)}".</td></tr>`;
      return;
    }

    tbody.innerHTML = filteredCatalog.map(prod => {
      return `
        <tr class="hover:bg-slate-50/80 transition-colors border-b border-slate-100">
          <td class="p-3">
            <div class="flex items-center gap-3">
              <img 
                src="${prod.image || this.getVegetableImageByName(prod.name, prod.categoryId)}" 
                alt="${prod.name}" 
                class="w-10 h-10 rounded-lg object-cover bg-slate-100"
                onerror="this.onerror=null; this.src='${this.getVegetableImageByName(prod.name, prod.categoryId)}'"
              />
              <div>
                <span class="font-bold text-slate-800 text-sm block">${prod.name}</span>
                <span class="text-[11px] text-slate-400 font-mono">ID: ${prod.id}</span>
              </div>
            </div>
          </td>
          <td class="p-3">
            <span class="text-xs bg-slate-100 text-slate-700 px-2 py-0.5 rounded font-medium">
              ${this.getCategoryName(prod.categoryId)}
            </span>
          </td>
          <td class="p-3">
            <!-- Inline Retail Price Editor -->
            <div class="flex items-center gap-1">
              <span class="text-xs text-slate-400">Rp</span>
              <input 
                type="number" 
                value="${prod.priceRetail}" 
                data-quick-price-retail="${prod.id}"
                class="w-24 px-2 py-1 text-xs border border-slate-200 rounded font-semibold text-slate-800 tabular-nums focus:ring-1 focus:ring-emerald-500"
              />
              <span class="text-xs text-slate-500">/${prod.unit}</span>
            </div>
          </td>
          <td class="p-3">
            <!-- Inline Wholesale Price Editor -->
            <div class="flex items-center gap-1">
              <span class="text-xs text-slate-400">Rp</span>
              <input 
                type="number" 
                value="${prod.priceWholesale}" 
                data-quick-price-wholesale="${prod.id}"
                class="w-24 px-2 py-1 text-xs border border-slate-200 rounded font-semibold text-emerald-700 tabular-nums focus:ring-1 focus:ring-emerald-500"
              />
              <span class="text-xs text-slate-500">/${prod.unit}</span>
            </div>
          </td>
          <td class="p-3">
            <!-- Stock Status Toggle -->
            <select 
              data-stock-toggle="${prod.id}" 
              class="text-xs font-semibold px-2 py-1 rounded border border-slate-200 ${
                prod.stockStatus === 'ready' ? 'text-emerald-700 bg-emerald-50 border-emerald-300' :
                prod.stockStatus === 'low' ? 'text-amber-700 bg-amber-50 border-amber-300' :
                'text-rose-700 bg-rose-50 border-rose-300'
              }"
            >
              <option value="ready" ${prod.stockStatus === 'ready' ? 'selected' : ''}>Ready</option>
              <option value="low" ${prod.stockStatus === 'low' ? 'selected' : ''}>Menipis</option>
              <option value="out" ${prod.stockStatus === 'out' ? 'selected' : ''}>Habis</option>
            </select>
          </td>
          <td class="p-3 text-right">
            <div class="flex items-center justify-end gap-1">
              <button 
                type="button" 
                data-share-product-name="${prod.name}" 
                class="p-1.5 text-slate-500 hover:text-emerald-700 hover:bg-emerald-50 rounded transition-colors text-xs"
                title="Salin Tautan Sayur untuk Dibagikan ke Pelanggan"
              >
                🔗
              </button>
              <button 
                type="button" 
                data-edit-product-id="${prod.id}" 
                class="p-1.5 text-slate-500 hover:text-emerald-700 hover:bg-emerald-50 rounded transition-colors"
                title="Edit Lengkap"
              >
                <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 20h9"/><path d="M16.5 3.5a2.121 2.121 0 0 1 3 3L7 19l-4 1 1-4L16.5 3.5z"/></svg>
              </button>
              <button 
                type="button" 
                data-delete-product-id="${prod.id}" 
                class="p-1.5 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded transition-colors"
                title="Hapus Produk"
              >
                <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 6h18"/><path d="M19 6v14c0 1-1 2-2 2H7c-1 0-2-1-2-2V6"/><path d="M8 6V4c0-1 1-2 2-2h4c1 0 2 1 2 2v2"/></svg>
              </button>
            </div>
          </td>
        </tr>
      `;
    }).join('');

    // Attach inline listeners
    const highlightSavedInput = (el) => {
      el.classList.add('ring-2', 'ring-emerald-500', 'bg-emerald-50');
      setTimeout(() => el.classList.remove('ring-2', 'ring-emerald-500', 'bg-emerald-50'), 900);
    };

    tbody.querySelectorAll('[data-quick-price-retail]').forEach(input => {
      input.addEventListener('keydown', (e) => {
        if (e.key === 'Enter') { e.preventDefault(); e.currentTarget.blur(); }
      });
      input.addEventListener('change', (e) => {
        const el = e.currentTarget;
        const id = el.getAttribute('data-quick-price-retail');
        const val = Number(el.value);
        const prod = this.catalog.find(p => p.id === id);
        if (prod && !isNaN(val) && val >= 0) {
          prod.priceRetail = val;
          this.saveCatalog(true);
          this.renderCatalog();
          highlightSavedInput(el);
          this.showToast(`Harga eceran ${prod.name} diperbarui: Rp ${val.toLocaleString('id-ID')}`, 'success');
        }
      });
    });

    tbody.querySelectorAll('[data-quick-price-wholesale]').forEach(input => {
      input.addEventListener('keydown', (e) => {
        if (e.key === 'Enter') { e.preventDefault(); e.currentTarget.blur(); }
      });
      input.addEventListener('change', (e) => {
        const el = e.currentTarget;
        const id = el.getAttribute('data-quick-price-wholesale');
        const val = Number(el.value);
        const prod = this.catalog.find(p => p.id === id);
        if (prod && !isNaN(val) && val >= 0) {
          prod.priceWholesale = val;
          this.saveCatalog(true);
          this.renderCatalog();
          highlightSavedInput(el);
          this.showToast(`Harga grosir ${prod.name} diperbarui: Rp ${val.toLocaleString('id-ID')}`, 'success');
        }
      });
    });

    tbody.querySelectorAll('[data-stock-toggle]').forEach(select => {
      select.addEventListener('change', (e) => {
        const id = e.currentTarget.getAttribute('data-stock-toggle');
        const val = e.target.value;
        const prod = this.catalog.find(p => p.id === id);
        if (prod) {
          prod.stockStatus = val;
          this.saveCatalog(true);
          this.renderCatalog();
          this.renderAdminProductTable();
          this.showToast(`Status stok ${prod.name} diubah menjadi: ${val.toUpperCase()}`, 'info');
        }
      });
    });

    tbody.querySelectorAll('[data-edit-product-id]').forEach(btn => {
      btn.addEventListener('click', (e) => {
        const id = e.currentTarget.getAttribute('data-edit-product-id');
        this.openProductModal(id);
      });
    });

    tbody.querySelectorAll('[data-share-product-name]').forEach(btn => {
      btn.addEventListener('click', (e) => {
        const name = e.currentTarget.getAttribute('data-share-product-name');
        const shareUrl = this.getPublicAppUrl(name);
        if (navigator.clipboard && navigator.clipboard.writeText) {
          navigator.clipboard.writeText(shareUrl).then(() => {
            this.showToast(`Tautan sayur ${name} berhasil disalin! Siap dibagikan ke orang lain.`, 'success');
          }).catch(() => {
            prompt('Salin tautan sayur publik berikut:', shareUrl);
          });
        } else {
          prompt('Salin tautan sayur publik berikut:', shareUrl);
        }
      });
    });

    tbody.querySelectorAll('[data-delete-product-id]').forEach(btn => {
      btn.addEventListener('click', (e) => {
        const id = e.currentTarget.getAttribute('data-delete-product-id');
        const prod = this.catalog.find(p => p.id === id);
        if (prod && confirm(`Yakin ingin menghapus ${prod.name} dari katalog?`)) {
          this.catalog = this.catalog.filter(p => p.id !== id);
          this.saveCatalog(true);
          this.renderCatalog();
          this.renderAdminProductTable();
          this.showToast('Produk sayuran telah dihapus', 'info');
        }
      });
    });
  }

  populateSettingsForm() {
    const storeNameInput = document.getElementById('setting-store-name');
    const ownerNameInput = document.getElementById('setting-owner-name');
    const waNumberInput = document.getElementById('setting-wa-number');
    const marketNameInput = document.getElementById('setting-market-name');
    const villageInput = document.getElementById('setting-village');
    const hoursInput = document.getElementById('setting-hours');
    const storeStatusSelect = document.getElementById('setting-store-status');
    const adminPinInput = document.getElementById('setting-admin-pin');
    const firebaseUrlInput = document.getElementById('setting-firebase-url');
    const sheetsUrlInput = document.getElementById('setting-sheets-url');

    if (storeNameInput) storeNameInput.value = this.settings.storeName;
    if (ownerNameInput) ownerNameInput.value = this.settings.ownerName;
    if (waNumberInput) waNumberInput.value = this.settings.whatsappNumber;
    if (marketNameInput) marketNameInput.value = this.settings.marketName;
    if (villageInput) villageInput.value = this.settings.villageName;
    if (hoursInput) hoursInput.value = this.settings.openHours;
    if (storeStatusSelect) storeStatusSelect.value = this.settings.storeStatus || 'open';
    if (adminPinInput) adminPinInput.value = '';
    if (firebaseUrlInput) firebaseUrlInput.value = this.settings.firebaseDatabaseUrl || '';
    if (sheetsUrlInput) sheetsUrlInput.value = this.settings.googleSheetsCsvUrl || '';
  }

  handleSettingsFormSubmit() {
    this.settings.storeName = document.getElementById('setting-store-name')?.value.trim() || this.settings.storeName;
    this.settings.ownerName = document.getElementById('setting-owner-name')?.value.trim() || this.settings.ownerName;
    this.settings.whatsappNumber = document.getElementById('setting-wa-number')?.value.trim() || this.settings.whatsappNumber;
    this.settings.marketName = document.getElementById('setting-market-name')?.value.trim() || this.settings.marketName;
    this.settings.villageName = document.getElementById('setting-village')?.value.trim() || this.settings.villageName;
    this.settings.openHours = document.getElementById('setting-hours')?.value.trim() || this.settings.openHours;
    this.settings.storeStatus = document.getElementById('setting-store-status')?.value || this.settings.storeStatus || 'open';
    const newPin = document.getElementById('setting-admin-pin')?.value.trim();
    if (newPin && newPin.length >= 4) {
      this.settings.adminPin = newPin;
    }
    this.settings.firebaseDatabaseUrl = (document.getElementById('setting-firebase-url')?.value.trim() || '').replace(/\/+$/, '');
    this.settings.googleSheetsCsvUrl = document.getElementById('setting-sheets-url')?.value.trim() || '';

    this.saveSettings();
    this.pushSettingsToFirebase();
    this.renderHeader();
    this.checkOperatingStatus();
    this.populateSettingsForm();
    this.showToast('Pengaturan lapak berhasil disimpan!', 'success');
  }

  // Add / Edit Product Modal
  openProductModal(productId = null) {
    const modal = document.getElementById('product-form-modal');
    const title = document.getElementById('product-modal-title');
    const form = document.getElementById('product-form');
    const preview = document.getElementById('form-image-preview');

    form?.reset();
    document.getElementById('form-product-id').value = '';

    if (productId) {
      const prod = this.catalog.find(p => p.id === productId);
      if (prod) {
        if (title) title.textContent = 'Edit Komoditas Sayur';
        document.getElementById('form-product-id').value = prod.id;
        document.getElementById('form-product-name').value = prod.name;
        document.getElementById('form-product-category').value = prod.categoryId;
        document.getElementById('form-product-price-retail').value = prod.priceRetail;
        document.getElementById('form-product-price-wholesale').value = prod.priceWholesale;
        document.getElementById('form-product-unit').value = prod.unit;
        document.getElementById('form-product-stock-status').value = prod.stockStatus;
        document.getElementById('form-product-image').value = prod.image;
        if (preview) preview.src = prod.image;
        document.getElementById('form-product-origin').value = prod.origin || '';
        document.getElementById('form-product-description').value = prod.description || '';
      }
    } else {
      if (title) title.textContent = 'Tambah Sayuran Baru';
      // Default ke gambar Daun Bawang asli yang siap pakai
      const defaultImg = 'assets/vegetables/daun_bawang.jpg';
      const imgInput = document.getElementById('form-product-image');
      if (imgInput) imgInput.value = defaultImg;
      if (preview) preview.src = defaultImg;
    }

    modal?.classList.remove('hidden');
  }

  closeProductModal() {
    const modal = document.getElementById('product-form-modal');
    modal?.classList.add('hidden');
  }

  handleProductFormSubmit() {
    const editId = document.getElementById('form-product-id')?.value;
    const name = document.getElementById('form-product-name')?.value.trim();
    const categoryId = document.getElementById('form-product-category')?.value;
    const priceRetail = Number(document.getElementById('form-product-price-retail')?.value) || 0;
    const priceWholesale = Number(document.getElementById('form-product-price-wholesale')?.value) || priceRetail;
    const unit = document.getElementById('form-product-unit')?.value.trim() || 'kg';
    const stockStatus = document.getElementById('form-product-stock-status')?.value || 'ready';
    let image = document.getElementById('form-product-image')?.value.trim();
    const origin = document.getElementById('form-product-origin')?.value.trim() || 'Pasar Aengnyonok';
    const description = document.getElementById('form-product-description')?.value.trim() || '';

    if (!name) {
      this.showToast('Nama sayuran wajib diisi!', 'warning');
      return;
    }

    // Pastikan gambar dicocokkan cerdas jika tautan kosong atau tautan tidak valid
    if (!image || (!image.startsWith('http') && !image.startsWith('data:') && !image.startsWith('assets/'))) {
      image = this.getVegetableImageByName(name, categoryId);
    }

    if (editId) {
      const prod = this.catalog.find(p => p.id === editId);
      if (prod) {
        Object.assign(prod, {
          name, categoryId, priceRetail, priceWholesale, unit, stockStatus, image, origin, description
        });
        this.showToast(`Sayuran ${name} berhasil diperbarui!`, 'success');
      }
    } else {
      const maxNum = this.catalog.reduce((max, p) => {
        const match = String(p.id || '').match(/^prod-(\d+)$/);
        return match ? Math.max(max, Number(match[1])) : max;
      }, 0);
      const newId = `prod-${String(maxNum + 1).padStart(3, '0')}`;
      this.catalog.unshift({
        id: newId,
        name, categoryId, priceRetail, priceWholesale, unit, stockStatus, image, origin, description
      });
      this.showToast(`Sayuran baru ${name} ditambahkan dengan foto asli!`, 'success');
    }

    this.saveCatalog(true);
    this.renderCatalog();
    this.renderAdminProductTable();
    this.closeProductModal();
  }

  // Smart Vegetable Image Detector by Indonesian vegetable names (Local verified assets)
  getVegetableImageByName(name = '', categoryId = '', existingImg = '') {
    // 1. Jika sudah ada foto hasil upload (Base64 data URL) atau foto kustom lokal, pertahankan 100%!
    if (existingImg && (existingImg.startsWith('data:') || existingImg.startsWith('assets/vegetables/'))) {
      return existingImg;
    }

    const n = (name || '').toLowerCase();
    
    // Daun Bawang / Bawang Prei
    if (n.includes('daun bawang') || n.includes('bawang prei') || n.includes('scallion') || n.includes('loncang') || n.includes('bawang daun')) {
      return 'assets/vegetables/daun_bawang.jpg';
    }
    // Seledri
    if (n.includes('seledri') || n.includes('celery') || n.includes('sop-sopan')) {
      return 'assets/vegetables/seledri.jpg';
    }
    // Kentang
    if (n.includes('kentang') || n.includes('potato')) {
      return 'assets/vegetables/kentang.jpg';
    }
    // Wortel
    if (n.includes('wortel') || n.includes('carrot')) {
      return 'assets/vegetables/wortel.jpg';
    }
    // Labu Siam / Manisa
    if (n.includes('labu') || n.includes('manisa') || n.includes('chayote') || n.includes('jipang')) {
      return 'assets/vegetables/labu_siam.jpg';
    }
    // Cabai Rawit Merah
    if (n.includes('rawit') || n.includes('sret') || n.includes('cengek')) {
      return 'assets/vegetables/cabai_rawit.jpg';
    }
    // Cabai Merah Besar
    if (n.includes('cabai merah') || n.includes('cabe merah') || n.includes('teropong') || n.includes('lombok besar') || n.includes('chili')) {
      return 'assets/vegetables/cabai_merah.jpg';
    }
    // Bawang Merah
    if (n.includes('bawang merah') || n.includes('shallot') || n.includes('brambang')) {
      return 'assets/vegetables/bawang_merah.jpg';
    }
    // Bawang Putih
    if (n.includes('bawang putih') || n.includes('kating') || n.includes('garlic')) {
      return 'assets/vegetables/bawang_putih.jpg';
    }
    // Tomat
    if (n.includes('tomat') || n.includes('tomato')) {
      return 'assets/vegetables/tomat.jpg';
    }
    // Terong
    if (n.includes('terong') || n.includes('eggplant') || n.includes('aubergine')) {
      return 'assets/vegetables/terong.jpg';
    }
    // Sawi Hijau / Caisim
    if (n.includes('sawi') || n.includes('caisim') || n.includes('pokcoy') || n.includes('pakcoy')) {
      return 'assets/vegetables/sawi.jpg';
    }
    // Kangkung
    if (n.includes('kangkung') || n.includes('water spinach')) {
      return 'assets/vegetables/kangkung.jpg';
    }
    // Bayam
    if (n.includes('bayam') || n.includes('spinach')) {
      return 'assets/vegetables/bayam.jpg';
    }
    // Kol / Kubis
    if (n.includes('kol') || n.includes('kubis') || n.includes('cabbage')) {
      return 'assets/vegetables/kol.jpg';
    }
    // Jahe
    if (n.includes('jahe') || n.includes('ginger')) {
      return 'assets/vegetables/jahe.jpg';
    }
    // Paket MBG / Sop
    if (n.includes('sop') || n.includes('mbg') || n.includes('paket sayur sop')) {
      return 'assets/vegetables/paket_sop.jpg';
    }
    // Paket Grosir / Sales
    if (n.includes('grosir') || n.includes('sales') || n.includes('campur') || n.includes('bundling')) {
      return 'assets/vegetables/paket_grosir.jpg';
    }

    // Default by Category
    if (categoryId === 'daun') return 'assets/vegetables/sawi.jpg';
    if (categoryId === 'bumbu') return 'assets/vegetables/cabai_rawit.jpg';
    if (categoryId === 'umbi-buah') return 'assets/vegetables/kentang.jpg';
    if (categoryId === 'paket-mbg') return 'assets/vegetables/paket_sop.jpg';

    return 'assets/vegetables/kentang.jpg';
  }

  // Backup & Import
  exportDataJSON() {
    const backupData = {
      version: '1.0',
      timestamp: new Date().toISOString(),
      settings: this.settings,
      catalog: this.catalog,
      orders: this.orders
    };

    const blob = new Blob([JSON.stringify(backupData, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `backup_bintang_sayur_${new Date().toISOString().slice(0,10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    this.showToast('Data berhasil diekspor ke file JSON', 'success');
  }

  importDataJSON(event) {
    const file = event.target.files[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (e) => {
      try {
        const parsed = JSON.parse(e.target.result);
        if (parsed.catalog && Array.isArray(parsed.catalog)) {
          this.catalog = parsed.catalog;
          this.saveCatalog();
        }
        if (parsed.settings) {
          this.settings = { ...this.settings, ...parsed.settings };
          this.saveSettings();
        }
        if (parsed.orders && Array.isArray(parsed.orders)) {
          this.orders = parsed.orders;
          this.saveOrders();
        }
        this.renderHeader();
        this.renderCatalog();
        this.renderAdminUI();
        this.renderOrdersUI();
        this.showToast('Data berhasil diimpor dari file JSON!', 'success');
      } catch (err) {
        this.showToast('Format file JSON tidak valid!', 'warning');
      }
    };
    reader.readAsText(file);
  }

  // Export live master products-data.js ready to upload to GitHub Pages
  exportProductsDataJS() {
    const newVersion = new Date().toISOString();
    const cleanProducts = this.catalog.map(p => ({
      id: p.id,
      categoryId: p.categoryId,
      name: p.name,
      priceRetail: Number(p.priceRetail) || 0,
      priceWholesale: Number(p.priceWholesale) || 0,
      unit: p.unit || 'kg',
      stockStatus: p.stockStatus || 'ready',
      stockQty: p.stockQty !== undefined ? Number(p.stockQty) : 50,
      image: p.image || this.getVegetableImageByName(p.name, p.categoryId),
      description: p.description || '',
      origin: p.origin || 'Pasar Aengnyonok',
      wholesaleMinQty: p.wholesaleMinQty !== undefined ? Number(p.wholesaleMinQty) : 3
    }));

    const cleanSettings = {
      ...this.settings,
      googleSheetsCsvUrl: document.getElementById('setting-sheets-url')?.value.trim() || this.settings.googleSheetsCsvUrl || ''
    };

    const fileContent = [
      '// Master Data Katalog Bintang Sayur Digital',
      '// UMKM Bintang Sayur - Pasar Aengnyonok, Banyupelle, Palengaan, Pamekasan',
      `// Diekspor dari Panel Owner pada ${newVersion}`,
      '',
      `const CATALOG_DATA_VERSION = ${JSON.stringify(newVersion)};`,
      '',
      `const INITIAL_CATEGORIES = ${JSON.stringify(this.categories, null, 2)};`,
      '',
      `const INITIAL_PRODUCTS = ${JSON.stringify(cleanProducts, null, 2)};`,
      '',
      `const INITIAL_SETTINGS = ${JSON.stringify(cleanSettings, null, 2)};`,
      ''
    ].join('\n');

    const blob = new Blob([fileContent], { type: 'application/javascript;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'products-data.js';
    a.click();
    URL.revokeObjectURL(url);
    this.showToast('File products-data.js terbaru berhasil diunduh! Unggah ke GitHub agar semua pelanggan melihat harga baru.', 'success');
  }

  // Export current catalog table to RFC-4180 CSV (for Google Sheets)
  exportCatalogCSV() {
    const escapeCsv = (val) => {
      const str = String(val ?? '');
      if (/[",\n\r]/.test(str)) {
        return `"${str.replace(/"/g, '""')}"`;
      }
      return str;
    };

    const header = ['id', 'name', 'categoryId', 'priceRetail', 'priceWholesale', 'unit', 'stockStatus', 'image', 'origin', 'description'];
    const rows = this.catalog.map(p => [
      p.id,
      p.name,
      p.categoryId,
      p.priceRetail,
      p.priceWholesale,
      p.unit,
      p.stockStatus,
      (p.image && p.image.startsWith('data:')) ? this.getVegetableImageByName(p.name, p.categoryId) : (p.image || ''),
      p.origin || '',
      p.description || ''
    ].map(escapeCsv).join(','));

    const csvContent = [header.join(','), ...rows].join('\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'bintang_sayur_katalog.csv';
    a.click();
    URL.revokeObjectURL(url);
    this.showToast('File CSV katalog terbaru berhasil diunduh!', 'success');
  }

  // ==========================================
  // FIREBASE REALTIME DATABASE CLOUD SYNC
  // ==========================================
  getFirebaseBaseUrl() {
    const inputUrl = document.getElementById('setting-firebase-url')?.value.trim();
    const raw = (inputUrl || this.settings.firebaseDatabaseUrl || '').trim();
    if (!raw || !raw.startsWith('http')) return '';
    return raw.replace(/\/+$/, '');
  }

  async autoSyncFirebase() {
    const baseUrl = this.getFirebaseBaseUrl();
    if (!baseUrl) return;
    await this.syncFirebase({ silent: true, pushLocalIfEmpty: false });
  }

  async syncFirebase({ silent = false, pushLocalIfEmpty = false } = {}) {
    const baseUrl = this.getFirebaseBaseUrl();
    if (!baseUrl) {
      if (!silent) this.showToast('Masukkan URL Firebase Realtime Database terlebih dahulu!', 'warning');
      return;
    }

    if (baseUrl !== this.settings.firebaseDatabaseUrl) {
      this.settings.firebaseDatabaseUrl = baseUrl;
      this.saveSettings();
    }

    if (!silent) this.showToast('Menghubungkan ke Firebase Cloud...', 'info');

    try {
      const [catRes, setRes, ordRes] = await Promise.all([
        fetch(`${baseUrl}/bintang_sayur/catalog.json`),
        fetch(`${baseUrl}/bintang_sayur/settings.json`),
        fetch(`${baseUrl}/bintang_sayur/orders.json`)
      ]);

      if (!catRes.ok) throw new Error(`HTTP ${catRes.status}`);
      const cloudCatalog = await catRes.json();
      const cloudSettings = setRes.ok ? await setRes.json() : null;
      const cloudOrders = ordRes.ok ? await ordRes.json() : null;

      if (Array.isArray(cloudCatalog) && cloudCatalog.length > 0) {
        this.catalog = cloudCatalog;
        this.saveCatalog(false);
        this.renderCatalog();
        this.renderAdminProductTable();
      } else if (cloudCatalog && typeof cloudCatalog === 'object' && Object.keys(cloudCatalog).length > 0) {
        this.catalog = Object.values(cloudCatalog);
        this.saveCatalog(false);
        this.renderCatalog();
        this.renderAdminProductTable();
      } else if (pushLocalIfEmpty) {
        await this.pushCatalogToFirebase();
        await this.pushSettingsToFirebase();
      }

      if (cloudSettings && typeof cloudSettings === 'object') {
        const currentPin = this.settings.adminPin;
        this.settings = { ...this.settings, ...cloudSettings, adminPin: currentPin, firebaseDatabaseUrl: baseUrl };
        this.saveSettings();
        this.renderHeader();
        this.checkOperatingStatus();
        this.populateSettingsForm();
      }

      if (cloudOrders && typeof cloudOrders === 'object') {
        const list = Array.isArray(cloudOrders) ? cloudOrders.filter(Boolean) : Object.values(cloudOrders).filter(Boolean);
        if (list.length > 0) {
          this.orders = list.sort((a, b) => String(b.id).localeCompare(String(a.id)));
          this.saveOrders();
          this.renderOrdersUI();
          this.renderAuthUI();
        }
      }

      const syncBadge = document.getElementById('catalog-sync-badge');
      if (syncBadge) {
        syncBadge.textContent = '🔥 Katalog Sinkron Real-Time';
        syncBadge.classList.remove('hidden');
        syncBadge.classList.add('inline-flex');
      }

      if (!silent) {
        this.showToast('Firebase tersambung! Perubahan Admin otomatis tampil di semua HP.', 'success');
      }
    } catch (err) {
      console.warn('Firebase sync notice:', err);
      if (!silent) {
        this.showToast('Gagal terhubung ke Firebase. Pastikan URL benar & Rules Firebase dalam mode publik/test.', 'warning');
      }
    }
  }

  async pushCatalogToFirebase() {
    const baseUrl = this.getFirebaseBaseUrl();
    if (!baseUrl) return;
    try {
      await fetch(`${baseUrl}/bintang_sayur/catalog.json`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(this.catalog)
      });
    } catch (err) {
      console.warn('Gagal kirim katalog ke Firebase:', err);
    }
  }

  async pushSettingsToFirebase() {
    const baseUrl = this.getFirebaseBaseUrl();
    if (!baseUrl) return;
    try {
      const publicSettings = {
        storeName: this.settings.storeName,
        tagline: this.settings.tagline,
        ownerName: this.settings.ownerName,
        marketName: this.settings.marketName,
        villageName: this.settings.villageName,
        whatsappNumber: this.settings.whatsappNumber,
        openHours: this.settings.openHours,
        storeStatus: this.settings.storeStatus,
        googleSheetsCsvUrl: this.settings.googleSheetsCsvUrl || ''
      };
      await fetch(`${baseUrl}/bintang_sayur/settings.json`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(publicSettings)
      });
    } catch (err) {
      console.warn('Gagal kirim pengaturan ke Firebase:', err);
    }
  }

  async pushOrderToFirebase(order) {
    const baseUrl = this.getFirebaseBaseUrl();
    if (!baseUrl || !order || !order.id) return;
    try {
      await fetch(`${baseUrl}/bintang_sayur/orders/${encodeURIComponent(order.id)}.json`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(order)
      });
    } catch (err) {
      console.warn('Gagal kirim pesanan ke Firebase:', err);
    }
  }

  // Auto-sync Google Sheets silently on page load when configured
  async autoSyncGoogleSheets() {
    const url = this.settings.googleSheetsCsvUrl;
    if (!url || !url.startsWith('http')) return;
    await this.syncGoogleSheets({ silent: true });
  }

  // Google Sheets CSV Sync
  async syncGoogleSheets({ silent = false } = {}) {
    const inputUrl = document.getElementById('setting-sheets-url')?.value.trim();
    const url = inputUrl || this.settings.googleSheetsCsvUrl;
    if (!url) {
      if (!silent) this.showToast('Masukkan URL Publik Google Sheets CSV terlebih dahulu!', 'warning');
      return;
    }

    if (inputUrl && inputUrl !== this.settings.googleSheetsCsvUrl) {
      this.settings.googleSheetsCsvUrl = inputUrl;
      this.saveSettings();
    }

    if (!silent) this.showToast('Menghubungkan ke Google Sheets...', 'info');

    try {
      const cacheBustUrl = url + (url.includes('?') ? '&' : '?') + `_t=${Date.now()}`;
      const response = await fetch(cacheBustUrl);
      if (!response.ok) throw new Error('Gagal mengambil data dari Google Sheets');
      const csvText = await response.text();
      
      // Parse CSV
      const lines = csvText.split(/\r?\n/).filter(line => line.trim().length > 0);
      if (lines.length <= 1) throw new Error('Format CSV kosong atau tidak valid');

      // Assume CSV columns: id, name, categoryId, priceRetail, priceWholesale, unit, stockStatus, image, origin, description
      const parsedProducts = [];
      for (let i = 1; i < lines.length; i++) {
        const cols = this.parseCsvLine(lines[i]);
        if (cols.length >= 4) {
          const prodName = cols[1] || 'Sayur Segar';
          const catId = cols[2] || 'daun';
          parsedProducts.push({
            id: cols[0] || `prod-gs-${i}`,
            name: prodName,
            categoryId: catId,
            priceRetail: Number(cols[3]) || 10000,
            priceWholesale: Number(cols[4]) || Number(cols[3]) || 9000,
            unit: cols[5] || 'kg',
            stockStatus: cols[6] || 'ready',
            image: cols[7] || this.getVegetableImageByName(prodName, catId),
            origin: cols[8] || 'Pasar Aengnyonok',
            description: cols[9] || ''
          });
        }
      }

      if (parsedProducts.length > 0) {
        this.catalog = parsedProducts;
        this.saveCatalog();
        this.renderCatalog();
        this.renderAdminProductTable();
        const syncBadge = document.getElementById('catalog-sync-badge');
        if (syncBadge) {
          syncBadge.classList.remove('hidden');
          syncBadge.classList.add('inline-flex');
        }
        if (!silent) {
          this.showToast(`Sinkronisasi berhasil! ${parsedProducts.length} komoditas diperbarui.`, 'success');
        }
      } else if (!silent) {
        this.showToast('Tidak ada baris data valid yang ditemukan.', 'warning');
      }
    } catch (err) {
      console.warn('Google Sheets sync notice:', err);
      if (!silent) {
        this.showToast('Gagal sinkronisasi Google Sheets. Pastikan URL CSV publik benar dan dapat diakses.', 'warning');
      }
    }
  }

  // RFC-4180 CSV line parser (supports commas and escaped quotes inside quoted cells)
  parseCsvLine(line) {
    const result = [];
    let current = '';
    let inQuotes = false;
    for (let i = 0; i < line.length; i++) {
      const ch = line[i];
      if (ch === '"') {
        if (inQuotes && line[i + 1] === '"') {
          current += '"';
          i++;
        } else {
          inQuotes = !inQuotes;
        }
      } else if (ch === ',' && !inQuotes) {
        result.push(current.trim());
        current = '';
      } else {
        current += ch;
      }
    }
    result.push(current.trim());
    return result;
  }

  // Utilities
  escapeHtml(str) {
    return String(str || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }
  getClientTypeLabel(type) {
    if (type === 'sales') return 'Mitra Pedagang Keliling (Sales)';
    if (type === 'mbg') return 'Pengelola Dapur Makan Bergizi (MBG)';
    return 'Konsumen Eceran Rumah Tangga';
  }

  getCategoryName(catId) {
    const cat = this.categories.find(c => c.id === catId);
    return cat ? cat.name : catId;
  }

  showToast(message, type = 'info') {
    const toast = document.getElementById('app-toast');
    const toastMsg = document.getElementById('toast-message');
    const toastIcon = document.getElementById('toast-icon');

    if (!toast || !toastMsg) return;

    toastMsg.textContent = message;

    toast.className = 'fixed bottom-24 left-1/2 -translate-x-1/2 z-50 flex items-center gap-2 px-4 py-2.5 rounded-full shadow-lg text-sm font-semibold transition-all duration-300 max-w-[90vw] text-center border';

    if (type === 'success') {
      toast.classList.add('bg-emerald-800', 'text-white', 'border-emerald-600');
      if (toastIcon) toastIcon.innerHTML = '✓';
    } else if (type === 'warning') {
      toast.classList.add('bg-amber-800', 'text-white', 'border-amber-600');
      if (toastIcon) toastIcon.innerHTML = '⚠️';
    } else {
      toast.classList.add('bg-slate-900', 'text-white', 'border-slate-700');
      if (toastIcon) toastIcon.innerHTML = 'ℹ️';
    }

    toast.classList.remove('opacity-0', 'pointer-events-none', 'translate-y-4');

    clearTimeout(this.toastTimeout);
    this.toastTimeout = setTimeout(() => {
      toast.classList.add('opacity-0', 'pointer-events-none', 'translate-y-4');
    }, 3200);
  }
}

// Start application when DOM is ready or immediately if already loaded
function startBintangSayurApp() {
  if (!window.bintangSayurApp) {
    try {
      window.bintangSayurApp = new BintangSayurApp();
    } catch (e) {
      console.error('Fatal initialization error:', e);
    }
  }
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', startBintangSayurApp);
} else {
  startBintangSayurApp();
}
