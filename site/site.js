// Menus close on outside click and Escape.
const menus = document.querySelectorAll('details.menu');
const close = (except) => menus.forEach((menu) => { if (menu !== except) menu.open = false; });
document.addEventListener('click', (event) => close(event.target.closest('details.menu')));
document.addEventListener('keydown', (event) => event.key === 'Escape' && close());

// An explicit language choice wins over the browser language.
for (const link of document.querySelectorAll('[data-lang]')) {
  link.addEventListener('click', () => localStorage.setItem('lang', link.dataset.lang));
}

// The install buttons wear the icon of the visitor's browser.
const agent = navigator.userAgent;
const browser = agent.includes('Firefox') ? 1 : 0;
for (const menu of menus) {
  const slot = menu.querySelector('.browser');
  if (slot) slot.innerHTML = menu.querySelector('.items').children[browser].querySelector('img').outerHTML;
}
