/* SMART ELECTRO — GitHub Sync module */
(function () {
  'use strict';

  const GH_API = 'https://api.github.com';
  const gh = { owner: '', repo: '', branch: 'main', path: 'data/Opera.json', token: '', auto: false, lastSync: null };
  const ghState = { status: 'idle', message: '' };
  let autoPushTimer = null;

  function loadConfig(ES) {
    try {
      const raw = localStorage.getItem(ES.GH_CONFIG_KEY);
      if (!raw) return;
      const d = JSON.parse(raw);
      Object.assign(gh, {
        owner: d.owner || '', repo: d.repo || '',
        branch: d.branch || 'main', path: d.path || 'data/Opera.json',
        token: d.token || '', auto: !!d.auto, lastSync: d.lastSync || null
      });
    } catch (e) {}
  }
  function saveConfig(ES) {
    try { localStorage.setItem(ES.GH_CONFIG_KEY, JSON.stringify(gh)); } catch (e) {}
  }
  function configured() { return !!(gh.owner && gh.repo); }

  function headers() {
    const h = { 'Accept': 'application/vnd.github+json', 'X-GitHub-Api-Version': '2022-11-28' };
    if (gh.token) h['Authorization'] = 'Bearer ' + gh.token;
    return h;
  }
  async function api(method, path, body) {
    const res = await fetch(GH_API + path, {
      method, headers: Object.assign({ 'Content-Type': 'application/json' }, headers()),
      body: body ? JSON.stringify(body) : undefined
    });
    let data = null; try { data = await res.json(); } catch (e) {}
    if (!res.ok) {
      const err = new Error((data && data.message) || ('HTTP ' + res.status));
      err.status = res.status; err.data = data; throw err;
    }
    return data;
  }
  const utf8ToB64 = (s) => btoa(unescape(encodeURIComponent(s)));
  const b64ToUtf8 = (b) => decodeURIComponent(escape(atob(String(b).replace(/\s/g, ''))));

  async function readFile() {
    if (!configured()) throw new Error('مالک و نام مخزن تنظیم نشده');
    const p = `/repos/${gh.owner}/${gh.repo}/contents/${gh.path}?ref=${encodeURIComponent(gh.branch)}`;
    try {
      const data = await api('GET', p);
      return { sha: data.sha, content: b64ToUtf8(data.content || '') };
    } catch (e) {
      if (e.status === 404) return null;
      throw e;
    }
  }
  async function writeFile(contentStr, sha, message) {
    if (!configured()) throw new Error('مالک و نام مخزن تنظیم نشده');
    if (!gh.token) throw new Error('برای ارسال، توکن دسترسی لازم است');
    const p = `/repos/${gh.owner}/${gh.repo}/contents/${gh.path}`;
    const body = { message: message || ('sync: Opera.json — ' + new Date().toISOString()), content: utf8ToB64(contentStr), branch: gh.branch };
    if (sha) body.sha = sha;
    return api('PUT', p, body);
  }

  function setStatus(ES, status, msg) { ghState.status = status; ghState.message = msg || ''; refreshUI(ES); }

  async function push(ES, silent) {
    if (!configured()) { if (!silent) ES.toast('ابتدا تنظیمات GitHub را کامل کنید', 'error'); return false; }
    if (!gh.token)    { if (!silent) ES.toast('برای ارسال، توکن را وارد کنید', 'error'); return false; }
    setStatus(ES, 'syncing', 'در حال ارسال...');
    try {
      const file = await readFile();
      const sha = file ? file.sha : null;
      const payload = JSON.stringify(ES.buildPayload(), null, 2);
      try { await writeFile(payload, sha, 'sync: Opera.json از اسمارت الکترو'); }
      catch (e) {
        if (e.status === 409 || e.status === 422) {
          const fresh = await readFile();
          await writeFile(payload, fresh ? fresh.sha : null, 'sync: Opera.json از اسمارت الکترو');
        } else throw e;
      }
      gh.lastSync = new Date().toISOString(); saveConfig(ES);
      setStatus(ES, 'connected', 'ارسال موفق');
      if (!silent) ES.toast('اطلاعات به مخزن ارسال شد');
      return true;
    } catch (e) {
      setStatus(ES, 'error', e.message);
      if (!silent) ES.toast('ارسال ناموفق: ' + e.message, 'error');
      return false;
    }
  }

  async function pull(ES, silent) {
    if (!configured()) { if (!silent) ES.toast('ابتدا تنظیمات GitHub را کامل کنید', 'error'); return false; }
    setStatus(ES, 'syncing', 'در حال دریافت...');
    try {
      const file = await readFile();
      if (!file) {
        setStatus(ES, 'connected', 'فایلی در مخزن نیست');
        if (!silent) ES.toast('فایلی در مخزن پیدا نشد؛ ابتدا یک بار «ارسال به مخزن» را بزنید', 'error');
        return false;
      }
      const data = JSON.parse(file.content);
      ES.suppressSync = true;
      try { ES.applyPayload(data); } finally { ES.suppressSync = false; }
      gh.lastSync = new Date().toISOString(); saveConfig(ES);
      setStatus(ES, 'connected', 'دریافت موفق');
      if (!silent) ES.toast('اطلاعات از مخزن دریافت شد');
      return true;
    } catch (e) {
      setStatus(ES, 'error', e.message);
      if (!silent) ES.toast('دریافت ناموفق: ' + e.message, 'error');
      return false;
    }
  }

  async function testConn(ES) {
    if (!configured()) { ES.toast('مالک و نام مخزن را وارد کنید', 'error'); return false; }
    setStatus(ES, 'syncing', 'در حال بررسی...');
    try {
      await api('GET', `/repos/${gh.owner}/${gh.repo}`);
      await api('GET', `/repos/${gh.owner}/${gh.repo}/branches/${encodeURIComponent(gh.branch)}`);
      if (gh.token) {
        const me = await api('GET', '/user');
        setStatus(ES, 'connected', 'اتصال موفق — ' + (me.login || 'توکن معتبر'));
        ES.toast('اتصال و توکن معتبر است ✓');
      } else {
        setStatus(ES, 'connected', 'اتصال (فقط خواندن) برقرار است');
        ES.toast('اتصال برقرار است (برای نوشتن، توکن لازم است)');
      }
      return true;
    } catch (e) {
      setStatus(ES, 'error', e.message);
      ES.toast('اتصال ناموفق: ' + e.message, 'error');
      return false;
    }
  }

  function refreshUI(ES) {
    const enabled = configured();
    let cls = 'gh-pill', txt = 'آفلاین';
    if (ghState.status === 'syncing') { cls += ' sync'; txt = 'در حال همگام‌سازی'; }
    else if (ghState.status === 'error') { cls += ' err'; txt = 'خطای همگام‌سازی'; }
    else if (ghState.status === 'connected' || gh.lastSync) { cls += ' ok'; txt = 'متصل'; }

    const p1 = ES.$('#ghPill'), t1 = ES.$('#ghPillText');
    if (p1) p1.className = cls;
    if (t1) t1.textContent = txt;
    const p2 = ES.$('#ghPillSettings'), t2 = ES.$('#ghPillTextSettings');
    if (p2) p2.className = cls;
    if (t2) t2.textContent = txt;

    const last = ES.$('#ghLastSync');
    if (last) last.textContent = gh.lastSync
      ? 'آخرین همگام‌سازی موفق: ' + new Date(gh.lastSync).toLocaleString('fa-IR')
      : 'آخرین همگام‌سازی: —';

    const auto = ES.$('#ghAuto');
    if (auto) { auto.classList.toggle('on', gh.auto); auto.setAttribute('aria-checked', gh.auto); }

    const testBtn = ES.$('#ghTest'), pullBtn = ES.$('#ghPull'), pushBtn = ES.$('#ghPush');
    if (testBtn) testBtn.disabled = !enabled;
    if (pullBtn) pullBtn.disabled = !enabled;
    if (pushBtn) pushBtn.disabled = !enabled || !gh.token;
  }

  function fillForm(ES) {
    const map = { '#gh-owner': gh.owner, '#gh-repo': gh.repo, '#gh-branch': gh.branch, '#gh-path': gh.path, '#gh-token': gh.token };
    Object.keys(map).forEach(sel => { const el = ES.$(sel); if (el && el.value !== map[sel]) el.value = map[sel]; });
  }
  function readForm(ES) {
    gh.owner  = (ES.$('#gh-owner')?.value || '').trim();
    gh.repo   = (ES.$('#gh-repo')?.value || '').trim();
    gh.branch = (ES.$('#gh-branch')?.value || 'main').trim() || 'main';
    gh.path   = (ES.$('#gh-path')?.value || 'data/Opera.json').trim() || 'data/Opera.json';
    gh.token  = (ES.$('#gh-token')?.value || '').trim();
    saveConfig(ES); refreshUI(ES);
  }

  function scheduleAutoPush(ES) {
    if (!gh.auto || !configured() || !gh.token) return;
    clearTimeout(autoPushTimer);
    autoPushTimer = setTimeout(() => { push(ES, true); }, 2000);
  }
  function shouldAutoPull() {
    return gh.auto && configured();
  }

  window.ESGitHub = {
    push, pull, testConn, refreshUI, fillForm, readForm, scheduleAutoPush, shouldAutoPull,
    init(ES) {
      loadConfig(ES);
      ['gh-owner', 'gh-repo', 'gh-branch', 'gh-path', 'gh-token'].forEach(id => {
        const el = document.getElementById(id);
        if (el) el.addEventListener('input', () => readForm(ES));
      });
      ES.$('#ghToggleToken').addEventListener('click', () => {
        const t = ES.$('#gh-token');
        const isPass = t.type === 'password';
        t.type = isPass ? 'text' : 'password';
        ES.$('#ghToggleToken').style.color = isPass ? 'var(--accent)' : '';
      });
      ES.$('#ghTest').addEventListener('click', () => testConn(ES));
      ES.$('#ghPull').addEventListener('click', () => pull(ES, false));
      ES.$('#ghPush').addEventListener('click', () => push(ES, false));
      ES.$('#ghAuto').addEventListener('click', () => {
        gh.auto = !gh.auto; saveConfig(ES); refreshUI(ES);
        ES.toast(gh.auto ? 'همگام‌سازی خودکار فعال شد' : 'همگام‌سازی خودکار غیرفعال شد');
      });
      const pill1 = ES.$('#ghPill'); if (pill1) pill1.addEventListener('click', () => ES.go('settings'));
      const pill2 = ES.$('#ghPillSettings'); if (pill2) pill2.addEventListener('click', () => ES.go('settings'));
    }
  };
})();