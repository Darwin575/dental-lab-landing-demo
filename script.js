// ===== Config =====
const SUPABASE_URL = 'https://YOUR-PROJECT.supabase.co';
const SUPABASE_ANON_KEY = 'YOUR-ANON-KEY';

// ===== Feature: Theme Toggle =====
function initThemeToggle() {
  const btn = document.getElementById('theme-toggle');
  const saved = localStorage.getItem('theme');
  if (saved) document.documentElement.dataset.theme = saved;
  btn?.addEventListener('click', () => {
    const next = document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark';
    document.documentElement.dataset.theme = next;
    localStorage.setItem('theme', next);
  });
}

// ===== Feature: Case Submission =====
async function submitCase(formData) {
  // TODO: replace with real Supabase REST call
  // For now: simulate
  return { case_id: 'DL-2026-0001', status: 'received' };
}

function initCaseForm() {
  const form = document.getElementById('case-form');
  const result = document.getElementById('form-result');
  form?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const data = Object.fromEntries(new FormData(form));
    result.textContent = 'Submitting…';
    try {
      const res = await submitCase(data);
      result.textContent = `Case submitted: ${res.case_id}`;
    } catch (err) {
      result.textContent = `Error: ${err.message}`;
    }
  });
}

// ===== Feature: Case Tracking =====
async function trackCase(caseId) {
  // TODO: replace with real Supabase REST call
  return { case_id: caseId, status: 'in_production' };
}

function initTrackForm() {
  const form = document.getElementById('track-form');
  const result = document.getElementById('track-result');
  form?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const data = Object.fromEntries(new FormData(form));
    result.textContent = 'Looking up…';
    try {
      const res = await trackCase(data.case_id);
      result.textContent = `Status: ${res.status}`;
    } catch (err) {
      result.textContent = `Error: ${err.message}`;
    }
  });
}

// ===== Init =====
initThemeToggle();
initCaseForm();
initTrackForm();