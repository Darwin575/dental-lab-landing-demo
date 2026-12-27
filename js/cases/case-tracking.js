import '../../core/app.js';

const form = document.getElementById('track-form');
const result = document.getElementById('track-result');

form?.addEventListener('submit', (event) => {
  event.preventDefault();
  const caseId = document.getElementById('case-id')?.value.trim();
  if (result) {
    result.textContent = caseId
      ? `Demo status for ${caseId}: Received at lab.`
      : 'Enter a case reference number.';
  }
});
