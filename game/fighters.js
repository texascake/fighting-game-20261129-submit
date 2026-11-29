/* fighters.js — the two fighters of Duel Senja di Atap.
   RAKA, Ember Fist: fast close-range boxer, fire colours.
   SINTA, Tide Blade: slower mid-range sword fighter, water colours.
   Each fighter owns its move table (reach / damage / recovery differ
   per move and per fighter) and its own draw routine, so the two read
   as different characters, not recolours. */

'use strict';

const FIGHTER_DEFS = {
  raka: {
    id: 'raka',
    name: 'RAKA',
    title: 'Ember Fist',
    skin: '#e8b48a',
    hair: '#2b1210',
    cloth: '#c62f1e',
    clothDark: '#7e1a0e',
    accent: '#ffb347',
    glow: '#ff6a00',
    // light = quick jab, medium = hook, heavy = ember uppercut (special)
    moves: {
      light:  { reach: 78,  damage: 5,  startup: 4,  active: 3, recover: 10, lunge: 26 },
      medium: { reach: 102, damage: 8,  startup: 7,  active: 4, recover: 16, lunge: 40 },
      heavy:  { reach: 132, damage: 13, startup: 12, active: 5, recover: 26, lunge: 58 },
    },
  },
  sinta: {
    id: 'sinta',
    name: 'SINTA',
    title: 'Tide Blade',
    skin: '#eec39a',
    hair: '#12283d',
    cloth: '#0e7d8c',
    clothDark: '#084a56',
    accent: '#7fe3f0',
    glow: '#2ec8e8',
    moves: {
      light:  { reach: 96,  damage: 6,  startup: 6,  active: 3, recover: 13, lunge: 20 },
      medium: { reach: 128, damage: 10, startup: 9,  active: 4, recover: 20, lunge: 34 },
      heavy:  { reach: 168, damage: 15, startup: 15, active: 6, recover: 32, lunge: 48 },
    },
  },
};

function makeFighter(defId, x, facing) {
  const def = FIGHTER_DEFS[defId];
  return {
    def,
    x, y: 0, vx: 0, vy: 0,
    facing, // 1 faces right, -1 faces left
    hp: 100,
    roundsWon: 0,
    onGround: true,
    blocking: false,
    state: 'idle', // idle | walk | jump | attack | hit | block | ko
    stateT: 0,
    attackKind: null,
    attackPhase: 'none', // none | startup | active | recover
    attackT: 0,
    hasHit: false,
    walkPhase: 0,
    flashT: 0,
    ko: false,
  };
}

/* Where a fighter's fist / blade tip is while attacking, for hit sparks. */
function attackPoint(f) {
  const mv = f.def.moves[f.attackKind];
  const reach = mv ? mv.reach : 60;
  return { x: f.x + f.facing * (reach * 0.85), y: 470 };
}

/* Draw one fighter as a character: shadow, legs, torso, head with hair,
   arms in a pose that depends on state (guard, walk, punch, sword swing). */
function drawFighter(ctx, f, time) {
  const d = f.def;
  const dir = f.facing;
  const groundY = 600;
  const feetY = groundY - f.y;
  const bob = f.state === 'idle' ? Math.sin(time / 380 + (d.id === 'raka' ? 0 : 2)) * 2 : 0;
  const lean = f.state === 'walk' ? dir * 6 : (f.state === 'attack' ? dir * 10 : 0);
  const hipY = feetY - 96 + bob;
  const shoulderY = hipY - 62;

  ctx.save();
  ctx.translate(f.x, 0);

  // A knocked-out fighter lies flat on the rooftop.
  if (f.state === 'ko') {
    ctx.fillStyle = 'rgba(0,0,0,0.45)';
    ctx.beginPath();
    ctx.ellipse(0, groundY + 6, 70, 9, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = d.cloth;
    ctx.beginPath();
    ctx.ellipse(-6, groundY - 12, 46, 16, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = d.skin;
    ctx.beginPath();
    ctx.arc(-58, groundY - 14, 19, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = d.hair;
    ctx.beginPath();
    ctx.arc(-58, groundY - 18, 19, Math.PI, 0);
    ctx.fill();
    ctx.strokeStyle = '#241a2e';
    ctx.lineWidth = 11;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(36, groundY - 10); ctx.lineTo(66, groundY - 2);
    ctx.moveTo(34, groundY - 14); ctx.lineTo(62, groundY - 26);
    ctx.stroke();
    ctx.restore();
    return;
  }

  // Fighters read as characters, not boxes: draw them larger than life.
  const feetY0 = groundY - f.y;
  ctx.translate(0, feetY0);
  ctx.scale(1.18, 1.18);
  ctx.translate(0, -feetY0);

  // Ground shadow.
  ctx.fillStyle = 'rgba(0,0,0,0.45)';
  ctx.beginPath();
  ctx.ellipse(0, groundY + 6, 52 - Math.min(24, f.y * 0.06), 9, 0, 0, Math.PI * 2);
  ctx.fill();

  // Hit flash: draw the whole body tinted white for a few frames.
  if (f.flashT > 0) ctx.globalAlpha = 0.75;

  const step = f.state === 'walk' ? Math.sin(f.walkPhase) * 16 : 0;
  const backStep = f.state === 'walk' ? -Math.sin(f.walkPhase) * 16 : 0;

  // Legs (dark trousers, animated stride when walking).
  ctx.strokeStyle = '#241a2e';
  ctx.lineWidth = 13;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(0, hipY);
  ctx.lineTo(-14 + step, feetY);
  ctx.moveTo(0, hipY);
  ctx.lineTo(14 + backStep, feetY);
  ctx.stroke();

  // Torso: sash + gi top in the fighter's cloth colour.
  ctx.fillStyle = d.cloth;
  ctx.beginPath();
  ctx.moveTo(-24 + lean * 0.4, hipY + 4);
  ctx.quadraticCurveTo(-30 + lean, shoulderY + 18, -20 + lean, shoulderY);
  ctx.lineTo(20 + lean, shoulderY);
  ctx.quadraticCurveTo(30 + lean, shoulderY + 18, 24 + lean * 0.4, hipY + 4);
  ctx.closePath();
  ctx.fill();
  // Belt / sash.
  ctx.fillStyle = d.accent;
  ctx.fillRect(-25 + lean * 0.4, hipY - 8, 50, 9);
  // Chest emblem: flame for Raka, wave for Sinta.
  ctx.fillStyle = d.clothDark;
  ctx.beginPath();
  if (d.id === 'raka') {
    ctx.moveTo(lean, shoulderY + 16);
    ctx.quadraticCurveTo(lean + 12, shoulderY + 30, lean, shoulderY + 42);
    ctx.quadraticCurveTo(lean - 12, shoulderY + 30, lean, shoulderY + 16);
  } else {
    ctx.moveTo(lean - 12, shoulderY + 30);
    ctx.quadraticCurveTo(lean, shoulderY + 18, lean + 12, shoulderY + 30);
    ctx.quadraticCurveTo(lean, shoulderY + 38, lean - 12, shoulderY + 30);
  }
  ctx.fill();

  // Head.
  const headY = shoulderY - 26;
  ctx.fillStyle = d.skin;
  ctx.beginPath();
  ctx.arc(lean * 0.6, headY, 21, 0, Math.PI * 2);
  ctx.fill();
  // Hair.
  ctx.fillStyle = d.hair;
  ctx.beginPath();
  if (d.id === 'raka') {
    // Spiky ember hair.
    ctx.moveTo(lean * 0.6 - 21, headY - 4);
    ctx.lineTo(lean * 0.6 - 16, headY - 30);
    ctx.lineTo(lean * 0.6 - 6, headY - 22);
    ctx.lineTo(lean * 0.6 + 2, headY - 32);
    ctx.lineTo(lean * 0.6 + 12, headY - 22);
    ctx.lineTo(lean * 0.6 + 21, headY - 26);
    ctx.lineTo(lean * 0.6 + 20, headY - 2);
    ctx.lineTo(lean * 0.6 - 20, headY - 2);
    ctx.closePath();
  } else {
    // Long tide hair flowing behind.
    ctx.arc(lean * 0.6, headY - 6, 21, Math.PI, 0);
    ctx.quadraticCurveTo(lean * 0.6 - dir * 34, headY + 34, lean * 0.6 - dir * 18, headY + 44);
    ctx.quadraticCurveTo(lean * 0.6 - dir * 8, headY + 20, lean * 0.6 + 20, headY + 2);
    ctx.closePath();
  }
  ctx.fill();
  // Headband.
  ctx.fillStyle = d.accent;
  ctx.fillRect(lean * 0.6 - 21, headY - 12, 42, 5);
  // Eye (determined glare toward the opponent).
  ctx.fillStyle = '#1a0d12';
  ctx.beginPath();
  ctx.arc(lean * 0.6 + dir * 9, headY - 2, 3, 0, Math.PI * 2);
  ctx.fill();

  // Arms: pose depends on state.
  drawArms(ctx, f, lean, shoulderY, hipY);

  ctx.restore();
}

function drawArms(ctx, f, lean, shoulderY, hipY) {
  const d = f.def;
  const dir = f.facing;
  const sx = lean + dir * 6; // shoulder x
  const sy = shoulderY + 10;
  ctx.strokeStyle = d.skin;
  ctx.lineWidth = 11;
  ctx.lineCap = 'round';

  if (f.state === 'block' || f.blocking) {
    // Both forearms crossed in front of the face.
    ctx.beginPath();
    ctx.moveTo(sx, sy); ctx.lineTo(sx + dir * 26, sy - 26);
    ctx.moveTo(sx, sy + 6); ctx.lineTo(sx + dir * 24, sy + 26);
    ctx.stroke();
    return;
  }
  if (f.state === 'attack' && f.attackKind) {
    const mv = d.moves[f.attackKind];
    const prog = attackProgress(f, mv);
    const ext = 26 + prog * (mv.reach * 0.62);
    if (d.id === 'sinta') {
      // Sword arm extended; blade with a water glow.
      ctx.beginPath();
      ctx.moveTo(sx, sy); ctx.lineTo(sx + dir * ext * 0.7, sy - 6 - prog * 10);
      ctx.stroke();
      const bx = sx + dir * ext * 0.7;
      const by = sy - 6 - prog * 10;
      ctx.save();
      ctx.translate(bx, by);
      ctx.rotate(dir * (0.5 - prog * 0.9));
      const grad = ctx.createLinearGradient(0, 0, dir * 74, 0);
      grad.addColorStop(0, '#cfe9ff');
      grad.addColorStop(1, d.glow);
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.moveTo(0, -5);
      ctx.lineTo(dir * 74, -2);
      ctx.lineTo(dir * 82, 0);
      ctx.lineTo(dir * 74, 3);
      ctx.lineTo(0, 5);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
      // Rear arm tucked.
      ctx.beginPath();
      ctx.moveTo(sx, sy + 4); ctx.lineTo(sx - dir * 16, sy + 22);
      ctx.stroke();
    } else {
      // Ember fist: both arms drive forward, front fist glowing.
      ctx.beginPath();
      ctx.moveTo(sx, sy); ctx.lineTo(sx + dir * ext, sy - 4);
      ctx.moveTo(sx, sy + 6); ctx.lineTo(sx + dir * ext * 0.75, sy + 16);
      ctx.stroke();
      ctx.fillStyle = d.glow;
      ctx.beginPath();
      ctx.arc(sx + dir * ext, sy - 4, 11 + prog * 5, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = d.accent;
      ctx.beginPath();
      ctx.arc(sx + dir * ext, sy - 4, 6 + prog * 3, 0, Math.PI * 2);
      ctx.fill();
    }
    return;
  }
  // Guard stance: front fist up, rear fist at the chin.
  const sway = f.state === 'walk' ? Math.sin(f.walkPhase) * 4 : 0;
  ctx.beginPath();
  ctx.moveTo(sx, sy); ctx.lineTo(sx + dir * 22, sy - 14 + sway);
  ctx.moveTo(sx, sy + 4); ctx.lineTo(sx + dir * 14, sy + 18);
  ctx.stroke();
  ctx.fillStyle = d.clothDark;
  ctx.beginPath();
  ctx.arc(sx + dir * 22, sy - 14 + sway, 7, 0, Math.PI * 2);
  ctx.arc(sx + dir * 14, sy + 18, 7, 0, Math.PI * 2);
  ctx.fill();
}

/* 0..1 extension of the current attack (ramps up through startup+active). */
function attackProgress(f, mv) {
  const total = mv.startup + mv.active;
  if (f.attackPhase === 'startup') return Math.max(0.15, f.attackT / mv.startup);
  if (f.attackPhase === 'active') return 1;
  if (f.attackPhase === 'recover') return Math.max(0.2, 1 - f.attackT / mv.recover);
  return 0;
}
