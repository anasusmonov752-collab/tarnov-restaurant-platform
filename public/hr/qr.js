// QR kod: faqat kirish havolasi uchun (5-L, bayt rejimi, 106 belgigacha). Tashqi kutubxonasiz: havola begona saytga ketmaydi.
const QR = matn => {
  const N = 37, DATA = 108, EC = 26, b = [...new TextEncoder().encode(matn)]; if (b.length > DATA - 2) return '';
  const bit = []; const qo = (v, n) => { for (let i = n - 1; i >= 0; i--) bit.push(v >> i & 1); }; qo(4, 4); qo(b.length, 8); b.forEach(x => qo(x, 8)); qo(0, Math.min(4, DATA * 8 - bit.length)); while (bit.length % 8) bit.push(0);
  const d = []; for (let i = 0; i < bit.length; i += 8) d.push(parseInt(bit.slice(i, i + 8).join(''), 2)); for (let i = 0; d.length < DATA; i++) d.push(i % 2 ? 0x11 : 0xEC);
  const E = [], G = []; for (let i = 0, x = 1; i < 255; i++) { E[i] = x; G[x] = i; x = x << 1 ^ (x & 128 ? 0x11d : 0); } const kop = (a, c) => a && c ? E[(G[a] + G[c]) % 255] : 0;
  let g = [1]; for (let i = 0; i < EC; i++) { const q = Array(g.length + 1).fill(0); g.forEach((v, j) => { q[j] ^= v; q[j + 1] ^= kop(v, E[i]); }); g = q; }
  const r = d.concat(Array(EC).fill(0)); for (let i = 0; i < DATA; i++) { const c = r[i]; if (c) g.forEach((v, j) => { r[i + j] ^= kop(v, c); }); }
  const hamma = d.concat(r.slice(DATA)).flatMap(x => [7, 6, 5, 4, 3, 2, 1, 0].map(i => x >> i & 1)).concat(Array(7).fill(0));
  const m = Array.from({ length: N }, () => Array(N).fill(0)), band = m.map(x => x.slice()), qoy = (y, x, v) => { if (y >= 0 && x >= 0 && y < N && x < N) { m[y][x] = v ? 1 : 0; band[y][x] = 1; } };
  for (const [Y, X] of [[0, 0], [0, N - 7], [N - 7, 0]]) for (let y = -1; y < 8; y++) for (let x = -1; x < 8; x++) { const k = Math.max(Math.abs(y - 3), Math.abs(x - 3)); qoy(Y + y, X + x, k !== 2 && k < 4); }
  for (let y = -2; y < 3; y++) for (let x = -2; x < 3; x++) qoy(30 + y, 30 + x, Math.max(Math.abs(y), Math.abs(x)) !== 1);
  for (let i = 8; i < N - 8; i++) { qoy(6, i, i % 2 === 0); qoy(i, 6, i % 2 === 0); }
  const NIQ = [(y, x) => (y + x) % 2, y => y % 2, (y, x) => x % 3, (y, x) => (y + x) % 3, (y, x) => ((y >> 1) + (x / 3 | 0)) % 2, (y, x) => y * x % 2 + y * x % 3, (y, x) => (y * x % 2 + y * x % 3) % 2, (y, x) => ((y + x) % 2 + y * x % 3) % 2];
  const format = k => { const f = 1 << 3 | k; let v = f << 10; for (let i = 14; i >= 10; i--) if (v >> i & 1) v ^= 0x537 << i - 10; v = (f << 10 | v) ^ 0x5412; for (let i = 0; i < 15; i++) { const c = v >> i & 1; i < 6 ? qoy(i, 8, c) : i < 8 ? qoy(i + 1, 8, c) : qoy(N - 15 + i, 8, c); i < 8 ? qoy(8, N - 1 - i, c) : i < 9 ? qoy(8, 7, c) : qoy(8, 14 - i, c); } qoy(N - 8, 8, 1); };
  format(0); const yol = []; for (let x = N - 1, up = 1; x > 0; x -= 2, up ^= 1) { if (x === 6) x--; for (let i = 0; i < N; i++) for (const c of [x, x - 1]) { const y = up ? N - 1 - i : i; if (!band[y][c]) yol.push([y, c]); } }
  const jarima = () => { let j = 0; for (const T of [m, m[0].map((_, i) => m.map(q => q[i]))]) for (const q of T) { let n = 1; for (let i = 1; i <= N; i++) { if (i < N && q[i] === q[i - 1]) n++; else { if (n > 4) j += n - 2; n = 1; } } const s = q.join(''); for (const p of ['10111010000', '00001011101']) for (let i = s.indexOf(p); i >= 0; i = s.indexOf(p, i + 1)) j += 40; } for (let y = 1; y < N; y++) for (let x = 1; x < N; x++) if (m[y][x] === m[y - 1][x] && m[y][x] === m[y][x - 1] && m[y][x] === m[y - 1][x - 1]) j += 3; return j + Math.floor(Math.abs(m.flat().reduce((a, c) => a + c, 0) / N / N * 100 - 50) / 5) * 10; };
  const chiz = k => { yol.forEach(([y, x], i) => { m[y][x] = hamma[i] ^ (NIQ[k](y, x) === 0 ? 1 : 0); }); format(k); }; let eng = 0, kam = 1e9; for (let k = 0; k < 8; k++) { chiz(k); const j = jarima(); if (j < kam) { kam = j; eng = k; } } chiz(eng);
  return `<svg viewBox="-3 -3 ${N + 6} ${N + 6}" shape-rendering="crispEdges" role="img" aria-label="Telegramda ochish uchun QR kod"><path fill="currentColor" d="${m.flatMap((q, y) => q.map((v, x) => v ? `M${x} ${y}h1v1h-1z` : '')).join('')}"/></svg>`;
};
