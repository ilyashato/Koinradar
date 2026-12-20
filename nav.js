// Telefonda alt menü: Kokpit · Kripto · Borsa · Makro · SAR · Lab · Quant · Uyarı (üstteki menünün kopyası; masaüstünde görünmez)
(() => {
  const top = document.querySelector('.mkt'); if (!top || document.querySelector('.bnav')) return;
  const I = {
    kripto: '<circle cx="12" cy="12" r="9"/><path d="M9.5 7.5v9M9.5 7.5h3.6a2.2 2.2 0 0 1 0 4.4H9.5m0 0h4.1a2.3 2.3 0 0 1 0 4.6H9.5M11 6v1.5M11 16.5V18"/>',
    borsa: '<path d="M4 20h16"/><path d="M7 16v-5M12 16V7M17 16v-8"/><path d="M5.5 11 10 6.5l3.5 3L19 4"/>',
    makro: '<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c2.6 2.6 3.8 5.6 3.8 9s-1.2 6.4-3.8 9c-2.6-2.6-3.8-5.6-3.8-9S9.4 5.6 12 3z"/>',
    kokpit: '<rect x="3" y="3" width="7.5" height="9" rx="1.6"/><rect x="13.5" y="3" width="7.5" height="5.5" rx="1.6"/><rect x="13.5" y="11.5" width="7.5" height="9.5" rx="1.6"/><rect x="3" y="15" width="7.5" height="6" rx="1.6"/>',
    lab: '<path d="M9 3h6M10 3v6.2L4.6 18.4A1.7 1.7 0 0 0 6 21h12a1.7 1.7 0 0 0 1.4-2.6L14 9.2V3"/><path d="M7.2 15h9.6"/>',
    uyari: '<path d="M12 3 2 20h20z"/><path d="M12 10v4"/><circle cx="12" cy="17" r=".8" fill="currentColor"/>',
    quant: '<path d="M4 20h16"/><path d="M6 16c2-6 4-6 6-2s4 2 6-8"/><circle cx="18" cy="6" r="1.2" fill="currentColor"/>',
    sar: '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><path d="M12 12 18.4 5.6"/><circle cx="12" cy="12" r="1.2" fill="currentColor"/>'
  };
  const nav = document.createElement('nav'); nav.className = 'bnav'; nav.setAttribute('aria-label', 'Piyasa');
  nav.innerHTML = [...top.querySelectorAll('a[data-m]')].map(a => { const m = a.dataset.m, on = a.getAttribute('aria-current') === 'page';
    return `<a href="${a.getAttribute('href')}"${on ? ' aria-current="page"' : ''}><span class="bi"><svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${I[m] || ''}</svg></span><span class="bl">${a.textContent.trim()}</span></a>`; }).join('');
  document.body.appendChild(nav); document.documentElement.classList.add('has-bnav');
  // page.html menüdeki aktif öğeyi sonradan işaretler: değişirse alttakine de yansıt
  new MutationObserver(() => top.querySelectorAll('a[data-m]').forEach((a, i) => { const b = nav.children[i]; if (!b) return; a.getAttribute('aria-current') === 'page' ? b.setAttribute('aria-current', 'page') : b.removeAttribute('aria-current'); })).observe(top, { subtree: true, attributes: true, attributeFilter: ['aria-current'] });
  top.dispatchEvent(new Event('x'));
  top.querySelectorAll('a[data-m]').forEach((a, i) => { if (a.getAttribute('aria-current') === 'page') nav.children[i].setAttribute('aria-current', 'page'); });
})();
