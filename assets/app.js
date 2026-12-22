/* NFL Data Master 2026 — web estática. Lee data/*.csv y data/meta.json. */
(function () {
  "use strict";

  const FILES = ["ranking", "pr_historico", "jornada", "jornada_detalle", "clasificacion", "calendario",
    "comparador", "unidades", "partidos", "depth_chart", "lesiones", "oportunidades", "movimientos",
    "noticias", "revision", "revision_resumen", "equipos", "playoffs", "decisivos", "decisivos_terceros"];
  const D = {};
  const charts = {};
  const TIERS = ["Élite", "Contender", "Sólido", "Mediocre", "Malo", "Fondo"];
  let META = {};

  // ---------- utilidades ----------
  const $ = (s) => document.querySelector(s);
  const css = (v) => getComputedStyle(document.documentElement).getPropertyValue(v).trim();
  const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const num = (v, d = 1) => (v === null || v === undefined || v === "" || isNaN(v)) ? "—" : Number(v).toFixed(d);
  const sgn = (v, d = 1) => (v === null || v === undefined || v === "" || isNaN(v)) ? "—" : (v > 0 ? "+" : "") + Number(v).toFixed(d);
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
    $("#liga-title").textContent = `Power Ranking · jornada ${META.jornada || ""} (datos hasta la semana ${META.semana_datos || ""})`;
    const pend = META.pendientes || [];
    $("#liga-pend").innerHTML = pend.length ? `<div class="kpi" style="margin-bottom:12px"><div class="l">Pendiente de confirmar</div><ul class="small" style="margin:6px 0 0;padding-left:18px">${pend.map((p) => `<li>${esc(p)}</li>`).join("")}</ul></div>` : "";
    const maxAbs = 15;
    let h = `<thead><tr><th class="num">#</th><th class="num">Mov.</th><th>Equipo</th><th>PR</th><th class="num"></th><th>Récord</th><th>Últimos 5</th><th>Racha</th><th>QB</th><th class="num" title="Valor de las bajas actuales (puntos)">Bajas</th><th>ATS</th><th>O/U</th></tr></thead><tbody>`;
    let tier = null;
    R.forEach((r) => {
      if (r.tier !== tier) { tier = r.tier; h += `<tr class="tier-row"><td colspan="12"><span class="tier tier-${esc(tier)}">${esc(tier)}</span></td></tr>`; }
      const w = Math.min(Math.abs(r.pr), maxAbs) / maxAbs * 50;
      const fill = r.pr >= 0 ? `left:50%;width:${w}%;background:var(--pos)` : `left:${50 - w}%;width:${w}%;background:var(--neg)`;
      const mov = r.mov > 0 ? `<span class="mov-up">▲${r.mov}</span>` : r.mov < 0 ? `<span class="mov-down">▼${-r.mov}</span>` : `<span class="muted">=</span>`;
      h += `<tr class="click" data-team="${esc(r.team)}"><td class="num">${r.rk}</td><td class="num">${mov}</td><td>${teamTag(r.team)} <span class="muted small">${esc(teamName(r.team))}</span></td>
        <td><div class="bar"><div class="mid"></div><div class="fill" style="${fill}"></div></div></td><td class="num"><b>${sgn(r.pr, 2)}</b></td>
        <td>${esc(r.record)}</td><td>${form(r.ultimos5)}</td><td>${esc(r.racha)}</td><td class="small">${esc(r.qb)}</td>
        <td class="num" title="${esc(r.bajas_nombres)}">${num(r.bajas_hoy, 2)}</td><td>${esc(r.ats)}</td><td>${esc(r.over_under)}</td></tr>`;
    });
    $("#rank-table").innerHTML = h + "</tbody>";
    $("#rank-table").querySelectorAll("tr.click").forEach((tr) => tr.addEventListener("click", () => { location.hash = `#equipo/${tr.dataset.team}`; }));
    renderEvo(R.slice(0, 5).map((r) => r.team));
  }
  let evoSel = [], evoSlot = {};
  function renderEvo(init) {
    if (init) { evoSel = init; evoSlot = {}; init.forEach((t, i) => { evoSlot[t] = i; }); }
    const R = [...D.ranking].sort((a, b) => a.rk - b.rk);
    $("#evo-pills").innerHTML = R.map((r) => {
      const on = evoSel.includes(r.team);
      const sw = on ? `<span class="sw" style="background:${css(SLOTS[evoSlot[r.team]])}"></span>` : "";
      return `<span class="pill ${on ? "on" : ""}" data-team="${esc(r.team)}">${sw}${esc(r.team)}</span>`;
    }).join("");
    $("#evo-pills").querySelectorAll(".pill").forEach((p) => p.addEventListener("click", () => {
      const t = p.dataset.team;
      if (evoSel.includes(t)) { evoSel = evoSel.filter((x) => x !== t); delete evoSlot[t]; }
      else if (evoSel.length < 6) {
        const used = new Set(Object.values(evoSlot));
        let s = 0; while (used.has(s)) s++;
        evoSel.push(t); evoSlot[t] = s;
      }
      renderEvo();
    }));
    const weeks = [...new Set(D.pr_historico.map((r) => r.semana))].sort((a, b) => a - b);
    const ds = evoSel.map((t) => {
      const m = {}; D.pr_historico.filter((r) => r.team === t).forEach((r) => { m[r.semana] = r.pr; });
      const c = css(SLOTS[evoSlot[t]]);
      return { label: t, data: weeks.map((w) => m[w] ?? null), borderColor: c, backgroundColor: c, borderWidth: 2, pointRadius: 0, pointHoverRadius: 5, tension: 0 };
    });
    mkChart("evo-chart", {
      type: "line",
      data: { labels: weeks.map((w) => `S${w}`), datasets: ds },
      options: {
        interaction: { mode: "index", intersect: false },
        plugins: { legend: { position: "top", align: "start", labels: { boxWidth: 12, boxHeight: 3 } },
          tooltip: { itemSort: (a, b) => b.parsed.y - a.parsed.y, callbacks: { label: (c) => ` ${c.dataset.label}: ${sgn(c.parsed.y, 2)}` } } },
        scales: { y: { title: { display: true, text: "Power rating (puntos)" }, grid: { color: css("--line") } }, x: { grid: { display: false } } },
      },
    });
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
        h += `<div class="tablewrap"><table><thead><tr><th>${esc(dv)}</th><th>Récord</th><th>Div</th><th class="num">Dif</th><th>Playoffs</th><th class="num">División</th><th class="num">Seed 1</th><th class="num">V proy.</th></tr></thead><tbody>`;
        dr.forEach((r) => {
          h += `<tr class="click" data-team="${esc(r.team)}"><td>${teamTag(r.team)}${r.seed_actual ? ` <span class="muted small">(${r.seed_actual})</span>` : ""}</td><td>${esc(r.record)}</td><td>${esc(r.div_record)}</td><td class="num">${sgn(r.dif, 0)}</td>
            <td><span class="pbar"><span style="width:${r.p_playoffs}%"></span></span>${pctPO(r.team, r.p_playoffs)}</td><td class="num">${pctDiv(r.team, r.p_division)}</td><td class="num">${pct(r.p_seed1)}</td><td class="num">${num(r.victorias_proy, 1)}</td></tr>`;
        });
        h += `</tbody></table></div><div style="height:10px"></div>`;
      });
      out += h + `<p class="hint">Probabilidades: simulación del resto de la temporada con el power rating y los criterios de desempate de la NFL. ✓ = ya conseguido. Es una proyección, no un hecho.</p></div>`;
    });
    $("#standings").innerHTML = out;
    $("#standings").querySelectorAll("tr.click").forEach((tr) => tr.addEventListener("click", () => { location.hash = `#equipo/${tr.dataset.team}`; }));
  }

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

    const PR = {}; D.ranking.forEach((r) => { PR[r.team] = r.pr; });
    $("#po-bracket").innerHTML = ["AFC", "NFC"].map((c) => {
      const s = {}; D.clasificacion.filter((r) => r.conferencia === c && r.seed_actual).forEach((r) => { s[r.seed_actual] = r.team; });
      const rows = [[2, 7], [3, 6], [4, 5]].map(([h, a]) => {
        const p = 100 * phi((PR[s[h]] - PR[s[a]] + HFA) / SD);
        const side = (k, v) => `<div class="row"><span><span class="muted">${k}</span> ${teamTag(s[k])}</span><span>${v >= 50 ? `<b>${num(v, 0)}%</b>` : `${num(v, 0)}%`}</span></div>`;
        return `<div class="match">${side(h, p)}${side(a, 100 - p)}</div>`;
      }).join("");
      return `<div><h3 class="conf">${c}</h3><div class="match"><div class="row"><span><span class="muted">1</span> ${teamTag(s[1])}</span><span class="muted">descansa</span></div></div>${rows}</div>`;
    }).join("");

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

  // ---------- Jornada ----------
  const DET = [
    ["EPA neto (temporada)", "epa_net_temp", 3], ["EPA neto (últimas 4)", "epa_net_ult", 3],
    ["EPA ataque", "epa_off_temp", 3], ["EPA defensa (menos es mejor)", "epa_def_temp", 3],
    ["Pase en situación neutral %", "pase_neutral", 1], ["PROE %", "proe", 1], ["Segundos por jugada", "seg_jugada", 1],
    ["Presión generada %", "presion_gen", 1], ["Presión permitida %", "presion_perm", 1], ["Blitz defensivo %", "blitz_def", 1],
  ];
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
    const det = {}; D.jornada_detalle.forEach((r) => { det[`${r.partido}|${r.team}`] = r; });
    $("#games").innerHTML = J.map((g) => {
      const a = det[`${g.partido}|${g.visitante}`], b = det[`${g.partido}|${g.local}`];
      let dt = "";
      if (a && b) {
        dt = `<details><summary>Detalle del cruce</summary><table class="small"><thead><tr><th></th><th class="num">${esc(g.visitante)}</th><th class="num">${esc(g.local)}</th></tr></thead><tbody>` +
          DET.map(([l, k, d]) => `<tr><td>${l}</td><td class="num">${num(a[k], d)} <span class="muted">(${a[k + "_rk"] ?? "—"}º)</span></td><td class="num">${num(b[k], d)} <span class="muted">(${b[k + "_rk"] ?? "—"}º)</span></td></tr>`).join("") +
          `<tr><td>Jugadas previstas</td><td class="num">${num(a.jugadas_proy, 0)}</td><td class="num">${num(b.jugadas_proy, 0)}</td></tr></tbody></table></details>`;
      }
      const diff = Math.abs(g.diferencia) < 0.05 ? "0.0" : `${num(Math.abs(g.diferencia))} hacia ${g.diferencia > 0 ? esc(g.local) : esc(g.visitante)}`;
      return `<div class="game"><div class="head"><div>${teamTag(g.visitante)} <span class="muted">@</span> ${teamTag(g.local)}</div><div class="when">${esc(g.hora_madrid)}</div></div>
        <div class="muted small" style="margin-bottom:6px">${esc(g.sede || "")}</div>
        <div class="row"><span class="muted">Mercado</span><span>${fmtLine(g.local, g.visitante, g.linea_local)} · total ${num(g.total)}</span></div>
        <div class="row"><span class="muted">Modelo</span><span><b>${fmtLine(g.local, g.visitante, g.modelo_local)}</b></span></div>
        <div class="row"><span class="muted">Diferencia</span><span>${diff}</span></div>
        <div class="row"><span class="muted">Puntos implícitos</span><span>${esc(g.visitante)} ${num(g.implied_visitante)} · ${esc(g.local)} ${num(g.implied_local)}</span></div>
        ${g.lean ? `<div class="lean">Lean (opinión): ${esc(g.lean)}</div>` : ""}
        ${g.claves ? `<div class="claves">${esc(g.claves)}</div>` : ""}${dt}</div>`;
    }).join("");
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
  function renderRevWeek(w) {
    const rows = D.revision.filter((r) => r.semana === w && r.lado === "local");
    const tipo = rows[0] ? rows[0].tipo : "";
    $("#rev-week-tag").innerHTML = tipo ? `<span class="tag ${esc(tipo)}">${esc(tipo)}</span>${rows[0].congelado_utc ? ` <span class="muted small">congelada ${fmtDate(rows[0].congelado_utc)}</span>` : ""}` : "";
    let h = `<thead><tr><th>Partido</th><th>Resultado</th><th>Modelo</th><th>Línea publ.</th><th>Línea cierre</th><th class="num">Error modelo</th><th class="num">Error línea</th><th class="num">CLV</th><th>Lean</th><th>Lectura</th></tr></thead><tbody>`;
    rows.forEach((r) => {
      const loc = r.team, vis = r.rival;
      const res = r.jugado === true || r.jugado === "True" ? `${esc(vis)} ${r.pa} – ${r.pf} ${esc(loc)}` : `<span class="muted">pendiente</span>`;
      h += `<tr><td>${teamTag(vis)} @ ${teamTag(loc)}</td><td>${res}</td><td>${fmtLine(loc, vis, r.margen_modelo)}</td><td>${fmtLine(loc, vis, r.margen_linea_pub)}</td><td>${fmtLine(loc, vis, r.linea_cierre)}</td>
        <td class="num">${num(r.error_modelo)}</td><td class="num">${num(r.error_linea)}</td><td class="num">${r.tipo === "Registrada" ? sgn(r.clv) : "—"}</td><td class="small">${esc(r.lean || "")}</td><td class="small muted">${esc(r.lectura || "")}</td></tr>`;
    });
    $("#rev-table").innerHTML = h + "</tbody>";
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
    let r = D.comparador.find((x) => x.equipo_a === a && x.equipo_b === b), flip = false;
    if (!r) { r = D.comparador.find((x) => x.equipo_a === b && x.equipo_b === a); flip = true; }
    const RA = D.ranking.find((x) => x.team === a), RB = D.ranking.find((x) => x.team === b);
    const UA = D.unidades.find((x) => x.team === a), UB = D.unidades.find((x) => x.team === b);
    let neutral, casaA, casaB, pA, vpa, vca, vpb, vcb;
    if (r) {
      if (!flip) { neutral = r.margen_neutral; casaA = r.margen_casa_a; casaB = r.margen_casa_b; pA = r.p_a_neutral; vpa = r.ventaja_pase_a; vca = r.ventaja_carrera_a; vpb = r.ventaja_pase_b; vcb = r.ventaja_carrera_b; }
      else { neutral = -r.margen_neutral; casaA = -r.margen_casa_b; casaB = -r.margen_casa_a; pA = 100 - r.p_a_neutral; vpa = r.ventaja_pase_b; vca = r.ventaja_carrera_b; vpb = r.ventaja_pase_a; vcb = r.ventaja_carrera_a; }
    }
    const fav = (m) => m === undefined ? "—" : (Math.abs(m) < 0.05 ? "Igualado" : (m > 0 ? `${a} por ${num(m)}` : `${b} por ${num(-m)}`));
    const row = (l, x, y) => `<tr><td class="num">${x}</td><td class="muted" style="text-align:center">${l}</td><td>${y}</td></tr>`;
    const u = (U, k) => U ? `${num(U[k], 3)} <span class="muted">(${U[k + "_rk"]}º)</span>` : "—";
    $("#cmp-out").innerHTML = `
      <div class="kpis">
        <div class="kpi"><div class="v">${fav(neutral)}</div><div class="l">Campo neutral</div></div>
        <div class="kpi"><div class="v">${fav(casaA)}</div><div class="l">En casa de ${esc(a)}</div></div>
        <div class="kpi"><div class="v">${fav(casaB)}</div><div class="l">En casa de ${esc(b)}</div></div>
        <div class="kpi"><div class="v">${pA === undefined ? "—" : num(pA, 0) + "%"}</div><div class="l">Prob. de victoria de ${esc(a)} (neutral)</div></div>
      </div>
      <div class="tablewrap"><table><thead><tr><th class="num">${teamTag(a, true)}</th><th style="text-align:center"></th><th>${teamTag(b, true)}</th></tr></thead><tbody>
        ${row("Puesto · tier", `${RA.rk}º · ${RA.tier}`, `${RB.rk}º · ${RB.tier}`)}
        ${row("Power rating", sgn(RA.pr, 2), sgn(RB.pr, 2))}
        ${row("Récord", esc(RA.record), esc(RB.record))}
        ${row("Últimos 5", form(RA.ultimos5), form(RB.ultimos5))}
        ${row("QB", esc(RA.qb), esc(RB.qb))}
        ${row("EPA pase ataque", u(UA, "pase_ataque"), u(UB, "pase_ataque"))}
        ${row("EPA carrera ataque", u(UA, "carrera_ataque"), u(UB, "carrera_ataque"))}
        ${row("EPA pase defensa (menos es mejor)", u(UA, "pase_defensa"), u(UB, "pase_defensa"))}
        ${row("EPA carrera defensa (menos es mejor)", u(UA, "carrera_defensa"), u(UB, "carrera_defensa"))}
        ${row("Ventaja en el cruce de pase", sgn(vpa, 2), sgn(vpb, 2))}
        ${row("Ventaja en el cruce de carrera", sgn(vca, 2), sgn(vcb, 2))}
        ${row("Bajas actuales (puntos)", num(RA.bajas_hoy, 2), num(RB.bajas_hoy, 2))}
      </tbody></table></div>`;
  }

  // ---------- Equipo ----------
  const POS_ORDER = ["QB", "RB", "FB", "WR1", "WR2", "WR3", "TE", "LT", "LG", "C", "RG", "RT"];
  function renderEquipo(t) {
    const R = D.ranking.find((x) => x.team === t) || D.ranking.find((x) => x.rk === 1);
    t = R.team;
    teamOptions($("#team-select"), t);
    $("#team-select").onchange = () => { location.hash = `#equipo/${$("#team-select").value}`; };
    const C = D.clasificacion.find((x) => x.team === t) || {};
    $("#team-head").innerHTML = `<div class="teamhead"><div class="big" style="background:${esc(teamColor(t))}"></div>
      <div><h2>${esc(teamName(t))}</h2><div class="muted">${esc(C.division || "")} · <span class="tier tier-${esc(R.tier)}">${esc(R.tier)}</span></div></div></div>
      <div class="kpis" style="margin-top:12px">
        <div class="kpi"><div class="v">${R.rk}º</div><div class="l">Power ranking</div></div>
        <div class="kpi"><div class="v">${sgn(R.pr, 2)}</div><div class="l">Power rating</div></div>
        <div class="kpi"><div class="v">${esc(R.record)}</div><div class="l">Récord · ${esc(R.racha)}</div></div>
        <div class="kpi"><div class="v">${pctPO(t, C.p_playoffs)}</div><div class="l">${clinch(t) ? "Clasificado para playoffs" : "Playoffs (proyección)"}</div></div>
        <div class="kpi"><div class="v" style="font-size:16px">${esc(R.qb)}</div><div class="l">QB actual</div></div>
        <div class="kpi"><div class="v">${esc(R.ats)}</div><div class="l">ATS · O/U ${esc(R.over_under)}</div></div>
      </div>
      <p class="small muted" style="margin:0">Casa ${esc(R.casa)} · fuera ${esc(R.fuera)} · últimos 4 ${esc(R.ult4)} (margen ${sgn(R.margen_ult4)}) · contra equipos con récord ganador ${esc(R.vs_ganadores)} · victorias pitagóricas ${num(R.pitagoricas)}${R.bajas_nombres ? ` · Bajas: ${esc(R.bajas_nombres)}` : ""}</p>`;
    const H = D.pr_historico.filter((r) => r.team === t).sort((a, b) => a.semana - b.semana);
    mkChart("team-chart", {
      type: "line",
      data: { labels: H.map((r) => `S${r.semana}`), datasets: [{ label: t, data: H.map((r) => r.pr), borderColor: css("--s1"), backgroundColor: css("--s1"), borderWidth: 2, pointRadius: 3, pointHoverRadius: 6, tension: 0 }] },
      options: { interaction: { mode: "index", intersect: false }, plugins: { legend: { display: false }, tooltip: { callbacks: { label: (c) => ` PR ${sgn(c.parsed.y, 2)} · ${H[c.dataIndex].rk}º` } } },
        scales: { y: { title: { display: true, text: "Power rating (puntos)" }, grid: { color: css("--line") } }, x: { grid: { display: false } } } },
    });
    const cal = D.calendario.filter((r) => r.team === t).sort((a, b) => a.semana - b.semana);
    $("#team-cal").innerHTML = cal.length ? `<table><tbody>${cal.map((r) => `<tr><td>S${r.semana}</td><td>${r.sede === "Casa" ? "vs" : "@"} ${teamTag(r.rival)}</td><td><span class="pbar"><span style="width:${r.p_victoria}%"></span></span>${num(r.p_victoria, 0)}%</td></tr>`).join("")}</tbody></table>` : `<p class="empty">Sin partidos pendientes.</p>`;
    const P = D.partidos.filter((r) => r.team === t).sort((a, b) => b.semana - a.semana);
    $("#team-games").innerHTML = `<table><thead><tr><th>Sem.</th><th>Rival</th><th>Resultado</th><th>QB</th><th class="num">EPA neto</th><th>Ausencias</th></tr></thead><tbody>${P.map((r) => `<tr><td>S${r.semana}</td><td>${r.sede === "Casa" ? "vs" : "@"} ${teamTag(r.rival)}</td><td>${esc(r.resultado)}</td><td class="small">${esc(r.qb)}</td><td class="num">${sgn(r.epa_neto, 3)}</td><td class="small muted">${esc(r.ausentes || "")}</td></tr>`).join("")}</tbody></table>`;
    const DC = D.depth_chart.filter((r) => r.team === t);
    const fecha = DC[0] ? DC[0].fecha : "";
    $("#team-depth").innerHTML = DC.length ? `<p class="hint">Depth chart oficial del ${esc(fecha)}.</p><table class="small"><tbody>${POS_ORDER.filter((p) => DC.some((r) => r.puesto === p)).map((p) => {
      const pl = DC.filter((r) => r.puesto === p).sort((a, b) => a.orden - b.orden);
      return `<tr><td><b>${p}</b></td><td>${esc(pl[0].jugador)}</td><td class="muted">${esc(pl[1] ? pl[1].jugador : "")}</td></tr>`;
    }).join("")}</tbody></table>` : `<p class="empty">Sin depth chart.</p>`;
    const L = D.lesiones.filter((r) => r.team === t).sort((a, b) => b.peso - a.peso);
    $("#team-inj").innerHTML = L.length ? `<p class="hint">Último informe publicado: semana ${esc(L[0].semana_informe)}.</p><table class="small"><thead><tr><th>Jugador</th><th>Pos</th><th>Lesión</th><th>Práctica</th><th>Estado</th></tr></thead><tbody>${L.map((r) => `<tr><td>${esc(r.jugador)}${r.importancia === "Alta" ? " <b>·</b>" : ""}</td><td>${esc(r.pos)}</td><td>${esc(r.lesion)}</td><td>${esc(r.practica)}</td><td>${esc(r.estado)}</td></tr>`).join("")}</tbody></table>` : `<p class="empty">Sin jugadores en el informe.</p>`;
    const O = D.oportunidades.filter((r) => r.team === t);
    $("#team-opp").innerHTML = O.length ? `<table class="small"><thead><tr><th>Jugador</th><th>Pos</th><th class="num">Snap %</th><th class="num">Targets</th><th class="num">Target share %</th><th class="num">Air yards %</th><th class="num">Carries</th><th class="num">Carry share %</th><th class="num">Opp. red zone</th></tr></thead><tbody>${O.map((r) => `<tr><td>${esc(r.jugador)}</td><td>${esc(r.pos)}</td><td class="num">${num(r.snap_pct, 0)}</td><td class="num">${r.targets ?? "—"}</td><td class="num">${num(r.target_share)}</td><td class="num">${num(r.air_share)}</td><td class="num">${r.carries ?? "—"}</td><td class="num">${num(r.carry_share)}</td><td class="num">${r.rz_opps ?? "—"}</td></tr>`).join("")}</tbody></table>` : `<p class="empty">Sin datos.</p>`;
    const M = D.movimientos.filter((r) => r.team === t && (r.importancia === "Alta" || r.importancia === "Media")).sort((a, b) => b.semana - a.semana);
    $("#team-mov").innerHTML = M.length ? `<table class="small"><thead><tr><th>Sem.</th><th>Tipo</th><th>Jugador</th><th>Pos</th><th>Detalle</th></tr></thead><tbody>${M.map((r) => `<tr><td>S${r.semana}</td><td>${esc(r.tipo)}</td><td>${esc(r.jugador)}</td><td>${esc(r.pos)}</td><td class="muted">${esc(r.detalle)}</td></tr>`).join("")}</tbody></table>` : `<p class="empty">Sin movimientos relevantes.</p>`;
  }

  // ---------- Noticias ----------
  let newsTipo = "Todas", newsTeam = "";
  function renderNoticias() {
    const N = D.noticias;
    const tipos = ["Todas", ...new Set(N.map((r) => r.tipo))];
    const teams = [...new Set(N.map((r) => r.team).filter(Boolean))].sort();
    $("#news-filters").innerHTML = tipos.map((t) => `<button class="${t === newsTipo ? "on" : ""}" data-tipo="${esc(t)}">${esc(t)}</button>`).join("") +
      `<select id="news-team"><option value="">Todos los equipos</option>${teams.map((t) => `<option value="${esc(t)}" ${t === newsTeam ? "selected" : ""}>${esc(t)}</option>`).join("")}</select>`;
    $("#news-filters").querySelectorAll("button").forEach((b) => b.addEventListener("click", () => { newsTipo = b.dataset.tipo; renderNoticias(); }));
    $("#news-team").onchange = () => { newsTeam = $("#news-team").value; renderNoticias(); };
    const list = N.filter((r) => (newsTipo === "Todas" || r.tipo === newsTipo) && (!newsTeam || r.team === newsTeam))
      .sort((a, b) => String(b.fecha).localeCompare(String(a.fecha)) || String(a.id).localeCompare(String(b.id)));
    $("#news").innerHTML = list.length ? list.map((r) => {
      const src = r.url ? `<a href="${esc(r.url)}" target="_blank" rel="noopener">${esc(r.fuente)}</a>` : esc(r.fuente);
      const f = String(r.fecha || "").split("-");
      return `<div class="newsitem"><div class="meta"><span>${f.length === 3 ? `${f[2]}/${f[1]}` : esc(r.fecha)}</span>${r.team ? teamTag(r.team) : ""}<span>${esc(r.tipo)}</span><span class="tag ${esc(r.estado)}">${esc(r.estado)}</span>${r.importancia === "Alta" ? "<b>Importancia alta</b>" : ""}</div>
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
  }

  async function init() {
    await load();
    chartDefaults();
    const pend = (META.pendientes || []).length;
    $("#meta-line").textContent = `Jornada ${META.jornada ?? "—"} · datos hasta la semana ${META.semana_datos ?? "—"} · actualizado ${fmtDate(META.actualizado)} (hora de Madrid)${pend ? ` · ${pend} pendiente${pend > 1 ? "s" : ""} de confirmar` : ""}`;
    window.addEventListener("hashchange", route);
    route();
    // repinta los gráficos si cambia el modo claro/oscuro
    window.matchMedia("(prefers-color-scheme: dark)").addEventListener("change", () => {
      chartDefaults(); Object.keys(rendered).forEach((k) => { rendered[k] = false; }); route();
    });
  }
  init();
})();
