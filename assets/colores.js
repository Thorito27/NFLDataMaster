/* Colores de los dos equipos de un partido: el principal de cada uno, ajustado para que se lea sobre el fondo.
   Si los dos se parecen (también para quien no distingue rojo y verde), el visitante pasa a su segundo color. */
(function (root) {
  "use strict";
  const C = { ARI: ["#97233F", "#FFB612"], ATL: ["#A71930", "#A5ACAF"], BAL: ["#241773", "#9E7C0C"], BUF: ["#00338D", "#C60C30"], CAR: ["#0085CA", "#101820"], CHI: ["#0B162A", "#C83803"], CIN: ["#FB4F14", "#101820"], CLE: ["#FF3C00", "#311D00"],
    DAL: ["#003594", "#869397"], DEN: ["#FB4F14", "#002244"], DET: ["#0076B6", "#B0B7BC"], GB: ["#203731", "#FFB612"], HOU: ["#03202F", "#A71930"], IND: ["#002C5F", "#A2AAAD"], JAX: ["#006778", "#D7A22A"], KC: ["#E31837", "#FFB81C"],
    LA: ["#003594", "#FFA300"], LAC: ["#0080C6", "#FFC20E"], LV: ["#000000", "#A5ACAF"], MIA: ["#008E97", "#FC4C02"], MIN: ["#4F2683", "#FFC62F"], NE: ["#002244", "#C60C30"], NO: ["#B5985A", "#101820"], NYG: ["#0B2265", "#A71930"],
    NYJ: ["#125740", "#101820"], PHI: ["#004C54", "#A5ACAF"], PIT: ["#101820", "#FFB612"], SEA: ["#002244", "#69BE28"], SF: ["#AA0000", "#B3995D"], TB: ["#D50A0A", "#6B5F53"], TEN: ["#4B92DB", "#C8102E"], WAS: ["#5A1414", "#FFB612"] };
  const lin = (c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4), gam = (c) => (c <= 0.0031308 ? 12.92 * c : 1.055 * c ** (1 / 2.4) - 0.055), cl = (x) => Math.min(1, Math.max(0, x));
  const rgb = (h) => [1, 3, 5].map((i) => lin(parseInt(h.slice(i, i + 2), 16) / 255)), hex = (r) => "#" + r.map((x) => Math.round(255 * cl(gam(cl(x)))).toString(16).padStart(2, "0")).join("");
  const lab = ([r, g, b]) => { const l = Math.cbrt(.4122214708 * r + .5363325363 * g + .0514459929 * b), m = Math.cbrt(.2119034982 * r + .6806995451 * g + .1073969566 * b), s = Math.cbrt(.0883024619 * r + .2817188376 * g + .6299787005 * b); return [.2104542553 * l + .793617785 * m - .0040720468 * s, 1.9779984951 * l - 2.428592205 * m + .4505937099 * s, .0259040371 * l + .7827717662 * m - .808675766 * s]; };
  const unlab = ([L, a, b]) => { const l = (L + .3963377774 * a + .2158037573 * b) ** 3, m = (L - .1055613458 * a - .0638541728 * b) ** 3, s = (L - .0894841775 * a - 1.291485548 * b) ** 3; return [4.0767416621 * l - 3.3077115913 * m + .2309699292 * s, -1.2684380046 * l + 2.6097574011 * m - .3413193965 * s, -.0041960863 * l - .7034186147 * m + 1.707614701 * s]; };
  const lum = (h) => { const [r, g, b] = rgb(h); return .2126 * r + .7152 * g + .0722 * b; }, con = (a, b) => { const x = lum(a), y = lum(b); return (Math.max(x, y) + .05) / (Math.min(x, y) + .05); };
  const CVD = [[[.367322, .860646, -.227968], [.280085, .672501, .047413], [-.01182, .04294, .968881]], [[.152286, 1.052583, -.204868], [.114503, .786281, .099216], [-.003882, -.048116, 1.051998]]];
  const d = (p, q) => 100 * Math.hypot(...lab(p).map((x, i) => x - lab(q)[i])), ap = (M, c) => M.map((r) => cl(r[0] * c[0] + r[1] * c[1] + r[2] * c[2]));
  const dist = (a, b) => { const p = rgb(a), q = rgb(b); return [d(p, q), Math.min(...CVD.map((M) => d(ap(M, p), ap(M, q))))]; };
  // aclara u oscurece sin cambiar el tono hasta llegar al contraste pedido
  function ajusta(h, fondo, min) { const dir = lum(fondo) > .5 ? -1 : 1; let [L, a, b] = lab(rgb(h)), x = h; for (let i = 0; i < 90 && con(x, fondo) < min; i++) { L = Math.min(.98, Math.max(0, L + dir * .01)); x = hex(unlab([L, a, b])); } return x; }
  const gris = (h) => { const [, a, b] = lab(rgb(h)); return Math.hypot(a, b) < .025; };
  function lista(t, fondo) { let L = C[t] || ["#4a6fa5", "#a5742a"]; if (gris(L[0]) && con(L[0], fondo) < 2) L = [L[1], L[0]]; return L.map((h) => ajusta(h, fondo, 3)); }
  // -> { v, l: color de relleno; vt, lt: para texto; vo, lo: texto encima del relleno }
  function pareja(v, l, oscuro) {
    const fondo = oscuro ? "#191919" : "#ffffff", V = lista(v, fondo), H = lista(l, fondo); let best = null;
    for (const [i, j] of [[0, 0], [1, 0], [0, 1], [1, 1]]) { const [n, c] = dist(V[i], H[j]), s = Math.min(n / 20, c / 7); if (!best || s > best.s) best = { s, i, j }; if (s >= 1) break; }
    const a = V[best.i], b = H[best.j], sobre = (h) => (con(h, "#ffffff") >= con(h, "#111111") ? "#ffffff" : "#111111");
    return { v: a, l: b, vt: ajusta(a, fondo, 4.5), lt: ajusta(b, fondo, 4.5), vo: sobre(a), lo: sobre(b), segundo: [best.i, best.j], s: best.s, dist: dist(a, b) };
  }
  root.coloresPartido = pareja; root.colorEquipo = (t, oscuro) => lista(t, oscuro ? "#191919" : "#ffffff")[0]; if (typeof module !== "undefined") module.exports = { pareja, C };
})(typeof window !== "undefined" ? window : globalThis);
