/**
 * Smooth, glitch-free 10-second "We Wish You a Merry Christmas" (public domain)
 * Web Audio BGM player synced precisely to the 10-second greeting popup.
 *
 * Key guarantees:
 *  - Natural 120 BPM singing tempo (BEAT = 0.50s) spanning the full 0.0s -> 10.0s
 *    ("We wish you a Merry Christmas, we wish you a Merry Christmas, and a Happy New Year!")
 *  - Lean voice count with soft sine/triangle tones -> zero CPU underruns or stuttering.
 *  - Generation token + closed-context recovery -> safe under React StrictMode & fast clicks.
 */

const NOTE_HZ = {
  G2: 98.0,
  A2: 110.0,
  C3: 130.81,
  D3: 146.83,
  G3: 196.0,
  A3: 220.0,
  B3: 246.94,
  C4: 261.63,
  D4: 293.66,
  E4: 329.63,
  F4s: 369.99,
  G4: 392.0,
  A4: 440.0,
  B4: 493.88,
  D5: 587.33,
  G5: 783.99,
};

// Classic 120 BPM waltz pulse (19.6 beats * 0.50s = 9.8s + smooth tail = 10.0s)
const BEAT = 0.5;
export const BGM_DURATION_MS = 10000;

const MELODY = [
  // "We"
  { n: "D4", beat: 0.0, len: 0.92, vel: 0.85 },

  // "wish you a Mer-ry"
  { n: "G4", beat: 1.0, len: 0.92, vel: 0.95 },
  { n: "G4", beat: 2.0, len: 0.46, vel: 0.84 },
  { n: "A4", beat: 2.5, len: 0.46, vel: 0.86 },
  { n: "G4", beat: 3.0, len: 0.46, vel: 0.88 },
  { n: "F4s", beat: 3.5, len: 0.46, vel: 0.8 },

  // "Christ-mas, we"
  { n: "E4", beat: 4.0, len: 0.92, vel: 0.9 },
  { n: "E4", beat: 5.0, len: 0.92, vel: 0.84 },
  { n: "E4", beat: 6.0, len: 0.92, vel: 0.84 },

  // "wish you a Mer-ry"
  { n: "A4", beat: 7.0, len: 0.92, vel: 0.96 },
  { n: "A4", beat: 8.0, len: 0.46, vel: 0.86 },
  { n: "B4", beat: 8.5, len: 0.46, vel: 0.9 },
  { n: "A4", beat: 9.0, len: 0.46, vel: 0.88 },
  { n: "G4", beat: 9.5, len: 0.46, vel: 0.82 },

  // "Christ-mas, and a"
  { n: "F4s", beat: 10.0, len: 0.92, vel: 0.9 },
  { n: "D4", beat: 11.0, len: 0.92, vel: 0.82 },
  { n: "D4", beat: 12.0, len: 0.46, vel: 0.8 },
  { n: "D4", beat: 12.5, len: 0.46, vel: 0.82 },

  // "Hap-py New"
  { n: "E4", beat: 13.0, len: 0.92, vel: 0.9 },
  { n: "A4", beat: 14.0, len: 0.92, vel: 0.98 },
  { n: "F4s", beat: 15.0, len: 0.92, vel: 0.92 },

  // "Year!" (full warm resolving G major chord holding smoothly through 10.0s)
  { n: "G4", beat: 16.0, len: 3.6, vel: 1.0 },
  { n: "B4", beat: 16.18, len: 3.4, vel: 0.42 },
  { n: "D5", beat: 16.36, len: 3.2, vel: 0.36 },
  { n: "G5", beat: 16.58, len: 2.9, vel: 0.28 },
];

const CHORDS = [
  { bass: "G2", notes: ["G3", "B3", "D4"], beat: 0.0, len: 4.0 },
  { bass: "C3", notes: ["G3", "C4", "E4"], beat: 4.0, len: 3.0 },
  { bass: "A2", notes: ["A3", "C4", "E4"], beat: 7.0, len: 3.0 },
  { bass: "D3", notes: ["D4", "F4s", "A4"], beat: 10.0, len: 3.0 },
  { bass: "A2", notes: ["A3", "C4", "E4"], beat: 13.0, len: 2.0 },
  { bass: "D3", notes: ["D4", "F4s", "A4"], beat: 15.0, len: 1.0 },
  { bass: "G2", notes: ["G3", "B3", "D4"], beat: 16.0, len: 4.2 },
];

class ChristmasBgmPlayer {
  constructor() {
    this.ctx = null;
    this.master = null;
    this.endTimer = null;
    this.isPlaying = false;
    this.playId = 0;
  }

  ensureContext() {
    if (typeof window === "undefined") return false;
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return false;
    if (!this.ctx || this.ctx.state === "closed") {
      // Request a larger playback buffer so animations never cause audio micro-stutters
      try {
        this.ctx = new AudioCtx({ latencyHint: "playback" });
      } catch {
        this.ctx = new AudioCtx();
      }
    }
    return true;
  }

  /**
   * Silently unlocks AudioContext inside a user click gesture without playing notes yet,
   * so BGM can start on the exact frame the popup renders.
   */
  prime() {
    if (!this.ensureContext()) return;
    if (this.ctx.state === "suspended") {
      this.ctx.resume().catch(() => {});
    }
  }

  scheduleNotes(ctx, master, startAt, totalSec) {
    // Master envelope with crisp fade-in and gentle ending fade
    master.gain.setValueAtTime(0.0001, startAt);
    master.gain.linearRampToValueAtTime(0.76, startAt + 0.14);
    master.gain.setValueAtTime(0.76, startAt + totalSec - 1.15);
    master.gain.exponentialRampToValueAtTime(0.0001, startAt + totalSec - 0.03);

    // 1. Clear, warm felt-piano / music-box melody
    MELODY.forEach(({ n, beat, len, vel }) => {
      const freq = NOTE_HZ[n];
      if (!freq) return;
      const t0 = startAt + beat * BEAT;
      const dur = len * BEAT;

      const osc = ctx.createOscillator();
      const overtone = ctx.createOscillator();
      const env = ctx.createGain();
      const ovGain = ctx.createGain();

      osc.type = "sine";
      osc.frequency.setValueAtTime(freq, t0);
      overtone.type = "triangle";
      overtone.frequency.setValueAtTime(freq * 2, t0);

      const peak = 0.42 * vel;
      env.gain.setValueAtTime(0.0001, t0);
      env.gain.linearRampToValueAtTime(peak, t0 + 0.025);
      env.gain.exponentialRampToValueAtTime(peak * 0.52, t0 + Math.min(0.3, dur * 0.5));
      env.gain.exponentialRampToValueAtTime(0.0001, t0 + dur + 0.36);

      ovGain.gain.setValueAtTime(0.12 * vel, t0);
      ovGain.gain.exponentialRampToValueAtTime(0.0001, t0 + Math.min(0.28, dur * 0.65));

      osc.connect(env);
      overtone.connect(ovGain);
      ovGain.connect(env);
      env.connect(master);

      osc.start(t0);
      overtone.start(t0);
      osc.stop(t0 + dur + 0.42);
      overtone.stop(t0 + dur + 0.42);
    });

    // 2. Warm low-CPU sine/triangle pad chords & soft bass roots
    CHORDS.forEach(({ bass, notes, beat, len }) => {
      const cStart = startAt + beat * BEAT;
      const cDur = len * BEAT;

      const bassFreq = NOTE_HZ[bass];
      if (bassFreq) {
        const bOsc = ctx.createOscillator();
        const bEnv = ctx.createGain();
        bOsc.type = "sine";
        bOsc.frequency.setValueAtTime(bassFreq, cStart);
        bEnv.gain.setValueAtTime(0.0001, cStart);
        bEnv.gain.linearRampToValueAtTime(0.2, cStart + 0.12);
        bEnv.gain.setValueAtTime(0.16, cStart + Math.max(0.2, cDur - 0.35));
        bEnv.gain.exponentialRampToValueAtTime(0.0001, cStart + cDur + 0.35);
        bOsc.connect(bEnv);
        bEnv.connect(master);
        bOsc.start(cStart);
        bOsc.stop(cStart + cDur + 0.4);
      }

      notes.forEach((n) => {
        const freq = NOTE_HZ[n];
        if (!freq) return;
        const pOsc = ctx.createOscillator();
        const pEnv = ctx.createGain();
        pOsc.type = "triangle";
        pOsc.frequency.setValueAtTime(freq, cStart);
        pEnv.gain.setValueAtTime(0.0001, cStart);
        pEnv.gain.linearRampToValueAtTime(0.075, cStart + 0.2);
        pEnv.gain.setValueAtTime(0.062, cStart + Math.max(0.26, cDur - 0.35));
        pEnv.gain.exponentialRampToValueAtTime(0.0001, cStart + cDur + 0.38);
        pOsc.connect(pEnv);
        pEnv.connect(master);
        pOsc.start(cStart);
        pOsc.stop(cStart + cDur + 0.42);
      });
    });
  }

  stop() {
    this.playId += 1;
    window.clearTimeout(this.endTimer);
    this.endTimer = null;
    this.isPlaying = false;

    if (this.master && this.ctx && this.ctx.state !== "closed") {
      try {
        const now = this.ctx.currentTime;
        this.master.gain.cancelScheduledValues(now);
        this.master.gain.setValueAtTime(Math.max(this.master.gain.value, 0.0001), now);
        this.master.gain.exponentialRampToValueAtTime(0.0001, now + 0.18);
      } catch {
        // Ignore fade errors.
      }
      const oldMaster = this.master;
      this.master = null;
      window.setTimeout(() => {
        try {
          oldMaster.disconnect();
        } catch {
          // Ignore disconnect errors.
        }
      }, 240);
    }
  }

  /**
   * Starts the smooth 10-second "We Wish You a Merry Christmas" phrase immediately.
   * Call directly inside a click/tap handler whenever possible to unlock autoplay.
   */
  start(onEnded) {
    if (!this.ensureContext()) return Promise.resolve(false);

    // Stop any previous run without incrementing past our new token
    this.stop();
    const myId = this.playId;
    const ctx = this.ctx;

    const launch = () => {
      if (myId !== this.playId || ctx.state !== "running") return false;

      const startAt = ctx.currentTime + 0.12;
      const totalSec = BGM_DURATION_MS / 1000;

      const master = ctx.createGain();
      const warmth = ctx.createBiquadFilter();
      warmth.type = "lowpass";
      warmth.frequency.setValueAtTime(3600, startAt);
      warmth.Q.setValueAtTime(0.35, startAt);

      // Gentle dynamics compressor keeps audio rich, clear, and clip-free on all speakers
      const limiter = ctx.createDynamicsCompressor();
      limiter.threshold.setValueAtTime(-12, startAt);
      limiter.knee.setValueAtTime(16, startAt);
      limiter.ratio.setValueAtTime(3, startAt);
      limiter.attack.setValueAtTime(0.015, startAt);
      limiter.release.setValueAtTime(0.22, startAt);

      master.connect(warmth);
      warmth.connect(limiter);
      limiter.connect(ctx.destination);
      this.master = master;
      this.isPlaying = true;

      this.scheduleNotes(ctx, master, startAt, totalSec);

      this.endTimer = window.setTimeout(() => {
        if (myId !== this.playId) return;
        this.isPlaying = false;
        onEnded?.();
      }, BGM_DURATION_MS);

      return true;
    };

    if (ctx.state === "running") {
      return Promise.resolve(launch());
    }

    // Call resume synchronously within the current user gesture stack,
    // with a quick safety timeout so browsers that block autoplay immediately report false.
    return Promise.race([
      ctx
        .resume()
        .then(() => launch())
        .catch(() => false),
      new Promise((resolve) => window.setTimeout(() => resolve(false), 350)),
    ]);
  }
}

export const christmasBgm = new ChristmasBgmPlayer();
