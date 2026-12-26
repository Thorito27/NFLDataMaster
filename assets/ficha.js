/* Ficha visual para preparar un partido. Cada equipo lleva su color (colores.js); visitante a la izquierda, local a la derecha. */
(function () {
  "use strict";
  let D = {}, TM = {}, META = {}, PAR = {};
  const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const ok = (v) => v !== null && v !== undefined && v !== "" && !isNaN(v);
  const n = (v, d = 1) => (ok(v) ? Number(v).toFixed(d).replace(".", ",") : "—"), s = (v, d = 1) => (ok(v) ? (v > 0 ? "+" : "") + n(v, d) : "—");
  const chip = (t) => `<span class="chip" style="display:inline-block;background:${t === PAR.v ? "var(--v)" : t === PAR.l ? "var(--l)" : esc((TM[t] || {}).color || "#888")}"></span>`, name = (t) => (TM[t] || {}).nombre || t;
  const line = (l, v, x) => (Math.abs(x) < 0.05 ? "Igualado" : x > 0 ? `${l} −${n(x)}` : `${v} −${n(-x)}`);
  const phi = (z) => { const k = 1 / (1 + 0.2316419 * Math.abs(z)), p = 0.3989423 * Math.exp(-z * z / 2) * k * (0.3193815 + k * (-0.3565638 + k * (1.781478 + k * (-1.821256 + k * 1.330274)))); return z > 0 ? 1 - p : p; };
  const SD = 13.5, low = (x) => (x.startsWith("TD") ? x : x[0].toLowerCase() + x.slice(1));
  const card = (tit, body, note) => `<section class="card"><h2>${tit}</h2>${note ? `<p class="hint">${note}</p>` : ""}${body}</section>`;
  // [clave, etiqueta, decimales, unidad, qué hace el ataque, qué permite la defensa]
  const MT = [["pase", "Juego de pase", 3, "", "EPA/jugada"], ["carrera", "Juego de carrera", 3, "", "EPA/jugada"], ["exito", "Jugadas con éxito", 1, "%", ""], ["explosivas", "Jugadas explosivas", 1, "%", ""],
    ["tercer_down", "Tercer down", 1, "%", ""], ["red_zone", "TD en red zone", 1, "%", ""], ["presion", "Presión al QB", 1, "%", ""], ["perdidas", "Drives con pérdida", 1, "%", ""]];
  const duel = (at, df) => MT.map((m) => {
    const o = D.duelos.find((r) => r.team === at && r.lado === "ataque" && r.metrica === m[0]), d = D.duelos.find((r) => r.team === df && r.lado === "defensa" && r.metrica === m[0]);
    return { m, o, d, dif: d.rk - o.rk };   // + = ventaja del ataque
  }).sort((a, b) => Math.abs(b.dif) - Math.abs(a.dif));
  const fv = (m, x) => (m[3] === "%" ? `${n(x, m[2])}%` : s(x, 2));

  // "Cuando ataca X": qué hacer, qué le costará y cómo lo frena el rival. Siempre las tres respuestas.
  const FR = { pase: "el pase en general", carrera: "la carrera", exito: "encadenar jugadas buenas", explosivas: "las jugadas explosivas", tercer_down: "los terceros downs", red_zone: "acabar en touchdown en la red zone", presion: "proteger al QB", perdidas: "cuidar el balón" };
  const INC = { carrera: ["carrera", "interior", "exterior"], pase: ["pase", "a_WR", "a_TE", "a_RB", "corto", "medio", "largo", "motion", "play_action"], explosivas: ["largo"] };
  const une = (L) => (L.length > 1 ? `${L.slice(0, -1).join(", ")} y ${L[L.length - 1]}` : L[0]);
  function resumen(Q, at, df, ca, cd) {
    if (!Q) return "";
    const F = { Clara: 0, Moderada: 1, Ligera: 2 }, ord = (L) => L.filter((i) => i.s).map((i, k) => [i, k]).sort((a, b) => F[a[0].f] - F[b[0].f] || a[1] - b[1]).map((x) => x[0]);
    const hacer = ord(Q[at].ataque).slice(0, 2), ks = hacer.map((i) => i.s), no = Q[at].evitar, D8 = duel(at, df);
    const peor = D8.filter((x) => x.dif <= -8 && !(INC[x.m[0]] || []).some((k) => ks.includes(k)) && !(no && (INC[x.m[0]] || []).includes(no.s))).sort((a, b) => a.dif - b.dif)[0];
    const mal = [no ? `los ${no.n}`.replace("los carrera", "la carrera").replace(/^los (pase|play|no-)/, "el $1").replace(/^el pases/, "los pases") : "", peor ? `${FR[peor.m[0]]} (${peor.o.rk}.º contra ${peor.d.rk}.º)` : ""].filter(Boolean);
    const fr = ord(Q[df].defensa).slice(0, 2), bz = Q[df].defensa.find((i) => /^(Mandar|Presionar)/.test(i.t));
    if (fr.length < 2 && bz) fr.push(bz);
    const t = (i) => `${low(i.t)} (ventaja ${i.f.toLowerCase()})`, may = (x) => x[0].toUpperCase() + x.slice(1);
    return `<h3 class="s">Cuando ataca ${chip(at)}${esc(name(at))}</h3><ul class="keys"><li><span class="${ca}">Qué hacer</span><div>${may(une(hacer.map(t)))}.</div></li><li><span>Qué le costará</span><div>${mal.length ? `${may(une(mal))}.` : "Nada en especial: no tiene un punto débil claro en este cruce."}</div></li><li><span class="${cd}">Cómo lo frena ${df}</span><div>${fr.length ? `${may(une(fr.map((i) => low(i.t))))}.` : "Con su defensa habitual: este ataque no tiene ninguna vía con ventaja clara."}</div></li></ul>`;
  }
  function duelCard(at, df, ca, cd) {
    const rows = duel(at, df).map(({ m, o, d, dif }) => {
      const W = 420, x = (rk) => 16 + (32 - rk) / 31 * (W - 32), xo = x(o.rk), xd = x(d.rk), near = Math.abs(xo - xd) < 25, yo = near ? 14 : 21, yd = near ? 31 : 21;
      const c = Math.abs(dif) < 8 ? "" : dif > 0 ? ca : cd, col = c ? `var(--${c.toLowerCase()})` : "var(--line)";
      const p = (cx, cy, k, rk) => `<circle cx="${cx}" cy="${cy}" r="12" fill="var(--${k.toLowerCase()})" stroke="var(--surface-1)" stroke-width="2"/><text x="${cx}" y="${cy + 4}" text-anchor="middle" font-size="11.5" font-weight="700" style="fill:var(--${k.toLowerCase()}o)">${rk}</text>`;
      return `<div class="duel"><div class="m">${m[1]}<small>${fv(m, o.valor)} · ${fv(m, d.valor)}</small></div><svg viewBox="0 0 ${W} 45" role="img" aria-label="${esc(m[1])}: ataque de ${at} ${o.rk}.º, defensa de ${df} ${d.rk}.º"><line x1="16" x2="${W - 16}" y1="22" y2="22" stroke="var(--line)"/>${near ? "" : `<line x1="${xo}" x2="${xd}" y1="22" y2="22" stroke="${col}" stroke-width="5" opacity=".55"/>`}${p(xd, yd, cd, d.rk)}${p(xo, yo, ca, o.rk)}</svg><div class="r">${c ? `<span class="${c}">Ventaja ${dif > 0 ? at : df}</span>` : `<span class="muted">Parejo</span>`}</div></div>`;
    }).join("");
    return card(`Cuando ataca &nbsp;${chip(at)}${at}`, `<div class="axis"><span></span><div><span>32.º, el peor</span><span>1.º, el mejor</span></div><span></span></div>${rows}<p class="hint" style="margin:8px 0 0"><span class="dot" style="background:var(--${ca.toLowerCase()})"></span>ataque de ${at} · <span class="dot" style="background:var(--${cd.toLowerCase()})"></span>defensa de ${df}. Debajo de cada nombre: lo que hace el ataque · lo que permite la defensa.</p>`);
  }
  function passMap(at, df, ca, cd) {
    const P = ["largo", "medio", "corto"], Z = ["left", "middle", "right"], W = 460, H = 250, l = 76, t = 22, cw = (W - l) / 3, ch = (H - t) / 3;
    let g = Z.map((z, j) => `<text class="mu" x="${l + cw * (j + .5)}" y="14" text-anchor="middle" font-size="12">${["Izquierda", "Centro", "Derecha"][j]}</text>`).join("");
    P.forEach((p, i) => {
      g += `<text x="0" y="${t + ch * (i + .5)}" font-size="12">${["Largo", "Medio", "Corto"][i]}</text><text class="mu" x="0" y="${t + ch * (i + .5) + 14}" font-size="10.5">${["20+ yd", "10-19 yd", "hasta 9 yd"][i]}</text>`;
      Z.forEach((z, j) => {
        const o = D.mapa_pase.find((r) => r.team === at && r.lado === "ataque" && r.prof === p && r.zona === z), d = D.mapa_pase.find((r) => r.team === df && r.lado === "defensa" && r.prof === p && r.zona === z);
        const x = l + cw * j, y = t + ch * i, v = (o ? o.epa_vs_liga : 0) + (d ? d.epa_vs_liga : 0), op = Math.min(Math.abs(v) / .4, 1) * .6;
        g += `<rect x="${x + 2}" y="${y + 2}" width="${cw - 4}" height="${ch - 4}" rx="6" fill="var(--surface-2)"/><rect x="${x + 2}" y="${y + 2}" width="${cw - 4}" height="${ch - 4}" rx="6" fill="var(--${(v > 0 ? ca : cd).toLowerCase()})" opacity="${op.toFixed(2)}"><title>${o ? `${o.n} pases de ${at}` : "sin pases"}; ${d ? `${d.n} contra ${df}` : ""}</title></rect><text x="${x + cw / 2}" y="${y + ch / 2 + 1}" text-anchor="middle" font-size="16" font-weight="700">${s(v, 2)}</text><text x="${x + cw / 2}" y="${y + ch / 2 + 19}" text-anchor="middle" font-size="11">${o ? n(o.cuota, 0) : 0}% de sus pases</text>`;
      });
    });
    return `<svg class="full" viewBox="0 0 ${W} ${H}" role="img" aria-label="Mapa de pase de ${at} contra la defensa de ${df}">${g}</svg>`;
  }
  function pathChart(t, c) {
    const W = 560, H = 176, P = D.partidos.filter((r) => r.team === t), wk = Math.max(...D.partidos.map((r) => r.semana)), bw = W / wk, mid = 78, k = 62 / .6;
    let g = `<line x1="0" x2="${W}" y1="${mid}" y2="${mid}" stroke="var(--line)"/>`;
    for (let w = 1; w <= wk; w++) {
      const r = P.find((x) => x.semana === w), x = bw * (w - 1) + 4, cx = bw * (w - .5);
      if (!r) { g += `<text class="mu" x="${cx}" y="${mid + 4}" text-anchor="middle" font-size="10">bye</text>`; continue; }
      const v = Math.max(-.6, Math.min(.6, r.epa_neto)), h = Math.max(Math.abs(v) * k, 2), win = String(r.resultado).startsWith("V");
      g += `<rect x="${x}" y="${v > 0 ? mid - h : mid}" width="${bw - 8}" height="${h}" rx="3" fill="${win ? `var(--${c.toLowerCase()})` : "var(--surface-1)"}" stroke="var(--${c.toLowerCase()})" stroke-width="1.5"><title>S${w} ${r.sede === "Casa" ? "vs" : "@"} ${r.rival}: ${r.resultado}. EPA neto ${s(r.epa_neto, 2)}. QB ${r.qb}</title></rect><text x="${cx}" y="152" text-anchor="middle" font-size="11" font-weight="600">${r.sede === "Fuera" ? "@" : ""}${r.rival}</text><text class="mu" x="${cx}" y="167" text-anchor="middle" font-size="9.5">${String(r.resultado).replace(/^. /, "")}</text>`;
    }
    return `<svg class="full" viewBox="0 0 ${W} ${H}" role="img" aria-label="Temporada de ${t} partido a partido">${g}</svg>`;
  }
  function styleChart(v, l) {
    const M = [["seg_jugada", "Ritmo", "más rápido", "más lento", 1], ["pase_neutral", "Pase en situación neutral", "corre más", "pasa más"], ["motion", "Motion", "menos", "más"], ["play_action", "Play action", "menos", "más"], ["no_huddle", "No-huddle", "menos", "más"], ["blitz_def", "Blitz de su defensa", "menos", "más"], ["box_def_carrera", "Box de su defensa", "más ligero", "más cargado"]];
    return M.map(([k, lb, a, b]) => {
      const vs = D.jornada_detalle.map((r) => r[k]).filter(ok), mn = Math.min(...vs), mx = Math.max(...vs), W = 420, x = (q) => 14 + (q - mn) / (mx - mn) * (W - 28);
      const A = D.jornada_detalle.find((r) => r.team === v)[k], B = D.jornada_detalle.find((r) => r.team === l)[k], near = Math.abs(x(A) - x(B)) < 24, d = k === "box_def_carrera" ? 2 : 1;
      const p = (q, c, y) => `<circle cx="${x(q)}" cy="${y}" r="9" fill="var(--${c})" stroke="var(--surface-1)" stroke-width="2"/>`;
      return `<div class="duel"><div class="m">${lb}<small><span class="V">${n(A, d)}</span> · <span class="L">${n(B, d)}</span></small></div><svg viewBox="0 0 ${W} 40" role="img" aria-label="${lb}: ${v} ${n(A, d)}, ${l} ${n(B, d)}">${vs.map((q) => `<line x1="${x(q)}" x2="${x(q)}" y1="14" y2="26" stroke="var(--text-secondary)" opacity=".35"/>`).join("")}${p(A, "v", near ? 13 : 20)}${p(B, "l", near ? 27 : 20)}</svg><div class="r muted">${a} ← → ${b}</div></div>`;
    }).join("");
  }
  function qbCard(G, RA, RB) {
    const q = (R) => D.qbs.find((r) => r.team === R.team && r.qb === R.qb), A = q(RA), B = q(RB);
    const M = [["epa_db", "EPA por dropback", 2, 1], ["exito", "Jugadas con éxito", 1, 0, "%"], ["cpoe", "Precisión (CPOE)", 1, 1], ["adot", "Profundidad (yd)", 1, 0], ["int_pct", "Intercepciones", 1, 0, "%"], ["sack", "Sacks", 1, 0, "%"], ["presion", "Presión recibida", 1, 0, "%"]];
    const cell = (Q, [k, , d, sg, u], c, right) => { if (!Q) return `<div>—</div>`; const rk = Q[`${k}_rk`], w = ok(rk) ? 100 * (Q.de - rk) / (Q.de - 1) : 0; return `<div class="${right ? "l1 rv" : ""}"><b>${sg ? s(Q[k], d) : n(Q[k], d)}${u || ""}</b> <span class="muted small">${ok(rk) ? `${rk}.º` : ""}</span><div class="hb"><i style="width:${Math.max(w, ok(rk) ? 3 : 0)}%;background:var(--${c})"></i></div></div>`; };
    const hd = (R, Q, right) => `<div class="${right ? "l1" : ""}"><b style="font-size:15px">${esc(R.qb)}</b><div class="muted small">${Q ? `${Q.partidos} partidos · ${Q.td} TD, ${Q.int} INT · últimos 4: ${s(Q.epa_ult4, 2)} EPA${Q.dropbacks < 150 ? ` · <b>muestra corta (${Q.dropbacks})</b>` : ""}` : "sin datos"}</div></div>`;
    return `<div class="qb">${hd(RA, A, true)}<div class="lb">QB</div>${hd(RB, B)}${M.map((m) => `${cell(A, m, "v", true)}<div class="lb">${m[1]}</div>${cell(B, m, "l")}`).join("")}</div>`;
  }
  function stake(v, l) {
    const rows = [], C = (t) => D.clasificacion.find((x) => x.team === t) || {};
    [[v, "v"], [l, "l"]].forEach(([t, c]) => { const r = D.decisivos.find((x) => x.semana === META.jornada && x.team === t); if (!r) return;
      [["playoffs", "Playoffs"], ["division", "División"], ["seed1", "Seed 1"]].forEach(([k, lb]) => { const a = r[`${k}_pierde`], b = r[`${k}_gana`], now = C(t)[`p_${k}`]; if (Math.abs(a - b) < 1) return; const W = 420, x = (q) => 14 + q / 100 * (W - 28);
        rows.push(`<div class="duel"><div class="m">${chip(t)} ${t}<small>${lb}</small></div><svg viewBox="0 0 ${W} 40" role="img" aria-label="${t}, ${lb}: ${n(a, 0)}% si pierde, ${n(b, 0)}% si gana"><line x1="14" x2="${W - 14}" y1="20" y2="20" stroke="var(--line)"/><line x1="${x(a)}" x2="${x(b)}" y1="20" y2="20" stroke="var(--${c})" stroke-width="6" opacity=".5"/><circle cx="${x(a)}" cy="20" r="7" fill="var(--surface-1)" stroke="var(--${c})" stroke-width="2.5"/><circle cx="${x(b)}" cy="20" r="8" fill="var(--${c})"/><line x1="${x(now)}" x2="${x(now)}" y1="8" y2="32" stroke="var(--text-primary)" stroke-width="2"/></svg><div class="r">${pc(a)} → <b>${pc(b)}</b></div></div>`); }); });
    return rows.length ? `${rows.join("")}<p class="hint" style="margin:8px 0 0">Círculo vacío = si pierde · lleno = si gana · raya = hoy.</p>` : [v, l].every((t) => C(t).p_playoffs === 0) ? `<p class="empty">Nada en la clasificación: en las simulaciones, ninguno de los dos llega ya a los playoffs. Solo cuenta para el orden del draft.</p>` : `<p class="empty">Este partido no cambia las opciones de playoffs, división o seed 1 de ninguno de los dos.</p>`;
  }
  const pc = (x) => (x > 99 ? ">99%" : x > 0 && x < 1 ? "<1%" : `${n(x, 0)}%`);
  function curve(G) {
    const W = 560, H = 190, mu = G.modelo_local, x = (m) => (m + 40) / 80 * W, y = (m) => 150 - 118 * Math.exp(-((m - mu) ** 2) / (2 * SD * SD));
    const area = (a, b) => { let d = `M${x(a)},150`; for (let m = a; m <= b; m += 1) d += `L${x(m).toFixed(1)},${y(m).toFixed(1)}`; return `${d}L${x(b)},150Z`; };
    const tk = [-30, -20, -10, 0, 10, 20, 30].map((m) => `<text class="mu" x="${x(m)}" y="168" text-anchor="middle" font-size="11">${m === 0 ? "0" : Math.abs(m)}</text>`).join(""), ml = x(G.linea_local);
    const cov = 1 - phi((G.linea_local - mu) / SD), ce = (k) => phi((k + .5 - mu) / SD) - phi((-k - .5 - mu) / SD);
    return `<svg class="full" viewBox="0 0 ${W} ${H}" role="img" aria-label="Distribución del margen según el modelo"><path d="${area(-40, 0)}" fill="var(--v)" opacity=".75"/><path d="${area(0, 40)}" fill="var(--l)" opacity=".75"/><line x1="${ml}" x2="${ml}" y1="16" y2="150" stroke="var(--text-primary)" stroke-width="2" stroke-dasharray="4 3"/><text x="${ml + (G.linea_local > 0 ? 6 : -6)}" y="14" text-anchor="${G.linea_local > 0 ? "start" : "end"}" font-size="12" font-weight="600">Mercado: ${line(G.local, G.visitante, G.linea_local)}</text>${tk}<text x="0" y="186" font-size="12" font-weight="600">← gana ${G.visitante}</text><text x="${W}" y="186" text-anchor="end" font-size="12" font-weight="600">gana ${G.local} →</text></svg>
      <div class="facts"><div><span>${G.local} cubre</span> <b>${n(100 * cov, 0)}%</b></div><div><span>${G.visitante} cubre</span> <b>${n(100 - 100 * cov, 0)}%</b></div><div><span>Acaba a 3 puntos o menos</span> <b>${n(100 * ce(3), 0)}%</b></div><div><span>A 8 o menos</span> <b>${n(100 * ce(8), 0)}%</b></div></div>`;
  }
  function people(t, c) {
    const O = D.oportunidades.filter((r) => r.team === t), bar = (k, m) => [...O].sort((a, b) => b[k] - a[k]).slice(0, m).filter((r) => r[k] > 0).map((r) => `<span>${esc(r.jugador)}</span><div class="hb"><i style="width:${Math.min(r[k] / (k === "carry_share" ? 80 : 40) * 100, 100)}%;background:var(--${c})"></i></div><span class="num">${n(r[k], 0)}%</span>`).join("");
    const R = D.ranking.find((r) => r.team === t);
    return `<div><h3 class="s">${chip(t)} ${esc(name(t))}</h3><h3 class="s">Bajas importantes: ${n(R.bajas_hoy)} puntos</h3><p class="small" style="margin:0">${esc(R.bajas_nombres || "Ninguna")}</p><h3 class="s">Quién recibe (cuota de targets)</h3><div class="bars">${bar("target_share", 5)}</div><h3 class="s">Quién corre (cuota de carries)</h3><div class="bars">${bar("carry_share", 3)}</div></div>`;
  }
  function common(v, l) {
    const G = (t) => D.temporada.filter((g) => ok(g.pts_local) && (g.local === t || g.visitante === t)).map((g) => ({ o: g.local === t ? g.visitante : g.local, d: (g.pts_local - g.pts_visitante) * (g.local === t ? 1 : -1), f: g.local !== t }));
    const A = G(v), B = G(l), op = [...new Set(A.map((g) => g.o))].filter((o) => o !== l && B.some((g) => g.o === o)).sort(), f = (L, o) => L.filter((g) => g.o === o).map((g) => `${s(g.d, 0)}${g.f ? " (f)" : ""}`).join(", ");
    return op.length ? `<div class="tablewrap"><table class="small duo"><thead><tr><th>Rival común</th><th class="num">${v}</th><th class="num">${l}</th></tr></thead><tbody>${op.map((o) => `<tr><td class="lab">${chip(o)} ${o}</td><td class="num">${f(A, o)}</td><td class="num">${f(B, o)}</td></tr>`).join("")}</tbody></table></div><p class="hint" style="margin:8px 0 0">Margen final en puntos; (f) = fuera.</p>` : `<p class="empty">Sin rivales comunes esta temporada.</p>`;
  }
  // op: { D, META, TEAM, version, elegir(id) }; oscuro = tema
  window.renderFicha = function (el, tira, id, op, oscuro) {
    D = op.D; META = op.META; TM = op.TEAM;
    const G = D.jornada.find((g) => g.partido === id) || D.jornada[0], v = G.visitante, l = G.local, K = window.coloresPartido(v, l, oscuro); PAR = { v, l };
    [["v", K.v], ["l", K.l], ["vt", K.vt], ["lt", K.lt], ["vo", K.vo], ["lo", K.lo]].forEach(([k, c]) => el.style.setProperty(`--${k}`, c));
    tira.innerHTML = D.jornada.map((g) => `<a href="#jornada/${esc(g.partido)}" class="${g === G ? "on" : ""}" ${g === G ? 'aria-current="true"' : ""}>${esc(g.partido)}<span>${ok(g.pts_local) ? `Final ${g.pts_visitante}–${g.pts_local}` : esc(g.hora_madrid)}</span></a>`).join("");
    const on = tira.querySelector(".on"); if (on) tira.scrollLeft = on.offsetLeft - tira.offsetLeft - 60;
    const rk = (t) => D.ranking.find((r) => r.team === t), RA = rk(v), RB = rk(l), CA = D.clasificacion.find((r) => r.team === v), CB = D.clasificacion.find((r) => r.team === l), X = D.contexto.find((r) => r.partido === G.partido) || {}, JA = D.jornada_detalle.find((r) => r.team === v), JB = D.jornada_detalle.find((r) => r.team === l);
    const pl = 100 * phi(G.modelo_local / SD), pend = (META.pendientes || []).filter((p) => new RegExp(`^(${v}|${l})\\b`).test(p)), techo = { outdoors: "Al aire libre", dome: "Cubierto" }[X.roof] || "Techo retráctil";
    const fin = ok(G.pts_local), dx = G.diferencia, keys = [...(fin ? [["Resultado", `${v} ${G.pts_visitante} – ${G.pts_local} ${l}. El plan de juego, el favorito y los números son los de antes del partido; la comparación está en Revisión.`]] : []), ["Favorito", `${line(l, v, G.modelo_local)} según el modelo; ${line(l, v, G.linea_local)} en el mercado. ${Math.abs(dx) < 2 ? "Coinciden." : `El modelo ve ${n(Math.abs(dx))} puntos mejor a ${dx > 0 ? l : v}.`}`],
      ["Momento", `En los últimos 4 partidos, ${v} es ${JA.epa_net_ult_rk}.º en EPA neto y ${l}, ${JB.epa_net_ult_rk}.º (en la temporada, ${JA.epa_net_temp_rk}.º y ${JB.epa_net_temp_rk}.º).`]];
    if (Math.abs(X.away_rest - X.home_rest) >= 2) keys.push(["Descanso", `${X.away_rest > X.home_rest ? v : l} llega con ${Math.abs(X.away_rest - X.home_rest)} días más.`]);
    if (G.claves) keys.push(["Contexto", esc(G.claves)]);
    if (pend.length) keys.push(["Pendiente", pend.map(esc).join("<br>")]);
    const side = (t, R, C, r, coach, rest) => `<div class="t ${r ? "r sideL" : "sideV"}"><span class="muted small">${r ? "Local" : "Visitante"} · ${R.rk}.º del ranking (PR ${s(R.pr, 1)})</span><span class="n">${esc(name(t))}</span><span class="small">${esc(R.record)} · ${r ? `en casa ${esc(R.casa)}` : `fuera ${esc(R.fuera)}`} · ${esc(R.racha)} · playoffs ${op.playoffs(t, C.p_playoffs)}</span><span class="muted small">${esc(coach || "")} · ${rest} días de descanso</span></div>`;
    const an = D.antecedentes.filter((r) => r.partido === G.partido).sort((a, b) => b.temporada - a.temporada || b.semana - a.semana), T = { REG: "", WC: " · wild card", DIV: " · divisional", CON: " · final de conferencia", SB: " · Super Bowl" };
    const pr = (t) => D.practica.filter((r) => r.team === t).length, chk = [[pr(v) && pr(l), "Informe de práctica", pr(v) && pr(l) ? "Publicado." : "Aún sin publicar para esta semana."], [!pend.length, "QB y dudas", pend.length ? pend.map(esc).join(" ") : "Sin dudas señaladas de QB titular."], [X.roof === "dome", "Tiempo", X.roof === "dome" ? "Estadio cubierto: no influye." : `${techo}. Mirar viento y lluvia el mismo día; la fuente no da previsión.`], [false, "Inactivos", "Se anuncian 90 minutos antes del partido."], [false, "Línea", `Ahora ${line(l, v, G.linea_local)}, total ${n(G.total)}. Comprobar si se ha movido.`]];
    el.dataset.g = G.partido;
    el.innerHTML = `
      <section class="card"><div class="hero">${side(v, RA, CA, false, X.away_coach, X.away_rest)}<div class="c"><b>${fin ? `Final ${G.pts_visitante}–${G.pts_local}` : esc(G.hora_madrid)}</b>${esc(G.sede)}<br>${techo}</div>${side(l, RB, CB, true, X.home_coach, X.home_rest)}</div>
        <div class="pw" role="img" aria-label="Probabilidad de victoria: ${v} ${n(100 - Math.round(pl), 0)}%, ${l} ${n(Math.round(pl), 0)}%"><div class="a" style="flex:${100 - pl}">${v} ${100 - Math.round(pl)}%</div><div class="b" style="flex:${pl}">${l} ${Math.round(pl)}%</div></div>
        <div class="facts"><div><span>Mercado</span> <b>${line(l, v, G.linea_local)}</b></div><div><span>Modelo</span> <b>${line(l, v, G.modelo_local)}</b></div>${ok(G.datos_local) ? `<div><span>Solo datos</span> <b>${line(l, v, G.datos_local)}</b></div>` : ""}<div><span>Total</span> <b>${n(G.total)}</b></div><div><span>Marcador implícito</span> <b>${v} ${n(G.implied_visitante, 0)} – ${n(G.implied_local, 0)} ${l}</b></div></div></section>
      ${card("En 30 segundos", `<ul class="keys">${keys.map(([k, t]) => `<li><span>${k}</span><div>${t}</div></li>`).join("")}${G.lean ? `<li><span>Lean (opinión)</span><div>${esc(G.lean)}</div></li>` : ""}</ul><div class="two res"><div></div><div></div></div>`)}
      <section class="card plan"></section>
      <div class="grid2">${duelCard(v, l, "V", "L")}${duelCard(l, v, "L", "V")}</div>
      ${card("Dónde lanzar", `<div class="two"><div><h3 class="s">${v} contra la defensa de ${l}</h3>${passMap(v, l, "V", "L")}</div><div><h3 class="s">${l} contra la defensa de ${v}</h3>${passMap(l, v, "L", "V")}</div></div>`, `EPA por pase del ataque más lo que permite la defensa en esa zona, frente a la media de la liga y corregido por muestra. El color de <span class="V">${v}</span> o de <span class="L">${l}</span> indica a quién favorece; cuanto más intenso, más ventaja. Ojo: el rendimiento por lado del campo casi no se repite de un partido a otro, así que describe lo ocurrido, no lo que pasará. Por eso el plan de juego no lo usa.`)}
      ${card("Quarterbacks", qbCard(G, RA, RB), "Barra más larga = mejor puesto entre los QB con 150 dropbacks o más. En profundidad, más larga = lanza más lejos, que no siempre es mejor.")}
      ${card("El camino hasta aquí", `<div class="two"><div><h3 class="s">${chip(v)} ${v}</h3>${pathChart(v, "V")}</div><div><h3 class="s">${chip(l)} ${l}</h3>${pathChart(l, "L")}</div></div>`, "EPA neto por jugada en cada partido: hacia arriba, jugó mejor que el rival. Barra llena = victoria; vacía = derrota o empate.")}
      <div class="grid2">${card("Cómo juegan", styleChart(v, l), "Las rayas son los 32 equipos: cuanto más cerca del borde, más extremo.")}${card("Quién juega", `<div class="two">${people(v, "v")}${people(l, "l")}</div>`, "Reparto de los últimos 4 partidos.")}</div>
      <div class="grid2">${card("Escenarios", curve(G), "Margen final según el modelo, con la dispersión habitual de la NFL (13,5 puntos).")}${card("Lo que se juega", stake(v, l))}</div>
      <div class="grid2">${card("Antecedentes", an.length ? `<div class="tablewrap"><table class="small"><tbody>${an.map((r) => `<tr><td>${r.temporada}, semana ${r.semana}${T[r.tipo] || ""}</td><td class="num">${r.visitante} ${r.pts_v} – ${r.pts_l} ${r.local}</td></tr>`).join("")}</tbody></table></div>` : `<p class="empty">Sin partidos previos.</p>`, "Últimos cinco cruces. Con otras plantillas pesan poco: son contexto.")}${card("Contra los mismos rivales", common(v, l))}</div>
      ${fin ? "" : card("Antes del kickoff", `<ul class="chk">${chk.map(([o, a, b]) => `<li><span class="tag ${o ? "Confirmado" : "Pendiente"}">${o ? "Listo" : "Pendiente"}</span><div><b>${a}.</b> ${b}</div></li>`).join("")}</ul>`)}`;
    window.cargaPlanes("", META.actualizado).then((P) => {   // resumen de cada ataque: sale del plan de juego
      if (el.dataset.g !== G.partido) return;
      const C = el.querySelectorAll(".res > div"), Q = P[G.partido];
      C[0].innerHTML = resumen(Q, v, l, "V", "L"); C[1].innerHTML = resumen(Q, l, v, "L", "V");
    });
    window.renderPlan(el.querySelector(".plan"), G.partido, v, l, "", name, META.actualizado);
  };
})();
