// Touch, mus og tastatur. Venstre tommel går, højre tommel ser sig om. Hver finger følges for sig.
const cl = (v, a, b) => v < a ? a : v > b ? b : v;
const DREJ = 1.8, VENT = 900, RAD_PR_PIXEL = .0052; // rad/s ved fuldt udslag, ms efter eget kig, main.js' omregning

export function lavTouch({ felt, pind, knop, angreb, kan, venstre, skala, foelsom, vendY, autoLoeb, foelg, sigt, vedKig, vedTast, maal, vedStroeg, vedTryk }) {
  const ind = { x: 0, y: 0, loeb: false, angrib: false }, k = { dx: 0, dy: 0, zoom: 1 }, fingre = new Map(), taster = new Set();
  let gaa = null, laast = false, hvil = 0, dreje = 0, sidstKig = 0;
  const STROEG = 42; // px, før et strøg skifter mål
  const R = () => 54 * skala();

  function placer(x, y) { pind.style.transform = `translate(${x}px,${y}px)`; }
  function hvile() { gaa = null; ind.x = ind.y = 0; laast = false; pind.classList.remove('aktiv', 'loeb'); pind.style.transform = ''; knop.style.transform = ''; }
  function stik(f) {
    let dx = f.x - f.ox, dy = f.y - f.oy, d = Math.hypot(dx, dy); const r = R();
    // Foden følger med, hvis tommelen glider langt væk, så man aldrig mister grebet.
    if (d > r * 1.75) { const m = d - r * 1.75; f.ox += dx / d * m; f.oy += dy / d * m; dx = f.x - f.ox; dy = f.y - f.oy; d = r * 1.75; placer(f.ox, f.oy); }
    const n = Math.min(1, d / r), doed = .14;
    if (n < doed) { ind.x = ind.y = 0; } else { const s = (n - doed) / (1 - doed) / d; ind.x = dx * s; ind.y = dy * s; }
    // Løb ved at skubbe ud over kanten. Slippes først et stykke inde igen, så det ikke flimrer.
    laast = laast ? d > r * 1.02 : d > r * 1.28;
    const q = Math.min(d, r * 1.15) / (d || 1); knop.style.transform = `translate(${dx * q}px,${dy * q}px)`; pind.classList.toggle('loeb', laast);
  }
  function ned(e, rolle) {
    if (!kan()) return; const f = { id: e.pointerId, rolle, x: e.clientX, y: e.clientY, ox: e.clientX, oy: e.clientY, sx: e.clientX, sy: e.clientY, t: performance.now(), st: 0 };
    if (rolle === 'gaa') { if (gaa) return; gaa = f; pind.classList.add('aktiv'); placer(f.x, f.y); }
    if (rolle === 'angrib') { ind.angrib = true; angreb.classList.add('nede'); }
    fingre.set(e.pointerId, f); try { e.currentTarget.setPointerCapture(e.pointerId); } catch {}
  }
  felt.addEventListener('pointerdown', e => {
    if (e.pointerType === 'mouse') return ned(e, 'kig');
    const b = felt.clientWidth, h = felt.clientHeight, halv = b * (b > h ? .46 : .5), side = venstre() ? e.clientX > b - halv : e.clientX < halv;
    ned(e, side && !gaa && e.clientY > h * .24 ? 'gaa' : 'kig');
  });
  angreb.addEventListener('pointerdown', e => ned(e, 'angrib'));
  const flyt = e => {
    const f = fingre.get(e.pointerId); if (!f) return; const dx = e.clientX - f.x, dy = e.clientY - f.y;
    if (f.rolle !== 'gaa') {
      const kig = [...fingre.values()].filter(q => q.rolle === 'kig');
      if (kig.length === 2) { const a = kig.find(q => q !== f), foer = Math.hypot(f.x - a.x, f.y - a.y), nu = Math.hypot(e.clientX - a.x, e.clientY - a.y); if (foer > 20) k.zoom *= foer / Math.max(20, nu); }
      else if (maal() !== null) { if (f.st * dx < 0) f.st = 0; if (f.st !== Infinity && f.st !== -Infinity) { f.st += dx; if (Math.abs(f.st) > STROEG) { vedStroeg(dx > 0); f.st = dx > 0 ? Infinity : -Infinity; } } k.dy += dy; } // ét skift pr. strøg
      else { k.dx += dx; k.dy += dy; }
    }
    f.x = e.clientX; f.y = e.clientY; if (f.rolle === 'gaa') stik(f);
  };
  const op = e => { const f = fingre.get(e.pointerId); if (!f) return; fingre.delete(e.pointerId); if (e.type === 'pointerup' && f.rolle !== 'angrib' && performance.now() - f.t < 260 && Math.hypot(e.clientX - f.sx, e.clientY - f.sy) < 12) vedTryk(e.clientX, e.clientY); if (f === gaa) hvile(); if (f.rolle === 'angrib' && ![...fingre.values()].some(q => q.rolle === 'angrib')) { ind.angrib = taster.has('Space'); angreb.classList.remove('nede'); } };
  for (const el of [felt, angreb]) { el.addEventListener('pointermove', flyt); el.addEventListener('pointerup', op); el.addEventListener('pointercancel', op); el.addEventListener('lostpointercapture', op); }
  felt.addEventListener('wheel', e => { k.zoom *= 1 + cl(e.deltaY, -60, 60) / 500; e.preventDefault(); }, { passive: false });

  function slipAlt() { fingre.clear(); taster.clear(); hvile(); ind.angrib = ind.loeb = false; angreb.classList.remove('nede'); }
  const skriver = e => /^(INPUT|TEXTAREA|SELECT)$/.test(e.target?.tagName || '');
  const tast = e => { if (skriver(e) || e.metaKey || e.ctrlKey || e.altKey) return; if (!e.repeat && vedTast(e.code, e)) { e.preventDefault(); return; } if (!kan()) return; if (/^(Arrow|Space|Shift|Key[WASD])/.test(e.code)) { taster.add(e.code); if (e.code === 'Space') { ind.angrib = true; e.preventDefault(); } } };
  const slip = e => { taster.delete(e.code); if (e.code === 'Space') ind.angrib = false; };
  addEventListener('keydown', tast); addEventListener('keyup', slip); addEventListener('blur', slipAlt);
  const skjult = () => document.hidden && slipAlt(); document.addEventListener('visibilitychange', skjult);

  return {
    ind, slipAlt,
    opdater() {
      const t = (...n) => n.some(q => taster.has(q)) ? 1 : 0;
      if (!gaa) { let x = t('KeyD', 'ArrowRight') - t('KeyA', 'ArrowLeft'), y = t('KeyS', 'ArrowDown') - t('KeyW', 'ArrowUp'); const d = Math.hypot(x, y) || 1; ind.x = x / d; ind.y = y / d; }
      const vil = Math.hypot(ind.x, ind.y); ind.loeb = vil > .1 && (laast || !!t('ShiftLeft', 'ShiftRight') || autoLoeb() && vil > .95);
    },
    // Kameraet drejer blødt med, når man går til siden. Lige frem og lige tilbage drejer ikke, så det aldrig snurrer.
    // Ser spilleren selv sig om, venter det et øjeblik, før det følger med igen.
    kig() {
      const nu = performance.now(), dt = Math.min(.1, (nu - sidstKig) / 1000); sidstKig = nu;
      if (k.dx || k.dy || [...fingre.values()].some(q => q.rolle === 'kig')) { hvil = nu + VENT; vedKig(); }
      const m = maal(); if (m !== null) { // låst på en fjende: kameraet bliver på den, også når man går til siden
        hvil = nu + VENT / 2; dreje = -cl(m * 7, -4.5, 4.5); if (Math.abs(m) < .004) dreje = 0; const r = { dx: dreje * dt / RAD_PR_PIXEL, dy: k.dy * foelsom() * (vendY() ? -1 : 1), zoom: k.zoom }; k.dx = k.dy = 0; k.zoom = 1; return r;
      }
      const vil = foelg() && nu > hvil && kan() ? ind.x * (ind.y > 0 ? 1 - .5 * ind.y : 1) * DREJ : 0, hen = nu > hvil && !vil && foelg() ? sigt() : 0; if (hen) dreje = -cl(hen * 5, -2.6, 2.6); // hen til den næste plads i en række hegn
      else dreje += (vil - dreje) * (1 - Math.exp(-dt * (nu < hvil ? 30 : 6))); if (Math.abs(dreje) < .002) dreje = 0;
      const f = foelsom(), r = { dx: k.dx * f + dreje * dt / RAD_PR_PIXEL, dy: k.dy * f * (vendY() ? -1 : 1), zoom: k.zoom }; k.dx = k.dy = 0; k.zoom = 1; return r;
    },
    fjern() { removeEventListener('keydown', tast); removeEventListener('keyup', slip); removeEventListener('blur', slipAlt); document.removeEventListener('visibilitychange', skjult); },
  };
}
