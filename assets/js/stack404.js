// 404 page: keep "stacking" frames of pure noise until something shows up anyway.
// Each frame is the same faint signal plus fresh Gaussian noise; the running mean
// sharpens as sqrt(N), the same way a real stack does.
const cv = document.querySelector('.stack404 canvas');
const out = document.querySelector('.stack404 output');
if (cv && out) {
  const W = 240, H = 90, SIG = 0.2, MAXN = 1200;
  cv.width = W; cv.height = H;
  const ctx = cv.getContext('2d');

  // the "signal": blurred 404 plus a few faint stars
  const off = document.createElement('canvas');
  off.width = W; off.height = H;
  const o = off.getContext('2d');
  o.fillStyle = '#000'; o.fillRect(0, 0, W, H);
  o.filter = 'blur(1.4px)';
  o.fillStyle = '#fff';
  o.font = 'bold 64px Georgia, serif';
  o.textAlign = 'center'; o.textBaseline = 'middle';
  o.fillText('404', W / 2, H / 2 + 3);
  const sig = new Float32Array(W * H);
  const px = o.getImageData(0, 0, W, H).data;
  for (let i = 0; i < W * H; i++) sig[i] = SIG * px[i * 4] / 255;
  let seed = 7;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  for (let k = 0; k < 14; k++) {
    const x = Math.floor(rnd() * W), y = Math.floor(rnd() * H), a = 0.4 + rnd() * 1.6;
    for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) {
      const xx = x + dx, yy = y + dy;
      if (xx >= 0 && yy >= 0 && xx < W && yy < H) sig[yy * W + xx] += a * Math.exp(-(dx * dx + dy * dy) / 1.2);
    }
  }

  const sum = new Float32Array(W * H);
  const img = ctx.createImageData(W, H);
  let n = 0;
  const gauss = () => { // Box-Muller
    let u = 0; while (u === 0) u = Math.random();
    return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * Math.random());
  };
  const addFrame = () => { n++; for (let i = 0; i < sum.length; i++) sum[i] += sig[i] + gauss(); };
  const draw = () => {
    // display stretch: mean noise spread is 1/sqrt(n); black point a bit below the sky, like a real stretch
    const s = 1 / Math.sqrt(n), lo = -1.2 * s, hi = SIG + 4 * s, d = img.data;
    for (let i = 0; i < sum.length; i++) {
      let v = (sum[i] / n - lo) / (hi - lo);
      v = v < 0 ? 0 : v > 1 ? 1 : Math.sqrt(v);
      d[i * 4] = 200 * v + 8; d[i * 4 + 1] = 212 * v + 10; d[i * 4 + 2] = 235 * v + 16; d[i * 4 + 3] = 255;
    }
    ctx.putImageData(img, 0, 0);
    out.textContent = `frames stacked: ${n} · signal-to-noise: ${(SIG * Math.sqrt(n)).toFixed(1)}${n >= MAXN ? ' · ok, maybe not just noise' : ''}`;
  };

  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (still) { while (n < MAXN) addFrame(); draw(); }
  else {
    let last = 0;
    const step = t => {
      if (t - last > 50) { // starts at ~20 frames a second and speeds up, unlike a real camera
        for (let k = 0, m = 1 + (n >> 5); k < m && n < MAXN; k++) addFrame();
        draw(); last = t;
      }
      if (n < MAXN) requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  }
}
