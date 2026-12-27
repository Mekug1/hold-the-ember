// Lock-on med bue og armbrøst. Vælger mål, siger hvor kameraet skal hen, og tegner mærket på fjenden.
// Knappen låser og slipper. Et tryk på en fjende låser på den. Et lille strøg med kig-tommelen skifter til næste mål i den retning.
const diff = (a, b) => Math.atan2(Math.sin(a - b), Math.cos(a - b));
const FARLIG = ['jag', 'roever', 'snig', 'vagtsom'], SLIP = 1.25, TID = 1.2, SYN = .75; // hvor langt ud over rækkevidden man må miste målet, i sekunder, og hvor bredt der ses (rad)

export function lavLaas({ D, el, lyd, besked }) {
  let id = null, vaek = 0, yaw = 0, M = null, skaerm = null, sagt = 0;
  const bar = el.querySelector('i'), P = () => M.S.p, V = () => { const v = M && D.REDSKAB[P().vaaben]; return v?.slags === 'fjern' ? v : null; };
  const afst = m => Math.hypot(m.x - P().x, m.z - P().z), vinkel = m => Math.atan2(m.x - P().x, m.z - P().z), til = m => diff(vinkel(m), yaw);
  const kan = m => !m.tam && !D.DYR[m.k]?.skygge && !(m.hp <= 0), farlig = m => FARLIG.includes(D.DYR[m.k].ai) || m.k === 'moskus' && m.vred > 0;
  const find = () => id === null ? null : M?.S.dyr.find(m => m.id === id && kan(m)) || null;
  // Fjender først. Er der ingen, kan man låse på et dyr, man kan se.
  function mulige() { const v = V(); if (!v) return []; const l = M.S.dyr.filter(m => kan(m) && afst(m) <= v.r), f = l.filter(farlig); return f.length ? f : l.filter(m => Math.abs(til(m)) < SYN); }
  const bedst = l => { const s = l.filter(m => Math.abs(til(m)) < SYN), p = m => afst(m) + Math.abs(til(m)) * 14; return (s.length ? s : l).sort((a, b) => s.length ? p(a) - p(b) : afst(a) - afst(b))[0] || null; };
  function tag(m) { if (!m) return false; if (m.id !== id) { id = m.id; vaek = 0; lyd('klik'); } return true; }

  return {
    get id() { return id; },
    slip() { id = null; vaek = 0; },
    knap() { if (id !== null) { this.slip(); lyd('klik'); } else if (!tag(bedst(mulige()))) besked('No enemy in range'); },
    skift(hoejre) { // kun til den side, man stryger mod
      const nu = find(); if (!nu) return; const a = vinkel(nu); const s = m => (hoejre ? -1 : 1) * diff(vinkel(m), a);
      tag(mulige().filter(m => m !== nu && s(m) > .01).sort((p, q) => s(p) - s(q))[0]);
    },
    tryk(x, y) { if (!V() || !skaerm) return; let b = null, bd = 56; for (const m of M.S.dyr) if (kan(m) && afst(m) <= V().r) { const s = skaerm(m.x, m.z, 1); if (!s || s.bag) continue; const d = Math.hypot(s.x - x, s.y - y); if (d < bd) { bd = d; b = m; } } if (b) tag(b); },
    // Hvor langt kameraet skal dreje (rad), eller null når intet er låst
    sigt() { const m = find(); return m ? diff(vinkel(m), yaw) : null; },
    // Det, der sendes med skuddet. false betyder, at målet er for langt væk til at skyde.
    skud() { const m = find(); if (!m) return []; if (afst(m) <= V().r) return [vinkel(m), m.id]; if (performance.now() - sagt > 2500) { sagt = performance.now(); besked('Too far away'); } return false; },
    klar: () => mulige().length > 0,
    opdater(M0, dt, y, sk, fri) {
      M = M0; yaw = y; skaerm = sk; if (id === null) { if (!el.hidden) el.hidden = true; return; }
      const v = V(), p = P(); let m = find(); if (!fri || !v || p.nede || p.ude) { this.slip(); el.hidden = true; return; }
      if (!m) { id = null; m = bedst(mulige().filter(q => farlig(q) && Math.abs(til(q)) < 1.2)); if (m) { id = m.id; vaek = 0; } else { el.hidden = true; return; } } // målet faldt: videre til den næste foran
      const d = afst(m); vaek = d > v.r * SLIP ? vaek + dt : 0; if (vaek > TID) { this.slip(); el.hidden = true; return; }
      const s = sk?.(m.x, m.z, 1); el.hidden = !s || s.bag; if (el.hidden) return;
      el.style.transform = `translate(${s.x.toFixed(1)}px,${s.y.toFixed(1)}px)`; el.classList.toggle('langt', d > v.r); bar.style.transform = `scaleX(${Math.max(0, Math.min(1, m.hp / (m.maks || D.DYR[m.k].hp || m.hp))).toFixed(2)})`;
    },
  };
}
