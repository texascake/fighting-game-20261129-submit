/* arena.js — the stage: a rooftop at dusk ("Duel Senja di Atap").
   A gradient sunset sky, a low sun, drifting clouds, a dark city
   skyline with lit windows, and a rooftop floor with a parapet.
   The stage is deliberately dark and warm so the bright fighters
   (red vs teal) read clearly against it. */

'use strict';

const ARENA = {
  width: 1280,
  height: 720,
  groundY: 600,
  leftBound: 70,
  rightBound: 1210,
};

/* Deterministic skyline: fixed window pattern, no random per frame. */
const BUILDINGS = [
  { x: 0,   w: 130, h: 210, lit: [3, 7, 12, 18] },
  { x: 120, w: 100, h: 280, lit: [2, 5, 9, 14, 20] },
  { x: 215, w: 150, h: 180, lit: [1, 6, 11] },
  { x: 360, w: 90,  h: 250, lit: [4, 8, 15] },
  { x: 445, w: 170, h: 160, lit: [2, 10, 13] },
  { x: 610, w: 110, h: 300, lit: [1, 4, 7, 12, 19, 24] },
  { x: 715, w: 140, h: 200, lit: [3, 9, 16] },
  { x: 850, w: 100, h: 260, lit: [2, 6, 11, 17] },
  { x: 945, w: 160, h: 175, lit: [5, 8, 14] },
  { x: 1100, w: 180, h: 240, lit: [1, 3, 10, 15, 21] },
];

function drawArena(ctx, time) {
  const W = ARENA.width, H = ARENA.height;

  // Sunset sky.
  const sky = ctx.createLinearGradient(0, 0, 0, 560);
  sky.addColorStop(0, '#2b1440');
  sky.addColorStop(0.45, '#7a2b4d');
  sky.addColorStop(0.75, '#e2603c');
  sky.addColorStop(1, '#ffb347');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, W, 560);

  // Low sun with halo, set in a gap between the towers.
  const sunX = 520, sunY = 300;
  const halo = ctx.createRadialGradient(sunX, sunY, 10, sunX, sunY, 190);
  halo.addColorStop(0, 'rgba(255, 214, 120, 0.95)');
  halo.addColorStop(0.35, 'rgba(255, 150, 70, 0.45)');
  halo.addColorStop(1, 'rgba(255, 150, 70, 0)');
  ctx.fillStyle = halo;
  ctx.fillRect(sunX - 200, sunY - 200, 400, 400);
  ctx.fillStyle = '#ffe9a8';
  ctx.beginPath();
  ctx.arc(sunX, sunY, 46, 0, Math.PI * 2);
  ctx.fill();

  // Slow drifting clouds (two soft bands).
  ctx.fillStyle = 'rgba(60, 20, 60, 0.35)';
  const drift = (time / 90) % 1400;
  cloudBand(ctx, drift - 140, 120, 300, 26);
  cloudBand(ctx, 900 - drift * 0.6, 200, 380, 30);
  ctx.fillStyle = 'rgba(255, 170, 110, 0.28)';
  cloudBand(ctx, 500 + drift * 0.4, 300, 260, 22);

  // Skyline silhouettes + lit windows.
  for (const b of BUILDINGS) {
    ctx.fillStyle = '#1c0f28';
    ctx.fillRect(b.x, 560 - b.h, b.w, b.h);
    ctx.fillStyle = '#241433';
    ctx.fillRect(b.x, 560 - b.h, b.w, 6);
    // Antenna on the tallest ones.
    if (b.h >= 250) {
      ctx.fillRect(b.x + b.w / 2 - 2, 560 - b.h - 26, 4, 26);
      ctx.fillStyle = '#ff5a4e';
      ctx.beginPath();
      ctx.arc(b.x + b.w / 2, 560 - b.h - 28, 3, 0, Math.PI * 2);
      ctx.fill();
    }
    // Windows: deterministic lit pattern.
    for (let row = 0; row < 8; row++) {
      for (let col = 0; col < 4; col++) {
        const idx = row * 4 + col;
        if (!b.lit.includes(idx)) continue;
        const wx = b.x + 14 + col * ((b.w - 28) / 3);
        const wy = 560 - b.h + 20 + row * 26;
        ctx.fillStyle = (idx % 3 === 0) ? '#ffd27a' : '#ff9a5a';
        ctx.fillRect(wx, wy, 10, 14);
      }
    }
  }

  // Rooftop floor: dark concrete with a warm edge highlight.
  ctx.fillStyle = '#33203a';
  ctx.fillRect(0, 560, W, 160);
  ctx.fillStyle = '#4a2b4d';
  ctx.fillRect(0, 560, W, 8);
  ctx.fillStyle = '#ffb347';
  ctx.fillRect(0, 568, W, 2);
  // Floor seams + a drain grate for texture.
  ctx.strokeStyle = 'rgba(0,0,0,0.35)';
  ctx.lineWidth = 2;
  for (const sx of [220, 520, 820, 1100]) {
    ctx.beginPath(); ctx.moveTo(sx, 580); ctx.lineTo(sx - 24, 720); ctx.stroke();
  }
  ctx.fillStyle = '#241428';
  ctx.fillRect(1050, 640, 90, 26);
  ctx.fillStyle = '#4a2b4d';
  for (let i = 0; i < 5; i++) ctx.fillRect(1056 + i * 17, 644, 8, 18);

  // Parapet wall at the back edge.
  ctx.fillStyle = '#241433';
  ctx.fillRect(0, 540, W, 20);
  ctx.fillStyle = '#5a3458';
  ctx.fillRect(0, 540, W, 4);
}

function cloudBand(ctx, x, y, w, h) {
  ctx.beginPath();
  ctx.ellipse(x, y, w / 2, h, 0, 0, Math.PI * 2);
  ctx.ellipse(x + w * 0.28, y - h * 0.5, w / 3, h * 0.8, 0, 0, Math.PI * 2);
  ctx.fill();
}
