// Miroir d'essayage : la caméra (ou une photo) reste dans le navigateur.
// 1. MediaPipe Face Mesh place 478 points sur le visage ; 2. on dessine des masques (paupière, creux, lèvres…) ;
// 3. un shader WebGL2 teinte la peau en gardant ses ombres et sa texture.
(() => {
const $ = id => document.getElementById(id);
const esc = t => String(t).replace(/[&<>"]/g, c => ({ '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;' }[c]));
const DONNEES = window.saitoTryOn, T = DONNEES.strings, params = new URLSearchParams(location.search);
const embarque = window.parent !== window, versBoutique = (m, plus) => { if (embarque) parent.postMessage({ saitoTryOn:m, ...plus }, location.origin); };

/** Texte traduit (voir Saito_Try_On_Mirror::strings()), avec ses valeurs : %s, %d ou %1$d. */
const txt = (cle, ...v) => { let i = 0; return T[cle].replace(/%(?:(\d+)\$)?[sd]/g, (_, n) => v[n ? n - 1 : i++]); };

/* ---------- Filtre de confort : réglages ---------- */
// Filtre de confort du miroir : lisse la peau, repose les traits et adoucit la lumière, pour se sentir à l'aise pendant l'essai.
// Il ne change ni la forme du visage ni la couleur de peau, et l'écran rappelle que ce n'est pas l'effet des produits.
const CONFORT = {
  naturel:{ nom:T.filterNatural, v:{ lisse:.45, repos:.35, eclat:.25, lumiere:'douce' } },
  rajeunissant:{ nom:T.filterYouthful, v:{ lisse:.8, repos:.9, eclat:.4, lumiere:'douce' } },
  eclat:{ nom:T.filterGlow, v:{ lisse:.4, repos:.4, eclat:.9, lumiere:'studio' } },
  zoom:{ nom:T.filterPeach, v:{ lisse:1, repos:.5, eclat:.4, lumiere:'rosee' } },
};
const LUMIERES = {
  naturelle:{ nom:T.lightNatural, rvb:[1, 1, 1], douceur:0 }, douce:{ nom:T.lightSoft, rvb:[1.01, 1, .985], douceur:.12 }, studio:{ nom:T.lightStudio, rvb:[1.03, 1.03, 1.03], douceur:.24 },
  doree:{ nom:T.lightGolden, rvb:[1.07, 1.0, .88], douceur:.14 }, rosee:{ nom:T.lightRosy, rvb:[1.05, .985, 1.0], douceur:.14 },
};
const CRANS = { lisse:T.smooth, repos:T.rested, eclat:T.radiance };
const DEFAUT = { actif:false, prereglage:'naturel', ...CONFORT.naturel.v }, borne = v => Math.min(1, Math.max(0, +v || 0));
function propre(o) { const f = { ...DEFAUT, ...(o && typeof o === 'object' ? o : {}) }; return { actif:f.actif === true, prereglage:CONFORT[f.prereglage] ? f.prereglage : null, lisse:borne(f.lisse), repos:borne(f.repos), eclat:borne(f.eclat), lumiere:LUMIERES[f.lumiere] ? f.lumiere : 'naturelle' }; }
function lireFiltre() { try { return propre(JSON.parse(localStorage.getItem('saito-try-on-filter') || 'null')); } catch { return propre(null); } }
function garderFiltre(f) { try { localStorage.setItem('saito-try-on-filter', JSON.stringify(f)); } catch { /* stockage refusé par le navigateur : le filtre ne sera pas retenu */ } }
const vueFiltres = f => `<div class="ftete"><button class="inter" role="switch" aria-checked="${f.actif}" data-bascule data-f="b"><i></i>${esc(f.actif ? T.filterOn : T.filterOff)}</button><button class="fx" data-fermer aria-label="${esc(T.closeFilters)}">×</button></div>
  <div class="puces">${Object.entries(CONFORT).map(([k, p]) => `<button data-pre="${k}" data-f="p${k}" aria-pressed="${f.actif && f.prereglage === k}">${esc(p.nom)}</button>`).join('')}</div>
  ${Object.entries(CRANS).map(([k, n]) => `<label class="reglage">${esc(n)}<input type="range" data-cran="${k}" data-f="c${k}" min="0" max="1" step=".05" value="${f[k]}" ${f.actif ? '' : 'disabled'}></label>`).join('')}
  <p class="ftitre">${esc(T.light)}</p><div class="puces">${Object.entries(LUMIERES).map(([k, l]) => `<button data-lum="${k}" data-f="l${k}" aria-pressed="${f.actif && f.lumiere === k}">${esc(l.nom)}</button>`).join('')}</div>
  <p class="fnote">${esc(T.filterNote)}</p>`;

/* ---------- Produits de la boutique ---------- */
const CAT = [], FARDS_PORTABLES = [];   // tous les fards à la suite : etat.zones garde un rang dans cette liste
const eclaircir = h => '#' + [1, 3, 5].map(i => Math.round(parseInt(h.slice(i, i + 2), 16) * .5 + 127.5).toString(16).padStart(2, '0')).join('');
function connaitre(f) {
  if (!f || CAT.some(p => p.id === f.id)) return; const p = { ...f, teintes:f.teintes.map(t => ({ ...t, paillete:f.paillete, eclat:eclaircir(t.hex) })) };
  if (p.pose === 'fards') { p.debut = FARDS_PORTABLES.length; FARDS_PORTABLES.push(...p.teintes); } CAT.push(p);
}
connaitre(DONNEES.product);
const VEDETTE = CAT[0] || null;
const produit = id => CAT.find(p => p.id === id), teinte = s => produit(s.id).teintes[s.t];
const ZONES = { lid:T.lid, creux:T.crease, coin:T.innerCorner };
const etat = { zones:{ lid:null, creux:null, coin:null }, force:{ lid:.9, creux:.7, coin:.8 }, liner:null, levres:null, contour:null, blush:null, bronzer:null, enlumineur:null, epaisseur:.8, intensite:.75, intTeint:1, avant:false, onglet:VEDETTE ? 'produit' : 'levres', filtre:lireFiltre() };

/* ---------- Points du visage (numérotation MediaPipe) : du coin externe au coin interne ---------- */
const YEUX = [
  { haut:[33,246,161,160,159,158,157,173,133], pli:[130,247,30,29,27,28,56,190,243], sourcil:[46,53,53,52,52,65,65,55,55], bas:[33,7,163,144,145,153,154,155,133] },
  { haut:[263,466,388,387,386,385,384,398,362], pli:[359,467,260,259,257,258,286,414,463], sourcil:[276,283,283,282,282,295,295,285,285], bas:[263,249,390,373,374,380,381,382,362] },
];
const LEVRES = [61,185,40,39,37,0,267,269,270,409,291,375,321,405,314,17,84,181,91,146];
const OVALE = [10,338,297,332,284,251,389,356,454,323,361,288,397,365,379,378,400,377,152,148,176,149,150,136,172,58,132,93,234,127,162,21,54,103,67,109];
const BOUCHE = [78,191,80,81,82,13,312,311,310,415,308,324,318,402,317,14,87,178,88,95];

/* ---------- Lissage One-Euro en deux temps ----------
   La tête (position, taille, inclinaison) est suivie vivement ; dans le repère de la tête, chaque point est lissé plus fort.
   Le maquillage ne tremble donc plus à l'arrêt et ne traîne pas quand on bouge. */
const ANCRES = [33, 133, 362, 263, 168, 6, 1, 234, 454, 10, 152];
const lis = { x:null, dx:null, t:0, ref:null, pose:null, dp:null, out:null };
const reset = () => { lis.x = null; };
function pose2d(pts) {   // meilleure similitude ancres de référence -> ancres actuelles : [cx, cy, a, b]
  const n = ANCRES.length; let cx = 0, cy = 0, a = 0, b = 0, q = 0; ANCRES.forEach(i => { cx += pts[i * 2] / n; cy += pts[i * 2 + 1] / n; });
  if (!lis.ref) lis.ref = ANCRES.map(i => [pts[i * 2] - cx, pts[i * 2 + 1] - cy]);
  ANCRES.forEach((i, k) => { const [u, v] = lis.ref[k], x = pts[i * 2] - cx, y = pts[i * 2 + 1] - cy; a += u * x + v * y; b += u * y - v * x; q += u * u + v * v; });
  return [cx, cy, a / q, b / q];
}
function lisser(pts, t, taille) {
  const neuf = !lis.x || lis.x.length !== pts.length || t - lis.t > 400; if (neuf) lis.ref = null;
  const P = pose2d(pts), loc = q => { const m = q[2] * q[2] + q[3] * q[3], o = new Float32Array(pts.length); for (let i = 0; i < pts.length; i += 2) { const x = pts[i] - q[0], y = pts[i + 1] - q[1]; o[i] = (x * q[2] + y * q[3]) / m; o[i + 1] = (y * q[2] - x * q[3]) / m; } return o; }, L = loc(P);
  if (neuf) { lis.x = L; lis.dx = new Float32Array(pts.length); lis.pose = P; lis.dp = [0, 0, 0, 0]; lis.out = new Float32Array(pts.length); lis.t = t; return pts; }
  const dt = Math.max(1, t - lis.t) / 1000, a = c => 1 / (1 + 1 / (2 * Math.PI * c * dt)), ad = a(1.2), T0 = taille / Math.hypot(P[2], P[3]);
  const ech = [taille, taille, 1, 1]; for (let k = 0; k < 4; k++) { const d = (P[k] - lis.pose[k]) / dt / ech[k]; lis.dp[k] += ad * (d - lis.dp[k]); lis.pose[k] += a(1.2 + 36 * Math.abs(lis.dp[k])) * (P[k] - lis.pose[k]); }
  for (let i = 0; i < L.length; i++) { const d = (L[i] - lis.x[i]) / dt / T0; lis.dx[i] += ad * (d - lis.dx[i]); lis.x[i] += a(.6 + 8 * Math.abs(lis.dx[i])) * (L[i] - lis.x[i]); }
  const [cx, cy, A, B] = lis.pose; for (let i = 0; i < L.length; i += 2) { const x = lis.x[i], y = lis.x[i + 1]; lis.out[i] = cx + x * A - y * B; lis.out[i + 1] = cy + x * B + y * A; }
  lis.t = t; return lis.out;
}

/* ---------- Rendu WebGL2 ---------- */
const vue = $('vue'), gl = vue.getContext('webgl2', { preserveDrawingBuffer:true, antialias:false });
const image = document.createElement('canvas'), cx = image.getContext('2d');                          // image figée, commune au calcul et au rendu
const mA = document.createElement('canvas'), ca = mA.getContext('2d');                               // R paupière, G creux, B coin interne (flouté)
const mB = document.createElement('canvas'), cb = mB.getContext('2d');                               // R liner, G lèvres, B œil ouvert (net)
const mC = document.createElement('canvas'), cc = mC.getContext('2d');                               // R contour des lèvres
const petit = document.createElement('canvas'), cp = petit.getContext('2d', { willReadFrequently:true });
const mE = document.createElement('canvas'), ce = mE.getContext('2d');                               // R visage entier, sans les yeux ni la bouche (flouté)
const mD = document.createElement('canvas'), cd = mD.getContext('2d');                               // R bronzer, G enlumineur (très flouté)
let P = null;
function programme(fs) {
  const p = gl.createProgram(), vs = '#version 300 es\nout vec2 uv; void main(){ vec2 p = vec2((gl_VertexID << 1) & 2, gl_VertexID & 2); uv = p; gl_Position = vec4(p * 2. - 1., 0., 1.); }';
  [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, '#version 300 es\nprecision highp float; in vec2 uv; out vec4 o;\n' + fs]].forEach(([t, s]) => { const h = gl.createShader(t); gl.shaderSource(h, s); gl.compileShader(h); if (!gl.getShaderParameter(h, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(h)); gl.attachShader(p, h); });
  gl.linkProgram(p); const u = {}, n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS);
  for (let i = 0; i < n; i++) { const a = gl.getActiveUniform(p, i).name.replace('[0]', ''); u[a] = gl.getUniformLocation(p, a); }
  return { p, u };
}
function texture() { const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v); return t; }
function initGL() {
  gl.bindVertexArray(gl.createVertexArray());
  P = {
    flou:programme('uniform sampler2D t; uniform vec2 d; void main(){ vec4 s = vec4(0.); float w = 0.; for (int i = -8; i <= 8; i++) { float k = exp(-float(i * i) / 24.); s += texture(t, uv + d * float(i)) * k; w += k; } o = s / w; }'),
    fin:programme(`
uniform sampler2D img, A, B, C, D, E; uniform vec2 prepa; uniform vec3 soin, ambiance; uniform float douceur, fw; uniform vec4 bronze, eclat, blush; uniform vec2 px; uniform float actif, forceG, lumiere, lumLevres, temps;
uniform vec4 lid, creux, coin, liner, levres, contour;         // rgb linéaire + opacité
uniform vec3 eLid, eCreux, eCoin; uniform vec4 pail;           // éclat des nacres ; x paupière, y creux, z coin, w liner
uniform vec4 oeil[2]; uniform float gloss, wl; uniform vec3 peau;            // centre et axe de chaque œil, en pixels
vec3 lin(vec3 c){ return mix(c / 12.92, pow((c + .055) / 1.055, vec3(2.4)), step(.04045, c)); }
vec3 srgb(vec3 c){ c = clamp(c, 0., 1.); return mix(c * 12.92, 1.055 * pow(c, vec3(1. / 2.4)) - .055, step(.0031308, c)); }
float L(vec3 c){ return dot(c, vec3(.2126, .7152, .0722)); }
float h(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
// teinte la peau : couleur du produit × relief lumineux réel de la peau
vec3 pose(vec3 c, vec3 base, vec3 teinte, float ref, float contraste){
  float r = clamp(L(base) / max(ref, .01), .15, 2.6), jour = clamp(pow(ref / .28, .6), .3, 1.12);
  // la couleur de la lumière ambiante, lue sur la peau, teinte aussi le produit
  vec3 amb = mix(vec3(1.), clamp((peau / max(L(peau), .01)) / vec3(1.47, .89, .69), .6, 1.7), .55); amb /= L(amb);
  return teinte * amb * pow(r, contraste) * jour; }
// lissage qui respecte les contours : seuls les voisins de luminosité proche comptent
vec3 lisse(vec2 q, vec3 c, float r, float s){ vec3 v = c * 1.5; float w = 1.5, l = L(c); for (int i = 0; i < 22; i++) { float a = float(i) * 2.39996, d = sqrt((float(i) + .5) / 22.); vec3 t = lin(texture(img, q + vec2(cos(a), sin(a)) * d * r / px).rgb); float e = (L(t) - l) / max(l, .02), k = exp(-e * e / (s * s)) * (1. - .45 * d); v += t * k; w += k; } return v / w; }
vec4 doux(sampler2D s, vec2 q, vec2 d){ vec4 v = texture(s, q) * 4.; for (int i = 0; i < 8; i++) { float a = float(i) * .7854; v += texture(s, q + d * vec2(cos(a), sin(a)) * (i % 2 == 0 ? 1. : 1.7)); } return v / 12.; }
void main(){
  vec2 q = vec2(uv.x, 1. - uv.y); vec3 base = lin(texture(img, q).rgb);
  // filtre de confort : appliqué à la peau avant le maquillage, donc identique « avant » et « après »
  if (soin.x + soin.y + soin.z > 0.) {
    vec3 t0 = base / max(L(base), .004), tp = peau / max(L(peau), .004); vec4 m = texture(B, q); float lb = max(L(base), .002);
    float zone = texture(E, q).r * (1. - smoothstep(.55, 1.25, distance(t0, tp))) * smoothstep(.08, .28, lb / max(L(peau), .01)) * (1. - max(m.b, m.g));
    if (zone > .01) {
      vec3 fin = lisse(q, base, fw * .022, .16), c1 = mix(base, fin + (base - fin) * .28, zone * soin.x);
      vec3 large = lisse(q, base, fw * .060, .85); float creuxP = clamp((L(large) - L(c1)) / max(L(large), .01), 0., 1.), ride = smoothstep(.015, .07, creuxP) * (1. - smoothstep(.40, .62, creuxP));
      c1 *= 1. + (L(large) / max(L(c1), .002) - 1.) * ride * .92 * soin.y * zone;                                    // éclaircit les petits creux (ridules, cernes), pas les sourcils ni les narines
      vec3 uni = tp * L(c1); c1 = mix(c1, uni, zone * soin.y * .22); c1 += (vec3(1.) - c1) * c1 * zone * soin.z * .42 + peau * zone * soin.z * .05;
      base = c1; } }
  base = mix(base, 1. - (1. - base) * (1. - base), douceur) * ambiance;
  vec3 c = base;
  if (actif > .5) {
    vec4 a = texture(A, q), b = texture(B, q); float ouvert = 1. - smoothstep(.25, .75, b.b);
    // repère attaché à l'œil : les paillettes suivent la paupière
    vec2 p = q * px; vec4 e = distance(p, oeil[0].xy) < distance(p, oeil[1].xy) ? oeil[0] : oeil[1];
    float w = max(length(e.zw), 1.); vec2 ax = e.zw / w, rel = p - e.xy, loc = vec2(dot(rel, ax), dot(rel, vec2(-ax.y, ax.x))) / w;
    vec2 cell = floor(loc * 95.); float g = h(cell), scint = smoothstep(.80, 1., g) * (.55 + .45 * sin(g * 90. + (ax.x + rel.y / w) * 14.));
    float relief = clamp(L(base) / max(lumiere, .01), 0., 2.);
    // ressemblance avec la peau du visage : cheveux, lunettes, main ou fond ne sont pas maquillés
    vec3 cb = base / max(L(base), .004), cp = peau / max(L(peau), .004);
    float chair = (1. - smoothstep(.55, 1.25, distance(cb, cp))) * smoothstep(.10, .30, L(base) / max(L(peau), .01));
    // préparation du teint : la poudre écrase les brillances et floute un peu le grain, la base illumine
    float visage = texture(E, q).r * chair * ouvert * (1. - b.g), rp = L(base) / max(L(peau), .01);
    if (prepa.x + prepa.y > 0. && visage > .01) {
      vec2 g1 = vec2(max(1., wl * .02)) / px; vec3 fl = lin(doux(img, q, g1).rgb); float grain = 1. - smoothstep(.10, .35, abs(L(fl) - L(base)) / max(L(peau), .01));
      vec3 m = mix(base, fl, .6 * grain); float rm = L(m) / max(L(peau), .01), cible = rm > 1.02 ? 1.02 + (rm - 1.02) * .34 : rm; m *= cible / max(rm, .01);
      m = mix(m, peau * cible, .55 * smoothstep(1.1, 1.9, rp)); c = mix(c, m, visage * prepa.x);
      c += (1. - c) * vec3(1., .92, .86) * visage * prepa.y * (.035 + .13 * smoothstep(.85, 1.5, rp)) * clamp(L(peau) * 2.6, .3, 1.); }
    vec4 d4 = texture(D, q); float joue = ouvert * chair;
    vec3 br = sqrt(bronze.rgb / max(max(bronze.r, bronze.g), .01)); br = mix(vec3(L(br)), br, .62) / mix(1., 1.12, .62);
    c = mix(c, c * mix(vec3(1.), br * .92, .8), min(1., d4.r * 1.1) * bronze.a * joue);                                                                    // le bronzer fonce et réchauffe
    // blush : la couleur imprègne la peau sans l'opacifier, et s'éteint en douceur vers la tempe
    float bl = min(1., d4.b * 1.12) * blush.a * joue; vec3 tb = blush.rgb / max(L(blush.rgb), .02); tb = mix(vec3(1.), tb, .62); tb /= max(max(tb.r, tb.g), tb.b);
    c = mix(c, c * tb * 1.10 + blush.rgb * L(peau) * .16, bl);
    float ec = min(1., d4.g * 1.45) * eclat.a * joue, sat = smoothstep(.7, 1.6, relief);
    c += (1. - c) * eclat.rgb * ec * (.07 + .50 * sat * sat) * clamp(lumiere * 2.6, .3, 1.);                                                                // l'enlumineur renforce la lumière déjà présente
    // fards : la couverture monte vite puis plafonne, comme une poudre estompée ; les cils et le pli restent visibles
    vec3 M = clamp(vec3(a.r * lid.a, a.g * creux.a, a.b * coin.a) * 1.35, 0., 1.); M = M * (2. - M) * .92 * ouvert * forceG; M *= mix(.55, 1., chair);
    vec3 t = pose(c, base, lid.rgb, lumiere, .8) + eLid * pail.x * (scint * .34 + pow(relief, 3.) * .10) * lumiere * 2.4; c = mix(c, t, M.x);
    t = pose(c, base, creux.rgb, lumiere, .85) + eCreux * pail.y * scint * .12 * lumiere * 2.; c = mix(c, t, M.y);
    t = pose(c, base, coin.rgb, lumiere, .75) + eCoin * pail.z * (scint * .38 + .12) * lumiere * 2.4; c = mix(c, t, M.z);
    vec2 d = vec2(max(1., w * .009)) / px; float mT = smoothstep(.10, .95, doux(B, q, d).r) * liner.a * mix(1., ouvert, .5);
    t = pose(c, base, liner.rgb, lumiere, .55) + liner.rgb * pail.w * scint * 1.2; c = mix(c, t, mT);
    // lèvres : rouge et crayon forment une seule couche. e4.g vaut environ .5 au bord et 1 au cœur de la lèvre
    vec2 e2 = vec2(max(1., wl * .009)) / px; float dedans = smoothstep(.14, .86, doux(B, q, e2).g), large = smoothstep(.14, .86, doux(C, q, e2).r), coeur = smoothstep(.50, .88, texture(E, q).g), r = L(base) / max(lumLevres, .01);
    float reflet = pow(clamp(r - 1.02, 0., 1.3), 1.5);
    vec3 rouge = pose(c, base, levres.rgb, lumLevres, mix(.92, 1.2, gloss)) * mix(.90, 1.04, coeur) + vec3(1.) * reflet * mix(.05, .62, gloss) * max(lumLevres * 2.4, .35);
    vec3 crayon = pose(c, base, contour.rgb * .88, lumLevres, .8); float trait = (1. - coeur) * step(.001, contour.a);
    float mR = dedans * levres.a * mix(.86, 1., coeur), mK = large * trait * .9;
    c = mix(c, mix(rouge, crayon, clamp(trait * mix(1., .75, step(.001, levres.a)), 0., 1.)), max(mR, mK));
  }
  o = vec4(srgb(c), 1.);
}`),
  };
  ['img', 'A', 'B', 'C', 'D', 'f1', 'f2', 'g1', 'g2', 'E', 'h1', 'h2'].forEach(k => { P[k] = texture(); });
  P.fb = gl.createFramebuffer();
  gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
}
const lin = h => [1, 3, 5].map(i => { const c = parseInt(h.slice(i, i + 2), 16) / 255; return c <= .04045 ? c / 12.92 : ((c + .055) / 1.055) ** 2.4; });
function envoyer(unite, tex, src) { gl.activeTexture(gl.TEXTURE0 + unite); gl.bindTexture(gl.TEXTURE_2D, tex); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, src); }

/* ---------- Masques ---------- */
const mix = (a, b, k) => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k];
function trace(c, pts) {   // contour fermé qui passe exactement par les points (Catmull-Rom) : l'arc de Cupidon et les coins sont respectés
  const n = pts.length, P = i => pts[(i + n) % n]; c.beginPath(); c.moveTo(...pts[0]);
  for (let i = 0; i < n; i++) { const a = P(i - 1), b = P(i), d = P(i + 1), e = P(i + 2); c.bezierCurveTo(b[0] + (d[0] - a[0]) / 6, b[1] + (d[1] - a[1]) / 6, d[0] - (e[0] - b[0]) / 6, d[1] - (e[1] - b[1]) / 6, d[0], d[1]); }
  c.closePath();
}
function masques(pt, W, H) {
  const k = Math.min(1, 640 / W); mA.width = Math.round(W * k); mA.height = Math.round(H * k); mB.width = mC.width = W; mB.height = mC.height = H;
  mD.width = mA.width; mD.height = mA.height; mE.width = mA.width; mE.height = mA.height; [ca, cb, cc, cd, ce].forEach(c => { c.fillStyle = '#000'; c.fillRect(0, 0, c.canvas.width, c.canvas.height); c.globalCompositeOperation = 'lighter'; }); ca.setTransform(k, 0, 0, k, 0, 0); cd.setTransform(k, 0, 0, k, 0, 0); ce.setTransform(k, 0, 0, k, 0, 0);
  const yeux = YEUX.map(Y => {
    const U = Y.haut.map(pt), C = Y.pli.map(pt), S = Y.sourcil.map(pt), D = Y.bas.map(pt), w = Math.hypot(U[0][0] - U[8][0], U[0][1] - U[8][1]);
    const ext = [(U[0][0] - U[8][0]) / w, (U[0][1] - U[8][1]) / w];                                    // vers l'extérieur de l'œil
    const haut = C.map((c, i) => mix(c, S[i], [.10, .20, .24, .22, .18, .14, .08, .03, 0][i]));
    const aile = mix([U[0][0] + ext[0] * w * .16, U[0][1] + ext[1] * w * .16], S[0], .16);
    ca.fillStyle = '#f00'; trace(ca, [...U, ...haut.slice(1).reverse(), aile]); ca.fill();
    // creux : bande au-dessus du pli, plus forte vers l'extérieur
    const b1 = C.map((c, i) => mix(c, U[i], .25)), b2 = C.map((c, i) => mix(c, S[i], [.30, .38, .40, .36, .30, .24, .14, .05, 0][i]));
    const gr = ca.createLinearGradient(...U[0], ...U[8]); gr.addColorStop(0, 'rgb(0,255,0)'); gr.addColorStop(.55, 'rgb(0,165,0)'); gr.addColorStop(1, 'rgb(0,40,0)');
    ca.fillStyle = gr; trace(ca, [aile, ...b1.slice(0, 8), ...b2.slice(1, 8).reverse()]); ca.fill();
    ca.fillStyle = 'rgb(0,200,0)'; trace(ca, [U[0], U[1], U[2], C[2], C[1], aile]); ca.fill();         // coin externe
    ca.fillStyle = '#00f'; const ci = mix(U[8], C[7], .35); ca.beginPath(); ca.ellipse(ci[0], ci[1], w * .17, w * .12, 0, 0, 7); ca.fill();
    cb.fillStyle = '#00f'; trace(cb, [...U, ...D.slice(1, 8).reverse()]); cb.fill();                    // l'œil reste intact
    // trait de liner : fin au coin interne, plus épais dehors, avec une petite virgule
    const pointe = mix([U[0][0] + ext[0] * w * .17, U[0][1] + ext[1] * w * .17], S[0], .20), ep = [.052, .058, .055, .05, .044, .037, .029, .02, .008];
    const dessus = U.map((u, i) => { const v = [C[i][0] - u[0], C[i][1] - u[1]], l = Math.hypot(...v) || 1; return [u[0] + v[0] / l * w * ep[i] * etat.epaisseur, u[1] + v[1] / l * w * ep[i] * etat.epaisseur]; });
    const base = U.map((u, i) => mix(u, dessus[i], .12)), passe = a => { for (let i = 0; i < a.length - 1; i++) cb.quadraticCurveTo(...a[i], ...mix(a[i], a[i + 1], .5)); cb.lineTo(...a[a.length - 1]); };
    cb.fillStyle = '#f00'; cb.beginPath(); cb.moveTo(...U[8]); passe(base.slice(1, 8).reverse()); cb.quadraticCurveTo(...base[0], ...pointe); cb.quadraticCurveTo(...mix(dessus[0], dessus[1], .35), ...dessus[1]); passe([...dessus.slice(2, 8), U[8]]); cb.closePath(); cb.fill();
    const m = mix(U[0], U[8], .5); return { c:m, ax:[U[8][0] - U[0][0], U[8][1] - U[0][1]], w, U, C };
  });
  const O = LEVRES.map(pt), I = BOUCHE.map(pt), wl = Math.hypot(O[0][0] - O[10][0], O[0][1] - O[10][1]);
  cb.fillStyle = '#0f0'; trace(cb, O); cb.fill(); cb.globalCompositeOperation = 'source-over';
  const bouche = Math.hypot(pt(13)[0] - pt(14)[0], pt(13)[1] - pt(14)[1]);
  if (bouche > wl * .02) { cb.fillStyle = '#00f'; trace(cb, I); cb.fill(); }                             // dents protégées
  // crayon : la lèvre, débordée d'un trait fin ; le shader n'en garde que le bord
  cc.fillStyle = cc.strokeStyle = '#f00'; cc.lineWidth = wl * .022; cc.lineJoin = 'round'; trace(cc, O); cc.fill(); cc.stroke();
  if (bouche > wl * .02) { cc.globalCompositeOperation = 'source-over'; cc.fillStyle = '#000'; trace(cc, I); cc.fill(); }
  ce.fillStyle = '#0f0'; trace(ce, O); ce.fill();                                                        // profondeur dans la lèvre, après flou
  // joues : des surfaces qui suivent le relief du visage, remplies en dégradé puis très floutées. Aucun trait : rien ne peut dessiner une bande.
  // Quand la tête tourne, la joue qui s'éloigne rétrécit : sa pose rétrécit et s'allège avec elle.
  const larg = Math.hypot(pt(234)[0] - pt(454)[0], pt(234)[1] - pt(454)[1]), haut = Math.hypot(pt(10)[0] - pt(152)[0], pt(10)[1] - pt(152)[1]), fw = Math.max(larg, haut * .74), nez = pt(6);
  const trait = (c, pts, l, coul) => { c.strokeStyle = coul; c.lineWidth = l * fw; c.lineCap = c.lineJoin = 'round'; c.beginPath(); c.moveTo(...pts[0]); for (let i = 1; i < pts.length - 1; i++) c.quadraticCurveTo(...pts[i], ...mix(pts[i], pts[i + 1], .5)); c.lineTo(...pts[pts.length - 1]); c.stroke(); };
  const canal = (k, v) => `rgb(${k.map(x => Math.round(255 * x * v)).join(',')})`, R1 = [1, 0, 0], G1 = [0, 1, 0], B1 = [0, 0, 1];
  const nappe = (pts, de, vers, k, arrets) => { const g = cd.createLinearGradient(...de, ...vers); arrets.forEach(([o, v]) => g.addColorStop(o, canal(k, v))); cd.fillStyle = g; trace(cd, pts); cd.fill(); };
  const halo = (c, ax, r1, r2, k, v) => { cd.save(); cd.translate(...c); cd.rotate(Math.atan2(ax[1], ax[0])); cd.scale(r1, r2); const g = cd.createRadialGradient(0, 0, 0, 0, 0, 1); [[0, 1], [.25, .9], [.5, .56], [.75, .2], [1, 0]].forEach(([o, a]) => g.addColorStop(o, canal(k, v * a))); cd.fillStyle = g; cd.beginPath(); cd.arc(0, 0, 1, 0, 7); cd.fill(); cd.restore(); };
  // [oreille haut, oreille bas, sous pommette ext., sous pommette milieu, creux, vers la bouche, pommette ext., pommette milieu, pommette int., rond de joue, tempe x3]
  [[234, 93, 177, 147, 187, 205, 227, 116, 117, 118, 50, 21, 54, 103], [454, 323, 401, 376, 411, 425, 447, 345, 346, 347, 280, 251, 284, 332]].forEach(J => {
    const [o1, o2, m1, a1, a2, b1, p0, p1, p2, p3, rond, t1, t2, t3] = J.map(pt), vue = Math.min(1, Math.max(0, (Math.hypot(o1[0] - nez[0], o1[1] - nez[1]) / fw - .16) / .30)); if (vue <= 0) return;
    const bord = mix(p0, rond, .12), fin = mix(a2, b1, .35);
    nappe([mix(o1, p0, .6), mix(p1, a1, .45), mix(rond, a2, .55), fin, mix(a2, m1, .35), mix(a1, m1, .45), mix(o2, a1, .3)], mix(o1, o2, .4), fin, R1, [[0, .35 * vue], [.28, .95 * vue], [.6, .55 * vue], [1, 0]]);
    nappe([mix(t1, nez, .02), mix(t2, nez, .02), mix(t3, nez, .02), mix(t3, nez, .2), mix(t2, nez, .2), mix(t1, nez, .2)], t2, mix(t2, nez, .2), R1, [[0, .4 * vue], [1, 0]]);
    const ax = [bord[0] - rond[0], bord[1] - rond[1]], coeur = mix(mix(rond, b1, .42), p2, .22);
    halo(coeur, ax, fw * .15 * Math.max(.55, vue), fw * .125, B1, .8 * vue); halo(mix(coeur, bord, .5), ax, fw * .17 * Math.max(.5, vue), fw * .09, B1, .42 * vue);
    halo(mix(p1, p2, .5), [p1[0] - p3[0], p1[1] - p3[1]], Math.max(Math.hypot(p0[0] - p3[0], p0[1] - p3[1]) * .62, fw * .06), fw * .055, G1, .95 * vue); });
  trait(cd, [pt(168), pt(197), pt(5)], .032, 'rgb(0,150,0)');
  { const ctr = mix(pt(1), pt(168), .4); ce.fillStyle = '#f00'; trace(ce, OVALE.map(i => mix(pt(i), ctr, .07))); ce.fill(); }
  return { yeux, O, I, wl, fw };
}
function mesure(points, W) {   // couleur moyenne (linéaire) lue sur une vignette, sans les points les plus sombres et les plus clairs
  const k = petit.width / W, d = cp.getImageData(0, 0, petit.width, petit.height).data, f = v => (v / 255) ** 2.2, V = [];
  points.forEach(p => { const x = Math.round(p[0] * k), y = Math.round(p[1] * k); if (x < 0 || y < 0 || x >= petit.width || y >= petit.height) return; const i = (y * petit.width + x) * 4, c = [f(d[i]), f(d[i + 1]), f(d[i + 2])]; V.push([.2126 * c[0] + .7152 * c[1] + .0722 * c[2], ...c]); });
  if (!V.length) return [.25, .3, .24, .2]; V.sort((a, b) => a[0] - b[0]); const e = Math.floor(V.length * .2), G = V.slice(e, V.length - e || undefined); return [0, 1, 2, 3].map(i => G.reduce((s, v) => s + v[i], 0) / G.length);
}
const FINIS = { baume:[.46, .7], huile:[.5, 1], gloss:[.66, 1], satin:[.86, .4], mat:[.94, 0] };
let dernier = null, lumY = .25, lumL = .2, peau = [.3, .24, .2];
function dessiner(lm) {
  const W = image.width, H = image.height; if (vue.width !== W || vue.height !== H) { vue.width = W; vue.height = H; }
  let M = null;
  if (lm) {
    const pt = i => [lm[i * 2], lm[i * 2 + 1]]; M = masques(pt, W, H);
    petit.width = 200; petit.height = Math.round(200 * H / W); cp.drawImage(image, 0, 0, petit.width, petit.height);
    const [ly] = mesure(M.yeux.flatMap(y => [2, 3, 4, 5, 6].map(i => mix(y.U[i], y.C[i], .7))), W), [ll] = mesure([0, 17, 37, 267, 84, 314].map((o, j) => mix(pt(o), pt([13, 14, 82, 312, 87, 317][j]), .5)), W);
    const [, ...pc] = mesure([50, 280, 117, 346, 205, 425, 101, 330, 9, 151, 195].map(pt), W); peau = peau.map((v, i) => v + (pc[i] - v) * (dernier ? .2 : 1));
    lumY += (ly - lumY) * (dernier ? .2 : 1); lumL += (ll - lumL) * (dernier ? .2 : 1);
  }
  dernier = lm;
  envoyer(0, P.img, image);
  if (M) {
    envoyer(1, P.B, mB); envoyer(2, P.C, mC); envoyer(3, P.A, mA);
    gl.useProgram(P.flou.p); gl.uniform1i(P.flou.u.t, 3); const w = M.yeux[0].w * mA.width / W, pas = Math.max(.5, w * .0165);
    envoyer(3, P.E, mE); envoyer(3, P.D, mD); const pj = Math.max(.5, M.fw * mA.width / W * .0098);
    const pd = Math.max(.6, M.fw * mA.width / W * .0125); [[P.f1, [pas / mA.width, 0], P.A], [P.f2, [0, pas / mA.height], P.f1], [P.g1, [pd / mA.width, 0], P.D], [P.g2, [0, pd / mA.height], P.g1], [P.h1, [pj / mA.width, 0], P.E], [P.h2, [0, pj / mA.height], P.h1]].forEach(([dst, d, src]) => {
      gl.activeTexture(gl.TEXTURE4); gl.bindTexture(gl.TEXTURE_2D, dst); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, mA.width, mA.height, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
      gl.bindFramebuffer(gl.FRAMEBUFFER, P.fb); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, dst, 0); gl.viewport(0, 0, mA.width, mA.height);
      gl.activeTexture(gl.TEXTURE3); gl.bindTexture(gl.TEXTURE_2D, src); gl.uniform2f(P.flou.u.d, ...d); gl.drawArrays(gl.TRIANGLES, 0, 3); });
    gl.activeTexture(gl.TEXTURE3); gl.bindTexture(gl.TEXTURE_2D, P.f2); gl.activeTexture(gl.TEXTURE4); gl.bindTexture(gl.TEXTURE_2D, P.g2); gl.activeTexture(gl.TEXTURE5); gl.bindTexture(gl.TEXTURE_2D, P.h2);
  }
  gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, W, H); const { p, u } = P.fin; gl.useProgram(p);
  gl.uniform1i(u.img, 0); gl.uniform1i(u.B, 1); gl.uniform1i(u.C, 2); gl.uniform1i(u.A, 3); gl.uniform1i(u.D, 4); gl.uniform1i(u.E, 5);
  gl.uniform1f(u.actif, M && !etat.avant ? 1 : 0);
  { const f = etat.filtre, on = f.actif, l = on ? LUMIERES[f.lumiere] : LUMIERES.naturelle; gl.uniform3f(u.ambiance, ...l.rvb); gl.uniform1f(u.douceur, l.douceur); gl.uniform3f(u.soin, ...(M && on ? [f.lisse, f.repos, f.eclat] : [0, 0, 0])); }
  if (M) {
    gl.uniform2f(u.px, W, H); gl.uniform1f(u.fw, M.fw); gl.uniform1f(u.forceG, etat.intensite); gl.uniform1f(u.lumiere, lumY); gl.uniform1f(u.lumLevres, lumL); gl.uniform1f(u.wl, M.wl); gl.uniform2f(u.prepa, 0, 0); gl.uniform3f(u.peau, ...peau);
    const pail = [0, 0, 0, 0];
    [['lid', 'eLid'], ['creux', 'eCreux'], ['coin', 'eCoin']].forEach(([z, e], i) => { const t = FARDS_PORTABLES[etat.zones[z]]; gl.uniform4f(u[z], ...lin(t ? t.hex : '#000000'), t ? etat.force[z] : 0); gl.uniform3f(u[e], ...lin((t && t.eclat) || '#ffffff')); pail[i] = t && t.paillete ? 1 : 0; });
    const li = etat.liner && teinte(etat.liner), le = etat.levres && teinte(etat.levres), co = etat.contour && teinte(etat.contour); pail[3] = li && li.paillete ? 1 : 0;
    gl.uniform4f(u.pail, ...pail); gl.uniform4f(u.liner, ...lin(li ? li.hex : '#000000'), li ? .86 : 0);
    const f = etat.levres ? FINIS[produit(etat.levres.id).fini] : [0, 0]; gl.uniform4f(u.levres, ...lin(le ? le.hex : '#000000'), le ? f[0] : 0); gl.uniform1f(u.gloss, f[1]); gl.uniform4f(u.contour, ...lin(co ? co.hex : '#000000'), co ? .6 : 0);
    const bz = etat.bronzer && teinte(etat.bronzer), en = etat.enlumineur && teinte(etat.enlumineur); gl.uniform4f(u.bronze, ...lin(bz ? bz.hex : '#ffffff'), bz ? .82 * etat.intTeint : 0); gl.uniform4f(u.eclat, ...lin(en ? en.hex : '#000000'), en ? Math.min(1.2, etat.intTeint) : 0);
    const bh = etat.blush && teinte(etat.blush); gl.uniform4f(u.blush, ...lin(bh ? bh.hex : '#ffffff'), bh ? Math.min(1, .5 * etat.intTeint) : 0);
    gl.uniform4fv(u.oeil, M.yeux.flatMap(y => [...y.c, ...y.ax]));
  }
  gl.drawArrays(gl.TRIANGLES, 0, 3);
}

/* ---------- Caméra, photo et détection ---------- */
const telephone = matchMedia('(max-width:900px)'), nommer = (id, long, court) => { const b = $(id); b.setAttribute('aria-label', long); b.querySelector('.long').textContent = long; b.querySelector('.court').textContent = court; };
let fm = null, flux = null, video = null, tourne = false, attente = null;
async function moteur() {
  if (fm) return fm;
  if (!gl) throw new Error('webgl'); if (!P) initGL();
  dire(T.preparing);
  fm = new window.FaceMesh({ locateFile:f => DONNEES.engine + f });
  fm.setOptions({ maxNumFaces:1, refineLandmarks:true, minDetectionConfidence:.5, minTrackingConfidence:.5 });
  fm.onResults(r => { if (attente) { const f = attente; attente = null; f(r.multiFaceLandmarks && r.multiFaceLandmarks[0]); } });
  await fm.initialize(); return fm;
}
async function analyser() {
  const res = new Promise(ok => { attente = ok; }); await fm.send({ image }); const l = await Promise.race([res, new Promise(ok => setTimeout(ok, 50))]); attente = null;
  if (!l) return null; const a = new Float32Array(l.length * 2); l.forEach((p, i) => { a[i * 2] = p.x * image.width; a[i * 2 + 1] = p.y * image.height; }); return a;
}
function dire(t) { $('etat').textContent = t || ''; $('etat').hidden = !t; }
function erreur(t) { $('msg').textContent = t; dire(''); $('accueil').hidden = false; $('vue').hidden = $('outils').hidden = true; }
// Demander une image couchée à un téléphone tenu droit la fait recadrer en carré : le menton disparaît
const debout = matchMedia('(orientation:portrait) and (max-width:820px)'), format = () => { const [w, h] = debout.matches ? [720, 1280] : [1280, 720]; return { width:{ ideal:w }, height:{ ideal:h }, resizeMode:{ ideal:'none' } }; };
/* Téléphone tourné caméra allumée : si l'image n'a pas suivi d'elle-même, on redemande le bon format sans couper la caméra. */
debout.addEventListener('change', () => setTimeout(() => {
  if (flux && video && (video.videoHeight > video.videoWidth) !== debout.matches) flux.getVideoTracks()[0].applyConstraints({ facingMode:'user', ...format() }).catch(e => console.warn(e));
}, 500));
async function camera() {
  $('msg').textContent = ''; $('bCam').disabled = true;
  try {
    if (!navigator.mediaDevices) throw Object.assign(new Error(), { name:'SansCamera' });
    flux = await navigator.mediaDevices.getUserMedia({ video:{ facingMode:'user', ...format() }, audio:false });
    $('accueil').hidden = true; await moteur();
    video = document.createElement('video'); video.playsInline = video.muted = true; video.srcObject = flux; await video.play();
    tourne = true; reset(); $('vue').hidden = $('outils').hidden = false; nommer('bStop', T.stopCamera, T.stopCameraShort); $('app').classList.add('direct'); boucle();
  } catch (e) {
    couper(false);
    erreur({ NotAllowedError:T.errorDenied, NotFoundError:T.errorNoCamera, NotReadableError:T.errorBusy, SansCamera:T.errorHttps }[e.name] || T.errorStart); console.warn(e);
  } finally { $('bCam').disabled = false; }
}
/* Sur téléphone, l'image remplit l'écran et suit le visage : il reste entier même si l'appareil est tenu un peu bas. */
const cadre = { x:.5, y:.5, t:0, taille:'', net:0 };   // net : jusqu'à cet instant, on se place d'un coup (téléphone tourné, panneau déplié)
function cadrer(l) {
  if (!telephone.matches || !l) return; const k = Math.max(vue.clientWidth / vue.width, vue.clientHeight / vue.height);
  // du front (10) au menton (152) ; part de l'image à cacher de chaque côté pour amener ce milieu au centre
  const place = (c, boite, taille) => { const reste = boite - taille * k; return reste > -1 ? .5 : Math.min(1, Math.max(0, (boite / 2 - c * k) / reste)); };
  const t = performance.now(), taille = [vue.clientWidth, vue.clientHeight, vue.width, vue.height].join(); if (taille !== cadre.taille) { cadre.taille = taille; cadre.net = t + 700; }
  // en temps et non en images : un téléphone lent se recadre aussi vite qu'un rapide
  const a = t < cadre.net ? 1 : 1 - Math.exp((cadre.t - t) / 300); cadre.t = t;
  cadre.x += (place((l[20] + l[304]) / 2, vue.clientWidth, vue.width) - cadre.x) * a; cadre.y += (place((l[21] + l[305]) / 2, vue.clientHeight, vue.height) - cadre.y) * a;
  vue.style.objectPosition = `${(cadre.x * 100).toFixed(1)}% ${(cadre.y * 100).toFixed(1)}%`;
}
let sans = 0;
async function boucle() {
  if (!tourne) return;
  if (video.readyState >= 2 && !document.hidden) {
    const W = video.videoWidth, H = video.videoHeight; if (image.width !== W || image.height !== H) { image.width = W; image.height = H; reset(); }   // image tournée : on ne lisse pas avec l'ancienne
    cx.setTransform(-1, 0, 0, 1, W, 0); cx.drawImage(video, 0, 0); cx.setTransform(1, 0, 0, 1, 0, 0);
    try { let l = await analyser(); if (!tourne) return; if (l) { sans = 0; l = lisser(l, performance.now(), Math.hypot(l[66] - l[526], l[67] - l[527])); } else sans++; dessiner(l); cadrer(l); dire(sans > 12 ? T.faceCamera : ''); }
    catch (e) { console.error(e); couper(false); erreur(T.errorStopped); return; }
  }
  if (video.requestVideoFrameCallback && !document.hidden) video.requestVideoFrameCallback(() => boucle()); else setTimeout(boucle, 60);
}
function couper(accueil = true) {
  tourne = false; $('app').classList.remove('direct'); if (flux) flux.getTracks().forEach(t => t.stop()); flux = null; video = null; dire('');
  if (accueil) { $('filtres').hidden = true; $('accueil').hidden = false; $('vue').hidden = $('outils').hidden = true; }
}
async function photo(f) {
  if (!f) return; couper(false); $('msg').textContent = '';
  try {
    const b = await createImageBitmap(f, { imageOrientation:'from-image' }), k = Math.min(1, 1400 / Math.max(b.width, b.height));
    image.width = Math.round(b.width * k); image.height = Math.round(b.height * k); cx.drawImage(b, 0, 0, image.width, image.height);
    $('accueil').hidden = true; await moteur(); let l = null; for (let i = 0; i < 4 && !l; i++) l = await analyser(); for (let i = 0; i < 2 && l; i++) l = await analyser() || l;
    if (!l) { erreur(T.errorNoFace); return; }
    dernier = null; dessiner(l); dire(''); $('vue').hidden = $('outils').hidden = false; nommer('bStop', T.changeImage, T.changeImageShort);
  } catch (e) { console.warn(e); erreur(T.errorImage); }
}
const rafraichir = () => { if (!tourne && dernier) dessiner(dernier); };

/* ---------- Filtre de confort : commandes ---------- */
function majFiltre(garde = true) {
  const f = etat.filtre; if (garde) garderFiltre(f);
  nommer('bFiltre', f.actif ? T.filterOn : T.filter, T.filter); $('bFiltre').classList.toggle('plein', f.actif); $('douxDepart').checked = f.actif;
  const ouvert = !$('filtres').hidden, foc = document.activeElement && $('filtres').contains(document.activeElement) ? document.activeElement.dataset.f : null; if (ouvert) { $('filtres').innerHTML = vueFiltres(f); if (foc) { const e = $('filtres').querySelector(`[data-f="${foc}"]`); if (e) e.focus(); } }
  rafraichir();
}
const ouvrirFiltres = v => { $('filtres').hidden = !v; $('bFiltre').setAttribute('aria-expanded', v); majFiltre(false); };
$('bFiltre').addEventListener('click', () => ouvrirFiltres($('filtres').hidden));
$('douxDepart').addEventListener('change', e => { Object.assign(etat.filtre, e.target.checked ? { ...CONFORT.naturel.v, prereglage:'naturel', actif:true } : { actif:false }); majFiltre(); });
$('filtres').addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; const f = etat.filtre, d = b.dataset;
  if ('fermer' in d) { ouvrirFiltres(false); $('bFiltre').focus(); return; }
  if ('bascule' in d) f.actif = !f.actif; else if (d.pre) Object.assign(f, CONFORT[d.pre].v, { prereglage:d.pre, actif:true }); else if (d.lum) { f.lumiere = d.lum; f.actif = true; } else return; majFiltre(); });
$('filtres').addEventListener('input', e => { const k = e.target.dataset.cran; if (!k) return; etat.filtre[k] = +e.target.value; etat.filtre.prereglage = null; garderFiltre(etat.filtre); $('filtres').querySelectorAll('[data-pre]').forEach(b => b.setAttribute('aria-pressed', 'false')); rafraichir(); });

/* ---------- Interface ---------- */
const NOMS = { produit:T.tabProduct, levres:T.tabLips, yeux:T.tabEyes, teint:T.tabFace };
const pastille = (t, on, attr, cle) => `<button class="${t.paillete ? 'pail' : ''}${t.stock ? '' : ' epuise'}" style="--c:${t.hex}" aria-pressed="${on}" aria-label="${esc(t.stock ? t.nom : txt('shadeSoldOut', t.nom))}" title="${esc(t.stock ? t.nom : txt('shadeSoldOut', t.nom))}" ${attr} data-k="${cle}"></button>`;
/** Teintes d'un produit portées en ce moment. */
const portees = p => p.pose === 'fards' ? [...new Set(Object.values(etat.zones).filter(z => z !== null && z >= p.debut && z < p.debut + p.teintes.length))].map(z => FARDS_PORTABLES[z]) : etat[p.pose] && etat[p.pose].id === p.id ? [teinte(etat[p.pose])] : [];
/** Photo de la teinte portée si la boutique en a une, sinon celle du produit. */
const photoDe = (p, taille = 'image') => { const t = portees(p).find(t => t.image); return (t && t[taille]) || p[taille]; };
const nomsDe = p => portees(p).map(t => t.nom).join(', ');
function porter(p, i) { if (p.pose === 'fards') etat.zones.lid = p.debut + i; else etat[p.pose] = { id:p.id, t:i }; }
function retirer(p) { if (p.pose === 'fards') Object.keys(etat.zones).forEach(z => { const v = etat.zones[z]; if (v !== null && v >= p.debut && v < p.debut + p.teintes.length) etat.zones[z] = null; }); else if (etat[p.pose] && etat[p.pose].id === p.id) etat[p.pose] = null; }

function nuanciers(p) {
  if (p.pose !== 'fards') return `<div class="nuancier">${p.teintes.map((t, i) => pastille(t, !!etat[p.pose] && etat[p.pose].id === p.id && etat[p.pose].t === i, `data-pose="${p.pose}" data-id="${p.id}" data-t="${i}"`, `${p.id}-${i}`)).join('')}</div>`;
  return Object.entries(ZONES).filter(([z]) => z === 'lid' || p.teintes.length > 1).map(([z, n]) => `${p.teintes.length > 1 ? `<h3>${esc(n)}</h3>` : ''}<div class="nuancier">${p.teintes.map((t, i) => pastille(t, etat.zones[z] === p.debut + i, `data-zone="${z}" data-t="${p.debut + i}"`, `${p.id}-${z}-${i}`)).join('')}</div>`).join('');
}
/** La photo est toujours à côté du titre : on voit quel produit on essaie avant de l'ajouter. */
function carte(p) {
  const L = portees(p), nom = nomsDe(p), prix = (L[0] || p.teintes[0]).prix;
  return `<article class="produit${p === VEDETTE && etat.onglet === 'produit' ? ' grand' : ''}"><div class="tete"><button class="photo" data-zoom="${p.id}" data-k="photo-${p.id}" aria-label="${esc(txt('enlarge', p.nom))}"><img src="${esc(photoDe(p))}" alt=""></button>
    <div><h2>${esc(p.nom)}</h2><p class="sous">${esc(p.type)}${prix ? ` · ${esc(prix)}` : ''}</p><p class="teinte">${esc(nom || T.pickShade)}</p></div></div>${nuanciers(p)}</article>`;
}
const curseur = (cle, nom, max) => `<label class="reglage">${esc(nom)}<input type="range" data-regle="${cle}" data-k="${cle}" min=".2" max="${max}" step=".05" value="${etat[cle]}"></label>`;
function reglages(P) { return (P.some(p => p.pose === 'fards') ? curseur('intensite', T.eyeshadowLevel, 1) : '') + (P.some(p => p.onglet === 'teint') ? curseur('intTeint', T.faceLevel, 1.4) : ''); }
let charge = false, panne = false, vuOnglet = null, envoi = false;
function afficher() {
  const actif = document.activeElement && document.activeElement.dataset ? document.activeElement.dataset.k : null, C = $('contenu'), y = vuOnglet === etat.onglet ? C.scrollTop : 0; vuOnglet = etat.onglet;
  const dispo = Object.keys(NOMS).filter(o => o === 'produit' ? VEDETTE : CAT.some(p => p.onglet === o && (p !== VEDETTE || CAT.some(q => q.onglet === o && q !== VEDETTE))));
  if (charge && !dispo.includes(etat.onglet) && dispo.length) etat.onglet = dispo[0];
  $('onglets').hidden = dispo.length < 2; $('onglets').innerHTML = dispo.map(o => `<button data-onglet="${o}" data-k="o-${o}" aria-pressed="${o === etat.onglet}">${esc(NOMS[o])}</button>`).join('');
  const P = etat.onglet === 'produit' ? [VEDETTE] : CAT.filter(p => p.onglet === etat.onglet);
  C.innerHTML = P.map(carte).join('') + (P.length ? reglages(P) : `<p class="sous">${esc(!charge ? T.loading : panne ? T.errorProducts : T.noProducts)}</p>`); C.scrollTop = y;
  afficherPorte(); if (actif) { const b = document.querySelector(`[data-k="${CSS.escape(actif)}"]`); if (b) b.focus({ preventScroll:true }); }
  rafraichir();
}
/** Ce que le visage porte : photo, nom et teinte de chaque produit, puis le panier. */
const idsPorte = () => [...new Set(CAT.flatMap(portees).filter(t => t.achat).map(t => t.id))];
function afficherPorte() {
  const P = CAT.filter(p => portees(p).length), n = idsPorte().length, F = $('porte'); F.hidden = !P.length;
  F.innerHTML = `<div class="ptete"><h2>${esc(T.onYourFace)}</h2><button class="lien" data-vider data-k="vider">${esc(T.removeAll)}</button></div><ul>${P.map(p => { const L = portees(p), achat = L.some(t => t.achat);
    return `<li><img src="${esc(photoDe(p))}" alt=""><span><b>${esc(p.nom)}</b><small>${esc(nomsDe(p))}${achat ? '' : L.some(t => t.stock) ? ` · <a href="${esc(p.url)}" target="_top">${esc(T.chooseOnPage)}</a>` : ` · ${esc(T.soldOut)}`}</small></span><button class="oter" data-oter="${p.id}" data-k="oter-${p.id}" aria-label="${esc(txt('remove', p.nom))}">×</button></li>`; }).join('')}</ul>
    ${embarque ? `<button class="plein panier" data-panier data-k="panier" ${n && !envoi ? '' : 'disabled'}>${esc(envoi ? T.adding : n > 1 ? txt('addAll', n) : T.addToCart)}</button>` : ''}`;
}
let minuterie; function annoncer(t) { const R = $('retour'); R.textContent = t; R.hidden = false; clearTimeout(minuterie); minuterie = setTimeout(() => { R.hidden = true; }, 4500); }

document.addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b) return; const d = b.dataset;
  if (d.onglet) etat.onglet = d.onglet;
  else if (d.zone) etat.zones[d.zone] = etat.zones[d.zone] === +d.t ? null : +d.t;
  else if (d.pose) { const s = etat[d.pose]; etat[d.pose] = s && s.id === +d.id && s.t === +d.t ? null : { id:+d.id, t:+d.t }; }
  else if (d.oter) retirer(produit(+d.oter));
  else if ('vider' in d) CAT.forEach(retirer);
  else if (d.zoom) { const p = produit(+d.zoom), Z = $('zoom'), n = nomsDe(p); Z.querySelector('img').src = photoDe(p, 'grande'); Z.querySelector('p').textContent = p.nom + (n ? ` · ${n}` : ''); Z.showModal(); return; }
  else if ('dezoom' in d) { $('zoom').close(); return; }
  else if ('panier' in d) { envoi = true; versBoutique('panier', { ids:idsPorte() }); afficherPorte(); return; }
  else return;
  afficher();
});
$('zoom').addEventListener('click', e => { if (e.target === $('zoom')) $('zoom').close(); });
document.addEventListener('input', e => { const r = e.target.dataset.regle; if (r) { etat[r] = +e.target.value; rafraichir(); } });
addEventListener('message', e => { if (e.origin !== location.origin || e.source !== parent || !e.data || e.data.saitoTryOn !== 'ajoute') return; envoi = false; const { faits, demandes } = e.data; afficherPorte();
  annoncer(!faits.length ? T.addFailed : faits.length < demandes.length ? txt('addPartial', faits.length, demandes.length) : faits.length > 1 ? T.addedMany : T.addedOne); });
const avant = v => { etat.avant = v; $('bAvant').classList.toggle('plein', v); rafraichir(); };
$('bAvant').addEventListener('pointerdown', () => avant(true)); ['pointerup', 'pointercancel', 'pointerleave', 'blur'].forEach(n => $('bAvant').addEventListener(n, () => etat.avant && avant(false)));
$('bAvant').addEventListener('keydown', e => { if (e.code === 'Space' && !e.repeat) avant(true); }); $('bAvant').addEventListener('keyup', () => avant(false));
$('bCam').addEventListener('click', camera); $('bPhoto').addEventListener('click', () => $('fichier').click()); $('fichier').addEventListener('change', e => { photo(e.target.files[0]); e.target.value = ''; });
$('bStop').addEventListener('click', () => couper());
$('bShot').addEventListener('click', () => vue.toBlob(b => { const a = document.createElement('a'); a.href = URL.createObjectURL(b); a.download = `${T.fileName}.jpg`; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000); }, 'image/jpeg', .92));
const quitter = () => { couper(); versBoutique('fermer'); };
$('fermer').hidden = !embarque; $('fermer').addEventListener('click', quitter);
addEventListener('keydown', e => { if (e.key !== 'Escape' || $('zoom').open) return; if (!$('filtres').hidden) { ouvrirFiltres(false); $('bFiltre').focus(); } else if (embarque) quitter(); });
addEventListener('pagehide', () => couper(false));

if (VEDETTE) porter(VEDETTE, Math.max(0, VEDETTE.teintes.findIndex(t => t.id === +params.get('shade'))));
majFiltre(false); afficher(); versBoutique('pret');
fetch(DONNEES.catalog).then(r => { if (!r.ok) throw new Error(r.status); return r.json(); }).then(L => L.forEach(connaitre)).catch(e => { panne = true; console.warn(e); }).finally(() => { charge = true; afficher(); });

/* Libellé du bouton de la caméra avant son premier allumage. */
nommer('bStop', T.stopCamera, T.stopCameraShort);
})();
