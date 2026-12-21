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

/* ---------- меню: снимката се обръща, отзад е поръчката ---------- */
{
  let open = null;
  const turn = (box, on) => {
    box.classList.toggle('obarnato', on); const a = $('.obrat__a', box), b = $('.obrat__b', box);
    a.setAttribute('aria-expanded', on); a.inert = on; b.inert = !on; open = on ? box : null;
  };
  $('.paneli').addEventListener('click', e => {
    const a = e.target.closest('.obrat__a'); if (!a) return;
    if (open) turn(open, false);
    turn(a.closest('.obrat'), true); $('.obrat__b a', open).focus({ preventScroll: true, focusVisible: e.detail === 0 });
  });
  document.addEventListener('pointerdown', e => { if (open && !open.contains(e.target)) turn(open, false); });
  document.addEventListener('keydown', e => { if (e.key === 'Escape' && open) { const b = open; turn(b, false); $('.obrat__a', b).focus(); } });
  document.addEventListener('focusin', e => { if (open && !open.contains(e.target)) turn(open, false); });
}

/* ---------- първи екран: 3D маклюб ---------- */
if (!calm) {
  const hero = $('.geroi'), stage = $('.scena'), canvas = $('canvas', stage), h1 = $('h1', stage), foot = $('.geroi__dolu', stage);
  const labels = $$('.sloeve li').map(li => { li.innerHTML = `<span>${li.textContent}</span>`; return li; });
  let dead = false;
  // без WebGL, при грешка или твърде бавна мрежа остава снимката
  const giveUp = why => { dead = true; root.classList.remove('d3', 'gotovo', 'kacna'); h1.style.cssText = ''; labels.forEach(l => l.style.cssText = ''); if (why) console.info('3D изключено:', why.message || why); };
  root.classList.add('d3');
  const late = setTimeout(() => giveUp('бавно зареждане'), 10000);
  canvas.addEventListener('webglcontextlost', () => giveUp('загубен контекст'));
  import('./3d/maklub.js').then(m => m.createMaklub(canvas, { small: innerWidth < 700 })).then(m => { clearTimeout(late); if (dead) m.dispose(); else run(m); }).catch(e => { clearTimeout(late); giveUp(e); });

  function run(m) {
    const st = m.state, LAND = 1700;
    let W, H, phone, shut, wide, dpr = Math.min(devicePixelRatio, innerWidth < 700 ? 2 : 1.75);
    let raf = 0, last = 0, landed = 0, frames = 0, seen = true, e = 0, yaw = 0, yawTo = 0, drag = null;
    st.land = 0;

    // побира сандвича (uw × uh единици) в свободния правоъгълник на сцената
    const fit = (x, y, w, h, uw, uh, ty, el) => { const px = Math.min(w / uw, h / uh); return { dist: H / (.4617 * px), dx: x + w / 2 - W / 2, dy: y + h / 2 - H / 2, ty, el }; };
    const measure = () => {
      W = stage.clientWidth; H = stage.clientHeight; phone = W < 700; if (!W || !H) return;
      const top = h1.offsetTop + h1.offsetHeight, bottom = foot.offsetTop, word = $('.geroi__duma').offsetHeight;
      shut = phone ? fit(-14, top, W + 28, bottom - top, 3.8, 2.42, .33, .5) : fit(0, h1.offsetTop + word * .78, W, bottom - 14 - h1.offsetTop - word * .78, 5.1, 2.42, .33, .5);
      wide = phone ? fit(4, 0, W - 122, bottom, 3.7, 5, 1.62, .4) : W < 1100 ? fit(0, 0, W - 236, bottom, 3.9, 4.9, 1.62, .4) : fit(0, 0, W, bottom + 8, 5.2, 4.9, 1.62, .4);
      m.size(W, H, dpr); wake();
    };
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
    const wake = () => { if (!raf && seen && !dead) raf = requestAnimationFrame(tick); };

    new IntersectionObserver(([x]) => { seen = x.isIntersecting; if (seen) { last = performance.now(); wake(); } else { cancelAnimationFrame(raf); raf = 0; } }).observe(stage);
    new ResizeObserver(() => { if (!dead) measure(); }).observe(stage);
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
    window.maklub = { st, get e() { return e; }, get raf() { return raf; } };
  }
}
