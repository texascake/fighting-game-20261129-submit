/* audio.js — synthetic sound for Duel Senja di Atap.
   No audio files, no network: every effect is a small WebAudio
   oscillator / noise burst built on demand. Silent until the player
   starts the game (autoplay policy), and guarded so a missing
   AudioContext can never break the game loop. */

'use strict';

const Sound = {
  ctx: null,
  muted: false,
  enabled: false,

  init() {
    if (this.enabled) return;
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      this.ctx = new AC();
      this.enabled = true;
    } catch (e) {
      this.enabled = false;
    }
  },

  toggleMute() {
    this.muted = !this.muted;
    return this.muted;
  },

  /* Short tone: freq slides down, quick decay. */
  blip(freq, dur, type, vol) {
    if (!this.enabled || this.muted || !this.ctx) return;
    try {
      const t = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = type || 'square';
      osc.frequency.setValueAtTime(freq, t);
      osc.frequency.exponentialRampToValueAtTime(Math.max(30, freq * 0.4), t + dur);
      gain.gain.setValueAtTime(vol || 0.12, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + dur);
      osc.connect(gain);
      gain.connect(this.ctx.destination);
      osc.start(t);
      osc.stop(t + dur + 0.02);
    } catch (e) { /* sound is cosmetic; never break the game */ }
  },

  /* White-noise burst for impacts. */
  thud(dur, vol) {
    if (!this.enabled || this.muted || !this.ctx) return;
    try {
      const t = this.ctx.currentTime;
      const len = Math.floor(this.ctx.sampleRate * dur);
      const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
      const src = this.ctx.createBufferSource();
      src.buffer = buf;
      const gain = this.ctx.createGain();
      gain.gain.setValueAtTime(vol || 0.2, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + dur);
      src.connect(gain);
      gain.connect(this.ctx.destination);
      src.start(t);
    } catch (e) { /* cosmetic only */ }
  },

  hit(heavy) {
    this.thud(heavy ? 0.16 : 0.09, heavy ? 0.28 : 0.18);
    this.blip(heavy ? 140 : 220, 0.12, 'square', 0.1);
  },
  block() {
    this.blip(520, 0.06, 'triangle', 0.1);
  },
  jump() {
    this.blip(320, 0.1, 'sine', 0.07);
  },
  ko() {
    this.thud(0.4, 0.3);
    this.blip(90, 0.5, 'sawtooth', 0.14);
    this.blip(180, 0.3, 'square', 0.08);
  },
  round() {
    this.blip(660, 0.12, 'square', 0.1);
    setTimeout(() => this.blip(880, 0.18, 'square', 0.1), 130);
  },
};
