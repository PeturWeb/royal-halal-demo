const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
const root = document.documentElement, clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
root.classList.add('js');

/* ---------- меню: категории ---------- */
{
  const list = $('.kategorii'), tabs = $$('a', list), panels = tabs.map(t => $(t.hash));
  list.setAttribute('role', 'tablist');
  const select = i => tabs.forEach((t, k) => { t.setAttribute('aria-selected', k === i); t.tabIndex = k === i ? 0 : -1; panels[k].hidden = k !== i; });
  tabs.forEach((t, i) => {
    t.setAttribute('role', 'tab'); t.setAttribute('aria-controls', panels[i].id);
    panels[i].setAttribute('role', 'tabpanel'); panels[i].removeAttribute('aria-label'); panels[i].setAttribute('aria-labelledby', t.id);
    t.addEventListener('click', e => { e.preventDefault(); select(i); });
    t.addEventListener('keydown', e => {
      const to = { ArrowRight: i + 1, ArrowLeft: i - 1, Home: 0, End: tabs.length - 1 }[e.key];
      if (e.key === ' ') { e.preventDefault(); select(i); }
      if (to === undefined) return;
      e.preventDefault(); const k = (to + tabs.length) % tabs.length; select(k); tabs[k].focus();
    });
  });
  select(Math.max(0, tabs.findIndex(t => t.hash === location.hash)));
}

/* ---------- поръчка: ястията се взимат от менюто на страницата, сумата е за двете приложения ---------- */
const order = (() => {
  const box = $('#porachka'), title = $('h2', box), kat = $('.por__kat', box), list = $('.por__yastia', box), picked = $('.por__izbrani', box), openers = $$('[data-porachka]'), KEY = 'porachka';
  const cents = s => Math.round(parseFloat(s.replace(',', '.')) * 100), eur = c => (c / 100).toFixed(2).replace('.', ',');
  const groups = $$('.panel').map(p => ({ id: p.id, name: $('#t-' + p.id).textContent, dishes: $$('.yastie', p).map((li, i) => {
    const bolt = cents($('.cena', li).textContent), size = p.id === 'napitki' ? ', ' + $('p', li).textContent : '';
    return { id: p.id + i, li, name: $('h3', li).textContent + size, bolt, glovo: li.dataset.glovo ? cents(li.dataset.glovo) : bolt, img: $('img', li)?.getAttribute('src').replace('.webp', '-m.webp'), n: 0 };
  }) })), dishes = groups.flatMap(g => g.dishes);
  // списъкът се пази, докато разделът е отворен: след връщане от приложението е още тук
  try { const old = JSON.parse(sessionStorage.getItem(KEY)) || {}; for (const d of dishes) if (Number.isInteger(old[d.id])) d.n = clamp(old[d.id], 0, 20); } catch {}

  const build = () => {
    kat.innerHTML = '<button type="button" data-kat="izbrani"></button>' + groups.map(g => `<button type="button" data-kat="${g.id}">${g.name}</button>`).join('');
    list.innerHTML = groups.map(g => `<ul data-kat="${g.id}" aria-label="${g.name}">` + g.dishes.map(d => `<li data-id="${d.id}">${d.img ? `<img src="${d.img}" width="112" height="112" loading="lazy" decoding="async" alt="">` : ''}<div><h3>${d.name}</h3><p>${d.glovo === d.bolt ? eur(d.bolt) + ' € и в двете' : `Glovo ${eur(d.glovo)} · Bolt ${eur(d.bolt)} €`}</p><div class="br"><div class="br__in"><button class="br__a" type="button" data-s="1" aria-label="Добави ${d.name}">Добави</button><div class="br__b"><button type="button" data-s="-1" aria-label="Махни един: ${d.name}">−</button><b></b><button type="button" data-s="1" aria-label="Още един: ${d.name}">+</button></div></div></div></div></li>`).join('') + '</ul>').join('');
    picked.innerHTML = dishes.map(d => `<li data-id="${d.id}"><span></span><button type="button" data-s="-1" aria-label="Махни един: ${d.name}">−</button></li>`).join('');
    for (const d of dishes) { d.row = $(`[data-id="${d.id}"]`, list); d.line = $(`[data-id="${d.id}"]`, picked); }
  };
  const select = id => {
    $$('button', kat).forEach(b => b.setAttribute('aria-pressed', b.dataset.kat === id));
    $$('ul', list).forEach(u => u.hidden = id !== 'izbrani' && u.dataset.kat !== id);
    list.classList.toggle('samo-izbrani', id === 'izbrani'); list.scrollTop = 0; $('[aria-pressed="true"]', kat).scrollIntoView({ block: 'nearest', inline: 'center' });
  };
  const update = () => {
    const sum = k => dishes.reduce((s, d) => s + d.n * (k ? d[k] : 1), 0), n = sum(), total = { glovo: sum('glovo'), bolt: sum('bolt') }, gap = eur(Math.abs(total.glovo - total.bolt)) + ' €';
    try { sessionStorage.setItem(KEY, JSON.stringify(Object.fromEntries(dishes.filter(d => d.n).map(d => [d.id, d.n])))); } catch {}
    for (const b of openers) { b.toggleAttribute('data-broi', n); if (n) { b.dataset.broi = n; b.setAttribute('aria-label', 'Поръчай, ' + n + ' в списъка'); } else b.removeAttribute('aria-label'); }
    for (const d of dishes) {
      const photo = $('.obrat__a', d.li); if (photo) d.n ? photo.dataset.broi = d.n : delete photo.dataset.broi;
      if (!d.row) continue;
      d.row.classList.toggle('ima', d.n > 0); $('.br__a', d.row).inert = d.n > 0; $('.br__b', d.row).inert = !d.n; if (d.n) $('b', d.row).textContent = d.n;
      d.line.hidden = !d.n; $('span', d.line).textContent = d.n + ' × ' + d.name;
    }
    if (kat.firstChild) {
      const all = kat.firstChild; all.textContent = 'Избрани ' + n; all.hidden = !n; if (!n && all.getAttribute('aria-pressed') === 'true') select(groups[0].id);
      picked.classList.toggle('ima', n > 0);
    }
    for (const a of $$('.app', box)) {
      const mine = total[a.dataset.app], best = mine === Math.min(total.glovo, total.bolt), text = n ? eur(mine) + ' €' : 'Отвори';
      a.classList.toggle('evtino', n > 0 && best);
      for (const s of $$('.app__suma', a)) if (s.textContent !== text) { s.textContent = text; if (!calm && box.open) s.animate([{ transform: 'perspective(300px) rotateX(80deg)' }, { transform: 'none' }], { duration: 220, easing: 'ease-out' }); }
      for (const s of $$('.app__razlika', a)) s.textContent = !n ? '' : total.glovo === total.bolt ? 'еднаква цена' : 'с ' + gap + (best ? ' по-евтино' : ' повече');
    }
    return total;
  };
  const step = (d, by, from) => {
    d.n = clamp(d.n + by, 0, 20); const t = update(), told = `${d.name}: ${d.n}. Glovo ${eur(t.glovo)} €, Bolt ${eur(t.bolt)} €.`; $$('[role="status"]').forEach(s => s.textContent = told);
    if (!from) return;
    // натиснатият бутон може да се е скрил; фокусът отива на съседния или на заглавието
    const to = d.row.contains(from) ? $(d.n ? `.br__b [data-s="${by}"]` : '.br__a', d.row) : from; (to.offsetParent ? to : title).focus({ preventScroll: true });
  };
  box.addEventListener('click', e => {
    const k = e.target.closest('[data-kat]:not(ul)'), s = e.target.closest('[data-s]');
    if (e.target === box || e.target.closest('.por__zatvori')) box.close();
    else if (k) select(k.dataset.kat);
    else if (s) step(dishes.find(d => d.id === s.closest('li').dataset.id), +s.dataset.s, s);
  });
  openers.forEach(b => b.addEventListener('click', () => {
    if (!kat.firstChild) build(); update(); box.showModal(); select($('.kategorii [aria-selected="true"]').hash.slice(1)); title.focus();
  }));
  update();
  return { add: li => step(dishes.find(d => d.li === li), 1) };
})();

/* ---------- меню: снимката се обръща, отзад е поръчката ---------- */
{
  let open = null;
  const turn = (box, on) => {
    box.classList.toggle('obarnato', on); const a = $('.obrat__a', box), b = $('.obrat__b', box);
    a.setAttribute('aria-expanded', on); a.inert = on; b.inert = !on; open = on ? box : null;
  };
  $('.paneli').addEventListener('click', e => {
    const a = e.target.closest('.obrat__a'), plus = e.target.closest('.obrat__dobavi');
    if (plus) { const box = plus.closest('.obrat'); order.add(box.closest('.yastie')); turn(box, false); $('.obrat__a', box).focus({ preventScroll: true }); }
    if (!a) return;
    if (open) turn(open, false);
    turn(a.closest('.obrat'), true); $('.obrat__dobavi', open).focus({ preventScroll: true, focusVisible: e.detail === 0 });
  });
  document.addEventListener('pointerdown', e => { if (open && !open.contains(e.target)) turn(open, false); });
  document.addEventListener('keydown', e => { if (e.key === 'Escape' && open) { const b = open; turn(b, false); $('.obrat__a', b).focus(); } });
  document.addEventListener('focusin', e => { if (open && !open.contains(e.target)) turn(open, false); });
}

/* ---------- първи екран: 3D маклюб ---------- */
if (!calm) {
  const hero = $('.geroi'), stage = $('.scena'), canvas = $('canvas', stage), h1 = $('h1', stage), foot = $('.geroi__dolu', stage);
  const labels = $$('.sloeve li').map(li => { li.innerHTML = `<span>${li.textContent}</span>`; return li; });
  const kadar = $('.geroi__kadar'), KADAR = { phone: [-1.7727, -0.9364, 3.5455, 2.5], wide: [-2.71, -0.9089, 5.511, 2.5554] };
  let dead = false, m = null, wake = () => {}, W, H, phone, shut, wide;
  // без WebGL, при грешка или твърде бавна мрежа остава снимката
  const giveUp = why => { dead = true; root.classList.remove('d3', 'gotovo', 'kacna'); h1.style.cssText = ''; labels.forEach(l => l.style.cssText = ''); if (why) console.info('3D изключено:', why.message || why); };
  root.classList.add('d3');
  const late = setTimeout(() => giveUp('бавно зареждане'), 25000);
  canvas.addEventListener('webglcontextlost', () => giveUp('загубен контекст'));
  import('./3d/maklub.js?v=2').then(x => x.createMaklub(canvas, { small: innerWidth < 700 })).then(x => { clearTimeout(late); if (dead) x.dispose(); else run(m = x); }).catch(e => { clearTimeout(late); giveUp(e); });

  // побира сандвича (uw × uh единици) в свободния правоъгълник на сцената
  const fit = (x, y, w, h, uw, uh, ty, el) => { const px = Math.min(w / uw, h / uh); return { px, dist: H / (.4617 * px), dx: x + w / 2 - W / 2, dy: y + h / 2 - H / 2, ty, el }; };
  const measure = () => {
    W = stage.clientWidth; H = stage.clientHeight; phone = W < 700; if (!W || !H || dead) return;
    const top = h1.offsetTop + h1.offsetHeight, bottom = foot.offsetTop, word = $('.geroi__duma').offsetHeight;
    shut = phone ? fit(-14, top, W + 28, bottom - top, 3.8, 2.42, .33, .5) : fit(0, h1.offsetTop + word * .78, W, bottom - 14 - h1.offsetTop - word * .78, 5.1, 2.42, .33, .5);
    wide = phone ? fit(4, 0, W - 122, bottom, 3.7, 5, 1.62, .4) : W < 1100 ? fit(0, 0, W - 236, bottom, 3.9, 4.9, 1.62, .4) : fit(0, 0, W, bottom + 8, 5.2, 4.9, 1.62, .4);
    if (m) { m.size(W, H, dpr); wake(); return; }
    // кадърът застава точно там, където после ще е 3D сандвичът; размерите са в единици на модела спрямо центъра на погледа
    const k = innerWidth < 700 ? KADAR.phone : KADAR.wide; if (!k) return;
    kadar.style.cssText = `width:${k[2] * shut.px}px;height:${k[3] * shut.px}px;transform:translate(${W / 2 + shut.dx + k[0] * shut.px}px,${H / 2 + shut.dy + k[1] * shut.px}px);opacity:1`;
  };
  let dpr = Math.min(devicePixelRatio, innerWidth < 700 ? 2 : 1.75);
  new ResizeObserver(measure).observe(stage); document.fonts.ready.then(measure);

  function run(m) {
    const st = m.state, LAND = 1700;
    let raf = 0, last = 0, landed = 0, frames = 0, seen = true, e = 0, yaw = 0, yawTo = 0, drag = null;
    st.land = 0;

    const target = () => { const p = clamp((stage.offsetTop) / (hero.offsetHeight - H)); return smooth(.05, .42, p) * (1 - smooth(.68, .98, p)); };

    const paint = () => {
      const L = (a, b) => a + (b - a) * e, v = st.view;
      for (const k of ['dist', 'ty', 'el']) v[k] = L(shut[k], wide[k]);
      m.camera.setViewOffset(W, H, -L(shut.dx, wide.dx), -L(shut.dy, wide.dy), W, H);
      st.open = e; st.yaw = yaw; m.draw();
      const k = clamp(e * 2.4); h1.style.transform = k ? `perspective(900px) rotateX(${-k * 88}deg)` : ''; h1.style.opacity = 1 - k; h1.style.visibility = k === 1 ? 'hidden' : '';
      const pts = labels.map(l => m.anchor(l.dataset.sloi, 1.35, l.dataset.sloi === 'gore' ? .55 : .18, .35)), col = Math.max(...pts.map(p => p[0])) * W + (phone ? 22 : W < 1100 ? 36 : 64), x = Math.min(col, W - (phone ? 112 : 230));
      labels.forEach((l, i) => { l.style.opacity = smooth(.62, .92, e); l.style.transform = `translate(${x}px,${pts[i][1] * H}px)`; l.style.setProperty('--l', Math.max(8, x - 18 - pts[i][0] * W) + 'px'); });
    };
    const tick = now => {
      raf = 0; const real = (now - last) / 1000 || .016, dt = Math.min(.05, real); last = now; let busy = false;
      if (st.land < 1) {
        landed += Math.min(.12, real) * 1000; frames++; st.land = clamp(landed / LAND); busy = true;
        if (st.land > .62) root.classList.add('kacna');
        // shortcut: една проверка на скоростта при кацането; ако картата е слаба, рисува с по-малко пиксели
        if (st.land === 1 && LAND / frames > 30 && dpr > 1) { dpr = 1; m.size(W, H, dpr); }
      }
      const to = target(), k = 1 - Math.exp(-dt * 11), y = 1 - Math.exp(-dt * (drag ? 18 : 6));
      if (Math.abs(to - e) > .0005) { e += (to - e) * k; busy = true; } else e = to;
      if (Math.abs(yawTo - yaw) > .0005) { yaw += (yawTo - yaw) * y; busy = true; } else yaw = yawTo;
      paint(); if (busy && seen) wake();
    };
    wake = () => { if (!raf && seen && !dead) raf = requestAnimationFrame(tick); };

    new IntersectionObserver(([x]) => { seen = x.isIntersecting; if (seen) { last = performance.now(); wake(); } else { cancelAnimationFrame(raf); raf = 0; } }).observe(stage);
    addEventListener('scroll', wake, { passive: true });
    stage.addEventListener('pointermove', ev => {
      if (drag && ev.pointerId === drag.id) yawTo = clamp(drag.yaw + (ev.clientX - drag.x) / W * 3.2, phone ? -.8 : -.38, phone ? .8 : .38);
      else if (!drag && ev.pointerType === 'mouse') yawTo = (ev.clientX / W - .5) * .36;
      wake();
    });
    canvas.addEventListener('pointerdown', ev => { drag = { id: ev.pointerId, x: ev.clientX, yaw }; canvas.setPointerCapture(ev.pointerId); });
    const drop = () => { if (drag) { drag = null; yawTo = 0; wake(); } };
    canvas.addEventListener('pointerup', drop); canvas.addEventListener('pointercancel', drop);
    stage.addEventListener('pointerleave', () => { if (!drag) { yawTo = 0; wake(); } });

    // първото рисуване компилира шейдърите; чак след него започва обръщането
    measure(); paint(); root.classList.add('gotovo'); last = performance.now(); wake();
    window.maklub = { st, paint, get shut() { return shut; }, get e() { return e; }, get raf() { return raf; } };
  }
}
