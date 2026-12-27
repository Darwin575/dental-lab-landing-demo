import '../../core/app.js';

// Pre-select restoration type from URL query (?type=crown, etc.)
const typeParam = new URLSearchParams(window.location.search).get('type');
const caseTypeSelect = document.getElementById('case-type');
if (typeParam && caseTypeSelect) {
  caseTypeSelect.value = typeParam;
}

const form = document.getElementById('case-form');
const result = document.getElementById('form-result');

form?.addEventListener('submit', (event) => {
  event.preventDefault();
  if (result) {
    result.textContent = 'Demo case captured locally.';
  }
});
