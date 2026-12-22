/* Planes de juego: menú con el plan de cada equipo para un partido. Datos: data/planes.json (planes.py). */
(function () {
  "use strict";
  let datos = null; const elegido = {};
  const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const item = (i, cls) => `<li class="${cls || ""}"><div class="ph"><b>${esc(i.t)}</b><span class="tag">${esc(i.f)}</span></div><div>${esc(i.x)}</div><div class="muted small">${esc(i.ev)}</div></li>`;
  // base = ruta hasta data/; nombre(t) = nombre completo; version = para no servir datos antiguos
  window.cargaPlanes = async function (base, version) {
    if (!datos) { try { const r = await fetch(`${base}data/planes.json?v=${encodeURIComponent(version || "")}`); datos = r.ok ? await r.json() : {}; } catch (e) { datos = {}; } }
    return datos;
  };
  window.renderPlan = async function (el, partido, vis, loc, base, nombre, version) {
    el.dataset.partido = partido;
    await window.cargaPlanes(base, version);
    if (el.dataset.partido !== partido) return;   // se cambió de partido mientras cargaba
    const P = datos[partido];
    if (!P) { el.innerHTML = `<h2>Plan de juego</h2><p class="empty">Todavía no hay plan para este partido.</p>`; return; }
    const pinta = (t, foco) => {
      elegido[partido] = t; const p = P[t], riv = t === vis ? loc : vis;
      el.innerHTML = `<h2>Plan de juego</h2>
        <p class="hint">Cómo podría ganar cada equipo según sus fortalezas y las debilidades del rival. Es una lectura de los datos (opinión), no una predicción.</p>
        <div class="pm" role="tablist" aria-label="Plan de cada equipo">${[vis, loc].map((x) => `<button type="button" role="tab" style="--accent:var(--${x === vis ? "vt" : "lt"})" data-t="${esc(x)}" aria-selected="${x === t}" tabindex="${x === t ? 0 : -1}">Plan de ${esc(nombre(x))}</button>`).join("")}</div>
        <div role="tabpanel"><p class="pidea">${esc(p.idea)}</p>
        <div class="pg"><section><h3>Con el balón</h3><ul class="pl">${p.ataque.map((i) => item(i)).join("")}${p.evitar ? item(p.evitar, "no") : ""}</ul></section>
        <section><h3>Contra el ataque de ${esc(riv)}</h3><ul class="pl">${p.defensa.map((i) => item(i)).join("")}</ul></section></div>
        <div class="pg"><section><h3>Según vaya el marcador</h3><dl class="pd">${p.guion.map(([a, b]) => `<div><dt>${esc(a)}</dt><dd>${esc(b)}</dd></div>`).join("")}</dl></section>
        <section><h3>Qué puede estropearlo</h3><ul class="pr">${p.riesgos.map((r) => `<li>${esc(r)}</li>`).join("")}</ul></section></div>
        <p class="hint" style="margin:14px 0 0">Clara, Moderada o Ligera: tamaño de la ventaja en este cruce comparada con las de toda la liga. Solo se usan fortalezas que se repitieron de un partido a otro en 2016-2025 (2022-2025 para blitz, motion, play action y no-huddle). Si no aparece el puesto de la defensa, es porque ese dato cambia demasiado para fiarse. Puesto 1.º = mejor.</p></div>`;
      const B = [...el.querySelectorAll('[role="tab"]')];
      B.forEach((b, i) => { b.onclick = () => pinta(b.dataset.t, true); b.onkeydown = (e) => { if (e.key === "ArrowRight" || e.key === "ArrowLeft") { e.preventDefault(); pinta(B[1 - i].dataset.t, true); } }; });
      if (foco) el.querySelector('[aria-selected="true"]').focus({ preventScroll: true });
    };
    pinta(elegido[partido] || vis);
  };
})();
