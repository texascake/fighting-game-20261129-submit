/* combat.js — hit resolution for Duel Senja di Atap.
   One job: given an attacker mid-swing and a defender, decide whether
   the blow lands, how much it hurts, and what feedback it makes
   (hitstop, knockback, sparks, block chip). No rendering here beyond
   spawning particle records the game loop draws. */

'use strict';

const COMBAT = {
  hitstopFrames: 5,      // freeze on a clean hit
  blockHitstopFrames: 2, // shorter freeze on a block
  blockDamage: 1,        // chip damage through a block
};

/* Distance between fighters' bodies (centres), always positive. */
function bodyGap(a, b) {
  return Math.abs(a.x - b.x);
}

/* Try to land the attacker's active frames on the defender.
   Returns 'hit' | 'block' | 'miss'. Caller applies hitstop/sound. */
function resolveAttack(attacker, defender, particles) {
  const mv = attacker.def.moves[attacker.attackKind];
  if (!mv || attacker.hasHit) return 'miss';
  const facing = attacker.facing;
  const defenderInFront = (defender.x - attacker.x) * facing > 0;
  if (!defenderInFront) return 'miss';
  // Vertical overlap: a grounded swing cannot hit a high jumper.
  if (defender.y > 150) return 'miss';
  const gap = bodyGap(attacker, defender);
  if (gap > mv.reach + 42) return 'miss';

  attacker.hasHit = true;
  const blocked = defender.blocking && defender.onGround;
  if (blocked) {
    defender.hp = Math.max(0, defender.hp - COMBAT.blockDamage);
    spawnSparks(particles, defender.x - facing * 30, 480, '#9adfff', 6);
    return 'block';
  }
  defender.hp = Math.max(0, defender.hp - mv.damage);
  defender.state = 'hit';
  defender.stateT = 0;
  defender.flashT = 8;
  defender.vx = facing * (4 + mv.damage * 0.35);
  defender.x += facing * (6 + mv.damage * 0.5);
  spawnSparks(particles, attackPoint(defender), 470, attacker.def.glow, 14);
  spawnSparks(particles, attackPoint(defender), 470, '#ffffff', 6);
  if (defender.hp <= 0) {
    defender.ko = true;
    defender.state = 'ko';
  }
  return 'hit';
}

/* A burst of hit sparks: position, velocity, life, colour. */
function spawnSparks(particles, x, y, colour, count) {
  for (let i = 0; i < count; i++) {
    const angle = (i / count) * Math.PI * 2 + Math.random() * 0.6;
    const speed = 2 + Math.random() * 5;
    particles.push({
      x, y,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed - 1.5,
      life: 14 + Math.floor(Math.random() * 10),
      maxLife: 24,
      colour,
      size: 2 + Math.random() * 3,
    });
  }
}

function updateParticles(particles) {
  for (let i = particles.length - 1; i >= 0; i--) {
    const p = particles[i];
    p.x += p.vx;
    p.y += p.vy;
    p.vy += 0.25;
    p.life--;
    if (p.life <= 0) particles.splice(i, 1);
  }
}

function drawParticles(ctx, particles) {
  for (const p of particles) {
    ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
    ctx.fillStyle = p.colour;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}
