import { renderHeader } from '../components/header.js';
import { renderFooter } from '../components/footer.js';

const PRODUCTS = [
  {
    id: 'fixed',
    no: '01',
    title: 'Fixed Prosthetics',
    blurb: 'Crowns, bridges, veneers, and inlays/onlays tailored to preparation and shade notes.',
    items: ['Full-contour zirconia crowns', 'Layered ceramic crowns', 'Bridges', 'Veneers', 'Inlays & onlays'],
    note: 'Include STL, PLY, or OBJ scans with margin and shade details.',
  },
  {
    id: 'implants',
    no: '02',
    title: 'Implants',
    blurb: 'Custom abutments and screw-retained restorations aligned to your scan-body workflow.',
    items: ['Custom abutments', 'Screw-retained crowns', 'Implant bridges', 'Scan-body workflows'],
    note: 'Specify implant platform and emergence notes in the case form.',
  },
  {
    id: 'removable',
    no: '03',
    title: 'Removable Prosthetics',
    blurb: 'Complete and partial dentures with structured digital records for repeatable remakes.',
    items: ['Complete dentures', 'Partial dentures', 'Digital try-ins', 'Relines & repairs'],
    note: 'Keep reference IDs handy for follow-up adjustments.',
  },
  {
    id: 'appliances',
    no: '04',
    title: 'Digital Appliances',
    blurb: 'Retainers, night guards, and occlusal appliances built from your stored case data.',
    items: ['Retainers', 'Night guards', 'Occlusal splints', 'Whitening trays'],
    note: 'Pair arch selections with the FDI chart during intake.',
  },
];

const FAQS = [
  {
    q: 'Which scan formats are supported for case intake?',
    a: 'Standard workflows accept STL, PLY, and OBJ exports alongside case photos and an optional external share link in Step 3.',
  },
  {
    q: 'How do clinics track a submitted case?',
    a: 'Each submission generates a tracking code you can look up on the Track Case page.',
  },
  {
    q: 'Can I save a draft before attaching files?',
    a: 'Yes. Draft fields and FDI tooth selections persist locally in your browser until you submit.',
  },
  {
    q: 'Where do clinic approvals and triage happen?',
    a: 'Approved clinic accounts and lab staff manage queue triage inside the Admin console.',
  },
];

function escapeHtml(v) {
  return String(v ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

function initLandingInteractions() {
  const grid = document.getElementById('products-grid');
  const drawer = document.getElementById('product-drawer');
  const faqList = document.getElementById('faq-list');
  const dialog = document.getElementById('info-dialog');

  if (grid && drawer) {
    let activeId = null;
    const paint = () => {
      grid.innerHTML = PRODUCTS.map((item) => `
        <article class="product-card${item.id === activeId ? ' is-active' : ''}">
          <span class="font-mono2 product-no">${escapeHtml(item.no)}</span>
          <h3 class="font-display">${escapeHtml(item.title)}</h3>
          <p>${escapeHtml(item.blurb)}</p>
          <button type="button" class="btn btn-small btn-secondary" data-product-id="${escapeHtml(item.id)}" aria-expanded="${item.id === activeId}">
            ${item.id === activeId ? 'Hide Products' : 'View Products'}
          </button>
        </article>
      `).join('');

      const prod = PRODUCTS.find((p) => p.id === activeId);
      if (!prod) {
        drawer.hidden = true;
        drawer.innerHTML = '';
        return;
      }
      drawer.hidden = false;
      drawer.innerHTML = `
        <div class="drawer-head">
          <h3 class="font-display"><span class="font-mono2">${escapeHtml(prod.no)}</span> ${escapeHtml(prod.title)}</h3>
          <button type="button" class="btn btn-small btn-secondary" data-close-drawer>Hide</button>
        </div>
        <div class="drawer-chips">${prod.items.map((i) => `<span>${escapeHtml(i)}</span>`).join('')}</div>
        <div class="drawer-foot">
          <span>${escapeHtml(prod.note)}</span>
          <a href="./submit-case.html" class="btn-link">Submit this case type →</a>
        </div>
      `;
      drawer.querySelector('[data-close-drawer]')?.addEventListener('click', () => {
        activeId = null;
        paint();
      });
    };

    grid.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-product-id]');
      if (!btn) return;
      activeId = activeId === btn.dataset.productId ? null : btn.dataset.productId;
      paint();
    });
    paint();
  }

  if (faqList) {
    faqList.innerHTML = FAQS.map((f, i) => `
      <div class="faq-item">
        <button type="button" class="faq-trigger" aria-expanded="${i === 0}">
          <span>0${i + 1} · ${escapeHtml(f.q)}</span>
          <span aria-hidden="true">${i === 0 ? '−' : '+'}</span>
        </button>
        <p class="faq-answer"${i === 0 ? '' : ' hidden'}>${escapeHtml(f.a)}</p>
      </div>
    `).join('');

    faqList.addEventListener('click', (e) => {
      const btn = e.target.closest('.faq-trigger');
      if (!btn) return;
      const panel = btn.nextElementSibling;
      const open = btn.getAttribute('aria-expanded') === 'true';
      btn.setAttribute('aria-expanded', String(!open));
      if (btn.lastElementChild) btn.lastElementChild.textContent = open ? '+' : '−';
      if (panel) panel.hidden = open;
    });
  }

  if (dialog) {
    const titleEl = document.getElementById('dialog-title');
    const bodyEl = document.getElementById('dialog-body');
    const closeBtn = document.getElementById('dialog-close');

    document.addEventListener('click', (e) => {
      const trigger = e.target.closest('[data-open-modal]');
      if (!trigger || !titleEl || !bodyEl) return;
      const kind = trigger.dataset.openModal;

      if (kind === 'price') {
        titleEl.textContent = 'Sample Rate Card';
        bodyEl.innerHTML = `
          <div class="dialog-stack">
            <p class="muted">Account-specific pricing is configured after onboarding.</p>
            <button type="button" class="btn" id="dl-sample">Download Sample (.txt)</button>
            <p id="dl-msg" class="muted" role="status"></p>
          </div>
        `;
        bodyEl.querySelector('#dl-sample')?.addEventListener('click', () => {
          const blob = new Blob([PRODUCTS.map((p) => `${p.no} ${p.title}: ${p.items.join(', ')}`).join('\n')], { type: 'text/plain' });
          const url = URL.createObjectURL(blob);
          const a = Object.assign(document.createElement('a'), { href: url, download: 'clinic-rate-card-sample.txt' });
          document.body.append(a);
          a.click();
          a.remove();
          URL.revokeObjectURL(url);
          const msg = bodyEl.querySelector('#dl-msg');
          if (msg) msg.textContent = 'Sample rate card downloaded.';
        });
      } else if (kind === 'eligibility') {
        titleEl.textContent = 'Scanner Readiness Check';
        bodyEl.innerHTML = `
          <div class="dialog-stack">
            <label class="dialog-field">
              <span>Monthly cases: <strong id="vol-val">25</strong></span>
              <input id="vol-range" type="range" min="1" max="80" value="25">
            </label>
            <button type="button" class="btn" id="eval-fit">Evaluate Fit</button>
            <div id="fit-out" class="dialog-result" hidden></div>
          </div>
        `;
        const range = bodyEl.querySelector('#vol-range');
        range?.addEventListener('input', () => {
          const el = bodyEl.querySelector('#vol-val');
          if (el) el.textContent = range.value;
        });
        bodyEl.querySelector('#eval-fit')?.addEventListener('click', () => {
          const n = Number(range?.value || 0);
          const out = bodyEl.querySelector('#fit-out');
          if (!out) return;
          out.hidden = false;
          out.textContent = n >= 20
            ? `At ~${n} cases/month, digital scan intake and batch scheduling fit well.`
            : `At ~${n} cases/month, per-case portal submissions with FDI charts are a clean start.`;
        });
      } else {
        titleEl.textContent = 'Pickup & Dispatch Checklist';
        bodyEl.innerHTML = `
          <div class="dialog-stack">
            <ol>
              <li>Label patient reference and FDI tooth numbers.</li>
              <li>Attach STL/PLY/OBJ scans or share link in Step 3.</li>
              <li>Track status updates with your case code.</li>
            </ol>
            <a href="./submit-case.html" class="btn">Open Submission Wizard</a>
          </div>
        `;
      }

      if (typeof dialog.showModal === 'function') dialog.showModal();
      else dialog.setAttribute('open', '');
    });

    closeBtn?.addEventListener('click', () => {
      if (typeof dialog.close === 'function') dialog.close();
      else dialog.removeAttribute('open');
    });
  }
}

export function initApp() {
  renderHeader();
  renderFooter();
  initLandingInteractions();
}

initApp();
