// Profil kartlarını (SVG) ve README.md'yi üretir. Bağımlılık yok: node scripts/build.mjs
// GITHUB_TOKEN ya da GH_TOKEN varsa güncel sayılar GitHub'dan alınır; yoksa profile/data.json kullanılır.
import { readFileSync, writeFileSync, existsSync, mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';

const KOK = join(dirname(fileURLToPath(import.meta.url)), '..');
const cfg = JSON.parse(readFileSync(join(KOK, 'profile/config.json'), 'utf8'));
const VERI = join(KOK, 'profile/data.json');
const W = 840;

// ---------- veri ----------
async function veriAl() {
  const eski = existsSync(VERI) ? JSON.parse(readFileSync(VERI, 'utf8')) : null;
  const tok = process.env.GITHUB_TOKEN || process.env.GH_TOKEN;
  if (!tok) { if (!eski) throw new Error('profile/data.json yok ve anahtar verilmedi'); return eski; }
  const q = `query($l:String!){user(login:$l){createdAt
    repositories(ownerAffiliations:OWNER,first:100,isFork:false){totalCount nodes{stargazerCount
      languages(first:12,orderBy:{field:SIZE,direction:DESC}){edges{size node{name color}}}}}
    pullRequests{totalCount} issues{totalCount}
    contributionsCollection{totalCommitContributions restrictedContributionsCount
      contributionCalendar{totalContributions weeks{contributionDays{date contributionCount contributionLevel}}}}}}`;
  const r = await fetch('https://api.github.com/graphql', {
    method: 'POST', headers: { Authorization: `Bearer ${tok}`, 'Content-Type': 'application/json', 'User-Agent': 'profil-kartlari' },
    body: JSON.stringify({ query: q, variables: { l: cfg.login } }),
  });
  const j = await r.json();
  if (!r.ok || j.errors || !j.data?.user) { console.warn('GitHub verisi alınamadı, eski veri kullanılıyor:', j.errors?.[0]?.message || r.status); if (eski) return eski; throw new Error('veri yok'); }
  const u = j.data.user, c = u.contributionsCollection;
  const dil = {};
  for (const n of u.repositories.nodes) for (const e of n.languages.edges) {
    dil[e.node.name] ??= { size: 0, color: e.node.color || '#8b949e' }; dil[e.node.name].size += e.size;
  }
  const yeni = {
    guncel: new Date().toISOString().slice(0, 10),
    commits: c.totalCommitContributions + c.restrictedContributionsCount,
    prs: u.pullRequests.totalCount, issues: u.issues.totalCount,
    stars: u.repositories.nodes.reduce((a, n) => a + n.stargazerCount, 0),
    repos: u.repositories.totalCount,
    toplamKatki: c.contributionCalendar.totalContributions,
    gunler: c.contributionCalendar.weeks.flatMap(w => w.contributionDays.map(d => ({ t: d.date, n: d.contributionCount, s: ['NONE', 'FIRST_QUARTILE', 'SECOND_QUARTILE', 'THIRD_QUARTILE', 'FOURTH_QUARTILE'].indexOf(d.contributionLevel) }))),
    diller: Object.keys(dil).length ? dil : (eski?.diller || {}),
  };
  // Gizli depolar herkese açık anahtarla görünmez: sayılar düşerse eskisi korunur
  if (eski) for (const k of ['repos', 'stars', 'prs', 'issues']) if (yeni[k] < (eski[k] || 0)) yeni[k] = eski[k];
  if (eski && !Object.keys(dil).length) yeni.diller = eski.diller;
  return yeni;
}

// ---------- ortak ----------
const TEMA = {
  dark: { bg: '#0d1117', kart: '#0d1117', cizgi: '#30363d', yazi: '#e6edf3', soluk: '#8b949e', sv: ['#161b22', '#0e4429', '#006d32', '#26a641', '#39d353'], vurgu: '#39d353' },
  light: { bg: '#ffffff', kart: '#ffffff', cizgi: '#d0d7de', yazi: '#1f2328', soluk: '#59636e', sv: ['#ebedf0', '#9be9a8', '#40c463', '#30a14e', '#216e39'], vurgu: '#1a7f37' },
};
const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const MONO = `ui-monospace,SFMono-Regular,'SF Mono',Menlo,Consolas,'Liberation Mono',monospace`;
const SANS = `-apple-system,BlinkMacSystemFont,'Segoe UI','Noto Sans',Helvetica,Arial,sans-serif`;
let tohum = 7; const rnd = () => ((tohum = (tohum * 16807) % 2147483647) / 2147483647);
const d = s => `animation-delay:${s.toFixed(2)}s`;

// Her öğe: belirir, bekler, silinir, yeniden kurulur (döngü L sn)
function svg(h, t, ic, L = 10) {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${h}" viewBox="0 0 ${W} ${h}" role="img">
<style>
.a{animation:pop ${L}s cubic-bezier(.2,.8,.2,1) infinite both;transform-box:fill-box;transform-origin:center}
.f{animation:fade ${L}s ease infinite both}
.y{animation:dus ${L}s cubic-bezier(.3,1.4,.5,1) infinite both;transform-box:fill-box}
.x{animation:cevir ${L}s ease infinite both;transform-box:fill-box;transform-origin:center}
.c{animation:ciz ${L}s ease infinite both}
@keyframes pop{0%{opacity:0;transform:scale(.3)}5%{opacity:1;transform:scale(1)}82%{opacity:1;transform:scale(1)}90%,100%{opacity:0;transform:scale(.3)}}
@keyframes fade{0%{opacity:0}5%{opacity:1}82%{opacity:1}90%,100%{opacity:0}}
@keyframes dus{0%{opacity:0;transform:translateY(-40px)}6%{opacity:1;transform:translateY(0)}82%{opacity:1;transform:translateY(0)}90%,100%{opacity:0;transform:translateY(0)}}
@keyframes cevir{0%{opacity:0;transform:scaleX(0)}6%{opacity:1;transform:scaleX(1)}82%{opacity:1;transform:scaleX(1)}90%,100%{opacity:0;transform:scaleX(0)}}
@keyframes ciz{0%{stroke-dashoffset:var(--u)}25%{stroke-dashoffset:0}82%{stroke-dashoffset:0;opacity:1}90%,100%{opacity:0;stroke-dashoffset:0}}
@media (prefers-reduced-motion:reduce){.a,.f,.y,.x,.c{animation:none}}
text{font-family:${SANS}}
.m{font-family:${MONO}}
</style>
<rect x=".5" y=".5" width="${W - 1}" height="${h - 1}" rx="12" fill="${t.kart}" stroke="${t.cizgi}"/>
${ic}</svg>`;
}
const baslik = (t, s, y = 34) => `<text x="28" y="${y}" class="m" font-size="13" fill="${t.soluk}">// ${esc(s)}</text>`;

// 5x7 piksel yazı
const F = {
  A: '01110100011000111111100011000110001', B: '11110100011000111110100011000111110', C: '01110100011000010000100001000101110',
  D: '11110100011000110001100011000111110', E: '11111100001000011110100001000011111', F: '11111100001000011110100001000010000',
  G: '01110100011000010111100011000101111', H: '10001100011000111111100011000110001', I: '01110001000010000100001000010001110',
  J: '00111000100001000010000101001001100', K: '10001100101010011000101001001010001', L: '10000100001000010000100001000011111',
  M: '10001110111010110101100011000110001', N: '10001100011100110101100111000110001', O: '01110100011000110001100011000101110',
  P: '11110100011000111110100001000010000', Q: '01110100011000110001101011001001101', R: '11110100011000111110101001001010001',
  S: '01111100001000001110000010000111110', T: '11111001000010000100001000010000100', U: '10001100011000110001100011000101110',
  V: '10001100011000110001100010101000100', W: '10001100011000110101101011010101010', X: '10001100010101000100010101000110001',
  Y: '10001100010101000100001000010000100', Z: '11111000010001000100010001000011111', ' ': '00000000000000000000000000000000000',
};
const harf = c => F[c] || F[c.normalize('NFD')[0]] || F[' '];

// ---------- kartlar ----------
function baslikKart(t) {
  tohum = 11; let ic = '';
  // Avatar: 40x40 kare, ortada baş harfler, kenara doğru solan yeşil
  const N = 40, c = 5, ax = 28, ay = 28, ini = cfg.initials.toUpperCase().slice(0, 2);
  const harfH = new Set(); const olcek = 3, gen = ini.length * 6 * olcek - olcek, bx = Math.floor((N - gen) / 2), by = Math.floor((N - 7 * olcek) / 2);
  [...ini].forEach((ch, k) => { const b = harf(ch); for (let i = 0; i < 35; i++) if (b[i] === '1') for (let p = 0; p < olcek; p++) for (let q = 0; q < olcek; q++) harfH.add(`${bx + (k * 6 + i % 5) * olcek + p},${by + Math.floor(i / 5) * olcek + q}`); });
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const r = Math.hypot(x - 19.5, y - 19.5); if (r > 20) continue;
    const s = harfH.has(`${x},${y}`) ? 4 : r > 18.5 ? 1 : Math.max(0, Math.min(2, Math.round(2.2 - r / 9 + (rnd() - .5) * .8)));
    ic += `<rect class="a" style="${d(r * 0.05 + rnd() * .15)}" x="${ax + x * c}" y="${ay + y * c}" width="${c - 1}" height="${c - 1}" rx="1" fill="${t.sv[s]}"/>`;
  }
  // İsim: katkı grafiği gibi 7 satır, önce rastgele kareler, sonra harfler yanar
  const ad = cfg.name.toUpperCase(), cols = ad.length * 6 - 1, cs = Math.min(13, Math.floor(520 / cols)), nx = 270, ny = 52;
  for (let x = -1; x <= cols; x++) for (let y = -1; y < 8; y++) {
    const k = Math.floor(x / 6), i = x % 6; const acik = x >= 0 && y >= 0 && y < 7 && i < 5 && k < ad.length && harf(ad[k])[y * 5 + i] === '1';
    const px = nx + x * cs, py = ny + y * cs;
    ic += `<rect class="a" style="${d(rnd() * 1.2)}" x="${px}" y="${py}" width="${cs - 2}" height="${cs - 2}" rx="2" fill="${t.sv[rnd() < .55 ? 0 : 1]}"/>`;
    if (acik) ic += `<rect class="a" style="${d(1.5 + x * 0.04 + y * 0.02)}" x="${px}" y="${py}" width="${cs - 2}" height="${cs - 2}" rx="2" fill="${t.sv[4]}"/>`;
  }
  const ty = ny + 9 * cs + 14;
  ic += `<text class="f" style="${d(2.4)}" x="${nx}" y="${ty}" font-size="20" font-weight="600" fill="${t.yazi}">${esc(cfg.tagline)}</text>`;
  ic += `<text class="f m" style="${d(2.7)}" x="${nx}" y="${ty + 26}" font-size="13" fill="${t.soluk}">@${esc(cfg.login)}</text>`;
  return svg(256, t, ic);
}

function hakkindaKart(t) {
  const L = cfg.about, satir = 34, y0 = 70, h = y0 + L.length * satir + 20;
  let ic = baslik(t, 'hakkımda — git log --graph');
  const uz = (L.length - 1) * satir;
  ic += `<line class="c" x1="46" y1="${y0 - 5}" x2="46" y2="${y0 - 5 + uz}" stroke="${t.sv[3]}" stroke-width="3" stroke-dasharray="${uz}" style="--u:${uz};${d(.2)}"/>`;
  L.forEach((s, i) => {
    const y = y0 + i * satir, hash = (0x1a2b3c7 * (i + 3) * 2654435761 >>> 0).toString(16).slice(0, 7), [tip, ...m] = s.split(':');
    const gec = .3 + i * .35;
    ic += `<circle class="a" style="${d(gec)}" cx="46" cy="${y - 5}" r="7" fill="${t.kart}" stroke="${t.sv[4]}" stroke-width="3"/>`;
    ic += `<g class="f" style="${d(gec + .1)}"><text x="70" y="${y}" class="m" font-size="14" fill="${t.vurgu}">${hash}</text>`;
    ic += `<text x="148" y="${y}" class="m" font-size="14" fill="${t.soluk}">${esc(m.length ? tip + ':' : '')}</text>`;
    ic += `<text x="${m.length ? 148 + (tip.length + 2) * 8.4 : 148}" y="${y}" font-size="15" fill="${t.yazi}">${esc(m.length ? m.join(':').trim() : s)}</text></g>`;
    if (i === 0) ic += `<text class="f m" style="${d(gec + .2)}" x="${W - 28}" y="${y}" text-anchor="end" font-size="12" fill="${t.sv[4]}">(HEAD -&gt; main)</text>`;
  });
  return svg(h, t, ic);
}

function yiginKart(t) {
  const S = cfg.stack, sut = 5, bw = 148, bh = 48, gx = 12, x0 = 28, y0 = 56;
  const sat = Math.ceil(S.length / sut), h = y0 + sat * (bh + gx) + 14;
  let ic = baslik(t, 'kullandığım araçlar');
  S.forEach((s, i) => {
    const x = x0 + (i % sut) * (bw + gx), y = y0 + Math.floor(i / sut) * (bh + gx);
    ic += `<g class="x" style="${d(.2 + i * .15)}"><rect x="${x}" y="${y}" width="${bw}" height="${bh}" rx="8" fill="${t.sv[0]}" stroke="${t.cizgi}"/>`;
    ic += `<rect x="${x + 10}" y="${y + 10}" width="28" height="28" rx="6" fill="${s.color}"/>`;
    ic += `<text x="${x + 24}" y="${y + 29}" text-anchor="middle" font-size="12" font-weight="700" fill="${parseInt(s.color.slice(1, 3), 16) * .3 + parseInt(s.color.slice(3, 5), 16) * .59 + parseInt(s.color.slice(5, 7), 16) * .11 > 140 ? '#0d1117' : '#ffffff'}" class="m">${esc(s.short)}</text>`;
    ic += `<text x="${x + 48}" y="${y + 29}" font-size="14" font-weight="600" fill="${t.yazi}">${esc(s.name)}</text></g>`;
  });
  return svg(h, t, ic);
}

function sayilarKart(t, v) {
  const K = [['Commit', v.commits], ['Pull request', v.prs], ['Issue', v.issues], ['Yıldız', v.stars], ['Depo', v.repos]];
  const enb = Math.max(1, ...K.map(k => k[1])), taban = 236, b = 16, g = 3, sw = 144;
  let ic = baslik(t, `bu yıl · ${v.guncel}`);
  K.forEach(([ad, n], i) => {
    const blok = n ? Math.max(1, Math.round(1 + 7 * Math.log(1 + n) / Math.log(1 + enb))) : 0;
    const cx = 28 + i * (sw + 12) + sw / 2;
    for (let k = 0; k < blok; k++) for (let j = 0; j < 3; j++)
      ic += `<rect class="y" style="${d(.2 + i * .15 + k * .09 + j * .02)}" x="${cx - 28 + j * (b + g)}" y="${taban - (k + 1) * (b + g)}" width="${b}" height="${b}" rx="3" fill="${t.sv[Math.min(4, 1 + Math.floor(k / 2.3))]}"/>`;
    ic += `<line x1="${cx - 50}" y1="${taban + 2}" x2="${cx + 50}" y2="${taban + 2}" stroke="${t.cizgi}"/>`;
    ic += `<text class="f" style="${d(.5 + i * .15 + blok * .09)}" x="${cx}" y="${taban + 32}" text-anchor="middle" font-size="24" font-weight="700" fill="${t.yazi}">${n.toLocaleString('tr-TR')}</text>`;
    ic += `<text x="${cx}" y="${taban + 54}" text-anchor="middle" font-size="13" fill="${t.soluk}">${ad}</text>`;
  });
  return svg(312, t, ic);
}

function dillerKart(t, v) {
  const D = Object.entries(v.diller).sort((a, b) => b[1].size - a[1].size), top = D.reduce((a, [, x]) => a + x.size, 0) || 1;
  let ana = D.slice(0, 6), dig = D.slice(6).reduce((a, [, x]) => a + x.size, 0);
  let pay = ana.map(([n, x]) => ({ n, c: x.color, p: x.size / top * 100 })).filter(x => x.p >= .5);
  if (dig / top >= .005) pay.push({ n: 'Diğer', c: t.soluk, p: dig / top * 100 });
  let kare = pay.map(x => ({ ...x, k: Math.floor(x.p) })); let kalan = 100 - kare.reduce((a, x) => a + x.k, 0);
  [...kare].sort((a, b) => (b.p % 1) - (a.p % 1)).forEach(x => { if (kalan > 0) { x.k++; kalan--; } });
  const hucre = []; kare.forEach(x => { for (let i = 0; i < x.k; i++) hucre.push(x.c); });
  let ic = baslik(t, 'diller — her kare %1');
  const c = 22, x0 = 28, y0 = 54;
  hucre.forEach((col, i) => { const x = i % 10, y = Math.floor(i / 10);
    ic += `<rect class="a" style="${d(.2 + i * .022)}" x="${x0 + x * c}" y="${y0 + y * c}" width="${c - 4}" height="${c - 4}" rx="4" fill="${col}"/>`; });
  kare.forEach((x, i) => { const y = y0 + 16 + i * 30, gec = .4 + i * .2;
    ic += `<g class="f" style="${d(gec)}"><rect x="290" y="${y - 13}" width="16" height="16" rx="4" fill="${x.c}"/>`;
    ic += `<text x="318" y="${y}" font-size="15" fill="${t.yazi}">${esc(x.n)}</text>`;
    ic += `<text x="520" y="${y}" class="m" font-size="14" fill="${t.soluk}">${x.p.toFixed(1)}%</text>`;
    ic += `<rect x="580" y="${y - 9}" width="${Math.max(2, x.p * 2.2)}" height="8" rx="4" fill="${x.c}" opacity=".85"/></g>`; });
  return svg(y0 + 10 * c + 26, t, ic);
}

function seriKart(t, v) {
  const G = v.gunler; let enUz = { u: 0, b: 0, s: -1 }, cur = 0, bas = 0;
  G.forEach((g, i) => { if (g.n > 0) { if (!cur) bas = i; cur++; if (cur > enUz.u) enUz = { u: cur, b: bas, s: i }; } else cur = 0; });
  let simdi = 0; for (let i = G.length - 1; i >= 0; i--) { if (G[i].n > 0) simdi++; else if (i === G.length - 1) continue; else break; }
  const c = 13, x0 = 28, y0 = 62, ilk = new Date(G[0]?.t || Date.now()).getUTCDay();
  let ic = baslik(t, 'son bir yıl');
  ic += `<text x="${W - 28}" y="34" text-anchor="end" font-size="13" fill="${t.soluk}">${v.toplamKatki.toLocaleString('tr-TR')} katkı</text>`;
  G.forEach((g, i) => { const k = i + ilk, x = Math.floor(k / 7), y = k % 7, seri = i >= enUz.b && i <= enUz.s && enUz.u > 0;
    ic += `<rect x="${x0 + x * c}" y="${y0 + y * c}" width="${c - 3}" height="${c - 3}" rx="2" fill="${t.sv[Math.max(0, g.s)]}"/>`;
    if (seri) ic += `<rect class="a" style="${d(.5 + (i - enUz.b) * Math.min(.12, 3 / enUz.u))}" x="${x0 + x * c - 1}" y="${y0 + y * c - 1}" width="${c - 1}" height="${c - 1}" rx="3" fill="none" stroke="${t.vurgu}" stroke-width="2"/>`; });
  const yy = y0 + 7 * c + 34;
  [['En uzun seri', `${enUz.u} gün`], ['Şu anki seri', `${simdi} gün`], ['Toplam katkı', v.toplamKatki.toLocaleString('tr-TR')]].forEach(([a, b], i) => {
    ic += `<text x="${28 + i * 270}" y="${yy}" font-size="13" fill="${t.soluk}">${a}</text><text class="f" style="${d(1 + i * .3)}" x="${28 + i * 270}" y="${yy + 28}" font-size="22" font-weight="700" fill="${t.yazi}">${b}</text>`; });
  return svg(yy + 46, t, ic);
}

function projelerKart(t) {
  const P = cfg.projects.slice(0, 4), bw = 384, bh = 104, g = 16;
  let ic = baslik(t, 'projeler');
  P.forEach((p, i) => { const x = 28 + (i % 2) * (bw + g), y = 54 + Math.floor(i / 2) * (bh + g), lc = (cfg.stack.find(s => s.name === p.lang) || {}).color || t.soluk;
    ic += `<g class="a" style="${d(.2 + i * .2)}"><rect x="${x}" y="${y}" width="${bw}" height="${bh}" rx="10" fill="${t.sv[0]}" stroke="${t.cizgi}"/>`;
    for (let k = 0; k < 4; k++) ic += `<rect x="${x + 18 + k * 9}" y="${y + 18}" width="7" height="7" rx="1.5" fill="${t.sv[k + 1]}"/>`;
    ic += `<text x="${x + 62}" y="${y + 27}" font-size="16" font-weight="700" fill="${t.yazi}">${esc(p.name)}</text>`;
    ic += `<text x="${x + 18}" y="${y + 56}" font-size="13.5" fill="${t.soluk}">${esc(p.desc)}</text>`;
    ic += `<circle cx="${x + 24}" cy="${y + 82}" r="6" fill="${lc}"/><text x="${x + 36}" y="${y + 87}" font-size="13" fill="${t.soluk}">${esc(p.lang)}${p.url ? '' : ' · özel depo'}</text></g>`; });
  return svg(54 + 2 * (bh + g) + 12, t, ic);
}

function baglantiKart(t, l, i) {
  const w = 200, h = 52;
  const ic = `<g class="a" style="${d(.2 + i * .15)}">${[0, 1, 2].map(k => `<rect x="${18 + k * 9}" y="${21}" width="7" height="${10}" rx="1.5" fill="${t.sv[k + 2]}"/>`).join('')}
<text x="${w / 2 + 14}" y="${h / 2 + 6}" text-anchor="middle" font-size="16" font-weight="600" fill="${t.yazi}">${esc(l.label)}</text></g>`;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" role="img"><style>.a{animation:pop 10s ease infinite both;transform-box:fill-box;transform-origin:center}@keyframes pop{0%{opacity:0}5%{opacity:1}90%{opacity:1}100%{opacity:1}}@media (prefers-reduced-motion:reduce){.a{animation:none}}text{font-family:${SANS}}</style><rect x=".5" y=".5" width="${w - 1}" height="${h - 1}" rx="10" fill="${t.sv[0]}" stroke="${t.cizgi}"/>${ic}</svg>`;
}

function sonKart(t) {
  let ic = `<text x="28" y="44" class="m" font-size="15" fill="${t.soluk}">$ <tspan fill="${t.yazi}">git push origin main</tspan></text>`;
  for (let i = 0; i < 40; i++) ic += `<rect class="a" style="${d(.6 + i * .06)}" x="${28 + i * 15}" y="62" width="12" height="12" rx="2" fill="${t.sv[1 + Math.floor(i / 10)]}"/>`;
  ic += `<text class="f m" style="${d(3.2)}" x="640" y="73" font-size="13" fill="${t.soluk}">100% (40/40)</text>`;
  ic += `<text class="f m" style="${d(3.6)}" x="28" y="108" font-size="15" fill="${t.vurgu}">Everything up-to-date</text>`;
  return svg(132, t, ic);
}

// ---------- yaz ----------
const v = await veriAl();
writeFileSync(VERI, JSON.stringify(v, null, 1) + '\n');
// Gizli depolardaki commitler (profile/yerel.json): takvime ve commit sayısına katılır
const YEREL = join(KOK, 'profile/yerel.json');
if (existsSync(YEREL)) {
  const y = JSON.parse(readFileSync(YEREL, 'utf8')).gunler || {};
  const dz = n => n === 0 ? 0 : n < 3 ? 1 : n < 10 ? 2 : n < 25 ? 3 : 4;
  let ek = 0;
  for (const g of v.gunler) if (y[g.t] && y[g.t] > g.n) { ek += y[g.t] - g.n; g.n = y[g.t]; g.s = Math.max(g.s, dz(g.n)); }
  v.toplamKatki += ek;
  v.commits = Math.max(v.commits, Object.entries(y).filter(([t]) => t >= (v.gunler[0]?.t || '')).reduce((a, [, n]) => a + n, 0));
}
mkdirSync(join(KOK, 'cards'), { recursive: true });
const KARTLAR = { baslik: baslikKart, hakkinda: hakkindaKart, yigin: yiginKart, sayilar: sayilarKart, diller: dillerKart, seri: seriKart, projeler: projelerKart, son: sonKart };
for (const [ad, f] of Object.entries(KARTLAR)) for (const m of ['dark', 'light']) writeFileSync(join(KOK, `cards/${ad}-${m}.svg`), f(TEMA[m], v));
cfg.links.forEach((l, i) => { for (const m of ['dark', 'light']) writeFileSync(join(KOK, `cards/link-${i}-${m}.svg`), baglantiKart(TEMA[m], l, i)); });

// Sürüm etiketi: kart değişince adres de değişir, GitHub'ın resim önbelleği eskisini göstermez
const sur = f => createHash('sha1').update(readFileSync(join(KOK, f))).digest('hex').slice(0, 8);
const resim = (ad, alt, w = W) => `<picture><source media="(prefers-color-scheme: light)" srcset="cards/${ad}-light.svg?v=${sur(`cards/${ad}-light.svg`)}"><img src="cards/${ad}-dark.svg?v=${sur(`cards/${ad}-dark.svg`)}" alt="${esc(alt)}" width="${w}"></picture>`;
const P = cfg.projects.filter(p => p.url);
const readme = `<!-- Bu dosya scripts/build.mjs ile üretilir. Değiştirmek için profile/config.json dosyasını düzenleyin. -->
<div align="center">

${resim('baslik', `${cfg.name} — ${cfg.tagline}`)}

${resim('hakkinda', 'Hakkımda: ' + cfg.about.join(' · '))}

${resim('yigin', 'Araçlar: ' + cfg.stack.map(s => s.name).join(', '))}

${resim('sayilar', `Commit ${v.commits}, PR ${v.prs}, issue ${v.issues}, yıldız ${v.stars}, depo ${v.repos}`)}

${resim('diller', 'Diller: ' + Object.keys(v.diller).join(', '))}

${resim('seri', `Son bir yılda ${v.toplamKatki} katkı`)}

${resim('projeler', 'Projeler: ' + cfg.projects.map(p => p.name).join(', '))}
${P.length ? '\n' + P.map(p => `[${esc(p.name)}](${p.url})`).join(' · ') + '\n' : ''}
${cfg.links.map((l, i) => `<a href="${esc(l.url)}">${resim(`link-${i}`, l.label, 200)}</a>`).join(' ')}

${resim('son', 'git push origin main — Everything up-to-date')}

</div>
`;
writeFileSync(join(KOK, 'README.md'), readme);
console.log(`hazır: ${Object.keys(KARTLAR).length * 2 + cfg.links.length * 2} kart, veri ${v.guncel}`);
