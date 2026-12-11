// Weekend lunches, optional recipe ingredients and list completeness.
// - Saturday and Sunday get a Lunch slot as well as the evening meal.
// - Any meal slot can hold extra meals (e.g. adults' meal + kids' meal).
// - Ingredients marked "optional" in a recipe are now offered at Finalise
//   (included by default, can be turned off) instead of being dropped.
// - Re-creating the list keeps items already ticked as bought.
// - The Shop screen flags agreed-meal ingredients missing from the list.
(function(){
  'use strict';
  if (typeof S === 'undefined' || typeof p !== 'function') return;

  const N = s => String(s || '').toLowerCase().replace(/[^a-z0-9]/g, '');
  const H = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const isWeekend = d => /^(sat|sun)/i.test(String(d && d.day || ''));
  const findMeal = n => (typeof meal === 'function' ? meal(n) : null);
  let slot = 'dinner';

  // ---------- Extra meals per slot (e.g. adults one meal, kids another) ----------
  // day.extras = [{ meal, status, slot: 'dinner'|'lunch', who, suggestedBy }]
  // day.whoFor / day.lunchWhoFor tag the main evening meal / lunch.
  const WHO = ['Everyone', 'Adults', 'Kids'];
  const extrasOf = d => (Array.isArray(d.extras) ? d.extras : []);
  const slotOn = (d, s) => s === 'dinner' || isWeekend(d);
  const whoLabel = w => (w && w !== 'Everyone' ? ' (' + w + ')' : '');

  // ---------- Agreed meals include weekend lunches and extra meals ----------
  window.agreed = function agreedWithLunchAndExtras(){
    const out = [];
    const push = (d, name, label) => { const m = findMeal(name); if (m) out.push({ d: { ...d, day: label, status: 'agreed' }, m }); };
    (p().days || []).forEach(d => {
      if (d.meal && d.status === 'agreed') push(d, d.meal, d.day + whoLabel(d.whoFor));
      if (isWeekend(d) && d.lunch && d.lunchStatus === 'agreed') push(d, d.lunch, d.day + ' lunch' + whoLabel(d.lunchWhoFor));
      extrasOf(d).forEach(x => {
        if (x.meal && x.status === 'agreed' && slotOn(d, x.slot)) push(d, x.meal, d.day + (x.slot === 'lunch' ? ' lunch' : '') + whoLabel(x.who));
      });
    });
    return out;
  };

  // ---------- Picking: slot is 'dinner', 'lunch', 'add:dinner', 'add:lunch' or 'extra:<n>' ----------
  const baseOpen = window.openDay;
  window.openDay = function openDayWithSlot(i, which){
    slot = typeof which === 'string' ? which : 'dinner';
    const r = baseOpen.apply(this, [i]);
    const d = p().days[i];
    const t = document.getElementById('pickTitle');
    if (t && d) {
      let label = slot === 'lunch' ? 'Lunch' : (isWeekend(d) ? 'Evening meal' : '');
      if (slot.startsWith('add:')) label = 'Another ' + (slot === 'add:lunch' ? 'lunch' : 'evening meal');
      if (slot.startsWith('extra:')) { const x = extrasOf(d)[+slot.slice(6)]; label = 'Swap ' + (x && x.slot === 'lunch' ? 'lunch' : 'evening meal') + whoLabel(x && x.who); }
      t.textContent = d.day + (label ? ' · ' + label : '');
    }
    return r;
  };

  const basePick = window.pick;
  window.pick = function pickWithSlot(n){
    const s = slot; slot = 'dinner';
    if (s === 'dinner') return basePick.apply(this, arguments);
    const d = p().days[dayIx];
    if (s === 'lunch') { d.lunch = n; d.lunchStatus = 'suggested'; d.lunchSuggestedBy = S.user; }
    else if (s.startsWith('add:')) {
      d.extras = extrasOf(d).concat([{ meal: n, status: 'suggested', slot: s.slice(4), who: 'Kids', suggestedBy: S.user }]);
      // When a second meal is added, the first one is most likely the adults' meal.
      if (s === 'add:dinner' && !d.whoFor) d.whoFor = 'Adults';
      if (s === 'add:lunch' && !d.lunchWhoFor) d.lunchWhoFor = 'Adults';
    } else if (s.startsWith('extra:')) {
      const x = extrasOf(d)[+s.slice(6)];
      if (x) { x.meal = n; x.status = 'suggested'; x.suggestedBy = S.user; }
    }
    S.finalItems = [];
    closeM('pick'); save(); render();
  };

  function changed(){ S.finalItems = []; save(); render(); }
  window.respondLunch = function(i, status){ const d = p().days[i]; if (!d) return; d.lunchStatus = status; d.lunchRespondedBy = S.user; changed(); };
  window.clearLunch = function(i){ const d = p().days[i]; if (!d) return; d.lunch = null; d.lunchStatus = null; d.lunchWhoFor = null; changed(); };
  window.respondExtra = function(i, n, status){ const x = extrasOf(p().days[i] || {})[n]; if (!x) return; x.status = status; x.respondedBy = S.user; changed(); };
  window.removeExtra = function(i, n){ const d = p().days[i]; if (!d) return; d.extras = extrasOf(d).filter((_, k) => k !== n); changed(); };
  const nextWho = w => WHO[(WHO.indexOf(w || 'Everyone') + 1) % WHO.length];
  window.cycleWho = function(i, what){
    const d = p().days[i]; if (!d) return;
    if (what === 'dinner') d.whoFor = nextWho(d.whoFor);
    else if (what === 'lunch') d.lunchWhoFor = nextWho(d.lunchWhoFor);
    else { const x = extrasOf(d)[+what]; if (x) x.who = nextWho(x.who); }
    changed();
  };

  const rowStyle = 'border-top:1px dashed var(--line);margin-top:10px;padding-top:10px;display:flex;justify-content:space-between;gap:8px;align-items:center;flex-wrap:wrap';
  const whoBtn = (i, what, w) => '<button class="btn small alt" title="Who is it for? Tap to change" onclick="cycleWho(' + i + ',\'' + what + '\')">For: ' + H(w || 'Everyone') + '</button>';
  const addBtn = (i, s) => '<div style="margin-top:8px"><button class="btn small alt" onclick="openDay(' + i + ',\'add:' + s + '\')">+ Add another ' + (s === 'lunch' ? 'lunch' : 'meal') + '</button></div>';

  function extraRows(d, i, s){
    return extrasOf(d).map((x, n) => {
      if (x.slot !== s) return '';
      const btns = '<button class="btn small" onclick="openDay(' + i + ',\'extra:' + n + '\')">Swap</button>' +
        (x.status === 'suggested' ? ' <button class="btn small" onclick="respondExtra(' + i + ',' + n + ',\'agreed\')">Agree</button> <button class="btn small red" onclick="respondExtra(' + i + ',' + n + ',\'rejected\')">Reject</button>' : '') +
        ' ' + whoBtn(i, n, x.who) +
        ' <button class="btn small red" onclick="removeExtra(' + i + ',' + n + ')">Remove</button>';
      return '<div class="extraRow" style="' + rowStyle + '"><div><b>+ ' + H(x.meal) + H(whoLabel(x.who)) + '</b><div class="muted">' + H(x.status || 'suggested') + '</div></div><div>' + btns + '</div></div>';
    }).join('');
  }

  function dinnerBlock(d, i){
    const hasExtras = extrasOf(d).some(x => x.slot === 'dinner');
    const tag = d.meal && (hasExtras || (d.whoFor && d.whoFor !== 'Everyone')) ? '<div style="margin-top:8px">' + whoBtn(i, 'dinner', d.whoFor) + '</div>' : '';
    return '<div class="planExtras">' + tag + extraRows(d, i, 'dinner') + (d.meal ? addBtn(i, 'dinner') : '') + '</div>';
  }

  function lunchBlock(d, i){
    const status = d.lunch ? (d.lunchStatus || 'suggested') : 'choose a lunch';
    const hasExtras = extrasOf(d).some(x => x.slot === 'lunch');
    const btns = '<button class="btn small" onclick="openDay(' + i + ',\'lunch\')">' + (d.lunch ? 'Swap' : 'Pick') + '</button>' +
      (d.lunch && d.lunchStatus === 'suggested' ? ' <button class="btn small" onclick="respondLunch(' + i + ',\'agreed\')">Agree</button> <button class="btn small red" onclick="respondLunch(' + i + ',\'rejected\')">Reject</button>' : '') +
      (d.lunch && (hasExtras || (d.lunchWhoFor && d.lunchWhoFor !== 'Everyone')) ? ' ' + whoBtn(i, 'lunch', d.lunchWhoFor) : '') +
      (d.lunch ? ' <button class="btn small alt" onclick="clearLunch(' + i + ')">Clear</button>' : '');
    return '<div class="lunchRow"><div style="' + rowStyle + '">' +
      '<div><b>Lunch: ' + H(d.lunch || 'No lunch') + H(d.lunch ? whoLabel(d.lunchWhoFor) : '') + '</b><div class="muted">' + H(status) + '</div></div><div>' + btns + '</div></div>' +
      extraRows(d, i, 'lunch') + (d.lunch ? addBtn(i, 'lunch') : '') + '</div>';
  }

  function decoratePlan(){
    const plan = document.getElementById('planDays'); if (!plan) return;
    const cards = [...plan.children].filter(el => el.classList.contains('card'));
    (p().days || []).forEach((d, i) => {
      const card = cards[i]; if (!card) return;
      const title = card.querySelector('.between b');
      if (title && !title.dataset.slot) {
        title.dataset.slot = '1';
        if (isWeekend(d)) title.textContent = title.textContent.replace(/^(\w+):/, '$1 evening:');
        if (d.meal) title.textContent += whoLabel(d.whoFor);
      }
      card.querySelectorAll('.planExtras,.lunchRow').forEach(el => el.remove());
      card.insertAdjacentHTML('beforeend', dinnerBlock(d, i) + (isWeekend(d) ? lunchBlock(d, i) : ''));
    });
  }

  function decorateHome(){
    const cells = document.querySelectorAll('#days .day');
    (p().days || []).forEach((d, i) => {
      const cell = cells[i]; if (!cell || cell.dataset.extrasDone) return;
      cell.dataset.extrasDone = '1';
      const mini = (text, dashed) => {
        const div = document.createElement('div');
        div.className = 'meal';
        div.style.cssText = 'font-weight:700;color:var(--muted)' + (dashed ? ';border-top:1px dashed var(--line);padding-top:4px' : '');
        div.textContent = text;
        cell.appendChild(div);
      };
      extrasOf(d).filter(x => x.slot === 'dinner' && x.meal).forEach(x => mini('+ ' + x.meal));
      if (isWeekend(d)) {
        mini('L: ' + (d.lunch || '—'), true);
        extrasOf(d).filter(x => x.slot === 'lunch' && x.meal).forEach(x => mini('+ ' + x.meal));
      }
    });
  }

  const baseRenderPlan = window.renderPlan;
  window.renderPlan = function(){ const r = baseRenderPlan.apply(this, arguments); decoratePlan(); return r; };

  // ---------- Optional ingredients ----------
  const optKey = x => N(x.name) + '|' + (x.unit || '');
  function optionalItems(){
    S.skipOptional = S.skipOptional || {};
    return combine('optional');
  }
  window.toggleOptional = function(k){
    S.skipOptional = S.skipOptional || {};
    S.skipOptional[k] = !S.skipOptional[k];
    save(); renderFinal();
  };

  function paintOptional(){
    const staples = document.getElementById('staples'); if (!staples) return;
    let box = document.getElementById('optionalFinal');
    if (!box) {
      const card = document.createElement('div');
      card.className = 'card';
      card.innerHTML = '<b>Optional extras</b><div class="muted">From the recipes. Included automatically. Turn off anything you don’t want.</div><div id="optionalFinal"></div>';
      staples.closest('.card').after(card);
      box = document.getElementById('optionalFinal');
    }
    box.innerHTML = optionalItems().map(x => {
      const k = optKey(x), skip = !!S.skipOptional[k];
      return '<div class="item"><div><b>' + H(qt(x) + ' ' + cap(x.name)) + '</b><div class="muted">' + (skip ? 'Will not be added' : 'Will be added') + ' · ' + H((x.source || []).join(', ')) + '</div></div>' +
        '<button class="btn small ' + (skip ? 'alt' : 'red') + '" onclick="toggleOptional(\'' + H(k).replace(/&#39;/g, "\\'") + '\')">' + (skip ? 'Add' : 'Don’t add') + '</button></div>';
    }).join('') || '<p class="muted">No optional extras.</p>';
  }

  const baseRenderFinal = window.renderFinal;
  window.renderFinal = function(){ const r = baseRenderFinal.apply(this, arguments); paintOptional(); return r; };

  function addInto(list, x){
    const k = optKey(x);
    const hit = list.find(y => optKey(y) === k);
    const src = Array.isArray(x.source) ? x.source : [x.source].filter(Boolean);
    if (!hit) { list.push({ ...x, source: src.slice() }); return; }
    if (hit.qty !== '' && x.qty !== '' && !isNaN(+hit.qty) && !isNaN(+x.qty)) hit.qty = String(Math.round((+hit.qty + +x.qty) * 100) / 100);
    const hs = Array.isArray(hit.source) ? hit.source : [hit.source].filter(Boolean);
    hit.source = hs.concat(src.filter(s => !hs.includes(s)));
  }

  // ---------- Create list: add optional extras and keep bought ticks ----------
  const baseCreate = window.createList;
  window.createList = function createListComplete(){
    ensureFinalItems();
    const before = {};
    (S.items || []).forEach(i => { if (i.status === 'bought') before[N(i.name) + '|' + String(i.unit || '').toLowerCase()] = true; });
    const saved = S.finalItems;
    const withOptional = saved.map(x => ({ ...x, source: Array.isArray(x.source) ? x.source.slice() : x.source }));
    optionalItems().forEach(x => { if (!S.skipOptional[optKey(x)]) addInto(withOptional, x); });
    S.finalItems = withOptional;
    try { baseCreate.apply(this, arguments); }
    finally { S.finalItems = saved; }
    (S.items || []).forEach(i => { if (before[N(i.name) + '|' + String(i.unit || '').toLowerCase()]) i.status = 'bought'; });
    save(); renderShop();
  };

  // ---------- Shop screen: warn when agreed meals have items missing ----------
  function missingFromList(){
    const have = new Set((S.items || []).map(i => N(i.name)));
    S.skipOptional = S.skipOptional || {};
    const expected = combine('required').concat(combine('optional').filter(x => !S.skipOptional[optKey(x)]));
    const seen = new Set();
    return expected.filter(x => { const k = N(x.name); if (have.has(k) || seen.has(k)) return false; seen.add(k); return true; });
  }

  const baseRenderShop = window.renderShop;
  window.renderShop = function(){
    const r = baseRenderShop.apply(this, arguments);
    try {
      const list = document.getElementById('list');
      if (list && (S.items || []).length) {
        const miss = missingFromList();
        if (miss.length) {
          list.insertAdjacentHTML('afterbegin', '<div class="card" style="background:var(--yellow)"><b>' + miss.length + ' recipe item' + (miss.length === 1 ? '' : 's') + ' not on this list</b>' +
            '<div class="muted" style="margin:6px 0 10px">' + H(miss.slice(0, 8).map(x => cap(x.name)).join(', ') + (miss.length > 8 ? '…' : '')) + '</div>' +
            '<button class="btn small" onclick="createList()">Update list</button> <span class="hint">Keeps your ticks and manual items.</span></div>');
        }
      }
    } catch (e) { console.warn('missing items check failed', e); }
    return r;
  };

  const baseRender = window.render;
  window.render = function(){ const r = baseRender.apply(this, arguments); decorateHome(); return r; };

  render();
})();
