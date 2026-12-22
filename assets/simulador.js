/* Motor del simulador de playoffs: clasificación, desempates de la NFL y cuadro. Sin dependencias ni DOM.
   Mismos criterios que scripts/extras.py (Scenario) del modelo. Resultado de un partido: 1 gana el local, 0 el visitante, 0.5 empate.
   División: head-to-head, % división, % comunes (mín. 4), % conferencia, SOV, SOS.
   Wild card y orden de campeones: head-to-head (3+ equipos: solo barrida), % conferencia, % comunes (mín. 4), SOV, SOS.
   Se omiten los criterios oficiales de puntos: si aun así hay empate decide `azar(grupo)`. */
(function (root) {
  "use strict";
  const DIV = { "AFC Este": ["BUF", "MIA", "NE", "NYJ"], "AFC Norte": ["BAL", "CIN", "CLE", "PIT"],
    "AFC Sur": ["HOU", "IND", "JAX", "TEN"], "AFC Oeste": ["DEN", "KC", "LV", "LAC"],
    "NFC Este": ["DAL", "NYG", "PHI", "WAS"], "NFC Norte": ["CHI", "DET", "GB", "MIN"],
    "NFC Sur": ["ATL", "CAR", "NO", "TB"], "NFC Oeste": ["ARI", "LA", "SF", "SEA"] };
  const TEAMS = Object.values(DIV).flat().sort();
  const IDX = {}; TEAMS.forEach((t, i) => { IDX[t] = i; });
  const DIVS = Object.keys(DIV).map((d) => DIV[d].map((t) => IDX[t]));
  const tdiv = [], tconf = [];
  DIVS.forEach((ts, d) => ts.forEach((t) => { tdiv[t] = d; tconf[t] = d < 4 ? 0 : 1; }));
  const EPS = 1e-9;

  // juegos: [[local, visitante, resultado], ...] con índices de equipo
  function seeds(juegos, azar) {
    const opp = TEAMS.map(() => []), res = TEAMS.map(() => []);
    for (const [h, a, r] of juegos) { opp[h].push(a); res[h].push(r); opp[a].push(h); res[a].push(1 - r); }
    const pct = res.map((v) => v.length ? v.reduce((s, x) => s + x, 0) / v.length : 0);
    const media = (t, f) => { let s = 0, n = 0; for (let k = 0; k < opp[t].length; k++) if (f(opp[t][k])) { s += res[t][k]; n++; } return n ? [s / n, n] : null; };

    function h2h(G, wc) {
      if (G.length === 2 || !wc) {
        const o = [];
        for (const t of G) { const m = media(t, (u) => u !== t && G.includes(u)); if (!m) return null; o.push(m[0]); }
        return o;
      }
      for (const gana of [1, 0]) for (const t of G) {
        const barre = G.every((u) => {
          if (u === t) return true;
          let n = 0; for (let k = 0; k < opp[t].length; k++) if (opp[t][k] === u) { if (res[t][k] !== gana) return false; n++; }
          return n > 0;
        });
        if (barre) return G.map((u) => (u === t ? gana : 1 - gana));
      }
      return null;
    }
    const comunes = (G) => {
      let com = null;
      for (const t of G) { const s = new Set(opp[t].filter((u) => !G.includes(u))); com = com ? new Set([...com].filter((x) => s.has(x))) : s; }
      const o = [];
      for (const t of G) { const m = media(t, (u) => com.has(u)); if (!m || m[1] < 4) return null; o.push(m[0]); }
      return o;
    };
    const lista = (G, f) => { const o = []; for (const t of G) { const m = media(t, (u) => f(u, t)); if (!m) return null; o.push(m[0]); } return o; };
    const enDiv = (G) => lista(G, (u, t) => tdiv[u] === tdiv[t]);
    const enConf = (G) => lista(G, (u, t) => tconf[u] === tconf[t]);
    const sov = (G) => G.map((t) => { let s = 0, n = 0; for (let k = 0; k < opp[t].length; k++) if (res[t][k] === 1) { s += pct[opp[t][k]]; n++; } return n ? s / n : 0; });
    const sos = (G) => G.map((t) => opp[t].length ? opp[t].reduce((s, u) => s + pct[u], 0) / opp[t].length : 0);
    const CR = { div: [(G) => h2h(G, false), enDiv, comunes, enConf, sov, sos], wc: [(G) => h2h(G, true), enConf, comunes, sov, sos] };

    function mejor(G, tipo) {
      if (G.length === 1) return G[0];
      for (const c of CR[tipo]) {
        const v = c(G); if (!v) continue;
        const mx = Math.max(...v), top = G.filter((_, i) => Math.abs(v[i] - mx) < EPS);
        if (top.length < G.length) return mejor(top, tipo);
      }
      return azar(G);
    }
    function siguiente(rest, tipo, filtro) {
      const mx = Math.max(...rest.map((t) => pct[t]));
      let emp = rest.filter((t) => Math.abs(pct[t] - mx) < EPS);
      if (filtro) emp = filtro(emp);
      return mejor(emp, tipo);
    }
    const unoPorDiv = (emp) => [...new Set(emp.map((t) => tdiv[t]))].map((d) => mejor(emp.filter((t) => tdiv[t] === d), "div"));
    return [0, 1].map((c) => {
      let camp = DIVS.filter((_, d) => (d < 4 ? 0 : 1) === c).map((ts) => siguiente(ts, "div"));
      const out = [];
      const otros = DIVS.filter((_, d) => (d < 4 ? 0 : 1) === c).flat().filter((t) => !camp.includes(t));
      while (camp.length) { const b = siguiente(camp, "wc"); out.push(b); camp = camp.filter((t) => t !== b); }
      let rest = otros;
      while (out.length < 7) { const b = siguiente(rest, "wc", unoPorDiv); out.push(b); rest = rest.filter((t) => t !== b); }
      return out;
    });
  }

  // Cruces de cada ronda con re-seeding. `sig(i, j)` devuelve el índice de seed que gana, o null si no se ha decidido.
  function ronda(vivos) { return vivos.length === 4 ? [[vivos[0], vivos[3]], [vivos[1], vivos[2]]] : [[vivos[0], vivos[1]]]; }
  const WC = [[1, 6], [2, 5], [3, 4]];

  const api = { DIV, TEAMS, IDX, tconf, tdiv, seeds, ronda, WC };
  if (typeof module !== "undefined" && module.exports) module.exports = api; else root.SIM = api;
})(this);
