/* SMART ELECTRO — Auth module */
(function () {
  'use strict';


  const _enc = '6b0f412e56'.match(/.{2}/g).map(h => parseInt(h, 16));
  const _key = [90, 60, 113, 29, 102];

  function verifyPassword(input) {
    if (typeof input !== 'string' || input.length !== _enc.length) return false;
    for (let i = 0; i < _enc.length; i++) {
      if ((input.charCodeAt(i) ^ _key[i]) !== _enc[i]) return false;
    }
    return true;
  }

  async function showApp(ES) {
    ES.$('#loginScreen').classList.add('hidden');
    ES.$('#app').classList.remove('hidden');
    ES.renderAll();
    if (window.ESInvoice) window.ESInvoice.renderSheet(ES);
    if (window.ESGitHub) {
      window.ESGitHub.fillForm(ES);
      window.ESGitHub.refreshUI(ES);
    }
    ES.go('dashboard');
    if (window.ESGitHub && window.ESGitHub.shouldAutoPull(ES)) {
      await window.ESGitHub.pull(ES, true);
    }
  }

  window.ESAuth = {
    verifyPassword,
    init(ES) {
      const form = ES.$('#loginForm');
      const pass = ES.$('#passInput');
      const err  = ES.$('#loginError');
      const note = ES.$('#loginNote');

      ES.$('#togglePass').addEventListener('click', () => {
        const isPass = pass.type === 'password';
        pass.type = isPass ? 'text' : 'password';
        ES.$('#togglePass').style.color = isPass ? 'var(--accent)' : '';
      });

      form.addEventListener('submit', async (e) => {
        e.preventDefault();
        if (verifyPassword(pass.value)) {
          sessionStorage.setItem(ES.AUTH_KEY, '1');
          err.classList.remove('show');
          await showApp(ES);
          ES.toast('خوش آمدید 👋');
        } else {
          err.textContent = 'رمز عبور اشتباه است. دوباره تلاش کنید.';
          err.classList.add('show');
          pass.value = ''; pass.focus();
          const card = ES.$('.login-card');
          card.style.animation = 'none'; void card.offsetWidth;
          card.style.animation = 'rise .4s cubic-bezier(.2,.8,.2,1)';
        }
      });

      ES.$('#loginFile').addEventListener('change', async (e) => {
        const file = e.target.files && e.target.files[0]; if (!file) return;
        note.className = 'login-note'; note.textContent = 'در حال خواندن فایل...';
        try {
          const count = await ES.importBackup(file);
          note.className = 'login-note';
          note.textContent = `✔ ${ES.fmt(count)} کالا با موفقیت بازیابی شد.`;
        } catch (err2) {
          note.className = 'login-note err';
          note.textContent = '✖ ' + err2.message;
        } finally { e.target.value = ''; }
      });

      if (sessionStorage.getItem(ES.AUTH_KEY) === '1') showApp(ES);
    }
  };
})();