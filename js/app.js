/* SMART ELECTRO — App Core
   این فایل ابتدا بارگذاری می‌شود تا فضای نام window.ES ساخته شود.
   تابع init() هنگام DOMContentLoaded اجرا می‌شود — یعنی بعد از بارگذاری همهٔ ماژول‌ها. */
(function () {
  'use strict';

  const STORAGE_KEY   = 'smart_electro_state_v1';
  const INVOICE_KEY   = 'smart_electro_invoice_v1';
  const AUTH_KEY      = 'smart_electro_auth';
  const BACKUP_NAME   = 'Opera.json';
  const GH_CONFIG_KEY = 'smart_electro_github_v1';

  const STORE = {
    name: 'اسمارت الکترو',
    tagline: 'فروشگاه تخصصی لوازم الکترونیک',
    address: 'رامهرمز، خیابان پیروزی، ک. هفت تیر',
    phone: '+989935969679',
    phonePretty: '+98 993 596 9679'
  };

  const $  = (sel, root = document) => root.querySelector(sel);
  const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));
  const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, c => ({ '&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;' }[c]));
  const fmt = (n) => Number(n || 0).toLocaleString('fa-IR');
  const todayFa = () => new Date().toLocaleDateString('fa-IR');

  // ---------- State ----------
  const DEFAULT_STATE = { products: [], settings: { theme: 'dark' }, meta: { version: 1, createdAt: new Date().toISOString() } };
  let state = loadState();
  let invoice = loadInvoice();
  let editingId = null;
  let suppressSync = false;

  function loadState() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return JSON.parse(JSON.stringify(DEFAULT_STATE));
      const data = JSON.parse(raw);
      return {
        products: Array.isArray(data.products) ? data.products.map(normalizeProduct) : [],
        settings: Object.assign({}, DEFAULT_STATE.settings, data.settings || {}),
        meta: Object.assign({}, DEFAULT_STATE.meta, data.meta || {})
      };
    } catch (e) { return JSON.parse(JSON.stringify(DEFAULT_STATE)); }
  }
  function saveState() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
      renderStorageInfo();
      if (!suppressSync && window.ESGitHub) window.ESGitHub.scheduleAutoPush(ES);
    } catch (e) { toast('ذخیره‌سازی ناموفق بود', 'error'); }
  }
  function loadInvoice() {
    try {
      const raw = localStorage.getItem(INVOICE_KEY);
      if (raw) return normalizeInvoice(JSON.parse(raw));
    } catch (e) {}
    return normalizeInvoice({});
  }
  function saveInvoice() {
    try { localStorage.setItem(INVOICE_KEY, JSON.stringify(invoice)); } catch (e) {}
    if (!suppressSync && window.ESGitHub) window.ESGitHub.scheduleAutoPush(ES);
  }

  function normalizeProduct(p) {
    return {
      id: p.id || uid(),
      name: String(p.name || 'بدون نام').trim(),
      category: String(p.category || 'عمومی').trim(),
      price: Number(p.price) || 0,
      stock: Number(p.stock) || 0,
      desc: String(p.desc || '').trim(),
      createdAt: p.createdAt || new Date().toISOString(),
      updatedAt: p.updatedAt || null
    };
  }
  function genInvoiceNumber() {
    const d = new Date(); const p = n => String(n).padStart(2, '0');
    return 'ES-' + d.getFullYear().toString().slice(2) + p(d.getMonth() + 1) + p(d.getDate()) + '-' + Math.floor(Math.random() * 900 + 100);
  }
  function normalizeInvoice(d) {
    d = d && typeof d === 'object' ? d : {};
    const c = d.customer && typeof d.customer === 'object' ? d.customer : {};
    return {
      number: d.number || genInvoiceNumber(),
      date: d.date || todayFa(),
      customer: { name: String(c.name || ''), phone: String(c.phone || ''), address: String(c.address || '') },
      items: Array.isArray(d.items) ? d.items.map(it => ({
        productId: it.productId || null,
        name: String(it.name || ''),
        price: Math.max(0, Number(it.price) || 0),
        qty: Math.max(1, Math.floor(Number(it.qty) || 1))
      })) : [],
      discount: Math.max(0, Number(d.discount) || 0),
      taxPercent: Math.min(100, Math.max(0, Number(d.taxPercent) || 0)),
      notes: String(d.notes || '')
    };
  }
  function invoiceTotals() {
    const subtotal = invoice.items.reduce((s, it) => s + (Number(it.price) || 0) * (Number(it.qty) || 1), 0);
    const discount = Math.min(Math.max(0, Number(invoice.discount) || 0), subtotal);
    const taxable = subtotal - discount;
    const tax = Math.round(taxable * (Math.max(0, Number(invoice.taxPercent) || 0) / 100));
    return { subtotal, discount, tax, total: taxable + tax };
  }

  // ---------- Theme ----------
  const ICONS = {
    sun: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/></svg>',
    moon: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z"/></svg>'
  };
  function applyTheme() {
    const theme = state.settings.theme === 'light' ? 'light' : 'dark';
    document.documentElement.setAttribute('data-theme', theme);
    const btn = $('#themeBtn'); if (btn) btn.innerHTML = theme === 'dark' ? ICONS.sun : ICONS.moon;
    const sw = $('#themeSwitch');
    if (sw) { sw.classList.toggle('on', theme === 'dark'); sw.setAttribute('aria-checked', theme === 'dark'); }
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', theme === 'dark' ? '#0a0a0d' : '#f5f5f8');
  }
  function toggleTheme() {
    state.settings.theme = state.settings.theme === 'dark' ? 'light' : 'dark';
    applyTheme(); saveState();
  }

  // ---------- Toast ----------
  function toast(msg, type = 'ok') {
    const el = document.createElement('div');
    el.className = 'toast ' + type;
    el.textContent = msg;
    $('#toastWrap').appendChild(el);
    setTimeout(() => { el.classList.add('out'); setTimeout(() => el.remove(), 320); }, 2600);
  }

  // ---------- Navigation ----------
  function go(page) {
    $$('.page').forEach(s => s.classList.add('hidden'));
    const target = $('#page-' + page);
    if (target) target.classList.remove('hidden');
    $$('.nav-btn').forEach(b => b.classList.toggle('active', b.dataset.page === page));
    if (page === 'invoice' && window.ESInvoice) {
      window.ESInvoice.renderPicker(ES);
      window.ESInvoice.renderSheet(ES);
    }
    if (page === 'settings' && window.ESGitHub) {
      window.ESGitHub.fillForm(ES);
      window.ESGitHub.refreshUI(ES);
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  // ---------- Products rendering ----------
  function renderAll() {
    renderStats(); renderRecent(); renderCategories(); renderProducts(); renderStorageInfo();
    if (window.ESInvoice) window.ESInvoice.renderPicker(ES);
  }
  function renderStats() {
    const ps = state.products;
    const value = ps.reduce((s, p) => s + (Number(p.price) || 0) * (Number(p.stock) || 0), 0);
    const cats = new Set(ps.map(p => p.category).filter(Boolean)).size;
    const low = ps.filter(p => Number(p.stock) <= 3).length;
    $('#statProducts').textContent = fmt(ps.length);
    $('#statValue').textContent = fmt(value);
    $('#statCats').textContent = fmt(cats);
    $('#statLow').textContent = fmt(low);
  }
  function renderRecent() {
    const box = $('#recentList');
    const recent = [...state.products].sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt)).slice(0, 5);
    if (!recent.length) { box.innerHTML = '<p style="color:var(--text-dim);font-size:.85rem;padding:10px 0">هنوز کالایی ثبت نشده است.</p>'; return; }
    box.innerHTML = recent.map(p => `
      <div class="recent-row">
        <div class="recent-dot">${esc(p.name.trim().charAt(0) || '?')}</div>
        <div><div class="r-name">${esc(p.name)}</div><div class="r-cat">${esc(p.category)} · موجودی ${fmt(p.stock)}</div></div>
        <div class="r-price">${fmt(p.price)} <small style="font-weight:400;color:var(--text-dim)">تومان</small></div>
      </div>`).join('');
  }
  function renderCategories() {
    const cats = [...new Set(state.products.map(p => p.category).filter(Boolean))];
    const filter = $('#filterCat'); const cur = filter.value;
    filter.innerHTML = '<option value="">همه دسته‌ها</option>' + cats.map(c => `<option value="${esc(c)}">${esc(c)}</option>`).join('');
    filter.value = cats.includes(cur) ? cur : '';
    const list = $('#catList');
    const base = ['صوتی','تصویری','موبایل','لپ‌تاپ','لوازم جانبی','پوشیدنی','شبکه','سایر'];
    list.innerHTML = [...new Set([...base, ...cats])].map(c => `<option value="${esc(c)}"></option>`).join('');
  }
  function renderProducts() {
    const grid = $('#productGrid'); const empty = $('#emptyProducts');
    const q = ($('#searchInput').value || '').trim().toLowerCase();
    const cat = $('#filterCat').value;
    const items = state.products.filter(p => {
      const mQ = !q || p.name.toLowerCase().includes(q) || p.category.toLowerCase().includes(q) || (p.desc || '').toLowerCase().includes(q);
      return mQ && (!cat || p.category === cat);
    }).sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
    if (!items.length) { grid.innerHTML = ''; empty.classList.remove('hidden'); return; }
    empty.classList.add('hidden');
    grid.innerHTML = items.map(p => {
      const stock = Number(p.stock) || 0;
      const cls = stock <= 3 ? 'low' : stock <= 10 ? 'mid' : '';
      return `
        <article class="product-card" data-id="${p.id}">
          <div class="pc-top"><span class="chip">${esc(p.category)}</span><span class="stock ${cls}">${stock <= 0 ? 'ناموجود' : fmt(stock) + ' عدد'}</span></div>
          <h3 class="pc-name">${esc(p.name)}</h3>
          <p class="pc-desc">${esc(p.desc || 'بدون توضیحات')}</p>
          <div class="pc-bottom">
            <div class="pc-price">${fmt(p.price)} <small>تومان</small></div>
            <div class="pc-actions">
              <button class="icon-btn sm" data-act="cart" data-id="${p.id}" title="افزودن به فاکتور">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><circle cx="9" cy="20" r="1.6"/><circle cx="18" cy="20" r="1.6"/><path d="M2 3h2.2l2.4 12.2a2 2 0 0 0 2 1.6h8.8a2 2 0 0 0 2-1.6L21 7H5.5"/></svg>
              </button>
              <button class="icon-btn sm" data-act="edit" data-id="${p.id}" title="ویرایش">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/><path d="M18.5 2.5a2.1 2.1 0 0 1 3 3L12 15l-4 1 1-4z"/></svg>
              </button>
              <button class="icon-btn sm danger" data-act="del" data-id="${p.id}" title="حذف">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M3 6h18"/><path d="M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6"/><path d="M10 11v6M14 11v6"/></svg>
              </button>
            </div>
          </div>
        </article>`;
    }).join('');
  }
  function renderStorageInfo() {
    const el = $('#storageInfo'); if (!el) return;
    let size = 0;
    try { size = new Blob([localStorage.getItem(STORAGE_KEY) || '']).size; } catch (e) {}
    el.textContent = `${fmt(state.products.length)} کالا ذخیره شده — حجم داده: ${(size / 1024).toFixed(1)} کیلوبایت`;
  }

  // ---------- Product CRUD ----------
  function resetForm() {
    editingId = null;
    $('#productForm').reset();
    $('#formTitle').textContent = 'افزودن کالای جدید';
    $('#submitBtn').textContent = 'ثبت کالا';
  }
  function startEdit(id) {
    const p = state.products.find(x => x.id === id); if (!p) return;
    editingId = id;
    $('#f-name').value = p.name;
    $('#f-category').value = p.category;
    $('#f-price').value = p.price;
    $('#f-stock').value = p.stock;
    $('#f-desc').value = p.desc;
    $('#formTitle').textContent = 'ویرایش کالا';
    $('#submitBtn').textContent = 'ذخیره تغییرات';
    go('add');
  }
  function deleteProduct(id) {
    const p = state.products.find(x => x.id === id); if (!p) return;
    if (!confirm(`کالای «${p.name}» حذف شود؟`)) return;
    state.products = state.products.filter(x => x.id !== id);
    saveState(); renderAll(); toast('کالا حذف شد');
  }
  function handleProductSubmit(e) {
    e.preventDefault();
    const data = {
      name: $('#f-name').value.trim(),
      category: $('#f-category').value.trim() || 'عمومی',
      price: Number($('#f-price').value) || 0,
      stock: Number($('#f-stock').value) || 0,
      desc: $('#f-desc').value.trim()
    };
    if (!data.name) { toast('نام کالا الزامی است', 'error'); $('#f-name').focus(); return; }
    if (editingId) {
      const i = state.products.findIndex(x => x.id === editingId);
      if (i > -1) state.products[i] = Object.assign({}, state.products[i], data, { updatedAt: new Date().toISOString() });
      toast('تغییرات ذخیره شد');
    } else {
      state.products.unshift(Object.assign({ id: uid(), createdAt: new Date().toISOString() }, data));
      toast('کالا افزوده شد');
    }
    saveState(); renderAll(); resetForm(); go('products');
  }

  // ---------- Backup ----------
  function buildPayload() {
    return { app: 'Smart Electro', version: 1, exportedAt: new Date().toISOString(), products: state.products, settings: state.settings, invoice: invoice };
  }
  function exportBackup() {
    try {
      const blob = new Blob([JSON.stringify(buildPayload(), null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url; a.download = BACKUP_NAME;
      document.body.appendChild(a); a.click(); a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 1500);
      toast('فایل ' + BACKUP_NAME + ' دانلود شد');
    } catch (e) { toast('خطا در ساخت فایل پشتیبان', 'error'); }
  }
  function applyPayload(data) {
    const list = Array.isArray(data) ? data : (Array.isArray(data.products) ? data.products : null);
    if (!list) throw new Error('ساختار داده معتبر نیست');
    state.products = list.map(normalizeProduct);
    if (data.settings && typeof data.settings === 'object') Object.assign(state.settings, data.settings);
    if (data.invoice && typeof data.invoice === 'object') Object.assign(invoice, normalizeInvoice(data.invoice));
    saveState(); applyTheme(); renderAll();
    if (window.ESInvoice) window.ESInvoice.renderSheet(ES);
    return state.products.length;
  }
  function importBackup(file) {
    return new Promise((resolve, reject) => {
      if (!file) return reject(new Error('فایلی انتخاب نشده است'));
      if (file.size > 8 * 1024 * 1024) return reject(new Error('حجم فایل بیش از حد مجاز است'));
      const reader = new FileReader();
      reader.onload = (ev) => {
        try {
          suppressSync = true;
          try { resolve(applyPayload(JSON.parse(ev.target.result))); }
          finally { suppressSync = false; }
        } catch (err) { reject(new Error('فایل JSON نامعتبر است')); }
      };
      reader.onerror = () => reject(new Error('خواندن فایل ناموفق بود'));
      reader.readAsText(file, 'utf-8');
    });
  }

  // ---------- Public namespace ----------
  const ES = {
    get state() { return state; },
    set state(v) { state = v; },
    get invoice() { return invoice; },
    set invoice(v) { invoice = v; },
    get editingId() { return editingId; },
    set editingId(v) { editingId = v; },
    get suppressSync() { return suppressSync; },
    set suppressSync(v) { suppressSync = v; },
    $, $$, uid, esc, fmt, todayFa, toast,
    loadState, saveState, loadInvoice, saveInvoice,
    normalizeProduct, normalizeInvoice, genInvoiceNumber, invoiceTotals,
    buildPayload, exportBackup, applyPayload, importBackup,
    applyTheme, toggleTheme, ICONS,
    go, renderAll, renderStats, renderRecent, renderCategories, renderProducts, renderStorageInfo,
    resetForm, startEdit, deleteProduct, handleProductSubmit,
    STORE, BACKUP_NAME, AUTH_KEY, STORAGE_KEY, INVOICE_KEY, GH_CONFIG_KEY
  };
  window.ES = ES;

  // ---------- Boot ----------
  function bindAppEvents() {
    $('#themeBtn').addEventListener('click', toggleTheme);
    $('#themeSwitch').addEventListener('click', toggleTheme);

    $('#logoutBtn').addEventListener('click', () => {
      if (!confirm('از حساب کاربری خارج می‌شوید؟')) return;
      sessionStorage.removeItem(AUTH_KEY);
      $('#app').classList.add('hidden');
      $('#loginScreen').classList.remove('hidden');
      $('#passInput').value = '';
      $('#loginNote').textContent = ''; $('#loginNote').className = 'login-note';
    });

    $('#saveBtn').addEventListener('click', exportBackup);
    $('#exportBtn').addEventListener('click', exportBackup);

    $('#importFile').addEventListener('change', async (e) => {
      const file = e.target.files && e.target.files[0]; if (!file) return;
      if (!confirm('داده‌های فعلی با محتوای فایل جایگزین می‌شوند. ادامه می‌دهید؟')) { e.target.value = ''; return; }
      try { const count = await importBackup(file); toast(`${fmt(count)} کالا بازیابی شد`); }
      catch (err) { toast(err.message, 'error'); }
      finally { e.target.value = ''; }
    });

    $('#clearBtn').addEventListener('click', () => {
      if (!confirm('همه کالاها، فاکتور و تنظیمات حذف شوند؟')) return;
      state.products = []; saveState();
      if (window.ESInvoice) window.ESInvoice.clearInvoice(ES, false);
      renderAll(); if (window.ESInvoice) window.ESInvoice.renderSheet(ES);
      toast('همه داده‌ها پاک شد');
    });

    $('#mainNav').addEventListener('click', (e) => {
      const btn = e.target.closest('.nav-btn'); if (!btn) return;
      if (btn.dataset.page === 'add') resetForm();
      go(btn.dataset.page);
    });
    document.addEventListener('click', (e) => {
      const goto = e.target.closest('[data-goto]');
      if (goto) { e.preventDefault(); const page = goto.dataset.goto; if (page === 'add') resetForm(); go(page); }
    });

    $('#productForm').addEventListener('submit', handleProductSubmit);
    $('#cancelEdit').addEventListener('click', () => { resetForm(); go('products'); });

    $('#searchInput').addEventListener('input', renderProducts);
    $('#filterCat').addEventListener('change', renderProducts);

    $('#productGrid').addEventListener('click', (e) => {
      const btn = e.target.closest('[data-act]'); if (!btn) return;
      const id = btn.dataset.id;
      if (btn.dataset.act === 'edit') startEdit(id);
      if (btn.dataset.act === 'del') deleteProduct(id);
      if (btn.dataset.act === 'cart' && window.ESInvoice) window.ESInvoice.addToInvoice(ES, id);
    });

    document.addEventListener('keydown', (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') { e.preventDefault(); exportBackup(); }
    });

    window.addEventListener('beforeprint', () => { if (window.ESInvoice) window.ESInvoice.fillPrintArea(ES); });
    window.addEventListener('afterprint', () => { $('#printArea').innerHTML = ''; });
  }

  function init() {
    $('#year').textContent = new Date().toLocaleDateString('fa-IR', { year: 'numeric' });
    applyTheme();
    bindAppEvents();
    renderAll();

    if (window.ESAuth)     window.ESAuth.init(ES);
    if (window.ESInvoice)  window.ESInvoice.init(ES);
    if (window.ESGitHub) {
      window.ESGitHub.init(ES);
      window.ESGitHub.fillForm(ES);
      window.ESGitHub.refreshUI(ES);
    }
  }

  document.addEventListener('DOMContentLoaded', init);
  if (document.readyState !== 'loading') init();
})();