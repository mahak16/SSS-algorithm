'use strict';

const fs = require('fs');

function parseValue(str, baseStr) {
  const base = Number(baseStr);
  if (!Number.isInteger(base) || base < 2 || base > 36) throw new Error('bad base');
  let v = 0n;
  for (const ch of String(str).trim()) {
    const digit = parseInt(ch, base);
    if (Number.isNaN(digit) || digit >= base) throw new Error(`bad digit '${ch}' for base ${base}`);
    v = v * BigInt(base) + BigInt(digit);
  }
  return v;
}

function mod(a, p) { const r = a % p; return r >= 0n ? r : r + p; }

function extendedGcd(a, b) {
  a = a < 0n ? -a : a; b = b < 0n ? -b : b;
  let x0 = 1n, y0 = 0n, x1 = 0n, y1 = 1n;
  while (b !== 0n) {
    const q = a / b;
    const r = a % b;
    a = b; b = r;
    const nx = x0 - q * x1; x0 = x1; x1 = nx;
    const ny = y0 - q * y1; y0 = y1; y1 = ny;
  }
  return [a, x0, y0];
}

function modInv(a, p) { a = mod(a, p); const [g, x] = extendedGcd(a, p); if (g !== 1n) throw new Error('no inverse'); return mod(x, p); }

function lagrangeEvalAt(xTarget, points, p) {
  let res = 0n;
  const k = points.length;
  for (let i = 0; i < k; i++) {
    const [xi, yi] = points[i];
    let num = 1n, den = 1n;
    for (let j = 0; j < k; j++) {
      if (i === j) continue;
      const [xj] = points[j];
      num = mod(num * (xTarget - xj), p);
      den = mod(den * (xi - xj), p);
    }
    const li = mod(num * modInv(den, p), p);
    res = mod(res + yi * li, p);
  }
  return res;
}

function* combinations(n, k) {
  if (k > n) return;
  const a = Array.from({ length: k }, (_, i) => i);
  yield a.slice();
  while (true) {
    let i = k - 1;
    while (i >= 0 && a[i] === i + n - k) i--;
    if (i < 0) return;
    a[i]++;
    for (let j = i + 1; j < k; j++) a[j] = a[j - 1] + 1;
    yield a.slice();
  }
}

function bestSupport(shares, k, p) {
  const n = shares.length;
  let best = -1, bestMask = null;
  for (const comb of combinations(n, k)) {
    const subset = comb.map(i => shares[i]);
    const mask = new Array(n).fill(false);
    for (let idx = 0; idx < n; idx++) {
      const [xj, yj] = shares[idx];
      const yPred = lagrangeEvalAt(xj, subset, p);
      mask[idx] = (mod(yPred, p) === mod(yj, p));
    }
    const support = mask.reduce((s, v) => s + (v ? 1 : 0), 0);
    if (support > best) { best = support; bestMask = mask; }
  }
  return { best, bestMask };
}

const DEFAULT_PRIME = (1n << 127n) - 1n;

function loadInput(path) {
  const raw = path ? fs.readFileSync(path, 'utf8') : fs.readFileSync(0, 'utf8');
  const data = JSON.parse(raw);
  const n = Number(data.keys.n);
  const k = Number(data.keys.k);
  const p = DEFAULT_PRIME;

  const shares = [];
  for (const key of Object.keys(data)) {
    if (key === 'keys') continue;
    const x = BigInt(parseInt(key, 10));
    const { base, value } = data[key];
    const y = parseValue(value, base);
    shares.push([x, y]);
  }

  if (shares.length !== n) throw new Error('number of shares mismatch');
  return { n, k, p, shares };
}

function main() {
  try {
    const path = process.argv[2];
    const { n, k, p, shares } = loadInput(path);
    const { best, bestMask } = bestSupport(shares, k, p);

    const right = [], wrong = [];
    for (let i = 0; i < shares.length; i++) {
      if (bestMask[i]) right.push(shares[i]); else wrong.push(shares[i]);
    }

    console.log(`n = ${n}, k = ${k}`);
    console.log('Right shares:');
    right.forEach(([x, y]) => console.log(`  (x=${x}, y=${y})`));

    console.log('\nWrong shares:');
    if (wrong.length === 0) console.log('  (none)');
    else wrong.forEach(([x, y]) => console.log(`  (x=${x}, y=${y})`));

  } catch (err) {
    console.error('ERROR:', err.message || err);
    process.exit(1);
  }
}

if (require.main === module) main();
