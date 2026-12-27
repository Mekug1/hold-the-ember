// Byggeri: hvor den næste bygning havner. Gitter, greb i hegn og kollision afgøres af motoren i M.byggeplads(), så værten og visningen altid er enige.
// Når et hegn er sat, hopper det næste til den frie ende, og Turn svinger det rundt om enden. En række bygges altså ved at trykke Place flere gange.
const SIGTE = 3.2, RAEKKE = 7.6, HALV = Math.PI / 2, SLIP = .6; // m foran kameraet, m hvor langt væk man kan bygge, kvart omgang, rad før et eget kig slipper rækken
const HEGN = ['mur', 'port']; // fylder samme plads i en række. Efter en port hopper visningen ikke videre, for man skal sjældent bruge to.
const diff = (a, b) => Math.atan2(Math.sin(a - b), Math.cos(a - b));

export function lavByg({ D, lyd }) {
  let b = null;
  const laengde = M => M.gitter * 2; // et hegn dækker to felter
  const naeste = (M, ende, r) => ({ x: ende.x + Math.cos(r) * laengde(M) / 2, z: ende.z - Math.sin(r) * laengde(M) / 2, a: r });
  const antal = (M, k) => M.S.p.taske['byg:' + k] || 0;

  // Find den ende, der skal bygges videre fra, og den første retning med plads: ligeud, så hjørnerne.
  function kaed(M, s, foer) {
    // Retningen r peger mod (cos r, -sin r), altså kompasretning r + 90 grader. En ende uden nabohegn går først, så den ende, man kigger mod.
    const l = laengde(M) / 2, optaget = r => M.S.bygget.some(q => HEGN.includes(q.k) && Math.hypot(q.x - s.x, q.z - s.z) > .3 && [0, Math.PI].some(v => Math.hypot(q.x + Math.cos(q.a + v) * l - s.x - Math.cos(r) * l, q.z - Math.sin(q.a + v) * l - s.z + Math.sin(r) * l) < .4));
    const point = r => (optaget(r) ? 10 : 0) + Math.abs(diff(r + HALV, b.yaw)), ender = foer ? [foer.r] : [s.a, s.a + Math.PI].sort((p, q) => point(p) - point(q));
    for (const r of ender) { const ende = { x: s.x + Math.cos(r) * l, z: s.z - Math.sin(r) * l }; for (const sving of [0, 1, -1]) { const n = naeste(M, ende, r + sving * HALV); if (M.byggeplads('mur', n.x, n.z, n.a).ok) return { ende, fra: r, sving, r: r + sving * HALV }; } }
    return null;
  }

  return {
    get nu() { return b; },
    start(k) { b = { k, a: 0, x: 0, z: 0, ok: false, grund: '', drej: 0, yaw: 0, kaede: null, vent: null, kigget: false }; },
    stop() { b = null; },
    drej() {
      if (!b) return; if (b.kaede) { const c = b.kaede; c.sving = c.sving === 0 ? 1 : c.sving === 1 ? -1 : 0; c.r = c.fra + c.sving * HALV; b.mod = true; } else b.drej += HEGN.includes(b.k) ? HALV : HALV / 2;
    },
    kiggede() { if (b) { b.kigget = true; b.mod = false; } },
    // Så meget skal kameraet dreje for at vise den næste plads (rad). 0, når spilleren selv styrer.
    sigt(P) { if (!b?.kaede || !b.mod) return 0; const v = diff(Math.atan2(b.x - P.x, b.z - P.z), b.yaw); if (Math.abs(v) < .04) b.mod = false; return v; },
    opdater(M, yaw) {
      const P = M.S.p, k = b.k; if (P.nede || P.ude || P.zone === 'dyb') return this.stop(); b.yaw = yaw;
      if (b.vent) { // værten har sat den, når den står i S.bygget
        const s = M.S.bygget.find(q => q.k === k && Math.hypot(q.x - b.vent.x, q.z - b.vent.z) < .3);
        if (s) { const foer = b.vent.kaede; b.vent = null; if (!antal(M, k)) return this.stop(); b.kaede = k === 'mur' ? kaed(M, s, foer) : null; b.kigget = false; b.mod = !!b.kaede; } else if (performance.now() > b.vent.til) b.vent = null;
      }
      if (!antal(M, k) && !b.vent) return this.stop();
      let sx = P.x + Math.sin(yaw) * SIGTE, sz = P.z + Math.cos(yaw) * SIGTE, a = yaw + b.drej;
      if (b.kaede) { const n = naeste(M, b.kaede.ende, b.kaede.r), d = Math.hypot(n.x - P.x, n.z - P.z); if (d > 14 || b.kigget && d > 2 && Math.abs(diff(Math.atan2(n.x - P.x, n.z - P.z), yaw)) > SLIP) b.kaede = null; else { sx = n.x; sz = n.z; a = n.a; } }
      const p = M.byggeplads(k, sx, sz, a); b.x = p.x; b.z = p.z; b.a = p.a; b.ok = p.ok; b.bytter = !!p.bytter; b.grund = p.grund || '';
      if (Math.hypot(p.x - P.x, p.z - P.z) > RAEKKE) { b.ok = false; b.grund = 'Walk closer'; }
    },
    // Giver det, der skal sendes til motoren, eller null når pladsen ikke er fri.
    saet() { if (!b || b.vent) return null; if (!b.ok) { lyd('fejl'); return null; } b.vent = { x: b.x, z: b.z, kaede: b.kaede, til: performance.now() + 1500 }; return [b.k, b.x, b.z, b.a]; },
    tekst(M) { return b ? { n: D.BYG[b.k].n, antal: antal(M, b.k), grund: b.ok ? '' : b.grund || 'No room here', tip: b.ok && b.bytter ? 'Replaces the fence' : '' } : null; },
  };
}
