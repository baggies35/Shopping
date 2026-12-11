// Weekend lunches, optional recipe ingredients and list completeness.
// - Saturday and Sunday get a Lunch slot as well as the evening meal.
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

  // ---------- Agreed meals now include weekend lunches ----------
  window.agreed = function agreedWithLunch(){
    const out = [];
    (p().days || []).forEach(d => {
      const m = findMeal(d.meal);
      if (m && d.status === 'agreed') out.push({ d, m });
      if (isWeekend(d) && d.lunch && d.lunchStatus === 'agreed') {
        const lm = findMeal(d.lunch);
        if (lm) out.push({ d: { ...d, day: d.day + ' lunch', status: 'agreed' }, m: lm });
      }
    });
    return out;
  };

  // ---------- Picking a lunch ----------
  const baseOpen = window.openDay;
  window.openDay = function openDayWithSlot(i, which){
    slot = which === 'lunch' ? 'lunch' : 'dinner';
    const r = baseOpen.apply(this, [i]);
    const d = p().days[i];
    const t = document.getElementById('pickTitle');
    if (t && d && isWeekend(d)) t.textContent = d.day + (slot === 'lunch' ? ' · Lunch' : ' · Evening meal');
    return r;
  };

  const basePick = window.pick;
  window.pick = function pickWithSlot(n){
    if (slot !== 'lunch') return basePick.apply(this, arguments);
    slot = 'dinner';
    const d = p().days[dayIx];
    d.lunch = n; d.lunchStatus = 'suggested'; d.lunchSuggestedBy = S.user;
    S.finalItems = [];
    closeM('pick'); save(); render();
  };

  window.respondLunch = function(i, status){
    const d = p().days[i]; if (!d) return;
    d.lunchStatus = status; d.lunchRespondedBy = S.user;
    S.finalItems = []; save(); render();
  };
  window.clearLunch = function(i){
    const d = p().days[i]; if (!d) return;
    d.lunch = null; d.lunchStatus = null;
    S.finalItems = []; save(); render();
  };

  function lunchRow(d, i){
    const status = d.lunch ? (d.lunchStatus || 'suggested') : 'choose a lunch';
    const btns = '<button class="btn small" onclick="openDay(' + i + ',\'lunch\')">' + (d.lunch ? 'Swap' : 'Pick') + '</button>' +
      (d.lunch && d.lunchStatus === 'suggested' ? ' <button class="btn small" onclick="respondLunch(' + i + ',\'agreed\')">Agree</button> <button class="btn small red" onclick="respondLunch(' + i + ',\'rejected\')">Reject</button>' : '') +
      (d.lunch ? ' <button class="btn small alt" onclick="clearLunch(' + i + ')">Clear</button>' : '');
    return '<div class="lunchRow" style="border-top:1px dashed var(--line);margin-top:10px;padding-top:10px;display:flex;justify-content:space-between;gap:8px;align-items:center">' +
      '<div><b>Lunch: ' + H(d.lunch || 'No lunch') + '</b><div class="muted">' + H(status) + '</div></div><div>' + btns + '</div></div>';
  }

  function decoratePlan(){
    const plan = document.getElementById('planDays'); if (!plan) return;
    const cards = [...plan.children].filter(el => el.classList.contains('card'));
    (p().days || []).forEach((d, i) => {
      const card = cards[i]; if (!card || !isWeekend(d)) return;
      const title = card.querySelector('.between b');
      if (title && !title.dataset.slot) { title.dataset.slot = '1'; title.textContent = title.textContent.replace(/^(\w+):/, '$1 evening:'); }
      card.querySelector('.lunchRow')?.remove();
      card.insertAdjacentHTML('beforeend', lunchRow(d, i));
    });
  }

  function decorateHome(){
    const cells = document.querySelectorAll('#days .day');
    (p().days || []).forEach((d, i) => {
      const cell = cells[i]; if (!cell || !isWeekend(d) || cell.querySelector('.lunchMini')) return;
      const div = document.createElement('div');
      div.className = 'meal lunchMini';
      div.style.cssText = 'font-weight:700;color:var(--muted);border-top:1px dashed var(--line);padding-top:4px';
      div.textContent = 'L: ' + (d.lunch || '—');
      cell.appendChild(div);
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
