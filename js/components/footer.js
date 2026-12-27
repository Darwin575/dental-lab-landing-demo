export function renderFooter(targetSelector = '#footer-slot') {
  const target = document.querySelector(targetSelector);
  if (!target) return;

  target.innerHTML = `
    <footer class="site-footer">
      <p><strong>Dental Lab Demo</strong></p>
      <p>
        A mobile-first UX prototype for dental laboratory services and case management.
      </p>
      <p>
        Independent demonstration project. Not affiliated with or operated by NovaDent Labs.
      </p>
      <a href="#top">Back to Top</a>
    </footer>
  `;
}
