import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(here, '..');
const out = path.join(here, 'dist');
fs.rmSync(out, { recursive: true, force: true });
fs.mkdirSync(out, { recursive: true });

let html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');

// Remove web-hosted font loading; use the device's installed Arabic fonts.
html = html.replace(/<link[^>]+fonts\\.googleapis\\.com[^>]*>/gi, '');

// Replace the Firebase / Cloudflare login and sync module with a local-only store.
const localAdapter = `<script>
(() => {
  const KEY = 'hawaryfresh-offline-ledger-v1';
  const read = () => {
    try { const v = JSON.parse(localStorage.getItem(KEY) || 'null'); return v && typeof v === 'object' ? v : null; }
    catch (_) { return null; }
  };
  const write = (value) => {
    try {
      localStorage.setItem(KEY, JSON.stringify(value || {d:{},pr:{}}));
      const badge = document.getElementById('sy');
      if (badge) badge.textContent = '📴 حفظ محلي';
      return true;
    } catch (e) {
      alert('تعذر حفظ البيانات على هذا الجهاز: ' + (e.message || e));
      return false;
    }
  };
  const initial = read() || { d: {}, pr: {} };
  window.setKhrData(initial);
  window.persistLocalBook = (data) => write(data);
  window.firebaseSave = () => write(window.getKhrData());
  window.firebaseSaveNow = async () => write(window.getKhrData());
  window.firebaseSyncNow = () => {
    alert('هذه نسخة مستقلة بلا استضافة. البيانات محفوظة على هذا الجهاز فقط، ولا توجد مزامنة سحابية.');
    return Promise.resolve(true);
  };
  window.firebaseLogin = () => alert('هذه النسخة تعمل محليًا ولا تستخدم تسجيل Google.');
  window.firebaseLogout = () => {};
  window.googleLogin = window.firebaseLogin;
  window.googleLogout = window.firebaseLogout;
  window.sched = window.firebaseSave;
  document.body.classList.remove('auth-locked', 'viewer-mode');
  const gate = document.getElementById('authGate');
  if (gate) gate.remove();
  const login = document.getElementById('googleLogin');
  if (login) { const card = login.closest('.card'); if (card) card.style.display = 'none'; }
  const admin = document.getElementById('viewerAdminPanel');
  if (admin) admin.style.display = 'none';
  const status = document.getElementById('googleStatus');
  if (status) status.style.display = 'none';
  const badge = document.getElementById('sy');
  if (badge) badge.textContent = '📴 حفظ محلي';
  window.addEventListener('pagehide', () => write(window.getKhrData()));
})();
</script>`;
const modulePattern = /<script type="module">[\\s\\S]*?<\\/script>/i;
if (!modulePattern.test(html)) throw new Error('Firebase module script was not found; refusing to create an incomplete offline build.');
html = html.replace(modulePattern, localAdapter);

// The PDF libraries are packaged locally so PDF export does not need a CDN.
html = html.replace('https://cdnjs.cloudflare.com/ajax/libs/html2canvas/1.4.1/html2canvas.min.js', './vendor/html2canvas.min.js');
html = html.replace('https://cdnjs.cloudflare.com/ajax/libs/jspdf/2.5.1/jspdf.umd.min.js', './vendor/jspdf.umd.min.js');

// Remove the PWA service-worker / install prompt block. Native packages are installed normally.
html = html.replace(/<script>\\s*\\/\\* PWA shell:[\\s\\S]*?<\\/script>/i, '');
html = html.replace(/<link rel="manifest"[^>]*>/i, '');
html = html.replace(/<button id="installApp"[^>]*>[\\s\\S]*?<\\/button>/i, '');

fs.writeFileSync(path.join(out, 'index.html'), html, 'utf8');
for (const name of ['hawary-logo.png', 'sina-pure-logo.svg', 'hwary-colors-dark.css']) {
  const src = path.join(root, name);
  if (fs.existsSync(src)) fs.copyFileSync(src, path.join(out, name));
}
const icons = path.join(root, 'icons');
if (fs.existsSync(icons)) fs.cpSync(icons, path.join(out, 'icons'), { recursive: true });
const vendor = path.join(out, 'vendor');
fs.mkdirSync(vendor, { recursive: true });
fs.copyFileSync(path.join(here, 'node_modules/html2canvas/dist/html2canvas.min.js'), path.join(vendor, 'html2canvas.min.js'));
fs.copyFileSync(path.join(here, 'node_modules/jspdf/dist/jspdf.umd.min.js'), path.join(vendor, 'jspdf.umd.min.js'));
console.log('Offline app prepared at ' + out);
