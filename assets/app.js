/* NFL Data Master 2026 — web estática. Lee data/*.csv y data/meta.json. */
(function () {
  "use strict";

  const FILES = ["ranking", "pr_historico", "jornada", "jornada_detalle", "clasificacion", "calendario",
    "comparador", "unidades", "partidos", "depth_chart", "lesiones", "oportunidades", "movimientos",
    "noticias", "revision", "revision_resumen", "equipos", "playoffs", "decisivos", "decisivos_terceros", "temporada", "practica",
    "duelos", "mapa_pase", "qbs", "contexto", "antecedentes"];
  const D = {};
  const charts = {};
  const TIERS = ["Élite", "Contender", "Sólido", "Mediocre", "Malo", "Fondo"];
  let META = {};

  // ---------- utilidades ----------
  const $ = (s) => document.querySelector(s);
  const css = (v) => getComputedStyle(document.documentElement).getPropertyValue(v).trim();
  const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const num = (v, d = 1) => (v === null || v === undefined || v === "" || isNaN(v)) ? "—" : Number(v).toFixed(d);
  const sgn = (v, d = 1) => (v === null || v === undefined || v === "" || isNaN(v)) ? "—" : ((x) => (Number(x) === 0 ? x.replace("-", "") : (v > 0 ? "+" : "") + x))(Number(v).toFixed(d));
  const TEAM = {};
  const teamName = (t) => (TEAM[t] && TEAM[t].nombre) || t;
  const teamColor = (t) => (TEAM[t] && TEAM[t].color) || "#888";
  const teamTag = (t, full) => t ? `<span class="team"><span class="chip" style="background:${esc(teamColor(t))}"></span>${esc(full ? teamName(t) : t)}</span>` : "";
  // margen desde el local (+ = gana el local) -> "EQUIPO -x"
  const fmtLine = (local, visit, v) => {
    if (v === null || v === undefined || v === "" || isNaN(v)) return "—";
    if (Math.abs(v) < 0.05) return "Pick";
    return v > 0 ? `${local} -${num(Math.abs(v))}` : `${visit} -${num(Math.abs(v))}`;
  };
  // probabilidad simulada: solo se dice 100% o 0% si está decidido; si no, >99% y <1%
  const pct = (v) => {
    if (v === null || v === undefined || v === "" || isNaN(v)) return "—";
    if (v > 99) return ">99%";
    if (v > 0 && v < 1) return "<1%";
    return `${num(v, 0)}%`;
  };
  const clinch = (t) => ((META.clasificados || {}).equipos || {})[t];   // "división" | "playoffs" | "seed 1"
  const pctPO = (t, v) => clinch(t) ? `<b title="Clasificado">✓</b>` : pct(v);
  const pctDiv = (t, v) => clinch(t) === "división" || clinch(t) === "seed 1" ? `<b title="División ganada">✓</b>` : pct(v);
  const phi = (z) => {   // normal acumulada (Abramowitz-Stegun)
    const k = 1 / (1 + 0.2316419 * Math.abs(z));
    const p = 0.3989423 * Math.exp(-z * z / 2) * k * (0.3193815 + k * (-0.3565638 + k * (1.781478 + k * (-1.821256 + k * 1.330274))));
    return z > 0 ? 1 - p : p;
  };
  const HFA = 1.8, SD = 13.5;
  const SLOTS = ["--s1", "--s2", "--s3", "--s4", "--s5", "--s6", "--s7", "--s8"];
  const form = (s) => `<span class="form">${String(s || "").split("").map((c) => `<b class="${c}">${c}</b>`).join("")}</span>`;
  const fmtDate = (iso) => {
    if (!iso) return "";
    const d = new Date(iso);
    if (isNaN(d)) return iso;
    return d.toLocaleString("es-ES", { timeZone: "Europe/Madrid", day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" });
  };

  function chartDefaults() {
    Chart.defaults.font.family = getComputedStyle(document.body).fontFamily;
    Chart.defaults.font.size = 12;
    Chart.defaults.color = css("--text-secondary");
    Chart.defaults.borderColor = css("--line");
    Chart.defaults.plugins.tooltip.backgroundColor = css("--surface-1");
    Chart.defaults.plugins.tooltip.titleColor = css("--text-primary");
    Chart.defaults.plugins.tooltip.bodyColor = css("--text-primary");
    Chart.defaults.plugins.tooltip.borderColor = css("--line");
    Chart.defaults.plugins.tooltip.borderWidth = 1;
    Chart.defaults.plugins.tooltip.padding = 10;
    Chart.defaults.maintainAspectRatio = false;
  }
  function mkChart(id, cfg) {
    if (charts[id]) charts[id].destroy();
    charts[id] = new Chart(document.getElementById(id), cfg);
    return charts[id];
  }

  // ---------- carga ----------
  async function load() {
    const bust = Date.now();
    try {
      META = await (await fetch(`data/meta.json?v=${bust}`, { cache: "no-store" })).json();
    } catch (e) { META = {}; }
    const v = encodeURIComponent(META.actualizado || bust);
    await Promise.all(FILES.map(async (f) => {
      try {
        const txt = await (await fetch(`data/${f}.csv?v=${v}`)).text();
        D[f] = Papa.parse(txt, { header: true, dynamicTyping: true, skipEmptyLines: true }).data;
      } catch (e) { D[f] = []; }
    }));
    D.equipos.forEach((r) => { TEAM[r.team] = r; });
  }

  // ---------- Liga ----------
  function renderLiga() {
    const R = [...D.ranking].sort((a, b) => a.rk - b.rk);
    $("#liga-title").textContent = `Power Ranking · jornada ${META.jornada || ""} (nota con datos hasta la semana ${META.semana_datos || ""})`;
    const mx = Math.max(...R.map((r) => r.mov)), mn = Math.min(...R.map((r) => r.mov)), quien = (m) => R.filter((r) => r.mov === m).map((r) => esc(r.team)).join(", ");
    $("#liga-res").innerHTML = `<b>${esc(teamName(R[0].team))}</b> lidera con un PR de ${sgn(R[0].pr, 2)}.${mx > 0 ? ` Mayor subida: <b>${quien(mx)}</b> (▲${mx}).` : ""}${mn < 0 ? ` Mayor bajada: <b>${quien(mn)}</b> (▼${-mn}).` : ""}`;
    const pend = META.pendientes || [];
    $("#liga-pend").innerHTML = pend.length ? `<div class="kpi" style="margin-bottom:12px"><div class="l">Pendiente de confirmar</div><ul class="small" style="margin:6px 0 0;padding-left:18px">${pend.map((p) => `<li>${esc(p)}</li>`).join("")}</ul></div>` : "";
    const maxAbs = 15;
    let h = `<thead><tr><th class="num">#</th><th class="num">Mov.</th><th>Equipo</th><th>PR</th><th class="num"></th><th class="num" title="Jugadas ganadas en ataque y defensa, ajustadas por rival">Juego</th><th class="num" title="Victorias y márgenes, ajustados por rival">Resultados</th><th class="num" title="QB y bajas de hoy frente a los partidos jugados">Plantilla</th><th>Récord</th><th class="num" title="Probabilidad de entrar en playoffs, según las simulaciones">Playoffs</th><th class="num" title="Victorias que tocarían por puntos a favor y en contra">Pitag.</th><th class="num">Suerte</th><th title="Partidos a 8 puntos o menos">Ajustados</th><th title="Récord contra equipos con más victorias que derrotas">Vs. ganadores</th><th class="num" title="PR medio de los rivales a los que se ha enfrentado, y su puesto: 1.º = los más difíciles">Rivales</th><th>Últimos 5</th><th>Racha</th><th>QB</th><th class="num" title="Valor de las bajas actuales (puntos)">Bajas</th><th>ATS</th><th>O/U</th></tr></thead><tbody>`;
    const PO = {}; D.clasificacion.forEach((c) => { PO[c.team] = c.p_playoffs; });
    const poCell = (t) => (PO[t] === 0 ? `<span class="muted">0%</span>` : pctPO(t, PO[t]));
    let tier = null;
    // por niveles; dentro de cada uno, por puesto (un equipo sin opciones puede ser Sólido con mejor nota que un Contender)
    [...R].sort((a, b) => TIERS.indexOf(a.tier) - TIERS.indexOf(b.tier) || a.rk - b.rk).forEach((r) => {
      if (r.tier !== tier) { tier = r.tier; h += `<tr class="tier-row"><td colspan="21"><span class="tier tier-${esc(tier)}">${esc(tier)}</span></td></tr>`; }
      const w = Math.min(Math.abs(r.pr), maxAbs) / maxAbs * 50;
      const fill = r.pr >= 0 ? `left:50%;width:${w}%;background:var(--pos)` : `left:${50 - w}%;width:${w}%;background:var(--neg)`;
      const mov = r.mov > 0 ? `<span class="mov-up">▲${r.mov}</span>` : r.mov < 0 ? `<span class="mov-down">▼${-r.mov}</span>` : `<span class="muted">=</span>`;
      h += `<tr class="click" data-team="${esc(r.team)}"><td class="num">${r.rk}</td><td class="num">${mov}</td><td>${teamTag(r.team)} <span class="muted small">${esc(teamName(r.team))}</span></td>
        <td><div class="bar"><div class="mid"></div><div class="fill" style="${fill}"></div></div></td><td class="num"><b>${sgn(r.pr, 2)}</b></td><td class="num">${sgn(r.juego)}</td><td class="num">${sgn(r.resultados)}</td><td class="num">${sgn(r.plantilla)}</td>
        <td>${esc(r.record)}</td><td class="num">${poCell(r.team)}</td><td class="num">${num(r.pitagoricas)}</td><td class="num">${Math.abs(r.suerte) >= 2 ? `<b>${sgn(r.suerte)}</b>` : sgn(r.suerte)}</td><td>${esc(r.ajustados)}</td><td>${esc(r.vs_ganadores)}</td><td class="num">${sgn(r.dureza)} <span class="muted small">(${r.dureza_rk}.º)</span></td><td>${form(r.ultimos5)}</td><td>${esc(r.racha)}</td><td class="small">${esc(r.qb)}</td>
        <td class="num" title="${esc(r.bajas_nombres)}">${num(r.bajas_hoy, 2)}</td><td>${esc(r.ats)}</td><td>${esc(r.over_under)}</td></tr>`;
    });
    $("#rank-table").innerHTML = h + "</tbody>";
    $("#rank-table").querySelectorAll("tr.click").forEach((tr) => tr.addEventListener("click", () => { location.hash = `#equipo/${tr.dataset.team}`; }));
    const top = (n) => () => renderEvo(R.slice(0, n).map((r) => r.team));
    $("#evo-5").onclick = top(5); $("#evo-10").onclick = top(10); $("#evo-0").onclick = top(0);
    top(5)();
  }
  const EVO_MAX = 10;
  let evoSel = [], evoSlot = {};
  // 8 colores distinguibles; del 9.º en adelante se repite color con línea discontinua
  const evoColor = (i) => css(SLOTS[i % SLOTS.length]);
  const evoDash = (i) => (i >= SLOTS.length ? [6, 4] : []);
  // nombre de cada equipo al final de su línea, separando los que se pisarían
  const endLabels = { id: "endLabels", afterDatasetsDraw(ch) {
    const { ctx, chartArea } = ch, H = 14;
    const L = ch.data.datasets.map((d, i) => { if (d.fondo && !d.activo) return null; const p = ch.getDatasetMeta(i).data.at(-1); return p && !isNaN(p.y) && { t: d.label, y: p.y, y0: p.y, x: p.x, c: d.borderColor }; }).filter(Boolean).sort((a, b) => a.y - b.y);
    for (let i = 1; i < L.length; i++) L[i].y = Math.max(L[i].y, L[i - 1].y + H);
    let lim = chartArea.bottom; for (let i = L.length - 1; i >= 0; i--) { L[i].y = Math.min(L[i].y, lim); lim = L[i].y - H; }
    ctx.save(); ctx.font = `600 11px ${Chart.defaults.font.family}`; ctx.textBaseline = "middle"; ctx.lineWidth = 1;
    L.forEach((l) => { ctx.strokeStyle = l.c; ctx.beginPath(); ctx.moveTo(l.x + 3, l.y0); ctx.lineTo(l.x + 12, l.y); ctx.stroke(); ctx.fillStyle = css("--text-primary"); ctx.fillText(l.t, l.x + 15, l.y); });
    ctx.restore();
  } };
  function renderEvo(init) {
    if (init) { evoSel = init; evoSlot = {}; init.forEach((t, i) => { evoSlot[t] = i; }); }
    const R = [...D.ranking].sort((a, b) => a.rk - b.rk);
    $("#evo-pills").innerHTML = R.map((r) => {
      const on = evoSel.includes(r.team);
      const sl = evoSlot[r.team];
      const sw = on ? `<span class="sw ${sl >= SLOTS.length ? "ring" : ""}" style="background:${evoColor(sl)};border-color:${evoColor(sl)}"></span>` : "";
      return `<button type="button" class="pill ${on ? "on" : ""}" aria-pressed="${on}" ${!on && evoSel.length >= EVO_MAX ? 'aria-disabled="true"' : ""} data-team="${esc(r.team)}">${sw}${esc(r.team)}</button>`;
    }).join("");
    $("#evo-pills").querySelectorAll(".pill").forEach((p) => p.addEventListener("click", () => evoToggle(p.dataset.team)));
    const weeks = [...new Set(D.pr_historico.map((r) => r.semana))].sort((a, b) => a - b);
    const ds = evoSel.map((t) => {
      const m = {}; D.pr_historico.filter((r) => r.team === t).forEach((r) => { m[r.semana] = r.pr; });
      const c = evoColor(evoSlot[t]);
      return { label: t, data: weeks.map((w) => m[w] ?? null), borderColor: c, backgroundColor: c, borderDash: evoDash(evoSlot[t]), borderWidth: 2, pointRadius: 0, pointHoverRadius: 5, tension: 0 };
    });
    const gris = [...new Set(D.pr_historico.map((r) => r.team))].filter((t) => !evoSel.includes(t)).map((t) => {
      const m = {}; D.pr_historico.filter((r) => r.team === t).forEach((r) => { m[r.semana] = r.pr; });
      return { label: t, fondo: true, data: weeks.map((w) => m[w] ?? null), borderColor: css("--line"), borderWidth: 1, pointRadius: 0, pointHoverRadius: 0, order: 10 };
    });
    $("#evo-n").textContent = `${evoSel.length} de ${EVO_MAX}${evoSel.length >= EVO_MAX ? " · quita uno para añadir otro" : ""}`;
    const rkDe = {}; D.pr_historico.forEach((r) => { rkDe[`${r.team}${r.semana}`] = r.rk; });
    const ch = mkChart("evo-chart", {
      type: "line", plugins: [endLabels],
      data: { labels: weeks.map((w) => `S${w}`), datasets: [...ds, ...gris] },
      options: {
        events: [], animation: false,   // el ratón lo lleva evoHover: destaca la línea más cercana
        layout: { padding: { right: 44 } },
        plugins: { legend: { display: false },
          tooltip: { itemSort: (a, b) => b.parsed.y - a.parsed.y, callbacks: {
            title: (L) => (L.length ? `Tras la semana ${weeks[L[0].dataIndex]}` : ""),
            label: (c) => ` ${c.dataset.activo ? teamName(c.dataset.label) : c.dataset.label}: ${sgn(c.parsed.y, 2)} (${rkDe[`${c.dataset.label}${weeks[c.dataIndex]}`]}.º)` } } },
        scales: { y: { title: { display: true, text: "Power rating (puntos)" }, grid: { color: css("--line") } }, x: { grid: { display: false } } },
      },
    });
    evoHover(ch);
  }

  // Pasar por encima de cualquier línea la colorea y dice qué equipo es; con clic se fija o se quita.
  function evoHover(ch) {
    const cv = ch.canvas; let act = null;
    const pon = (i) => {
      if (i === act) return;
      const D0 = ch.data.datasets;
      if (act !== null) { const d = D0[act]; Object.assign(d, d.antes); d.activo = false; }
      act = i;
      if (i !== null) {
        const d = D0[i]; d.antes = { borderColor: d.borderColor, backgroundColor: d.backgroundColor, borderWidth: d.borderWidth, pointRadius: d.pointRadius, order: d.order };
        const c = d.fondo ? window.colorEquipo(d.label, oscuro()) : d.borderColor;
        Object.assign(d, { borderColor: c, backgroundColor: c, borderWidth: 4, pointRadius: 3, order: -1, activo: true });
      }
      ch.update("none");
    };
    const cerca = (x, y) => {   // distancia en píxeles al tramo más próximo de cada línea
      let b = { d: 14, i: null };
      ch.data.datasets.forEach((ds, i) => { const P = ch.getDatasetMeta(i).data; for (let k = 1; k < P.length; k++) {
        const a = P[k - 1], c = P[k]; if (isNaN(a.y) || isNaN(c.y) || x < a.x - 14 || x > c.x + 14) continue;
        const dx = c.x - a.x, dy = c.y - a.y, u = Math.max(0, Math.min(1, ((x - a.x) * dx + (y - a.y) * dy) / (dx * dx + dy * dy))), d = Math.hypot(x - a.x - u * dx, y - a.y - u * dy) - (ds.fondo ? 0 : 1.5);
        if (d < b.d) b = { d, i };
      } }); return b.i;
    };
    const mira = (e) => {
      const r = cv.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top, A = ch.chartArea;
      const dentro = x >= A.left - 6 && x <= ch.width && y >= A.top - 6 && y <= A.bottom + 6;
      const i = dentro ? cerca(x, y) : null; pon(i); cv.style.cursor = i === null ? "" : "pointer";
      const k = Math.max(0, Math.min(ch.data.labels.length - 1, Math.round(ch.scales.x.getValueForPixel(x))));
      const el = !dentro ? [] : i !== null ? [{ datasetIndex: i, index: k }] : ch.data.datasets.map((d, j) => (d.fondo ? null : { datasetIndex: j, index: k })).filter(Boolean);
      ch.tooltip.setActiveElements(el, { x, y }); ch.draw(); return i;
    };
    const fuera = () => { pon(null); ch.tooltip.setActiveElements([], { x: 0, y: 0 }); ch.draw(); };
    cv.onpointermove = mira; cv.onpointerdown = mira;
    cv.onpointerleave = (e) => { if (e.pointerType !== "touch") fuera(); };   // en el móvil, el toque deja la línea marcada
    cv.onclick = (e) => { if (e.pointerType === "touch") return; const i = mira(e); if (i !== null) evoToggle(ch.data.datasets[i].label); };
    $("#evo-pills").querySelectorAll(".pill").forEach((p) => {
      const i = ch.data.datasets.findIndex((d) => d.label === p.dataset.team);
      p.onmouseenter = p.onfocus = () => pon(i); p.onmouseleave = p.onblur = () => pon(null);
    });
  }
  function evoToggle(t) {
    if (evoSel.includes(t)) { evoSel = evoSel.filter((x) => x !== t); delete evoSlot[t]; }
    else if (evoSel.length < EVO_MAX) {
      const used = new Set(Object.values(evoSlot));
      let s = 0; while (used.has(s)) s++;
      evoSel.push(t); evoSlot[t] = s;
    }
    renderEvo();
  }

  // ---------- Clasificación ----------
  function renderStandings() {
    const C = D.clasificacion;
    let out = "";
    ["AFC", "NFC"].forEach((conf) => {
      const rows = C.filter((r) => r.conferencia === conf);
      const seeds = rows.filter((r) => r.seed_actual).sort((a, b) => a.seed_actual - b.seed_actual);
      let h = `<div class="card"><h2>${conf}</h2><p class="hint">Si la temporada acabara hoy: ${seeds.map((r) => `${r.seed_actual}. ${esc(r.team)}`).join(" · ")}</p>`;
      const divs = [...new Set(rows.map((r) => r.division))].sort();
      divs.forEach((dv) => {
        const dr = rows.filter((r) => r.division === dv).sort((a, b) => b.pct - a.pct || b.dif - a.dif);
        h += `<div class="tablewrap"><table><thead><tr><th>${esc(dv)}</th><th>Récord</th><th>Div</th><th>Conf</th><th class="num">PF</th><th class="num">PC</th><th class="num">Dif</th><th>Playoffs</th><th class="num">División</th><th class="num">Seed 1</th><th class="num">V proy.</th><th class="num" title="PR medio de los rivales que quedan: positivo = calendario difícil">Cal. rest.</th></tr></thead><tbody>`;
        dr.forEach((r) => {
          h += `<tr class="click" data-team="${esc(r.team)}"><td>${teamTag(r.team)}${r.seed_actual ? ` <span class="muted small">(${r.seed_actual})</span>` : ""}</td><td>${esc(r.record)}</td><td>${esc(r.div_record)}</td><td>${esc(r.conf_record)}</td><td class="num">${r.pf}</td><td class="num">${r.pa}</td><td class="num">${sgn(r.dif, 0)}</td>
            <td><span class="pbar"><span style="width:${r.p_playoffs}%"></span></span>${pctPO(r.team, r.p_playoffs)}</td><td class="num">${pctDiv(r.team, r.p_division)}</td><td class="num">${pct(r.p_seed1)}</td><td class="num">${num(r.victorias_proy, 1)}</td><td class="num">${sgn(r.sos_restante)}</td></tr>`;
        });
        h += `</tbody></table></div><div style="height:10px"></div>`;
      });
      out += h + `<p class="hint">Probabilidades: simulación del resto de la temporada con la nota de pronóstico y los criterios de desempate de la NFL. ✓ = ya conseguido. Cal. rest. = nota de pronóstico media de los rivales que quedan (positivo = difícil). Es una proyección, no un hecho.</p></div>`;
    });
    $("#standings").innerHTML = out;
    renderSeedDist();
    $("#standings").querySelectorAll("tr.click").forEach((tr) => tr.addEventListener("click", () => { location.hash = `#equipo/${tr.dataset.team}`; }));
  }

  function renderSeedDist() {
    $("#seed-dist").innerHTML = ["AFC", "NFC"].map((c) => {
      const rows = D.clasificacion.filter((r) => r.conferencia === c && r.p_playoffs > 0);
      const med = (r) => [1, 2, 3, 4, 5, 6, 7].reduce((s, k) => s + k * r[`p_s${k}`], 0) + 8 * (100 - r.p_playoffs);
      rows.sort((a, b) => med(a) - med(b));
      return `<div class="tablewrap"><table class="small"><thead><tr><th>${c}</th>${[1, 2, 3, 4, 5, 6, 7].map((k) => `<th class="num">${k}</th>`).join("")}<th class="num">Fuera</th></tr></thead><tbody>${rows.map((r) => `<tr><td>${teamTag(r.team)}</td>${[1, 2, 3, 4, 5, 6, 7].map((k) => heat(r[`p_s${k}`], r[`p_s${k}`] ? pct(r[`p_s${k}`]) : `<span class="muted">·</span>`)).join("")}<td class="num muted">${r.p_playoffs >= 100 || clinch(r.team) ? "·" : pct(100 - r.p_playoffs)}</td></tr>`).join("")}</tbody></table></div>`;
    }).join("");
  }
  const heat = (v, txt) => `<td class="num heat"><span class="fillh" style="opacity:${(Math.min(v, 100) / 100 * 0.42).toFixed(3)}"></span><span class="valh">${txt}</span></td>`;

  // ---------- Playoffs ----------
  const PO = [["p_playoffs", "Playoffs"], ["p_division", "División"], ["p_seed1", "Seed 1"], ["p_ronda_div", "Divisional"],
    ["p_final_conf", "Final conf."], ["p_super_bowl", "Super Bowl"], ["p_campeon", "Campeón"]];
  function renderPlayoffs() {
    const P = D.playoffs.filter((r) => r.p_playoffs > 0).sort((a, b) => b.p_campeon - a.p_campeon || b.p_playoffs - a.p_playoffs);
    const n = P[0] ? P[0].simulaciones : 0;
    $("#po-hint").textContent = `Probabilidad de alcanzar cada ronda en ${Number(n).toLocaleString("es-ES", { useGrouping: "always" })} simulaciones del resto de la temporada y del cuadro completo. El seed 1 pasa directo a la ronda divisional.`;
    const cl = META.clasificados;
    $("#po-src").innerHTML = cl ? `✓ = ya conseguido, según <a href="${esc(cl.url)}" target="_blank" rel="noopener" style="color:var(--accent)">${esc(cl.fuente)}</a>.` : "";
    const cell = (r, k) => {
      const v = r[k], txt = k === "p_playoffs" ? pctPO(r.team, v) : k === "p_division" ? pctDiv(r.team, v) : k !== "p_seed1" && v === 0 ? "<1%" : pct(v);
      return `<td class="num heat"><span class="fillh" style="opacity:${(Math.min(v, 100) / 100 * 0.42).toFixed(3)}"></span><span class="valh">${v === 0 ? `<span class="muted">${txt}</span>` : txt}</span></td>`;
    };
    $("#po-table").innerHTML = `<thead><tr><th>Equipo</th><th>Récord</th><th class="num">Seed hoy</th>${PO.map(([, l]) => `<th class="num">${l}</th>`).join("")}</tr></thead><tbody>` +
      P.map((r) => `<tr class="click" data-team="${esc(r.team)}"><td>${teamTag(r.team)} <span class="muted small">${esc(r.conferencia)}</span></td><td>${esc(r.record)}</td><td class="num">${r.seed_actual || "—"}</td>${PO.map(([k]) => cell(r, k)).join("")}</tr>`).join("") + "</tbody>";
    $("#po-table").querySelectorAll("tr.click").forEach((tr) => tr.addEventListener("click", () => { location.hash = `#equipo/${tr.dataset.team}`; }));

    initSim();

    const weeks = [...new Set(D.decisivos.map((r) => r.semana))].sort((a, b) => a - b);
    $("#dec-week").innerHTML = weeks.map((w) => `<option value="${w}">Semana ${w}</option>`).join("");
    $("#dec-week").onchange = () => renderDec(+$("#dec-week").value);
    if (weeks.length) renderDec(weeks[0]);
  }
  const OBJ = [["playoffs", "Playoffs"], ["division", "División"], ["seed1", "Seed 1"]];
  const OBJ_TXT = { playoffs: "playoffs", division: "división", seed1: "seed 1" };
  function renderDec(w) {
    const rows = D.decisivos.filter((r) => r.semana === w);
    const games = [...new Set(rows.map((r) => r.partido))];
    const nada = [];
    $("#dec-games").innerHTML = games.map((g) => {
      const two = rows.filter((r) => r.partido === g);
      const [vis, loc] = g.split("@");
      const lines = [];
      ["visitante", "local"].forEach((lado) => {
        const r = two.find((x) => x.lado === lado);
        OBJ.forEach(([k, l]) => {
          const a = r[`${k}_gana`], b = r[`${k}_pierde`];
          if (Math.abs(a - b) >= 1) lines.push(`<tr><td>${teamTag(r.team)}</td><td class="muted">${l}</td><td class="num"><b>${pct(a)}</b></td><td class="num">${pct(b)}</td></tr>`);
        });
      });
      const ter = D.decisivos_terceros.filter((r) => r.semana === w && r.partido === g);
      if (!lines.length && !ter.length) { nada.push(g); return ""; }
      const pv = two.find((x) => x.lado === "visitante").p_victoria;
      return `<div class="game"><div class="head"><div>${teamTag(vis)} <span class="muted">@</span> ${teamTag(loc)}</div><div class="when">Gana ${pv >= 50 ? esc(vis) : esc(loc)}: ${num(Math.max(pv, 100 - pv), 0)}%</div></div>
        ${lines.length ? `<table class="small dec"><thead><tr><th></th><th></th><th class="num">Si gana</th><th class="num">Si pierde</th></tr></thead><tbody>${lines.join("")}</tbody></table>` : `<p class="muted small" style="margin:8px 0 0">Apenas cambia nada para los dos que juegan.</p>`}
        ${ter.length ? `<div class="claves"><b>También afecta a:</b> ${ter.map((r) => `${esc(r.team)} (${OBJ_TXT[r.objetivo]}, +${num(r.cambio, 0)} si gana ${esc(r.le_conviene)})`).join(" · ")}</div>` : ""}</div>`;
    }).join("");
    $("#dec-none").textContent = nada.length ? `Sin efecto apreciable en playoffs, división o seed 1: ${nada.join(", ")}.` : "";
  }

  // ---------- Simulador ----------
  // picks: {"16|BUF|DEN": "BUF"}; br: {"BUF-NE": "BUF"} (cruce de playoffs -> ganador; se conserva si el cruce se repite)
  const LS = "nfldm-sim-2026";
  let sim = { picks: {}, br: {} }, simWeek = null, simRun = 0, BASE_J = [], REM = [], PRT = {};
  const gkey = (g) => `${g.semana}|${g.visitante}|${g.local}`;
  const saveSim = () => { try { localStorage.setItem(LS, JSON.stringify(sim)); } catch (e) { /* sin almacenamiento: solo dura la visita */ } };
  function initSim() {
    if (!D.temporada.length) { $("#sim-card").hidden = true; return; }
    try { const x = JSON.parse(localStorage.getItem(LS)); if (x && x.picks && x.br) sim = x; } catch (e) { /* nada guardado */ }
    D.ranking.forEach((r) => { PRT[r.team] = r.pr_pron; });
    const jug = (g) => g.pts_local !== null && g.pts_local !== "" && g.pts_local !== undefined;
    BASE_J = D.temporada.filter(jug).map((g) => [SIM.IDX[g.local], SIM.IDX[g.visitante], g.pts_local > g.pts_visitante ? 1 : g.pts_local < g.pts_visitante ? 0 : 0.5]);
    REM = D.temporada.filter((g) => !jug(g));
    const vivas = new Set(REM.map(gkey));
    Object.keys(sim.picks).forEach((k) => { if (!vivas.has(k)) delete sim.picks[k]; });   // partidos ya jugados: manda el resultado real
    const ws = [...new Set(REM.map((g) => g.semana))];
    simWeek = ws[0] ?? null;
    if (!REM.length) $("#sim-card").hidden = true;
    const fill = (f) => { REM.forEach((g) => { const k = gkey(g); if (!sim.picks[k]) sim.picks[k] = f(g) ? g.local : g.visitante; }); drawSim(); };
    $("#sim-fav").onclick = () => fill((g) => g.p_local >= 50);
    $("#sim-rnd").onclick = () => fill((g) => Math.random() * 100 < g.p_local);
    $("#sim-clear").onclick = () => { sim.picks = {}; drawSim(); };
    $("#br-clear").onclick = () => { sim.br = {}; drawSim(); };
    $("#br-fav").onclick = () => { const b = buildBracket(simSeeds().seeds, true); b.forEach((m) => { if (m.a) sim.br[m.key] = m.win; }); drawSim(); };
    drawSim();
  }
  function simGames() {
    const extra = REM.filter((g) => sim.picks[gkey(g)]).map((g) => [SIM.IDX[g.local], SIM.IDX[g.visitante], sim.picks[gkey(g)] === g.local ? 1 : 0]);
    return BASE_J.concat(extra);
  }
  function simSeeds() {
    const dif = {}; D.clasificacion.forEach((r) => { dif[SIM.IDX[r.team]] = r.dif; });
    let azar = false;
    const s = SIM.seeds(simGames(), (G) => { azar = true; return [...G].sort((a, b) => dif[b] - dif[a])[0]; });
    return { seeds: s.map((l) => l.map((i) => SIM.TEAMS[i])), azar };
  }
  const pWin = (a, b, hfa) => 100 * phi((PRT[a] - PRT[b] + hfa) / SD);
  // lista de cruces; a = mejor seed (local). auto: completa los que falten con el favorito
  function buildBracket(S, auto) {
    const out = [], champs = [];
    const play = (id, c, a, b, hfa) => {
      const m = { id, c, a: a && a.t, b: b && b.t, sa: a && a.n, sb: b && b.n };
      if (a && b) {
        m.key = [a.t, b.t].sort().join("-"); m.p = pWin(a.t, b.t, hfa);
        const w = sim.br[m.key]; m.win = w === a.t || w === b.t ? w : auto ? (m.p >= 50 ? a.t : b.t) : null;
      }
      out.push(m); return m.win ? (m.win === a.t ? a : b) : null;
    };
    S.forEach((l, c) => {
      const s = l.map((t, i) => ({ t, n: i + 1 }));
      const w = SIM.WC.map(([i, j], k) => play(`wc${k}`, c, s[i], s[j], HFA));
      const v = w.every(Boolean) ? [s[0], ...w].sort((x, y) => x.n - y.n) : null;
      const pares = v ? SIM.ronda(v) : [[s[0], null], [null, null]];
      const d = pares.map(([x, y], k) => play(`div${k}`, c, x, y, HFA));
      const f = d.every(Boolean) ? d.sort((x, y) => x.n - y.n) : [d.find(Boolean) || null, null];
      champs[c] = play("conf", c, f[0], f[1], HFA);
    });
    play("sb", 2, champs[0] || null, champs[1] || null, 0);
    return out;
  }
  function drawSim() {
    saveSim();
    // resultados
    const ws = [...new Set(REM.map((g) => g.semana))];
    const n = (w) => REM.filter((g) => g.semana === w && sim.picks[gkey(g)]).length;
    $("#sim-weeks").innerHTML = ws.map((w) => `<button class="${w === simWeek ? "on" : ""}" data-w="${w}">Semana ${w} <span class="muted small">${n(w)}/${REM.filter((g) => g.semana === w).length}</span></button>`).join("");
    $("#sim-weeks").querySelectorAll("button").forEach((b) => { b.onclick = () => { simWeek = +b.dataset.w; drawSim(); }; });
    $("#sim-games").innerHTML = REM.filter((g) => g.semana === simWeek).map((g) => {
      const k = gkey(g), p = sim.picks[k];
      const bt = (t, pr) => `<button class="pk ${p === t ? "win" : p ? "lose" : ""}" aria-pressed="${p === t}" data-k="${esc(k)}" data-t="${esc(t)}">${teamTag(t)}<span class="pp">${num(pr, 0)}%</span></button>`;
      return `<div class="pick">${bt(g.visitante, 100 - Math.round(g.p_local))}<span class="at">@</span>${bt(g.local, Math.round(g.p_local))}</div>`;
    }).join("");
    $("#sim-games").querySelectorAll("button").forEach((b) => { b.onclick = () => { const k = b.dataset.k; if (sim.picks[k] === b.dataset.t) delete sim.picks[k]; else sim.picks[k] = b.dataset.t; drawSim(); }; });

    // seeds y cuadro
    const { seeds: S, azar } = simSeeds();
    const np = Object.keys(sim.picks).length;
    $("#sim-title").textContent = !np ? "Cuadro de playoffs de hoy" : np === REM.length ? "Cuadro final con tus resultados" : `Cuadro con tus resultados (${np} de ${REM.length} partidos elegidos)`;
    $("#sim-note").innerHTML = azar ? `<p class="hint">Hay un empate que llega a los criterios de puntos de la NFL, que aquí no se simulan: se ha resuelto con la diferencia de puntos de hoy.</p>` : "";
    const rec = {}; const add = (t, r) => { const x = rec[t] || (rec[t] = [0, 0, 0]); x[r === 1 ? 0 : r === 0 ? 1 : 2]++; };
    simGames().forEach(([h, a, r]) => { add(SIM.TEAMS[h], r); add(SIM.TEAMS[a], 1 - r); });
    const recs = (t) => { const x = rec[t]; return `${x[0]}-${x[1]}${x[2] ? `-${x[2]}` : ""}`; };
    const B = buildBracket(S, false);
    const row = (m, t, seed, p, espera) => !t ? `<div class="bt empty-slot">${espera}</div>` :
      `<button class="bt ${m.win === t ? "win" : m.win ? "lose" : ""}" ${m.a && m.b ? "" : "disabled"} aria-pressed="${m.win === t}" data-key="${esc(m.key || "")}" data-t="${esc(t)}"><span class="sd">${seed}</span>${teamTag(t)}<span class="pp">${p === undefined ? "" : `${num(p, 0)}%`}</span></button>`;
    const box = (m, espera) => `<div class="bm">${row(m, m.a, m.sa, m.p === undefined ? undefined : Math.round(m.p), espera)}${row(m, m.b, m.sb, m.p === undefined ? undefined : 100 - Math.round(m.p), espera)}</div>`;
    const of = (c, pre) => B.filter((m) => m.c === c && m.id.startsWith(pre));
    const sb = B.find((m) => m.id === "sb");
    const conf = (c, name) => `<div class="rd wc c${c}"><h3>${name} · Wild card</h3><div class="bm bye"><div class="bt"><span class="sd">1</span>${teamTag(S[c][0])}<span class="pp">descansa</span></div></div>${of(c, "wc").map((m) => box(m)).join("")}</div>
      <div class="rd dv c${c}"><h3>Divisional</h3>${of(c, "div").map((m) => box(m, "Por decidir")).join("")}</div>
      <div class="rd cf c${c}"><h3>Final ${name}</h3>${of(c, "conf").map((m) => box(m, "Por decidir")).join("")}</div>`;
    $("#sim-bracket").innerHTML = conf(0, "AFC") + conf(1, "NFC") +
      `<div class="rd sb"><h3>Super Bowl</h3>${box({ ...sb }, "Por decidir")}${sb.win ? `<div class="champ"><span class="muted small">Campeón</span>${teamTag(sb.win, true)}</div>` : ""}</div>`;
    $("#sim-bracket").querySelectorAll("button.bt").forEach((b) => { b.onclick = () => { const k = b.dataset.key; if (sim.br[k] === b.dataset.t) delete sim.br[k]; else sim.br[k] = b.dataset.t; drawSim(); }; });
    const hoy = {}; D.clasificacion.forEach((r) => { if (r.seed_actual) hoy[r.team] = r.seed_actual; });
    $("#sim-out").innerHTML = S.map((l, c) => {
      const entra = l.filter((t) => !hoy[t]), sale = D.clasificacion.filter((r) => r.conferencia === (c ? "NFC" : "AFC") && r.seed_actual && !l.includes(r.team)).map((r) => r.team);
      return `<div><h3 class="conf">Seeds ${c ? "NFC" : "AFC"}</h3><p class="small" style="margin:0">${l.map((t, i) => `${i + 1}. <b>${esc(t)}</b> ${recs(t)}`).join(" · ")}</p>${entra.length || sale.length ? `<p class="small muted" style="margin:4px 0 0">Respecto a hoy: ${entra.length ? `entra ${entra.join(", ")}` : ""}${entra.length && sale.length ? "; " : ""}${sale.length ? `sale ${sale.join(", ")}` : ""}.</p>` : ""}</div>`;
    }).join("");
    odds(np);
  }
  // Monte Carlo en el navegador: respeta los resultados elegidos y simula el resto y el cuadro
  function odds(np) {
    const id = ++simRun, card = $("#sim-odds-card");
    card.hidden = !np; if (!np) return;
    const N = 10000, T = 32, K = ["p_playoffs", "p_division", "p_seed1", "p_super_bowl", "p_campeon"];
    const cnt = K.map(() => new Float64Array(T)), pr = SIM.TEAMS.map((t) => PRT[t]);
    const G = REM.map((g) => { const p = sim.picks[gkey(g)]; return { h: SIM.IDX[g.local], a: SIM.IDX[g.visitante], f: p ? (p === g.local ? 1 : 0) : null, x: g.neutral ? 0 : HFA }; });
    const nor = () => Math.sqrt(-2 * Math.log(1 - Math.random())) * Math.cos(2 * Math.PI * Math.random());
    const rnd = (g) => g[Math.floor(Math.random() * g.length)];
    $("#sim-odds-hint").textContent = "Calculando…";
    let n = 0;
    const paso = () => {
      if (id !== simRun) return;
      for (let q = 0; q < 1000; q++, n++) {
        const r = pr.map((v) => v + 1.5 * nor());
        const S = SIM.seeds(BASE_J.concat(G.map((g) => [g.h, g.a, g.f !== null ? g.f : (r[g.h] - r[g.a] + g.x + SD * nor() > 0 ? 1 : 0)])), rnd);
        const fin = S.map((l) => {
          l.forEach((t, i) => { cnt[0][t]++; if (i < 4) cnt[1][t]++; }); cnt[2][l[0]]++;
          const g = (i, j) => (r[l[i]] - r[l[j]] + HFA + SD * nor() > 0 ? i : j);
          let v = [0, ...SIM.WC.map(([i, j]) => g(i, j))].sort((a, b) => a - b);
          v = SIM.ronda(v).map(([i, j]) => g(i, j)).sort((a, b) => a - b);
          const w = l[g(v[0], v[1])]; cnt[3][w]++; return w;
        });
        cnt[4][r[fin[0]] - r[fin[1]] + SD * nor() > 0 ? fin[0] : fin[1]]++;
      }
      if (n < N) { setTimeout(paso, 0); return; }
      const base = {}; D.playoffs.forEach((r) => { base[r.team] = r; });
      const rows = SIM.TEAMS.map((t, i) => ({ t, v: cnt.map((c) => 100 * c[i] / N) })).filter((r) => r.v[0] > 0 || base[r.t].p_playoffs > 0).sort((a, b) => b.v[4] - a.v[4] || b.v[0] - a.v[0]);
      const dl = (v, b) => { const d = v - b; return Math.abs(d) < 2 ? "" : ` <span class="${d > 0 ? "mov-up" : "mov-down"} small">${d > 0 ? "▲" : "▼"}${num(Math.abs(d), 0)}</span>`; };
      $("#sim-odds-hint").textContent = `${N.toLocaleString("es-ES", { useGrouping: "always" })} simulaciones que respetan los ${np} resultados que has elegido. Las flechas son el cambio en puntos frente a la proyección actual (solo de 2 o más). No usa lo que marques en el cuadro.`;
      $("#sim-odds").innerHTML = `<thead><tr><th>Equipo</th>${["Playoffs", "División", "Seed 1", "Super Bowl", "Campeón"].map((l) => `<th class="num">${l}</th>`).join("")}</tr></thead><tbody>${rows.map((r) => `<tr><td>${teamTag(r.t)}</td>${r.v.map((v, k) => `<td class="num">${pctSim(v, np === REM.length && k < 3)}${dl(v, base[r.t][K[k]])}</td>`).join("")}</tr>`).join("")}</tbody>`;
    };
    setTimeout(paso, 150);
  }
  const pctSim = (v, cerrado) => (cerrado && v === 100 ? "100%" : pct(v));   // 100% solo si ya no queda nada por jugar

  // ---------- Jornada ----------
  // [etiqueta, columna, decimales, dir, signo]  dir: 1 más es mejor · -1 menos es mejor · 0 descriptivo · 2 descriptivo, puesto 1 = más rápido · null sin puesto
  const MET = {
    volumen: ["Volumen y ritmo", [["Jugadas por partido", "jugadas_pp", 1, 0], ["Jugadas permitidas por partido", "jugadas_permitidas_pp", 1, 0], ["Segundos por jugada (1.º = más rápido)", "seg_jugada", 1, 2],
      ["Pase total %", "pase_total", 1, 0], ["Pase en situación neutral %", "pase_neutral", 1, 0], ["PROE (pase sobre lo esperado)", "proe", 1, 0, 1]],
      [["Jugadas proyectadas", "jugadas_proy", 0, null], ["Pases proyectados", "pases_proy", 0, null]],
      "Neutral: 1.er y 2.º down, partido abierto (20-80%) y fuera de los dos últimos minutos de cada parte."],
    presion: ["Protección y presión", [["Presión permitida %", "presion_perm", 1, -1], ["Sacks permitidos %", "sack_perm", 1, -1], ["Presión que genera %", "presion_gen", 1, 1], ["Sacks que genera %", "sack_gen", 1, 1], ["Blitz de su defensa %", "blitz_def", 1, 0]],
      [["Cruce de presión", "cruce_presion", 1, null, 1], ["Cruce de sacks", "cruce_sack", 1, null, 1], ["Blitz que le hace el rival %", "blitz_rival", 1, null]],
      "Cruce: lo que concede su línea más lo que genera la defensa rival, en puntos porcentuales frente a la media. Positivo = su QB recibirá más presión de lo habitual."],
    forma: ["Forma (EPA por jugada)", [["Neto, temporada", "epa_net_temp", 3, 1, 1], ["Neto, últimos 4", "epa_net_ult", 3, 1, 1], ["Tendencia (últimos 4 − temporada)", "tendencia", 3, 1, 1], ["Ataque, temporada", "epa_off_temp", 3, 1, 1], ["Ataque, últimos 4", "epa_off_ult", 3, 1, 1],
      ["Defensa permitida, temporada", "epa_def_temp", 3, -1, 1], ["Defensa permitida, últimos 4", "epa_def_ult", 3, -1, 1]], [], "Sin garbage time. En defensa, cuanto más bajo, mejor."],
    esquema: ["Esquema", [["Play action %", "play_action", 1, 0], ["Motion %", "motion", 1, 0], ["Screen %", "screen", 1, 0], ["No-huddle %", "no_huddle", 1, 0], ["Pass rushers de su defensa", "rushers_def", 2, 0], ["Box de su defensa ante la carrera", "box_def_carrera", 2, 0], ["Box que encuentra su carrera", "box_atq_carrera", 2, 0]],
      [["Box del rival frente a la media", "box_cruce", 2, null, 1]], "Charting de FTN. Box = defensores cerca de la línea."],
  };
  const has = (v) => !(v === null || v === undefined || v === "" || isNaN(v));
  const mval = (r, [, k, d, dir, sg]) => {
    if (!r || !has(r[k])) return "—";
    const v = sg ? sgn(r[k], d) : num(r[k], d), rk = r[`${k}_rk`];
    return dir === null || !has(rk) ? v : `${v} <span class="muted">(${dir === -1 || dir === 2 ? 33 - rk : rk}.º)</span>`;
  };
  // dos equipos en paralelo; en negrita el mejor solo en métricas de rendimiento
  function duo(id, a, b, cruces) {
    const [tit, base, cr, nota] = MET[id], rows = cruces ? [...base, ...cr] : base;
    return `<div class="card"><h2>${tit}</h2><div class="tablewrap"><table class="small duo"><thead><tr><th></th><th class="num">${teamTag(a.team)}</th><th class="num">${teamTag(b.team)}</th></tr></thead><tbody>${rows.map((m) => {
      const [l, k, , dir] = m, x = a[k], y = b[k], g = (dir === 1 || dir === -1) && has(x) && has(y) && x !== y ? ((x - y) * dir > 0 ? 0 : 1) : -1;
      const c = (r, i) => `<td class="num">${g === i ? `<b>${mval(r, m)}</b>` : mval(r, m)}</td>`;
      return `<tr><td class="lab">${l}</td>${c(a, 0)}${c(b, 1)}</tr>`;
    }).join("")}</tbody></table></div>${id === "presion" && !cruces ? "" : `<p class="hint" style="margin:8px 0 0">${nota}</p>`}</div>`;
  }
  const perfil = (t) => D.jornada_detalle.find((r) => r.team === t);
  function cruce(a, b) {   // ventaja de cada ataque frente a la defensa rival
    const d = D.comparador.find((x) => x.equipo_a === a && x.equipo_b === b);
    if (d) return { neutral: d.margen_neutral, casaA: d.margen_casa_a, casaB: d.margen_casa_b, pA: d.p_a_neutral, vpa: d.ventaja_pase_a, vca: d.ventaja_carrera_a, vpb: d.ventaja_pase_b, vcb: d.ventaja_carrera_b };
    const r = D.comparador.find((x) => x.equipo_a === b && x.equipo_b === a);
    return r ? { neutral: -r.margen_neutral, casaA: -r.margen_casa_b, casaB: -r.margen_casa_a, pA: 100 - r.p_a_neutral, vpa: r.ventaja_pase_b, vca: r.ventaja_carrera_b, vpb: r.ventaja_pase_a, vcb: r.ventaja_carrera_a } : {};
  }
  const oppTable = (t) => {
    const O = D.oportunidades.filter((r) => r.team === t);
    return O.length ? `<table class="small opp"><thead><tr><th>Jugador</th><th>Pos</th><th class="num">Snap %</th><th class="num" title="Targets">Tgt</th><th class="num" title="Target share">Tgt %</th><th class="num" title="Cuota de air yards">Air %</th><th class="num" title="Carries">Car</th><th class="num" title="Cuota de carries">Car %</th><th class="num" title="Targets y carries dentro de la 20">RZ</th></tr></thead><tbody>${O.map((r) => `<tr><td>${esc(r.jugador)}${r.nota ? ` <span class="muted">(${esc(r.nota)})</span>` : ""}</td><td>${esc(r.pos)}</td><td class="num">${num(r.snap_pct, 0)}</td><td class="num">${r.targets ?? "—"}</td><td class="num">${num(r.target_share)}</td><td class="num">${num(r.air_share)}</td><td class="num">${r.carries ?? "—"}</td><td class="num">${num(r.carry_share)}</td><td class="num">${r.rz_opps ?? "—"}</td></tr>`).join("")}</tbody></table>` : `<p class="empty">Sin datos.</p>`;
  };
  const pracTable = (t) => {
    const by = {}; D.practica.filter((r) => r.team === t).forEach((r) => { (by[r.jugador] = by[r.jugador] || []).push(r); });
    const L = Object.values(by).map((v) => v.sort((a, b) => String(a.fecha).localeCompare(String(b.fecha)))).sort((a, b) => b[0].peso - a[0].peso);
    return L.length ? `<table class="small"><thead><tr><th>Jugador</th><th>Pos</th><th>Lesión</th><th>Evolución</th><th>Estado</th></tr></thead><tbody>${L.map((v) => { const u = v[v.length - 1]; return `<tr><td>${esc(u.jugador)}${u.importancia === "Alta" ? " <b>·</b>" : ""}</td><td>${esc(u.pos)}</td><td>${esc(u.lesion || "—")}</td><td>${v.map((x) => `${esc(x.dia)}: ${esc(x.practica)}`).join(" → ")}</td><td>${esc(u.estado)}</td></tr>`; }).join("")}</tbody></table>`
      : `<p class="empty">El informe de práctica de la semana ${esc(META.jornada)} aún no está publicado.</p>`;
  };
  const rkOf = (t) => D.ranking.find((r) => r.team === t);
  const factRow = (l, x, y, best) => `<tr><td class="lab">${l}</td><td class="num">${best === 0 ? `<b>${x}</b>` : x}</td><td class="num">${best === 1 ? `<b>${y}</b>` : y}</td></tr>`;
  const factCard = (tit, a, b, rows, nota) => `<div class="card"><h2>${tit}</h2><div class="tablewrap"><table class="small duo"><thead><tr><th></th><th class="num">${teamTag(a)}</th><th class="num">${teamTag(b)}</th></tr></thead><tbody>${rows.join("")}</tbody></table></div>${nota ? `<p class="hint" style="margin:8px 0 0">${nota}</p>` : ""}</div>`;
  function unidadesCard(a, b) {
    const U = (t) => D.unidades.find((x) => x.team === t) || {}, A = U(a), B = U(b), c = cruce(a, b);
    const u = (l, k, dir) => { const best = A[k] === B[k] ? -1 : (A[k] - B[k]) * dir > 0 ? 0 : 1, f = (R) => `${sgn(R[k], 3)} <span class="muted">(${R[`${k}_rk`]}.º)</span>`; return factRow(l, f(A), f(B), best); };
    return factCard("Unidades y cruces (EPA por jugada)", a, b, [u("Ataque de pase", "pase_ataque", 1), u("Ataque de carrera", "carrera_ataque", 1), u("Defensa contra el pase", "pase_defensa", -1), u("Defensa contra la carrera", "carrera_defensa", -1),
      factRow("Cruce: su pase contra la defensa rival", sgn(c.vpa, 2), sgn(c.vpb, 2)), factRow("Cruce: su carrera contra la defensa rival", sgn(c.vca, 2), sgn(c.vcb, 2))],
      "Frente a la media de la liga. En defensa, negativo es mejor. En los cruces, positivo favorece al ataque.");
  }
  function llegadaCard(a, b, casa) {   // casa: a es visitante y b local
    const A = rkOf(a), B = rkOf(b), CA = D.clasificacion.find((x) => x.team === a), CB = D.clasificacion.find((x) => x.team === b), bo = (v, on) => (on ? `<b>${v}</b>` : v);
    return factCard("Rachas y splits", a, b, [factRow("Últimos 5", form(A.ultimos5), form(B.ultimos5)), factRow("Racha", esc(A.racha), esc(B.racha)), factRow("Últimos 4 (margen medio)", `${esc(A.ult4)} (${sgn(A.margen_ult4)})`, `${esc(B.ult4)} (${sgn(B.margen_ult4)})`),
      factRow("Récord en casa", esc(A.casa), bo(esc(B.casa), casa)), factRow("Récord fuera", bo(esc(A.fuera), casa), esc(B.fuera)), factRow("Contra récord ganador", esc(A.vs_ganadores), esc(B.vs_ganadores)), factRow("Partidos ajustados", esc(A.ajustados), esc(B.ajustados)),
      factRow("División · conferencia", `${esc(CA.div_record)} · ${esc(CA.conf_record)}`, `${esc(CB.div_record)} · ${esc(CB.conf_record)}`), factRow("Contra el spread", esc(A.ats), esc(B.ats)), factRow("Over/under", esc(A.over_under), esc(B.over_under)),
      factRow("Suerte (reales − pitagóricas)", sgn(A.suerte), sgn(B.suerte))], casa ? "En negrita, el split que cuenta en este partido." : "");
  }
  const oscuro = () => document.documentElement.getAttribute("data-theme") === "dark";
  let pvGame = null;
  function renderPrevia(g) {
    const J = D.jornada, G = J.find((x) => x.partido === g) || J[0]; if (!G) return; pvGame = G.partido;
    const v = G.visitante, l = G.local, A = perfil(v), B = perfil(l);
    window.renderFicha($("#ficha"), $("#ficha-tira"), G.partido, { D, META, TEAM, playoffs: pctPO }, oscuro());
    $("#pv-tables").innerHTML = unidadesCard(v, l) + duo("forma", A, B, true) + duo("presion", A, B, true) + duo("volumen", A, B, true) + llegadaCard(v, l, true) + duo("esquema", A, B, true);
    $("#pv-people").innerHTML = [v, l].map((t) => `<div class="card"><h2>${teamTag(t, true)}</h2><p class="hint" style="margin-top:6px">Reparto de oportunidades en los últimos 4 partidos. Tgt % y Car % = cuota de targets y carries del equipo; Air % = de air yards; RZ = targets y carries dentro de la 20.</p><div class="tablewrap">${oppTable(t)}</div><p class="hint" style="margin-top:14px">Informe de práctica, día a día. Quien progresa hacia entrenamiento completo suele jugar; quien empeora al final de la semana, no.</p><div class="tablewrap">${pracTable(t)}</div></div>`).join("");
  }
  function renderJornada() {
    const J = D.jornada;
    $("#jornada-title").textContent = `Jornada ${META.jornada || ""}`;
    const labels = J.map((g) => g.partido);
    const vals = J.map((g) => g.diferencia);
    mkChart("diff-chart", {
      type: "bar",
      data: { labels, datasets: [{ data: vals, backgroundColor: vals.map((v) => v >= 0 ? css("--pos") : css("--neg")), borderRadius: 4, barThickness: 14 }] },
      options: {
        indexAxis: "y",
        plugins: { legend: { display: false }, tooltip: { callbacks: {
          label: (c) => {
            const g = J[c.dataIndex];
            const hacia = Math.abs(g.diferencia) < 0.05 ? "sin diferencia" : `${num(Math.abs(g.diferencia))} pts más hacia ${g.diferencia > 0 ? g.local : g.visitante}`;
            return [` Modelo: ${fmtLine(g.local, g.visitante, g.modelo_local)}`, ` Mercado: ${fmtLine(g.local, g.visitante, g.linea_local)}`, ` ${hacia}`];
          } } } },
        scales: { x: { title: { display: true, text: "Modelo menos mercado (puntos). Derecha: el modelo ve mejor al local; izquierda: al visitante" }, grid: { color: css("--line") } }, y: { grid: { display: false } } },
      },
    });
    $("#games").innerHTML = J.map((g) => {
      const diff = Math.abs(g.diferencia) < 0.05 ? "0.0" : `${num(Math.abs(g.diferencia))} hacia ${g.diferencia > 0 ? esc(g.local) : esc(g.visitante)}`;
      return `<div class="game"><div class="head"><div>${teamTag(g.visitante)} <span class="muted">@</span> ${teamTag(g.local)}</div><div class="when">${has(g.pts_local) ? `<b>Final ${g.pts_visitante}–${g.pts_local}</b>` : esc(g.hora_madrid)}</div></div>
        <div class="muted small" style="margin-bottom:6px">${esc(g.sede || "")}</div>
        <div class="row"><span class="muted">Mercado</span><span>${fmtLine(g.local, g.visitante, g.linea_local)} · total ${num(g.total)}</span></div>
        <div class="row"><span class="muted">Modelo${has(g.pts_local) ? " (antes del partido)" : ""}</span><span><b>${fmtLine(g.local, g.visitante, g.modelo_local)}</b></span></div>
        ${has(g.datos_local) ? `<div class="row"><span class="muted">Solo datos</span><span>${fmtLine(g.local, g.visitante, g.datos_local)}</span></div>` : ""}
        <div class="row"><span class="muted">Diferencia</span><span>${diff}</span></div>
        <div class="row"><span class="muted">Puntos implícitos</span><span>${esc(g.visitante)} ${num(g.implied_visitante)} · ${esc(g.local)} ${num(g.implied_local)}</span></div>
        ${g.lean ? `<div class="lean">Lean (opinión): ${esc(g.lean)}</div>` : ""}
        ${g.claves ? `<div class="claves">${esc(g.claves)}</div>` : ""}<a class="more" href="#jornada/${esc(g.partido)}">Abrir la ficha del partido</a></div>`;
    }).join("");
    renderPrevia(pvGame);
  }

  // ---------- Revisión ----------
  function renderRevision() {
    const S = D.revision_resumen;
    const reg = S.filter((r) => r.tipo === "Registrada");
    const sum = (arr, k) => arr.reduce((s, r) => s + (Number(r[k]) || 0), 0);
    const wmae = (arr, k) => sum(arr.map((r) => ({ v: r[k] * r.partidos })), "v") / Math.max(1, sum(arr, "partidos"));
    const ats = (arr) => arr.reduce((acc, r) => { const [w, l] = String(r.ats_modelo || "0-0").split("-").map(Number); return [acc[0] + (w || 0), acc[1] + (l || 0)]; }, [0, 0]);
    const clv = reg.filter((r) => r.clv_medio !== null && r.clv_medio !== "");
    const [aw, al] = ats(reg);
    const [tw, tl] = ats(S);
    $("#rev-kpis").innerHTML = [
      ["Semanas registradas", reg.map((r) => r.semana).join(", ") || "—"],
      ["Error medio modelo · línea (registradas)", reg.length ? `${num(wmae(reg, "mae_modelo"), 2)} · ${num(wmae(reg, "mae_linea"), 2)}` : "—"],
      ["ATS modelo (registradas)", `${aw}-${al}`],
      ["CLV medio (registradas)", clv.length ? sgn(sum(clv, "clv_medio") / clv.length, 2) : "—"],
      ["Error medio modelo · línea (todas)", `${num(wmae(S, "mae_modelo"), 2)} · ${num(wmae(S, "mae_linea"), 2)}`],
      ["ATS modelo (todas)", `${tw}-${tl}`],
    ].map(([l, v]) => `<div class="kpi"><div class="v">${v}</div><div class="l">${l}</div></div>`).join("");
    mkChart("rev-chart", {
      type: "bar",
      data: { labels: S.map((r) => `S${r.semana}${r.tipo === "Registrada" ? " ●" : ""}`),
        datasets: [
          { label: "Modelo", data: S.map((r) => r.mae_modelo), backgroundColor: css("--s1"), borderRadius: 4, barPercentage: 0.8, categoryPercentage: 0.7 },
          { label: "Línea de cierre", data: S.map((r) => r.mae_linea), backgroundColor: css("--s2"), borderRadius: 4, barPercentage: 0.8, categoryPercentage: 0.7 },
        ] },
      options: {
        interaction: { mode: "index", intersect: false },
        plugins: { legend: { position: "top", align: "start", labels: { boxWidth: 12 } },
          tooltip: { callbacks: { title: (c) => { const r = S[c[0].dataIndex]; return `Semana ${r.semana} · ${r.tipo}`; }, label: (c) => ` ${c.dataset.label}: ${num(c.parsed.y, 2)} pts`,
            afterBody: (c) => { const r = S[c[0].dataIndex]; return [`Aciertos: modelo ${r.aciertos_modelo} · línea ${r.aciertos_linea} de ${r.decididos}`, `ATS modelo: ${r.ats_modelo}`]; } } } },
        scales: { y: { title: { display: true, text: "Error medio del margen (puntos)" }, grid: { color: css("--line") }, beginAtZero: true }, x: { grid: { display: false } } },
      },
    });
    const weeks = [...new Set(D.revision.map((r) => r.semana))].sort((a, b) => b - a);
    $("#rev-week").innerHTML = weeks.map((w) => `<option value="${w}">Semana ${w}</option>`).join("");
    $("#rev-week").onchange = () => renderRevWeek(+$("#rev-week").value);
    renderRevWeek(weeks[0]);
  }
  const esJug = (r) => r.jugado === true || r.jugado === "True";
  // [etiqueta, previsto, real, decimales, umbral]
  const RVM = [["Puntos", "pts_previstos", "pf", 1, 0], ["Margen", "margen_modelo", "margen_real", 1], ["Jugadas", "jugadas_prev", "jugadas_real", 0], ["Pases", "pases_prev", "pases_real", 0], ["Pase en situación neutral %", "pase_neutral_prev", "pase_neutral_real", 1],
    ["Presión recibida %", "presion_prev", "presion_real", 1], ["Sacks recibidos", null, "sacks_real", 0], ["EPA por jugada (ataque)", "epa_prev", "epa_real", 3], ["Success rate %", null, "success_real", 1], ["Pérdidas de balón", null, "perdidas_real", 0], ["Jugadas explosivas", null, "explosivas_real", 0], ["Red zone: TD / viajes", null, "rz", 0]];
  function renderRevDetail(w, g) {
    const R = D.revision.filter((r) => r.semana === w && r.partido === g), V = R.find((r) => r.lado === "visitante"), L = R.find((r) => r.lado === "local");
    if (!V || !L) { $("#rev-detail").innerHTML = ""; return; }
    const jug = esJug(L), sg = (k) => k === "margen_modelo" || k === "margen_real" || k.startsWith("epa");
    const f = (x, k, d) => (!k ? "" : k === "rz" ? (has(x.rz_viajes) ? `${num(x.rz_td, 0)} / ${num(x.rz_viajes, 0)}` : "—") : sg(k) ? sgn(x[k], k === "margen_real" ? 0 : d) : num(x[k], k === "pf" ? 0 : d));
    $("#rev-detail").innerHTML = `<h2>${teamTag(V.team)} @ ${teamTag(L.team)} · ${jug ? `${L.pa}–${L.pf}` : "pendiente"}</h2><p class="hint">${jug ? esc(L.lectura || "") : "Aún no se ha jugado: solo se muestra lo previsto."}${L.lean ? ` · Lean publicado: ${esc(L.lean)}` : ""}${L.nota ? ` · ${esc(L.nota)}` : ""}</p>
      <div class="tablewrap"><table class="small duo"><thead><tr><th></th><th class="num">${esc(V.team)} previsto</th><th class="num">${esc(V.team)} real</th><th class="num">${esc(L.team)} previsto</th><th class="num">${esc(L.team)} real</th></tr></thead><tbody>${RVM.map(([l, p, r, d]) => `<tr><td class="lab">${l}</td>${[V, L].map((x) => `<td class="num muted">${p ? f(x, p, d) : "—"}</td><td class="num"><b>${jug ? f(x, r, d) : "—"}</b></td>`).join("")}</tr>`).join("")}</tbody></table></div>
      <p class="hint" style="margin:8px 0 0">Total: ${num(L.total_pub)} al publicar, ${num(L.total_cierre)} al cierre${jug ? `, ${L.pf + L.pa} reales` : ""}. Previsto: puntos = los implícitos de la línea; jugadas, pases, presión y EPA = lo que hace el equipo combinado con lo que permite el rival. Pérdidas, explosivas (pase de 20+ yardas o carrera de 10+) y red zone solo tienen dato real y ayudan a separar un fallo de previsión del ruido.</p>`;
  }
  function renderRevWeek(w) {
    const rows = D.revision.filter((r) => r.semana === w && r.lado === "local");
    const tipo = rows[0] ? rows[0].tipo : "";
    const jg = rows.filter(esJug).length;
    $("#rev-week-tag").innerHTML = (jg < rows.length ? `<span class="tag Pendiente">${jg} de ${rows.length} partidos jugados</span> ` : "") + (tipo ? `<span class="tag ${esc(tipo)}">${esc(tipo)}</span>${rows[0].congelado_utc ? ` <span class="muted small">congelada ${fmtDate(rows[0].congelado_utc)}</span>` : ""}` : "");
    let h = `<thead><tr><th>Partido</th><th>Resultado</th><th>Modelo</th><th>Línea publ.</th><th>Línea cierre</th><th>Real</th><th class="num">Error modelo</th><th class="num">Error línea</th><th class="num">CLV</th><th>Lectura</th></tr></thead><tbody>`;
    rows.forEach((r) => {
      const loc = r.team, vis = r.rival;
      const res = r.jugado === true || r.jugado === "True" ? `${esc(vis)} ${r.pa} – ${r.pf} ${esc(loc)}` : `<span class="muted">pendiente</span>`;
      h += `<tr class="click" data-g="${esc(r.partido)}"><td>${teamTag(vis)} @ ${teamTag(loc)}${r.lean ? ` <span class="tag" title="${esc(r.lean)}">lean</span>` : ""}</td><td>${res}</td><td>${fmtLine(loc, vis, r.margen_modelo)}</td><td>${fmtLine(loc, vis, r.margen_linea_pub)}</td><td>${fmtLine(loc, vis, r.linea_cierre)}</td><td>${!esJug(r) ? "—" : r.margen_real === 0 ? "Empate" : fmtLine(loc, vis, r.margen_real).replace(".0", "").replace(" -", " por ")}</td>
        <td class="num">${num(r.error_modelo)}</td><td class="num">${num(r.error_linea)}</td><td class="num">${r.tipo === "Registrada" ? sgn(r.clv) : "—"}</td><td class="small muted">${esc(r.lectura || "")}</td></tr>`;
    });
    $("#rev-table").innerHTML = h + "</tbody>";
    const q = D.revision_resumen.find((x) => x.semana === w);
    $("#rev-week-kpis").innerHTML = q ? [[`${q.aciertos_modelo} de ${q.decididos}`, `Ganadores · línea ${q.aciertos_linea}`], [num(q.mae_modelo, 2), `Error medio · línea ${num(q.mae_linea, 2)}${has(q.mae_datos) ? ` · solo datos ${num(q.mae_datos, 2)}` : ""}`], [esc(q.ats_modelo), "Contra el spread"], [q.leans ? esc(q.leans) : "—", "Leans de confianza media o alta"], [has(q.clv_medio) ? sgn(q.clv_medio, 2) : "—", "CLV medio"]].map(([v, l]) => `<div class="kpi"><div class="v">${v}</div><div class="l">${l}</div></div>`).join("") : "";
    $("#rev-table").querySelectorAll("tr.click").forEach((tr) => tr.addEventListener("click", () => { renderRevDetail(w, tr.dataset.g); $("#rev-detail").scrollIntoView({ behavior: "smooth" }); }));
    renderRevDetail(w, rows[0] && rows[0].partido);
  }

  // ---------- Comparador ----------
  function teamOptions(sel, val) {
    const R = [...D.ranking].sort((a, b) => a.team.localeCompare(b.team));
    sel.innerHTML = R.map((r) => `<option value="${esc(r.team)}" ${r.team === val ? "selected" : ""}>${esc(r.team)} · ${esc(teamName(r.team))}</option>`).join("");
  }
  function renderComparador() {
    const R = [...D.ranking].sort((a, b) => a.rk - b.rk);
    teamOptions($("#cmp-a"), R[0].team); teamOptions($("#cmp-b"), R[1].team);
    $("#cmp-a").onchange = $("#cmp-b").onchange = drawCmp;
    drawCmp();
  }
  function drawCmp() {
    const a = $("#cmp-a").value, b = $("#cmp-b").value;
    if (a === b) { $("#cmp-out").innerHTML = `<p class="empty">Elige dos equipos distintos.</p>`; return; }
    const RA = rkOf(a), RB = rkOf(b), CA = D.clasificacion.find((x) => x.team === a), CB = D.clasificacion.find((x) => x.team === b);
    const { neutral, casaA, casaB, pA } = cruce(a, b);
    const fav = (m) => m === undefined ? "—" : (Math.abs(m) < 0.05 ? "Igualado" : (m > 0 ? `${a} por ${num(m)}` : `${b} por ${num(-m)}`));
    $("#cmp-out").innerHTML = `
      <div class="kpis">
        <div class="kpi"><div class="v">${fav(neutral)}</div><div class="l">Campo neutral</div></div>
        <div class="kpi"><div class="v">${fav(casaA)}</div><div class="l">En casa de ${esc(a)}</div></div>
        <div class="kpi"><div class="v">${fav(casaB)}</div><div class="l">En casa de ${esc(b)}</div></div>
        <div class="kpi"><div class="v">${pA === undefined ? "—" : num(pA, 0) + "%"}</div><div class="l">Prob. de victoria de ${esc(a)} (neutral)</div></div>
      </div>
      <div class="tablewrap"><table class="small duo"><thead><tr><th></th><th class="num">${teamTag(a)}</th><th class="num">${teamTag(b)}</th></tr></thead><tbody>
        ${factRow("Puesto · tier", `${RA.rk}.º · ${esc(RA.tier)}`, `${RB.rk}.º · ${esc(RB.tier)}`)}
        ${factRow("Power rating", sgn(RA.pr, 2), sgn(RB.pr, 2), RA.pr > RB.pr ? 0 : 1)}
        ${factRow("Juego · resultados · plantilla", `${sgn(RA.juego)} · ${sgn(RA.resultados)} · ${sgn(RA.plantilla)}`, `${sgn(RB.juego)} · ${sgn(RB.resultados)} · ${sgn(RB.plantilla)}`)}
        ${factRow("Nota de pronóstico (mercado)", `${sgn(RA.pr_pron)} (${sgn(RA.mercado)})`, `${sgn(RB.pr_pron)} (${sgn(RB.mercado)})`)}
        ${factRow("Récord", esc(RA.record), esc(RB.record))}
        ${factRow("Puntos a favor · en contra", `${CA.pf} · ${CA.pa}`, `${CB.pf} · ${CB.pa}`)}
        ${factRow("QB", esc(RA.qb), esc(RB.qb))}
        ${factRow("Bajas importantes (puntos)", num(RA.bajas_hoy), num(RB.bajas_hoy), RA.bajas_hoy === RB.bajas_hoy ? -1 : RA.bajas_hoy < RB.bajas_hoy ? 0 : 1)}
        <tr><td class="lab">Quiénes</td><td class="num wrap muted">${esc(RA.bajas_nombres || "—")}</td><td class="num wrap muted">${esc(RB.bajas_nombres || "—")}</td></tr>
        ${factRow("Playoffs", pctPO(a, CA.p_playoffs), pctPO(b, CB.p_playoffs))}
        ${factRow("Victorias proyectadas", num(CA.victorias_proy), num(CB.victorias_proy))}
        ${factRow("Calendario restante (pronóstico medio rival)", sgn(CA.sos_restante), sgn(CB.sos_restante))}
      </tbody></table></div>`;
    const PA = perfil(a), PB = perfil(b);
    $("#cmp-tables").innerHTML = unidadesCard(a, b) + (PA && PB ? duo("forma", PA, PB) + duo("presion", PA, PB) + duo("volumen", PA, PB) : "") + llegadaCard(a, b, false) + (PA && PB ? duo("esquema", PA, PB) : "");
    cmpChart(a, b);
  }
  function cmpChart(a, b) {
    const W = [...new Set(D.pr_historico.map((r) => r.semana))].sort((x, y) => x - y);
    const kk = window.coloresPartido(a, b, oscuro()), K = [kk.v, kk.l];
    mkChart("cmp-chart", { type: "line", plugins: [endLabels],
      data: { labels: W.map((w) => `S${w}`), datasets: [a, b].map((t, i) => ({ label: t, data: W.map((w) => (D.pr_historico.find((r) => r.team === t && r.semana === w) || {}).pr ?? null), borderColor: K[i], backgroundColor: K[i], borderWidth: 2, pointRadius: 0, pointHoverRadius: 5 })) },
      options: { interaction: { mode: "index", intersect: false }, layout: { padding: { right: 44 } }, plugins: { legend: { position: "top", align: "start", labels: { boxWidth: 12, boxHeight: 3 } }, tooltip: { callbacks: { label: (c) => ` ${c.dataset.label}: ${sgn(c.parsed.y, 2)}` } } },
        scales: { y: { title: { display: true, text: "Power rating (puntos)" }, grid: { color: css("--line") } }, x: { grid: { display: false } } } } });
  }

  // ---------- Equipo ----------
  const POS_ORDER = ["QB", "RB", "FB", "WR1", "WR2", "WR3", "TE", "LT", "LG", "C", "RG", "RT"];
  function renderEquipo(t) {
    const R = D.ranking.find((x) => x.team === t) || D.ranking.find((x) => x.rk === 1);
    t = R.team;
    teamOptions($("#team-select"), t);
    $("#team-select").onchange = () => { location.hash = `#equipo/${$("#team-select").value}`; };
    const C = D.clasificacion.find((x) => x.team === t) || {};
    const nx = D.jornada.find((x) => (x.visitante === t || x.local === t) && !has(x.pts_local));
    $("#team-head").innerHTML = `<div class="teamhead"><div class="big" style="background:${esc(teamColor(t))}"></div>
      <div><h2>${esc(teamName(t))}</h2><div class="muted">${esc(C.division || "")} · <span class="tier tier-${esc(R.tier)}">${esc(R.tier)}</span></div></div></div>
      <div class="kpis" style="margin-top:12px">
        <div class="kpi"><div class="v">${R.rk}º</div><div class="l">Power ranking</div></div>
        <div class="kpi"><div class="v">${sgn(R.pr, 2)}</div><div class="l">Power rating · juego ${sgn(R.juego)} · resultados ${sgn(R.resultados)} · plantilla ${sgn(R.plantilla)}</div></div>
        <div class="kpi"><div class="v">${esc(R.record)}</div><div class="l">Récord · ${esc(R.racha)} · ajustados ${esc(R.ajustados)}</div></div>
        <div class="kpi"><div class="v">${sgn(R.suerte)}</div><div class="l">Suerte · pitagóricas ${num(R.pitagoricas)}</div></div>
        <div class="kpi"><div class="v">${num(R.bajas_hoy)}</div><div class="l">Bajas hoy (puntos) · media en sus partidos ${num(R.ausencias_muestra)}</div></div>
        <div class="kpi"><div class="v">${num(C.victorias_proy)}</div><div class="l">Victorias proyectadas · calendario ${sgn(C.sos_restante)}</div></div>
        <div class="kpi"><div class="v">${pctPO(t, C.p_playoffs)}</div><div class="l">${clinch(t) ? "Clasificado para playoffs" : "Playoffs (proyección)"}</div></div>
        <div class="kpi"><div class="v" style="font-size:16px">${esc(R.qb)}</div><div class="l">QB actual</div></div>
        <div class="kpi"><div class="v">${esc(R.ats)}</div><div class="l">ATS · O/U ${esc(R.over_under)}</div></div>
      </div>
      <p class="small muted" style="margin:0">Casa ${esc(R.casa)} · fuera ${esc(R.fuera)} · últimos 4 ${esc(R.ult4)} (margen ${sgn(R.margen_ult4)}) · contra equipos con récord ganador ${esc(R.vs_ganadores)} · división ${esc(C.div_record)} · conferencia ${esc(C.conf_record)} · puntos ${C.pf}-${C.pa}${R.bajas_nombres ? ` · Bajas: ${esc(R.bajas_nombres)}` : ""}</p>${nx ? `<div class="nx"><b>Próximo partido:</b> ${teamTag(nx.visitante)} @ ${teamTag(nx.local)} · ${esc(nx.hora_madrid)} · mercado ${fmtLine(nx.local, nx.visitante, nx.linea_local)} · modelo ${fmtLine(nx.local, nx.visitante, nx.modelo_local)} · <a href="#jornada/${esc(nx.partido)}">Abrir la ficha del partido</a></div>` : ""}`;
    const U = D.unidades.find((x) => x.team === t) || {};
    $("#team-units").innerHTML = [["Ataque de pase", "pase_ataque"], ["Ataque de carrera", "carrera_ataque"], ["Defensa contra el pase", "pase_defensa"], ["Defensa contra la carrera", "carrera_defensa"]].map(([l, k]) => `<div class="unit"><span>${l}</span><span class="ubar"><span style="width:${(33 - U[`${k}_rk`]) / 32 * 100}%"></span></span><span class="num"><b>${U[`${k}_rk`]}.º</b> <span class="muted small">${sgn(U[k], 3)}</span></span></div>`).join("");
    const PF = perfil(t);
    $("#team-perfil").innerHTML = PF ? `<table class="small duo"><tbody>${["forma", "presion", "volumen", "esquema"].map((g) => `<tr class="tier-row"><td colspan="2">${MET[g][0]}</td></tr>${MET[g][1].map((m) => `<tr><td class="lab">${m[0]}</td><td class="num">${mval(PF, m)}</td></tr>`).join("")}`).join("")}</tbody></table>` : `<p class="empty">Esta semana descansa: sin perfil.</p>`;
    const H = D.pr_historico.filter((r) => r.team === t).sort((a, b) => a.semana - b.semana);
    mkChart("team-chart", {
      type: "line",
      data: { labels: H.map((r) => `S${r.semana}`), datasets: [{ label: t, data: H.map((r) => r.pr), borderColor: window.colorEquipo(t, oscuro()), backgroundColor: window.colorEquipo(t, oscuro()), borderWidth: 2, pointRadius: 3, pointHoverRadius: 6, tension: 0 }] },
      options: { interaction: { mode: "index", intersect: false }, plugins: { legend: { display: false }, tooltip: { callbacks: { label: (c) => ` PR ${sgn(c.parsed.y, 2)} · ${H[c.dataIndex].rk}º` } } },
        scales: { y: { title: { display: true, text: "Power rating (puntos)" }, grid: { color: css("--line") } }, x: { grid: { display: false } } } },
    });
    const cal = D.calendario.filter((r) => r.team === t).sort((a, b) => a.semana - b.semana);
    $("#team-cal").innerHTML = cal.length ? `<table><tbody>${cal.map((r) => `<tr><td>S${r.semana}</td><td>${r.sede === "Casa" ? "vs" : "@"} ${teamTag(r.rival)}</td><td><span class="pbar"><span style="width:${r.p_victoria}%"></span></span>${num(r.p_victoria, 0)}%</td></tr>`).join("")}</tbody></table>` : `<p class="empty">Sin partidos pendientes.</p>`;
    const P = D.partidos.filter((r) => r.team === t).sort((a, b) => b.semana - a.semana);
    $("#team-games").innerHTML = `<table><thead><tr><th>Sem.</th><th>Rival</th><th>Resultado</th><th class="num" title="Lo que hizo en ese partido, ajustado por la calidad del rival">Nivel</th><th>QB</th><th class="num">EPA neto</th><th class="num">Ausencias</th><th>Quiénes</th><th class="num">Peso</th></tr></thead><tbody>${P.map((r) => `<tr><td>S${r.semana}</td><td>${r.sede === "Casa" ? "vs" : r.sede === "Neutral" ? "n." : "@"} ${teamTag(r.rival)} <span class="muted small">(${r.rk_rival}.º)</span></td><td>${esc(r.resultado)}</td><td class="num"><b>${sgn(r.nivel)}</b></td><td>${r.qb !== R.qb ? `<i>${esc(r.qb)}</i>` : esc(r.qb)}</td><td class="num">${sgn(r.epa_neto, 3)}</td><td class="num">${num(r.ausencias)}</td><td class="small muted">${esc(r.ausentes || "")}</td><td class="num muted">${num(r.peso_recencia, 2)}</td></tr>`).join("")}</tbody></table>`;
    const DC = D.depth_chart.filter((r) => r.team === t);
    const fecha = DC[0] ? DC[0].fecha : "";
    $("#team-depth").innerHTML = DC.length ? `<p class="hint">Depth chart oficial del ${esc(fecha)}.</p><table class="small"><tbody>${POS_ORDER.filter((p) => DC.some((r) => r.puesto === p)).map((p) => {
      const pl = DC.filter((r) => r.puesto === p).sort((a, b) => a.orden - b.orden);
      return `<tr><td><b>${p}</b></td><td>${esc(pl[0].jugador)}</td><td class="muted">${esc(pl[1] ? pl[1].jugador : "")}</td><td class="muted">${esc(pl[2] ? pl[2].jugador : "")}</td></tr>`;
    }).join("")}</tbody></table>` : `<p class="empty">Sin depth chart.</p>`;
    const L = D.lesiones.filter((r) => r.team === t).sort((a, b) => b.peso - a.peso);
    $("#team-inj").innerHTML = L.length ? `<p class="hint">Último informe publicado: semana ${esc(L[0].semana_informe)}.</p><table class="small"><thead><tr><th>Jugador</th><th>Pos</th><th>Lesión</th><th>Práctica</th><th>Estado</th></tr></thead><tbody>${L.map((r) => `<tr><td>${esc(r.jugador)}${r.importancia === "Alta" ? " <b>·</b>" : ""}</td><td>${esc(r.pos)}</td><td>${esc(r.lesion)}</td><td>${esc(r.practica)}</td><td>${esc(r.estado)}</td></tr>`).join("")}</tbody></table>` : `<p class="empty">Sin jugadores en el informe.</p>`;
    $("#team-opp").innerHTML = oppTable(t);
    $("#mov-rel").onchange = () => renderEquipo(t);
    const M = D.movimientos.filter((r) => r.team === t && (!$("#mov-rel").checked || r.importancia === "Alta" || r.importancia === "Media")).sort((a, b) => b.semana - a.semana);
    $("#team-mov").innerHTML = M.length ? `<table class="small"><thead><tr><th>Sem.</th><th>Tipo</th><th>Jugador</th><th>Pos</th><th>Detalle</th></tr></thead><tbody>${M.map((r) => `<tr><td>S${r.semana}</td><td>${esc(r.tipo)}</td><td>${esc(r.jugador)}</td><td>${esc(r.pos)}</td><td class="muted">${esc(r.detalle)}</td></tr>`).join("")}</tbody></table>` : `<p class="empty">Sin movimientos relevantes.</p>`;
  }

  // ---------- Noticias ----------
  let newsTipo = "Todas", newsTeam = "", newsAlta = false;
  function renderNoticias() {
    const N = D.noticias;
    const tipos = ["Todas", ...new Set(N.map((r) => r.tipo))];
    const teams = [...new Set(N.map((r) => r.team).filter(Boolean))].sort();
    $("#news-filters").innerHTML = tipos.map((t) => `<button class="${t === newsTipo ? "on" : ""}" data-tipo="${esc(t)}">${esc(t)}</button>`).join("") +
      `<select id="news-team"><option value="">Todos los equipos</option>${teams.map((t) => `<option value="${esc(t)}" ${t === newsTeam ? "selected" : ""}>${esc(t)}</option>`).join("")}</select><label class="small muted"><input type="checkbox" id="news-alta" ${newsAlta ? "checked" : ""}> Solo importancia alta</label><span class="small muted" id="news-n"></span>`;
    $("#news-filters").querySelectorAll("button").forEach((b) => b.addEventListener("click", () => { newsTipo = b.dataset.tipo; renderNoticias(); }));
    $("#news-team").onchange = () => { newsTeam = $("#news-team").value; renderNoticias(); };
    $("#news-alta").onchange = () => { newsAlta = $("#news-alta").checked; renderNoticias(); };
    const list = N.filter((r) => (!newsAlta || r.importancia === "Alta") && (newsTipo === "Todas" || r.tipo === newsTipo) && (!newsTeam || r.team === newsTeam))
      .sort((a, b) => String(b.fecha).localeCompare(String(a.fecha)) || (a.importancia === "Alta" ? 0 : 1) - (b.importancia === "Alta" ? 0 : 1) || String(a.id).localeCompare(String(b.id)));
    const pd = list.filter((r) => r.estado === "Pendiente").length;
    $("#news-n").textContent = `${list.length} de ${N.length} noticias${pd ? ` · ${pd} pendiente${pd > 1 ? "s" : ""} de confirmar` : ""}`;
    const dia = (f) => { const d = new Date(`${f}T12:00:00`); return isNaN(d) ? f : d.toLocaleDateString("es-ES", { weekday: "long", day: "numeric", month: "long" }); };
    let prev = null;
    $("#news").innerHTML = list.length ? list.map((r) => {
      const src = r.url ? `<a href="${esc(r.url)}" target="_blank" rel="noopener">${esc(r.fuente)}</a>` : esc(r.fuente);
      const cab = r.fecha !== prev ? `<h3 class="day">${esc(dia(r.fecha))}</h3>` : ""; prev = r.fecha;
      return `${cab}<div class="newsitem"><div class="meta">${r.team ? `<a class="tl" href="#equipo/${esc(r.team)}">${teamTag(r.team)}</a>` : ""}<span>${esc(r.tipo)}</span><span class="tag ${esc(r.estado)}">${esc(r.estado)}</span>${r.importancia === "Alta" ? "<b>Importancia alta</b>" : ""}</div>
        <h3>${esc(r.titular)}</h3><p>${esc(r.detalle || "")}</p><p class="small" style="margin-top:6px">Fuente: ${src}</p></div>`;
    }).join("") : `<p class="empty">No hay noticias con este filtro.</p>`;
  }

  // ---------- navegación ----------
  const rendered = {};
  function route() {
    const [tab, arg] = (location.hash.replace("#", "") || "liga").split("/");
    const valid = ["liga", "clasificacion", "playoffs", "jornada", "revision", "comparador", "equipo", "noticias"];
    const t = valid.includes(tab) ? tab : "liga";
    document.querySelectorAll("section.tab").forEach((s) => s.classList.toggle("active", s.id === `tab-${t}`));
    document.querySelectorAll("#tabs a").forEach((a) => a.classList.toggle("active", a.dataset.tab === t));
    if (t === "equipo") { renderEquipo(arg); window.scrollTo(0, 0); return; }
    if (!rendered[t]) {
      ({ liga: renderLiga, clasificacion: renderStandings, playoffs: renderPlayoffs, jornada: renderJornada, revision: renderRevision, comparador: renderComparador, noticias: renderNoticias })[t]();
      rendered[t] = true;
    }
    if (t === "jornada" && arg) { renderPrevia(decodeURIComponent(arg)); $("#previa").scrollIntoView(); }
  }

  async function init() {
    await load();
    chartDefaults();
    const pend = (META.pendientes || []).length;
    $("#meta-line").textContent = `Jornada ${META.jornada ?? "—"} · datos hasta la semana ${META.semana_datos ?? "—"} · actualizado ${fmtDate(META.actualizado)} (hora de Madrid)${pend ? ` · ${pend} pendiente${pend > 1 ? "s" : ""} de confirmar` : ""}`;
    window.addEventListener("hashchange", route);
    route();
    // repinta los gráficos si cambia el modo claro/oscuro
    const root = document.documentElement, dark = () => root.getAttribute("data-theme") === "dark";
    const label = () => { $("#theme-btn").textContent = dark() ? "☀ Fondo blanco" : "☾ Fondo negro"; };
    const setTheme = (t) => {
      root.setAttribute("data-theme", t); label(); chartDefaults();
      // solo se repintan los gráficos: se conservan equipos, semana y filtros elegidos
      if (rendered.liga) renderEvo();
      if (rendered.jornada) renderJornada();
      if (rendered.revision) { const w = +$("#rev-week").value; renderRevision(); $("#rev-week").value = w; renderRevWeek(w); }
      if (rendered.comparador) drawCmp();
      if (charts["team-chart"]) renderEquipo($("#team-select").value);
    };
    // buscador del glosario: sin distinguir mayúsculas ni tildes
    const plain = (x) => x.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
    $("#gl-q").oninput = (e) => {
      const q = plain(e.target.value.trim()); let n = 0;
      document.querySelectorAll(".gl section").forEach((sec) => {
        let k = 0; sec.querySelectorAll("dl > div").forEach((d) => { d.hidden = q !== "" && !plain(d.textContent).includes(q); if (!d.hidden) k++; });
        sec.hidden = k === 0; n += k;
      });
      $("#gl-0").hidden = n > 0;
    };
    label();
    $("#theme-btn").onclick = () => { const t = dark() ? "light" : "dark"; try { localStorage.setItem("nfldm-tema", t); } catch (e) { /* solo esta visita */ } setTheme(t); };
    // sin elección guardada, sigue al sistema
    window.matchMedia("(prefers-color-scheme: dark)").addEventListener("change", (e) => {
      let t = null; try { t = localStorage.getItem("nfldm-tema"); } catch (x) { /* nada guardado */ }
      if (!t) setTheme(e.matches ? "dark" : "light");
    });
  }
  init();
})();
