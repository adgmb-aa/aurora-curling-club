// Synthesised rink sound with WebAudio: no audio files, nothing fetched. A low granite rumble
// follows the sliding stone, collisions clack, sweeping swishes, and scoring chimes.

export class RinkAudio {
  constructor() {
    this.ctx = null;
    this.muted = false;
    this.slideGain = null;
    this.sweepGain = null;
  }

  ensure() {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') this.ctx.resume();
      return;
    }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    this.ctx = new AC();
    this.master = this.ctx.createGain();
    this.master.gain.value = 0.5;
    this.master.connect(this.ctx.destination);
    this.slideGain = this.noiseLoop(320, 'lowpass');
    this.sweepGain = this.noiseLoop(2400, 'bandpass');
  }

  noiseLoop(frequency, type) {
    const ctx = this.ctx;
    const length = ctx.sampleRate * 2;
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    let last = 0;
    for (let i = 0; i < length; i++) {
      const white = Math.random() * 2 - 1;
      last = (last + 0.04 * white) / 1.04;
      data[i] = last * 3.2;
    }
    const source = ctx.createBufferSource();
    source.buffer = buffer;
    source.loop = true;
    const filter = ctx.createBiquadFilter();
    filter.type = type;
    filter.frequency.value = frequency;
    const gain = ctx.createGain();
    gain.gain.value = 0;
    source.connect(filter).connect(gain).connect(this.master);
    source.start();
    return gain;
  }

  setSlide(speed, sweeping) {
    if (!this.ctx || this.muted) return;
    const t = this.ctx.currentTime;
    const slide = Math.min(0.34, speed / 1400);
    this.slideGain.gain.setTargetAtTime(slide, t, 0.08);
    this.sweepGain.gain.setTargetAtTime(sweeping ? 0.16 : 0, t, 0.05);
  }

  hush() {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    this.slideGain.gain.setTargetAtTime(0, t, 0.06);
    this.sweepGain.gain.setTargetAtTime(0, t, 0.06);
  }

  clack(strength) {
    if (!this.ctx || this.muted) return;
    const ctx = this.ctx;
    const t = ctx.currentTime;
    const osc = ctx.createOscillator();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(1900 + strength * 900, t);
    osc.frequency.exponentialRampToValueAtTime(620, t + 0.07);
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.12 + strength * 0.4, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.11);
    osc.connect(gain).connect(this.master);
    osc.start(t);
    osc.stop(t + 0.12);
  }

  release() {
    this.tone(196, 0.16, 'sine', 0.12);
    this.tone(294, 0.2, 'sine', 0.07, 0.05);
  }

  chime(points) {
    const notes = [523.25, 659.25, 783.99, 1046.5];
    for (let i = 0; i < Math.min(4, 1 + points); i++) {
      this.tone(notes[i], 0.34, 'sine', 0.14, i * 0.09);
    }
  }

  fanfare(won) {
    const notes = won ? [392, 523.25, 659.25, 783.99, 1046.5] : [392, 370, 329.63, 261.63];
    notes.forEach((note, i) => this.tone(note, 0.42, 'triangle', 0.16, i * 0.13));
  }

  click() {
    this.tone(880, 0.05, 'square', 0.045);
  }

  tone(frequency, seconds, type, volume, delay = 0) {
    if (!this.ctx || this.muted) return;
    const ctx = this.ctx;
    const t = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    osc.type = type;
    osc.frequency.value = frequency;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(volume, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + seconds);
    osc.connect(gain).connect(this.master);
    osc.start(t);
    osc.stop(t + seconds + 0.02);
  }

  toggleMute() {
    this.muted = !this.muted;
    if (this.muted) this.hush();
    return this.muted;
  }
}
