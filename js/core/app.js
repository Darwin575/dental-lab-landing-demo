// js/core/app.js
import { renderHeader } from '../components/header.js';
import { renderFooter } from '../components/footer.js';

const THEME_KEY = 'portal-theme';

const PRODUCTS = [
  { id: 'fixed', no: '01', title: 'Fixed Prosthetics', blurb: 'Crowns, bridges, veneers, and inlays/onlays.', items: ['Zirconia crowns', 'Layered ceramic', 'Bridges', 'Veneers'] },
  { id: 'implants', no: '02', title: 'Implants', blurb: 'Custom abutments and screw-retained restorations.', items: ['Custom abutments', 'Screw-retained', 'Implant bridges'] },
  { id: 'removable', no: '03', title: 'Removable Prosthetics', blurb: 'Complete and partial dentures with repeatable records.', items: ['Complete dentures', 'Partial dentures', 'Relines & repairs'] },
  { id: 'appliances', no: '04', title: 'Digital Appliances', blurb: 'Retainers, night guards, and occlusal splints.', items: ['Retainers', 'Night guards', 'Occlusal splints'] },
];

const FAQS = [
  { q: 'Which scan formats are supported?', a: 'STL, PLY, and OBJ exports alongside case photos or share links.' },
  { q: 'How do clinics track a submitted case?', a: 'Use the generated reference code on the Track Case page.' },
  { q: 'Can I save a draft before submitting?', a: 'Yes, draft fields and FDI selections persist locally until submitted.' },
  { q: 'Where do clinic approvals happen?', a: 'Authorized staff manage queue triage inside the Admin console.' },
];

const esc = (v) =>
  String(v ?? '').replace(/[&<>"']/g, (c) => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#39;',
  }[c]));

function resolveTheme() {
  try {
    const saved = localStorage.getItem(THEME_KEY);
    if (saved === 'dark' || saved === 'light') return saved;
  } catch {
    // Ignore storage restrictions on static/private contexts
  }
  return window.matchMedia?.('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
}

function syncThemeButton(theme) {
  const btn = document.getElementById('theme-toggle');
  if (!btn) return;
  const isDark = theme === 'dark';
  btn.textContent = isDark ? '☀' : '☾';
  btn.setAttribute('aria-pressed', String(isDark));
  btn.setAttribute('aria-label', isDark ? 'Switch to light theme' : 'Switch to dark theme');
}

function applyTheme(theme, persist = false) {
  const next = theme === 'dark' ? 'dark' : 'light';
  document.documentElement.dataset.theme = next;
  syncThemeButton(next);
  if (persist) {
    try {
      localStorage.setItem(THEME_KEY, next);
    } catch {
      // Ignore storage write failures
    }
  }
}

function initTheme() {
  applyTheme(resolveTheme(), false);

  document.addEventListener('click', (e) => {
    if (!e.target.closest('#theme-toggle')) return;
    const current = document.documentElement.dataset.theme === 'dark' ? 'dark' : 'light';
    applyTheme(current === 'dark' ? 'light' : 'dark', true);
  });
}

function mountLandingSections() {
  const grid = document.getElementById('products-grid');
  const drawer = document.getElementById('product-drawer');
  const faqList = document.getElementById('faq-list');
  const dialog = document.getElementById('info-dialog');
  let activeId = null;

  const renderProducts = () => {
    if (!grid || !drawer) return;
    grid.innerHTML = PRODUCTS.map((p) => `
      <article class="product-card${p.id === activeId ? ' is-active' : ''}">
        <span class="font-mono2 product-no">${esc(p.no)}</span>
        <h3>${esc(p.title)}</h3>
        <p>${esc(p.blurb)}</p>
        <button type="button" class="btn btn-small btn-secondary" data-product-id="${esc(p.id)}" aria-expanded="${p.id === activeId}">
          ${p.id === activeId ? 'Hide Products' : 'View Products'}
        </button>
      </article>
    `).join('');

    const current = PRODUCTS.find((p) => p.id === activeId);
    drawer.hidden = !current;
    drawer.innerHTML = current ? `
      <div class="drawer-head">
        <h3><span class="font-mono2">${esc(current.no)}</span> ${esc(current.title)}</h3>
        <button type="button" class="btn btn-small btn-secondary" data-close-drawer>Hide</button>
      </div>
      <div class="drawer-chips">${current.items.map((i) => `<span>${esc(i)}</span>`).join('')}</div>
      <div class="drawer-foot">
        <span class="muted">Pair arch notes with FDI selection during intake.</span>
        <a href="./submit-case.html" class="btn-link">Submit this case type →</a>
      </div>
    ` : '';
  };

  grid?.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-product-id]');
    if (!btn) return;
    activeId = activeId === btn.dataset.productId ? null : btn.dataset.productId;
    renderProducts();
  });

  drawer?.addEventListener('click', (e) => {
    if (!e.target.closest('[data-close-drawer]')) return;
    activeId = null;
    renderProducts();
  });

  if (faqList) {
    faqList.innerHTML = FAQS.map((f, i) => `
      <div class="faq-item">
        <button type="button" class="faq-trigger" aria-expanded="${i === 0}">
          <span>0${i + 1} · ${esc(f.q)}</span>
          <span aria-hidden="true">${i === 0 ? '−' : '+'}</span>
        </button>
        <p class="faq-answer"${i === 0 ? '' : ' hidden'}>${esc(f.a)}</p>
      </div>
    `).join('');

    faqList.addEventListener('click', (e) => {
      const btn = e.target.closest('.faq-trigger');
      if (!btn) return;
      const open = btn.getAttribute('aria-expanded') === 'true';
      btn.setAttribute('aria-expanded', String(!open));
      if (btn.lastElementChild) btn.lastElementChild.textContent = open ? '+' : '−';
      if (btn.nextElementSibling) btn.nextElementSibling.hidden = open;
    });
  }

  document.addEventListener('click', (e) => {
    const trigger = e.target.closest('[data-open-modal]');
    const title = document.getElementById('dialog-title');
    const body = document.getElementById('dialog-body');
    if (!trigger || !dialog || !title || !body) return;

    const kind = trigger.dataset.openModal;
    if (kind === 'price') {
      title.textContent = 'Sample Rate Card';
      body.innerHTML = `<div class="dialog-stack"><p class="muted">Account pricing is set after onboarding.</p><button type="button" class="btn" id="dl-rate">Download Sample (.txt)</button><p id="dl-status" class="muted" role="status"></p></div>`;
      body.querySelector('#dl-rate')?.addEventListener('click', () => {
        const blob = new Blob([PRODUCTS.map((p) => `${p.no} ${p.title}: ${p.items.join(', ')}`).join('\n')], { type: 'text/plain' });
        const url = URL.createObjectURL(blob);
        const a = Object.assign(document.createElement('a'), { href: url, download: 'clinic-rate-card-sample.txt' });
        document.body.append(a); a.click(); a.remove(); URL.revokeObjectURL(url);
        const st = body.querySelector('#dl-status');
        if (st) st.textContent = 'Sample downloaded.';
      });
    } else if (kind === 'eligibility') {
      title.textContent = 'Scanner Readiness Check';
      body.innerHTML = `<div class="dialog-stack"><label class="dialog-field"><span>Monthly cases: <strong id="vol-num">25</strong></span><input id="vol-range" type="range" min="1" max="80" value="25"></label><button type="button" class="btn" id="eval-vol">Evaluate Fit</button><div id="vol-out" class="dialog-result" hidden></div></div>`;
      const range = body.querySelector('#vol-range');
      range?.addEventListener('input', () => { const el = body.querySelector('#vol-num'); if (el) el.textContent = range.value; });
      body.querySelector('#eval-vol')?.addEventListener('click', () => {
        const n = Number(range?.value || 0);
        const out = body.querySelector('#vol-out');
        if (!out) return;
        out.hidden = false;
        out.textContent = n >= 20 ? `At ~${n} cases/month, digital batch intake is a strong fit.` : `At ~${n} cases/month, per-case submissions with FDI charts fit well.`;
      });
    } else {
      title.textContent = 'Pickup & Dispatch Checklist';
      body.innerHTML = `<div class="dialog-stack"><ol><li>Label patient reference and FDI tooth numbers.</li><li>Attach STL/PLY/OBJ scans or share link.</li><li>Track progress using your case code.</li></ol><a href="./submit-case.html" class="btn">Open Submission Wizard</a></div>`;
    }

    dialog.showModal ? dialog.showModal() : dialog.setAttribute('open', '');
  });

  document.getElementById('dialog-close')?.addEventListener('click', () => {
    dialog?.close ? dialog.close() : dialog?.removeAttribute('open');
  });

  renderProducts();
}

export function initApp() {
  renderHeader();
  renderFooter();
  initTheme();
  mountLandingSections();
}

initApp();
