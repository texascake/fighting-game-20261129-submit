/* game.js — Duel Senja di Atap: game loop, input, rounds, HUD.
   States: title -> intro -> fight -> roundEnd -> (next round | matchEnd).
   Two players share one keyboard; mouse clicks the menu buttons.
   ?shot=start|fight|hit|ko renders one fixed, repeatable frame so the
   screenshots are deterministic renders of this code. */

'use strict';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');

const ROUND_TIME = 60;
const WALK_SPEED = { raka: 4.6, sinta: 3.9 };

const game = {
  state: 'title', // title | intro | fight | roundEnd | matchEnd
  stateT: 0,
  round: 1,
  timer: ROUND_TIME,
  timerAcc: 0,
  p1: makeFighter('raka', 420, 1),
  p2: makeFighter('sinta', 860, -1),
  particles: [],
  hitstop: 0,
  shakeT: 0,
  winner: null,
  roundWinner: null,
  banner: '',
  time: 0,
  buttons: [], // {x,y,w,h,label,action} for mouse clicks
};

const keys = {};
const pressed = {}; // edge-triggered keys, consumed each frame

window.addEventListener('keydown', (e) => {
  if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Space'].includes(e.key)) e.preventDefault();
  if (!keys[e.key]) pressed[e.key] = true;
  keys[e.key] = true;
  if (e.key === 'm' || e.key === 'M') Sound.toggleMute();
  if (e.key === 'Enter' && (game.state === 'title' || game.state === 'matchEnd')) startMatch();
});
window.addEventListener('keyup', (e) => { keys[e.key] = false; });
canvas.addEventListener('click', (e) => {
  const r = canvas.getBoundingClientRect();
  const mx = (e.clientX - r.left) * (canvas.width / r.width);
  const my = (e.clientY - r.top) * (canvas.height / r.height);
  for (const b of game.buttons) {
    if (mx >= b.x && mx <= b.x + b.w && my >= b.y && my <= b.y + b.h) {
      Sound.init();
      b.action();
      return;
    }
  }
});

/* ---------- match flow ---------- */

function startMatch() {
  Sound.init();
  game.p1 = makeFighter('raka', 420, 1);
  game.p2 = makeFighter('sinta', 860, -1);
  game.round = 1;
  game.winner = null;
  startRound();
}

function startRound() {
  game.p1.x = 420; game.p2.x = 860;
  game.p1.hp = 100; game.p2.hp = 100;
  game.p1.y = 0; game.p2.y = 0;
  game.p1.vx = 0; game.p2.vx = 0;
  game.p1.state = 'idle'; game.p2.state = 'idle';
  game.p1.ko = false; game.p2.ko = false;
  game.timer = ROUND_TIME;
  game.timerAcc = 0;
  game.particles = [];
  game.state = 'intro';
  game.stateT = 0;
  game.banner = 'ROUND ' + game.round;
  Sound.round();
}

function endRound(winner) {
  game.roundWinner = winner;
  game.state = 'roundEnd';
  game.stateT = 0;
  game.banner = winner ? 'K.O.!' : 'TIME UP!';
  if (winner) {
    winner.roundsWon++;
    Sound.ko();
  }
  if ((winner && winner.roundsWon >= 2) || game.round >= 3) {
    const matchWinner = (game.p1.roundsWon > game.p2.roundsWon) ? game.p1
      : (game.p2.roundsWon > game.p1.roundsWon) ? game.p2 : null;
    game.winner = matchWinner || (game.p1.hp >= game.p2.hp ? game.p1 : game.p2);
  }
}

function nextAfterRound() {
  if (game.winner) {
    game.state = 'matchEnd';
    game.stateT = 0;
  } else {
    game.round++;
    startRound();
  }
}

/* ---------- input & attacks ---------- */

const P1_KEYS = { left: 'a', right: 'd', jump: 'w', block: 's', light: 'f', medium: 'g', heavy: 'h' };
const P2_KEYS = { left: 'ArrowLeft', right: 'ArrowRight', jump: 'ArrowUp', block: 'ArrowDown', light: ',', medium: '.', heavy: '/' };

function tryAttack(f, kind) {
  if (f.state === 'attack' || f.state === 'hit' || f.state === 'ko') return;
  f.state = 'attack';
  f.attackKind = kind;
  f.attackPhase = 'startup';
  f.attackT = 0;
  f.hasHit = false;
  const mv = f.def.moves[kind];
  f.x += f.facing * mv.lunge * 0.4;
}

function controlFighter(f, map, foe) {
  if (f.state === 'hit' || f.state === 'ko' || f.state === 'attack') return;
  // Face the opponent while grounded.
  if (f.onGround) f.facing = foe.x >= f.x ? 1 : -1;

  const left = keys[map.left], right = keys[map.right];
  if (keys[map.block] && f.onGround) {
    f.blocking = true;
    f.state = 'block';
    f.vx = 0;
    return;
  }
  f.blocking = false;

  let move = 0;
  if (left) move -= 1;
  if (right) move += 1;
  if (move !== 0) {
    f.state = 'walk';
    f.vx = move * WALK_SPEED[f.def.id];
    f.walkPhase += 0.28;
  } else {
    f.state = 'idle';
    f.vx = 0;
  }
  if (keys[map.jump] && f.onGround) {
    f.vy = -13;
    f.onGround = false;
    f.state = 'jump';
    Sound.jump();
  }
  if (pressed[map.light]) tryAttack(f, 'light');
  else if (pressed[map.medium]) tryAttack(f, 'medium');
  else if (pressed[map.heavy]) tryAttack(f, 'heavy');
}

/* Advance one fighter's attack state machine by a frame. */
function stepAttack(f, foe) {
  const mv = f.def.moves[f.attackKind];
  f.attackT++;
  if (f.attackPhase === 'startup' && f.attackT >= mv.startup) {
    f.attackPhase = 'active';
    f.attackT = 0;
  } else if (f.attackPhase === 'active') {
    const result = resolveAttack(f, foe, game.particles);
    if (result === 'hit') {
      game.hitstop = COMBAT.hitstopFrames;
      if (f.attackKind === 'heavy') game.shakeT = 8;
      Sound.hit(f.attackKind === 'heavy');
    } else if (result === 'block') {
      game.hitstop = COMBAT.blockHitstopFrames;
      Sound.block();
    }
    if (f.attackT >= mv.active) {
      f.attackPhase = 'recover';
      f.attackT = 0;
    }
  } else if (f.attackPhase === 'recover' && f.attackT >= mv.recover) {
    f.state = 'idle';
    f.attackKind = null;
    f.attackPhase = 'none';
  }
}

function stepFighter(f, foe, map) {
  if (f.flashT > 0) f.flashT--;
  if (f.state === 'hit') {
    // Knockback decays instead of sliding forever.
    f.vx *= 0.82;
    if (Math.abs(f.vx) < 0.3) f.vx = 0;
    f.stateT++;
    if (f.stateT > 12) { f.state = 'idle'; f.stateT = 0; f.vx = 0; }
  }
  if (f.state === 'attack') stepAttack(f, foe);
  else controlFighter(f, map, foe);

  // Physics: gravity + ground + arena bounds.
  f.vy += 0.7;
  f.y -= f.vy;
  f.x += f.vx;
  if (f.y <= 0) { f.y = 0; f.vy = 0; f.onGround = true; if (f.state === 'jump') f.state = 'idle'; }
  else f.onGround = false;
  f.x = Math.max(ARENA.leftBound, Math.min(ARENA.rightBound, f.x));
  // Fighters cannot pass through each other.
  const gap = Math.abs(f.x - foe.x);
  if (gap < 56 && f.y < 120 && foe.y < 120) {
    f.x += (f.x < foe.x ? -1 : 1) * (56 - gap) / 2;
  }
}

/* ---------- update ---------- */

function update() {
  game.time += 16;
  if (game.hitstop > 0) { game.hitstop--; return; }
  updateParticles(game.particles);
  if (game.shakeT > 0) game.shakeT--;

  if (game.state === 'intro') {
    game.stateT++;
    if (game.stateT > 90) { game.state = 'fight'; game.stateT = 0; game.banner = 'FIGHT!'; }
    return;
  }
  if (game.state === 'fight') {
    game.timerAcc += 1 / 60;
    if (game.timerAcc >= 1) {
      game.timerAcc = 0;
      game.timer--;
      if (game.timer <= 0) {
        const w = game.p1.hp === game.p2.hp ? null : (game.p1.hp > game.p2.hp ? game.p1 : game.p2);
        endRound(w);
        return;
      }
    }
    stepFighter(game.p1, game.p2, P1_KEYS);
    stepFighter(game.p2, game.p1, P2_KEYS);
    if (game.p1.ko) endRound(game.p2);
    else if (game.p2.ko) endRound(game.p1);
    return;
  }
  if (game.state === 'roundEnd') {
    game.stateT++;
    if (game.stateT > 150) nextAfterRound();
    return;
  }
  if (game.state === 'matchEnd' || game.state === 'title') {
    game.stateT++;
  }
}

/* ---------- drawing ---------- */

function drawButton(x, y, w, h, label) {
  ctx.fillStyle = 'rgba(20, 8, 28, 0.85)';
  ctx.fillRect(x, y, w, h);
  ctx.strokeStyle = '#ffb347';
  ctx.lineWidth = 3;
  ctx.strokeRect(x, y, w, h);
  ctx.fillStyle = '#ffe9a8';
  ctx.font = 'bold 26px "Trebuchet MS", Verdana, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, x + w / 2, y + h / 2 + 1);
}

function drawHealthBar(x, y, w, f, alignRight) {
  ctx.fillStyle = 'rgba(0,0,0,0.55)';
  ctx.fillRect(x - 3, y - 3, w + 6, 30);
  ctx.fillStyle = '#3a1020';
  ctx.fillRect(x, y, w, 24);
  const frac = Math.max(0, f.hp / 100);
  const grad = ctx.createLinearGradient(x, y, x + w, y);
  grad.addColorStop(0, f.def.id === 'raka' ? '#ff5a2a' : '#2ec8e8');
  grad.addColorStop(1, f.def.id === 'raka' ? '#ffb347' : '#7fe3f0');
  ctx.fillStyle = grad;
  const bw = w * frac;
  if (alignRight) ctx.fillRect(x + w - bw, y, bw, 24);
  else ctx.fillRect(x, y, bw, 24);
  // Damage flash edge when low.
  if (f.hp <= 25) {
    ctx.strokeStyle = (Math.floor(game.time / 300) % 2 === 0) ? '#ff3b30' : '#ff9a5a';
    ctx.lineWidth = 2;
    ctx.strokeRect(x, y, w, 24);
  }
}

function drawHUD() {
  // Fighter names + health.
  ctx.textBaseline = 'alphabetic';
  ctx.font = 'bold 24px "Trebuchet MS", Verdana, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillStyle = '#ffb347';
  ctx.fillText('RAKA — Ember Fist', 40, 44);
  ctx.textAlign = 'right';
  ctx.fillStyle = '#7fe3f0';
  ctx.fillText('SINTA — Tide Blade', 1240, 44);
  drawHealthBar(40, 56, 480, game.p1, false);
  drawHealthBar(760, 56, 480, game.p2, true);

  // Timer.
  ctx.fillStyle = 'rgba(20, 8, 28, 0.85)';
  ctx.beginPath();
  ctx.arc(640, 68, 34, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#ffb347';
  ctx.lineWidth = 3;
  ctx.stroke();
  ctx.fillStyle = '#ffe9a8';
  ctx.font = 'bold 30px "Trebuchet MS", Verdana, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(String(Math.max(0, game.timer)), 640, 78);

  // Round pips.
  for (let i = 0; i < 2; i++) {
    ctx.fillStyle = i < game.p1.roundsWon ? '#ff5a2a' : 'rgba(255,255,255,0.25)';
    ctx.beginPath(); ctx.arc(60 + i * 28, 108, 9, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = i < game.p2.roundsWon ? '#2ec8e8' : 'rgba(255,255,255,0.25)';
    ctx.beginPath(); ctx.arc(1220 - i * 28, 108, 9, 0, Math.PI * 2); ctx.fill();
  }
  ctx.fillStyle = '#e8d5ee';
  ctx.font = '16px "Trebuchet MS", Verdana, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('ROUND ' + game.round + ' / 3', 640, 128);
}

function drawTitle() {
  ctx.fillStyle = 'rgba(16, 6, 24, 0.55)';
  ctx.fillRect(0, 0, 1280, 720);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffb347';
  ctx.font = 'bold 74px "Trebuchet MS", Verdana, sans-serif';
  ctx.fillText('DUEL SENJA', 640, 180);
  ctx.fillStyle = '#7fe3f0';
  ctx.font = 'bold 44px "Trebuchet MS", Verdana, sans-serif';
  ctx.fillText('di ATAP', 640, 236);
  ctx.fillStyle = '#f5e6f8';
  ctx.font = '22px "Trebuchet MS", Verdana, sans-serif';
  ctx.fillText('RAKA, Ember Fist  vs  SINTA, Tide Blade — best of 3 rounds', 640, 300);
  ctx.font = '19px "Trebuchet MS", Verdana, sans-serif';
  ctx.fillStyle = '#d8b8e0';
  // Dark panel so the control lines stay readable over the fighters.
  ctx.fillStyle = 'rgba(16, 6, 24, 0.6)';
  ctx.fillRect(280, 356, 720, 104);
  ctx.fillStyle = '#d8b8e0';
  ctx.fillText('P1  A/D move · W jump · S block · F / G / H attack', 640, 380);
  ctx.fillText('P2  ←/→ move · ↑ jump · ↓ block · , / . / / attack', 640, 412);
  ctx.fillText('Click START or press Enter — M mutes the sound', 640, 444);
  game.buttons = [{ x: 540, y: 490, w: 200, h: 64, label: 'START', action: startMatch }];
  drawButton(540, 490, 200, 64, 'START');
}

function drawBanner(text, sub) {
  ctx.textAlign = 'center';
  ctx.fillStyle = 'rgba(16, 6, 24, 0.45)';
  ctx.fillRect(0, 250, 1280, 130);
  ctx.fillStyle = '#ffe9a8';
  ctx.font = 'bold 64px "Trebuchet MS", Verdana, sans-serif';
  ctx.fillText(text, 640, 320);
  if (sub) {
    ctx.fillStyle = '#f5e6f8';
    ctx.font = '26px "Trebuchet MS", Verdana, sans-serif';
    ctx.fillText(sub, 640, 362);
  }
}

function drawMatchEnd() {
  ctx.fillStyle = 'rgba(16, 6, 24, 0.62)';
  ctx.fillRect(0, 0, 1280, 720);
  ctx.textAlign = 'center';
  ctx.fillStyle = game.winner.def.accent;
  ctx.font = 'bold 68px "Trebuchet MS", Verdana, sans-serif';
  ctx.fillText(game.winner.def.name + ' WINS!', 640, 260);
  ctx.fillStyle = '#f5e6f8';
  ctx.font = '26px "Trebuchet MS", Verdana, sans-serif';
  ctx.fillText(game.winner.def.title + ' takes the rooftop — ' +
    game.p1.roundsWon + ' : ' + game.p2.roundsWon, 640, 316);
  ctx.fillStyle = '#d8b8e0';
  ctx.font = '20px "Trebuchet MS", Verdana, sans-serif';
  ctx.fillText('Click REMATCH or press Enter to fight again', 640, 360);
  game.buttons = [{ x: 520, y: 410, w: 240, h: 64, label: 'REMATCH', action: startMatch }];
  drawButton(520, 410, 240, 64, 'REMATCH');
}

function render() {
  ctx.save();
  if (game.shakeT > 0) {
    ctx.translate((Math.random() - 0.5) * game.shakeT, (Math.random() - 0.5) * game.shakeT);
  }
  drawArena(ctx, game.time);
  drawFighter(ctx, game.p1, game.time);
  drawFighter(ctx, game.p2, game.time);
  drawParticles(ctx, game.particles);
  ctx.restore();

  drawHUD();
  if (game.state === 'title') drawTitle();
  else if (game.state === 'intro') drawBanner(game.banner, 'First to 2 rounds');
  else if (game.state === 'fight' && game.stateT < 40 && game.banner === 'FIGHT!') drawBanner('FIGHT!', '');
  else if (game.state === 'roundEnd') {
    const sub = game.roundWinner
      ? game.roundWinner.def.name + ' takes the round'
      : 'Even — no one takes the round';
    drawBanner(game.banner, sub);
  } else if (game.state === 'matchEnd') drawMatchEnd();
}

/* ---------- deterministic screenshots ---------- */

/* Fixed spark burst (no Math.random) for the ?shot=hit frame. */
function fixedSparks(x, y) {
  const cols = ['#ff6a00', '#ffb347', '#ffffff', '#ff6a00'];
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * Math.PI * 2;
    game.particles.push({
      x: x + Math.cos(a) * (10 + (i % 4) * 8),
      y: y + Math.sin(a) * (8 + (i % 3) * 7),
      vx: 0, vy: 0, life: 20, maxLife: 24,
      colour: cols[i % 4], size: 3 + (i % 3),
    });
  }
}

function applyShot(shot) {
  game.state = 'fight';
  game.time = 12000;
  if (shot === 'start') {
    game.state = 'title';
    game.p1.x = 420; game.p2.x = 860;
    return;
  }
  if (shot === 'fight') {
    game.p1.x = 520; game.p2.x = 700;
    game.p1.hp = 78; game.p2.hp = 64;
    game.p1.state = 'walk'; game.p1.walkPhase = 1.2;
    game.p2.state = 'idle';
    game.timer = 47;
    return;
  }
  if (shot === 'hit') {
    game.p1.x = 500; game.p2.x = 640;
    game.p1.hp = 82; game.p2.hp = 41;
    game.p1.state = 'attack'; game.p1.attackKind = 'heavy';
    game.p1.attackPhase = 'active'; game.p1.attackT = 2;
    game.p2.state = 'hit'; game.p2.flashT = 8;
    game.timer = 33;
    fixedSparks(640, 470);
    return;
  }
  if (shot === 'ko') {
    game.p1.x = 560; game.p2.x = 760;
    game.p1.hp = 46; game.p2.hp = 0;
    game.p2.state = 'ko'; game.p2.ko = true;
    game.p1.roundsWon = 1; game.p2.roundsWon = 0;
    game.state = 'roundEnd';
    game.banner = 'K.O.!';
    game.roundWinner = game.p1;
    game.timer = 12;
    return;
  }
  // Unknown shot: plain mid-fight.
  game.p1.x = 520; game.p2.x = 700;
}

/* ---------- boot ---------- */

function frame() {
  update();
  render();
  for (const k in pressed) delete pressed[k];
  requestAnimationFrame(frame);
}

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
if (shot) {
  applyShot(shot);
  render();
  // Keep the frame frozen and deterministic for the screenshot.
  document.title = 'Duel Senja di Atap — shot ' + shot;
} else {
  requestAnimationFrame(frame);
}
