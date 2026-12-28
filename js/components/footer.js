export function renderFooter(target = '#footer-slot') {
  const host =
    (typeof target === 'string' ? document.querySelector(target) : target) ||
    document.querySelector('footer.site-footer');
  if (!host) return null;

  host.classList.add('site-footer', 'navy-footer');
  host.innerHTML = `
    <p><strong>Digital Lab Portal</strong> · Clinic &amp; Admin Workspace</p>
    <a href="#top">Back to top</a>
  `;
  return host;
}
