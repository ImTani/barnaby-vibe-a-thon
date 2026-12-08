/* The app's frame, filled in as app.js fills it at start (APP3): the mark and name, What he can do, the bar's tools,
 * the composer's controls, the marks on past work lines. Pages write the rest of the real markup themselves. */
(function () {
  const M = window.Mock, $ = M.$;
  window.Shell = {
    fill(opts = {}) {
      const brand = $('.brand');
      if (brand && !brand.firstChild) brand.innerHTML = `${M.mark(false)}<span>Barnaby</span>`;
      const tm = $('#toggle-map');
      if (tm && !tm.firstChild) { tm.innerHTML = `${M.icon('plan')}<span class="lab">What he can do</span>`; tm.setAttribute('aria-expanded', String(!!opts.chipOpen)); }
      const tools = $('.tbar-tools');
      if (tools && !tools.firstChild) {
        const b = (cls, ico, label) => `<button class="icon-btn ${cls}" type="button" aria-label="${label}" title="${label}">${M.icon(ico)}</button>`;
        tools.innerHTML = b('newconv', 'new', 'New conversation') + b('theme', 'moon', 'Dark mode') + b('settings', 'sliders', 'Settings') + b('panel', 'panel', 'Side panel') + (opts.person || '');
      }
      const plus = $('.input .plus'); if (plus && !plus.firstChild) plus.innerHTML = M.icon('plus');
      const talk = $('#talk'); if (talk && !talk.querySelector('.mic')) talk.insertAdjacentHTML('afterbegin', M.icon('mic', 'mic'));
      const send = $('#ask-form button'); if (send && !send.querySelector('.ico')) send.insertAdjacentHTML('afterbegin', M.icon('send'));
      M.$$('.m-slot-mark').forEach(n => n.outerHTML = M.mark(true));
      M.$$('.m-slot-chev').forEach(n => n.outerHTML = M.icon('chev', 'act-chev'));
      M.$$('[data-icon]').forEach(n => { if (!n.firstChild) n.innerHTML = M.icon(n.dataset.icon); });
    },
  };
})();
