/* SMART ELECTRO — Invoice module */
(function () {
  'use strict';

  function addToInvoice(ES, productId) {
    const p = ES.state.products.find(x => x.id === productId); if (!p) return;
    const inv = ES.invoice;
    const existing = inv.items.find(it => it.productId === productId);
    if (existing) existing.qty += 1;
    else inv.items.push({ productId: p.id, name: p.name, price: Number(p.price) || 0, qty: 1 });
    ES.saveInvoice();
    renderSheet(ES); renderPicker(ES);
    ES.toast('«' + p.name + '» به فاکتور اضافه شد');
  }

  function renderPicker(ES) {
    const box = ES.$('#invoicePicker'); if (!box) return;
    if (!ES.state.products.length) {
      box.innerHTML = `<div class="picker-empty">هنوز کالایی ثبت نشده است.<br>ابتدا از بخش «افزودن کالا» محصول بسازید.</div>`;
      return;
    }
    const q = (ES.$('#invSearch').value || '').trim().toLowerCase();
    const list = ES.state.products.filter(p => !q || p.name.toLowerCase().includes(q) || p.category.toLowerCase().includes(q)).slice(0, 80);
    if (!list.length) { box.innerHTML = `<div class="picker-empty">کالایی با این مشخصات یافت نشد.</div>`; return; }
    box.innerHTML = list.map(p => {
      const inInv = ES.invoice.items.find(it => it.productId === p.id);
      const label = inInv ? ES.fmt(inInv.qty) : '+';
      const cls = inInv ? 'pi-add in' : 'pi-add';
      return `
        <button type="button" class="picker-item" data-pick="${p.id}" title="افزودن به فاکتور">
          <div class="pi-body">
            <div class="pi-name">${ES.esc(p.name)}</div>
            <div class="pi-meta">${ES.esc(p.category)} · موجودی ${ES.fmt(p.stock)}</div>
          </div>
          <div class="pi-price">${ES.fmt(p.price)}</div>
          <div class="${cls}">${label}</div>
        </button>`;
    }).join('');
  }

  function renderSheet(ES) {
    const sheet = ES.$('#invoicePreview'); if (!sheet) return;
    const inv = ES.invoice;
    const t = ES.invoiceTotals();
    const c = inv.customer;
    const STORE = ES.STORE;

    const itemsHtml = inv.items.length
      ? inv.items.map((it, i) => `
        <tr>
          <td class="col-num">${ES.fmt(i + 1)}</td>
          <td><input class="inv-input" data-scope="item" data-field="name" data-idx="${i}" value="${ES.esc(it.name)}" placeholder="نام کالا"></td>
          <td class="col-qty"><div class="qty-cell">
            <button type="button" class="qty-btn no-print" data-act="minus" data-idx="${i}" title="کاهش">−</button>
            <input class="inv-input inv-qty" type="number" min="1" step="1" data-scope="item" data-field="qty" data-idx="${i}" value="${it.qty}">
            <button type="button" class="qty-btn no-print" data-act="plus" data-idx="${i}" title="افزایش">+</button>
          </div></td>
          <td class="col-price"><input class="inv-input inv-price inv-num" type="number" min="0" step="1000" data-scope="item" data-field="price" data-idx="${i}" value="${it.price}"></td>
          <td class="col-line">${ES.fmt(it.price * it.qty)}</td>
          <td class="col-rm no-print"><button type="button" class="rm-btn" data-act="remove" data-idx="${i}" title="حذف ردیف">×</button></td>
        </tr>`).join('')
      : `<tr><td colspan="6" class="inv-empty-row">
           <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><path d="M21 16V8a2 2 0 0 0-1-1.7l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.7l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16z"/><path d="m3.3 7 8.7 5 8.7-5"/><path d="M12 22V12"/></svg>
           <span>هنوز کالایی به فاکتور اضافه نشده است</span>
           <small>از لیست کالاها انتخاب کنید یا «ردیف دستی» را بزنید.</small>
         </td></tr>`;

    sheet.innerHTML = `
      <div class="inv-head">
        <div class="inv-brand"><div class="inv-logo">ES</div>
          <div><h2>${ES.esc(STORE.name)}</h2><p>${ES.esc(STORE.tagline)}</p></div>
        </div>
        <div class="inv-meta">
          <div class="inv-meta-row"><span>شماره فاکتور:</span><input class="inv-inline" data-scope="meta" data-field="number" value="${ES.esc(inv.number)}"></div>
          <div class="inv-meta-row"><span>تاریخ:</span><input class="inv-inline" data-scope="meta" data-field="date" value="${ES.esc(inv.date)}"></div>
        </div>
      </div>
      <div class="inv-store-info">
        <span><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z"/><circle cx="12" cy="10" r="3"/></svg>${ES.esc(STORE.address)}</span>
        <span><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M22 16.9v3a2 2 0 0 1-2.2 2 19.8 19.8 0 0 1-8.6-3 19.5 19.5 0 0 1-6-6 19.8 19.8 0 0 1-3-8.7A2 2 0 0 1 4.1 2h3a2 2 0 0 1 2 1.7c.1 1 .4 1.9.7 2.8a2 2 0 0 1-.5 2.1L8.1 9.9a16 16 0 0 0 6 6l1.3-1.3a2 2 0 0 1 2.1-.4c.9.3 1.8.6 2.8.7a2 2 0 0 1 1.7 2z"/></svg><span dir="ltr">${ES.esc(STORE.phonePretty)}</span></span>
      </div>
      <div class="inv-customer">
        <div class="inv-cust-field"><label>نام مشتری</label><input class="inv-input" data-scope="customer" data-field="name" value="${ES.esc(c.name)}" placeholder="نام و نام خانوادگی"></div>
        <div class="inv-cust-field"><label>شماره تماس</label><input class="inv-input" data-scope="customer" data-field="phone" value="${ES.esc(c.phone)}" placeholder="۰۹۱۲..."></div>
        <div class="inv-cust-field full"><label>آدرس</label><input class="inv-input" data-scope="customer" data-field="address" value="${ES.esc(c.address)}" placeholder="آدرس مشتری"></div>
      </div>
      <div class="inv-table-wrap">
        <table class="inv-table">
          <thead><tr><th class="col-num">#</th><th>شرح کالا</th><th class="col-qty">تعداد</th><th class="col-price">قیمت واحد (تومان)</th><th class="col-line">جمع (تومان)</th><th class="col-rm no-print"></th></tr></thead>
          <tbody>${itemsHtml}</tbody>
        </table>
      </div>
      <div class="inv-totals"><div class="inv-totals-box">
        <div class="inv-total-row"><span>جمع کل:</span><b class="val js-subtotal">${ES.fmt(t.subtotal)}</b><span class="unit">تومان</span></div>
        <div class="inv-total-row"><span>تخفیف:</span><input class="inv-input inv-num" type="number" min="0" step="1000" data-scope="totals" data-field="discount" value="${inv.discount}"><span class="unit">تومان</span></div>
        <div class="inv-total-row"><span>مالیات:</span><input class="inv-input inv-num" type="number" min="0" max="100" step="1" data-scope="totals" data-field="taxPercent" value="${inv.taxPercent}"><span class="unit">٪</span></div>
        <div class="inv-total-row grand"><span>مبلغ قابل پرداخت:</span><b class="val js-total">${ES.fmt(t.total)}</b><span class="unit">تومان</span></div>
      </div></div>
      <div class="inv-notes"><label>توضیحات / شرایط</label><textarea class="inv-textarea" data-scope="notes" placeholder="مثلاً: گارانتی ۱۸ ماهه...">${ES.esc(inv.notes)}</textarea></div>
      <div class="inv-thanks">از خرید شما سپاسگزاریم 🌟</div>
      <div class="inv-foot"><div class="sign">مهر و امضای فروشنده</div><div class="sign">امضای خریدار</div></div>
    `;
  }

  function updateTotalsUI(ES) {
    const t = ES.invoiceTotals();
    const sheet = ES.$('#invoicePreview'); if (!sheet) return;
    const sub = sheet.querySelector('.js-subtotal'), tot = sheet.querySelector('.js-total');
    if (sub) sub.textContent = ES.fmt(t.subtotal);
    if (tot) tot.textContent = ES.fmt(t.total);
  }

  function handleSheetInput(ES, e) {
    const el = e.target; const scope = el.dataset.scope; if (!scope) return;
    const field = el.dataset.field; const inv = ES.invoice;
    if (scope === 'customer') { inv.customer[field] = el.value; ES.saveInvoice(); return; }
    if (scope === 'meta') { inv[field] = el.value; ES.saveInvoice(); return; }
    if (scope === 'notes') { inv.notes = el.value; ES.saveInvoice(); return; }
    if (scope === 'totals') {
      if (field === 'discount') inv.discount = Math.max(0, Number(el.value) || 0);
      if (field === 'taxPercent') inv.taxPercent = Math.min(100, Math.max(0, Number(el.value) || 0));
      ES.saveInvoice(); updateTotalsUI(ES); return;
    }
    if (scope === 'item') {
      const i = Number(el.dataset.idx); const it = inv.items[i]; if (!it) return;
      if (field === 'name') it.name = el.value;
      else if (field === 'qty') { it.qty = Math.max(1, Math.floor(Number(el.value) || 1)); if (e.type === 'change') el.value = it.qty; }
      else if (field === 'price') it.price = Math.max(0, Number(el.value) || 0);
      ES.saveInvoice();
      const row = el.closest('tr');
      if (row) { const line = row.querySelector('.col-line'); if (line) line.textContent = ES.fmt(it.price * it.qty); }
      updateTotalsUI(ES);
    }
  }

  function handleSheetClick(ES, e) {
    const btn = e.target.closest('[data-act]'); if (!btn) return;
    const act = btn.dataset.act; const i = Number(btn.dataset.idx);
    const inv = ES.invoice;
    if (!Number.isFinite(i) || !inv.items[i]) return;
    if (act === 'plus') { inv.items[i].qty += 1; ES.saveInvoice(); renderSheet(ES); renderPicker(ES); }
    else if (act === 'minus') { inv.items[i].qty = Math.max(1, inv.items[i].qty - 1); ES.saveInvoice(); renderSheet(ES); renderPicker(ES); }
    else if (act === 'remove') {
      const name = inv.items[i].name || 'ردیف';
      inv.items.splice(i, 1); ES.saveInvoice(); renderSheet(ES); renderPicker(ES);
      ES.toast('«' + name + '» از فاکتور حذف شد');
    }
  }

  function clearInvoice(ES, confirmFirst) {
    const inv = ES.invoice;
    if (confirmFirst !== false) {
      if (!inv.items.length && !inv.customer.name && !inv.customer.phone) { ES.toast('فاکتور خالی است', 'error'); return; }
      if (!confirm('فاکتور جاری پاک شود؟')) return;
    }
    inv.items = [];
    inv.discount = 0; inv.taxPercent = 0; inv.notes = '';
    inv.customer = { name: '', phone: '', address: '' };
    inv.number = ES.genInvoiceNumber(); inv.date = ES.todayFa();
    ES.saveInvoice(); renderSheet(ES); renderPicker(ES); ES.toast('فاکتور پاک شد');
  }

  function buildPrintHTML(ES) {
    const sheet = ES.$('#invoicePreview'); if (!sheet) return null;
    const clone = sheet.cloneNode(true);
    const live = sheet.querySelectorAll('input, textarea');
    const copy = clone.querySelectorAll('input, textarea');
    live.forEach((el, i) => { if (copy[i]) copy[i].value = el.value; });
    clone.querySelectorAll('textarea').forEach(ta => {
      const div = document.createElement('div');
      div.textContent = ta.value || '—';
      div.style.whiteSpace = 'pre-wrap'; div.style.fontSize = '0.85rem'; div.style.lineHeight = '1.8';
      ta.replaceWith(div);
    });
    clone.querySelectorAll('.no-print').forEach(el => el.remove());
    clone.removeAttribute('id'); clone.id = 'invoicePrintSheet'; clone.classList.add('print-mode');
    return clone;
  }

  function fillPrintArea(ES) {
    if (!ES.invoice.items.length) return false;
    const clone = buildPrintHTML(ES); if (!clone) return false;
    const area = ES.$('#printArea'); area.innerHTML = ''; area.appendChild(clone); return true;
  }

  function printInvoice(ES) {
    if (!ES.invoice.items.length) { ES.toast('فاکتور خالی است؛ ابتدا کالا اضافه کنید', 'error'); return; }
    fillPrintArea(ES);
    setTimeout(() => window.print(), 60);
  }

  window.ESInvoice = {
    addToInvoice, renderPicker, renderSheet, updateTotalsUI,
    handleSheetInput, handleSheetClick, clearInvoice,
    printInvoice, fillPrintArea, buildPrintHTML,

    init(ES) {
      ES.$('#invSearch').addEventListener('input', () => renderPicker(ES));

      ES.$('#invoicePicker').addEventListener('click', (e) => {
        const btn = e.target.closest('[data-pick]'); if (!btn) return;
        addToInvoice(ES, btn.dataset.pick);
      });

      ES.$('#addManualItem').addEventListener('click', () => {
        ES.invoice.items.push({ productId: null, name: '', price: 0, qty: 1 });
        ES.saveInvoice(); renderSheet(ES);
        const last = ES.$('#invoicePreview tbody tr:last-child input[data-field="name"]');
        if (last) last.focus();
      });

      const sheet = ES.$('#invoicePreview');
      sheet.addEventListener('input',  (e) => handleSheetInput(ES, e));
      sheet.addEventListener('change', (e) => handleSheetInput(ES, e));
      sheet.addEventListener('click',  (e) => handleSheetClick(ES, e));

      ES.$('#printInvoiceBtn').addEventListener('click', () => printInvoice(ES));
      ES.$('#clearInvoiceBtn').addEventListener('click', () => clearInvoice(ES, true));
    }
  };
})();