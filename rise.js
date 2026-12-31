// The rank ceremony, drawn on one canvas: two heartbeats of the moon, three claws tear the dark, the wolf rises out of the ground in its own light.
const ART = { howl: { src: 'art/howl.webp', x: 0.475, moon: [0.475, 0.15], fit: 1.9, core: 1 }, alpha: { src: 'art/alpha.webp', x: 0.5, moon: [0.5, 0.21], fit: 1.75, core: 0.22 } };
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), part = (t, a, b) => clamp((t - a) / (b - a)), out = x => 1 - (1 - x) ** 3;
const CUT = 1.25; // the second the claws land

export function rise(canvas, { art = 'howl', rgb = [195, 40, 31], from = 0 } = {}) {
  const c = canvas.getContext('2d'), A = ART[art], img = new Image(), still = matchMedia('(prefers-reduced-motion: reduce)').matches; img.src = A.src;
  const col = a => `rgba(${rgb},${a})`, hot = a => `rgba(${rgb.map(v => Math.round(v + (255 - v) * 0.75))},${a})`;
  let W, H, raf, t0, last = 0, sharp = 2, slow = 0; const bits = [];
  const size = () => { const d = Math.min(sharp, devicePixelRatio || 1); W = canvas.clientWidth; H = canvas.clientHeight; canvas.width = W * d; canvas.height = H * d; c.setTransform(d, 0, 0, d, 0, 0); };
  const spark = (x, y, v, a, life) => bits.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life, age: 0, r: 0.6 + Math.random() * 1.7, w: Math.random() * 6 });
  const glow = (x, y, r, a, f = col) => { if (a <= 0.004 || r <= 0) return; const g = c.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, f(a)); g.addColorStop(0.35, f(a * 0.4)); g.addColorStop(1, f(0)); c.fillStyle = g; c.fillRect(x - r, y - r, 2 * r, 2 * r); };

  function frame(t, dt) {
    const w = W * A.fit * (1.16 - 0.14 * out(part(t, CUT, CUT + 5))), h = w * (img.height / img.width || 0.62), top = H * 0.4 - h * 0.5, left = W / 2 - w * A.x, mx = left + w * A.moon[0], my = top + h * A.moon[1];
    const hit = t < CUT ? 0 : Math.exp(-(t - CUT) * 5), up = out(part(t, CUT + 0.1, CUT + 1.9)), calm = part(t, CUT + 0.4, CUT + 2.4), breath = 0.85 + 0.15 * Math.sin(t * 1.7);
    c.globalCompositeOperation = 'source-over'; c.fillStyle = '#000'; c.fillRect(0, 0, W, H);
    c.save(); if (hit > 0.02) c.translate((Math.random() - 0.5) * 22 * hit, (Math.random() - 0.5) * 22 * hit);

    if (up > 0 && img.complete && img.width) {
      const y = top + h * (1 - up);
      c.save(); c.beginPath(); c.rect(-40, y, W + 80, H); c.clip(); c.globalAlpha = 0.35 + 0.65 * calm; c.drawImage(img, left, top, w, h); c.globalAlpha = 1;
      c.globalCompositeOperation = 'soft-light'; c.fillStyle = col(0.75); c.fillRect(-40, top, W + 80, h);
      c.globalCompositeOperation = 'source-over'; for (const [a, b] of [[top - 2, top + h * 0.3], [top + h + 2, top + h * 0.72]]) { const g = c.createLinearGradient(0, a, 0, b); g.addColorStop(0, '#000'); g.addColorStop(1, 'rgba(0,0,0,0)'); c.fillStyle = g; c.fillRect(-40, Math.min(a, b), W + 80, Math.abs(b - a)); }
      c.restore(); // the light of this rank falls on everything
      c.globalCompositeOperation = 'lighter';
      if (up < 0.995) { const g = c.createLinearGradient(0, y - 46, 0, y + 90); g.addColorStop(0, col(0)); g.addColorStop(0.34, hot(0.85 * (1 - up * 0.6))); g.addColorStop(0.4, col(0.5)); g.addColorStop(1, col(0)); c.fillStyle = g; c.fillRect(-40, y - 46, W + 80, 136); }
    }
    c.globalCompositeOperation = 'lighter';
    const beat = [0.15, 0.6].reduce((s, b) => s + (t > b ? Math.exp(-(t - b) * 6) * Math.min(1, (t - b) * 14) : 0), 0) * (t < CUT ? 1 : 0);
    glow(mx, my, W * (0.5 + 0.25 * beat), 1.1 * beat); glow(mx, my, W * 0.16, 0.9 * beat, hot);
    if (calm > 0) { // rays from the moon
      for (let i = 0; i < 16; i++) {
        const a = i / 16 * Math.PI * 2 + t * 0.06 + Math.sin(i * 7) * 0.2, wide = 0.035 + 0.05 * Math.abs(Math.sin(i * 3.1)), r = H * (0.55 + 0.35 * Math.abs(Math.sin(i * 1.7))), k = calm * 0.17 * (0.6 + 0.4 * Math.sin(t * 0.9 + i * 2));
        const g = c.createRadialGradient(mx, my, W * 0.06, mx, my, r); g.addColorStop(0, hot(k * A.core)); g.addColorStop(0.12, hot(k)); g.addColorStop(0.4, col(k * 0.6)); g.addColorStop(1, col(0));
        c.fillStyle = g; c.beginPath(); c.moveTo(mx, my); c.lineTo(mx + Math.cos(a - wide) * r, my + Math.sin(a - wide) * r); c.lineTo(mx + Math.cos(a + wide) * r, my + Math.sin(a + wide) * r); c.fill();
      }
      glow(mx, my, W * 0.75, 0.5 * calm * breath); glow(mx, my, W * 0.2, 0.55 * A.core * calm * breath, hot);
    }
    if (t > CUT - 0.16 && t < CUT + 1.5) { // three claws
      const fade = 1 - part(t, CUT + 0.25, CUT + 1.4);
      for (let i = 0; i < 3; i++) {
        const go = out(part(t, CUT - 0.16 + i * 0.05, CUT + 0.12 + i * 0.05)); if (!go) continue;
        const x0 = W * (0.5 + i * 0.27), y0 = -H * 0.02, x1 = W * (-0.05 + i * 0.25), y1 = H * 0.86, bx = W * 0.09, px = u => (1 - u) ** 2 * x0 + 2 * u * (1 - u) * ((x0 + x1) / 2 + bx) + u * u * x1, py = u => y0 + (y1 - y0) * u;
        for (const [size, f, a] of [[30, col, 0.16], [13, col, 0.45], [4.5, hot, 1]]) { c.fillStyle = f(a * fade); c.beginPath(); const N = 18, edge = []; for (let n = 0; n <= N; n++) { const u = n / N * go, th = size * Math.sin(Math.PI * clamp(n / N, 0.02, 0.98)) * (1.15 - 0.2 * i); c.lineTo(px(u) - th / 2, py(u)); edge.push([px(u) + th / 2, py(u)]); } edge.reverse().forEach(p => c.lineTo(...p)); c.fill(); }
      }
    }
    for (const b of bits) { b.age += dt; b.vx *= 0.985; b.vy = b.vy * 0.985 - 14 * dt; b.x += (b.vx + Math.sin(t * 2 + b.w) * 9) * dt; b.y += b.vy * dt; const a = Math.sin(Math.PI * clamp(b.age / b.life)); glow(b.x, b.y, b.r * 5, 0.5 * a); c.fillStyle = hot(a); c.beginPath(); c.arc(b.x, b.y, b.r, 0, 7); c.fill(); }
    if (hit > 0.02) { c.fillStyle = hot(0.75 * hit); c.fillRect(-40, -40, W + 80, H + 80); }
    c.restore();
    c.globalCompositeOperation = 'source-over'; const g = c.createLinearGradient(0, H * 0.5, 0, H * 0.72); g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, `rgba(0,0,0,${0.94 * up})`); c.fillStyle = g; c.fillRect(0, H * 0.5, W, H * 0.5);
  }
  let burst = false;
  function tick(now) {
    t0 ??= now; const t = (now - t0) / 1000 + from, dt = Math.min(0.05, t - last); last = t;
    if (dt > 0.03 && ++slow === 20) { sharp = 1; size(); } // a slow phone gets fewer pixels, not a jerky picture
    if (!burst && t >= CUT) { burst = true; for (let i = 0; i < 90; i++) spark(W * (0.1 + 0.8 * Math.random()), H * (0.1 + 0.6 * Math.random()), 60 + 260 * Math.random(), Math.random() * 7, 0.8 + 1.6 * Math.random()); }
    if (t > CUT + 0.3 && bits.length < 60 && Math.random() < 0.5) spark(Math.random() * W, H * (0.6 + 0.45 * Math.random()), 20 + 50 * Math.random(), -Math.PI / 2 + (Math.random() - 0.5), 3 + 3 * Math.random());
    for (let i = bits.length - 1; i >= 0; i--) if (bits[i].age > bits[i].life) bits.splice(i, 1);
    frame(t, dt); raf = requestAnimationFrame(tick);
  }
  size(); addEventListener('resize', size);
  if (still) { last = 9; const once = () => frame(9, 0); img.complete ? once() : img.onload = once; } else raf = requestAnimationFrame(tick);
  return () => { cancelAnimationFrame(raf); removeEventListener('resize', size); };
}
