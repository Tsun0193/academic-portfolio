const toggle = document.querySelector('header button');

function setTheme(dark) {
  document.documentElement.classList.toggle('dark', dark);
  toggle.setAttribute('aria-pressed', String(dark));
}

toggle.hidden = false;
try {
  setTheme(localStorage.getItem('duy-theme') === 'dark');
} catch { /* Storage is optional. */ }
toggle.addEventListener('click', () => {
  const dark = !document.documentElement.classList.contains('dark');
  setTheme(dark);
  try {
    localStorage.setItem('duy-theme', dark ? 'dark' : 'light');
  } catch { /* The choice still applies to this page. */ }
});
