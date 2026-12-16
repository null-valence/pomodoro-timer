(function initAudioModule(global) {
  const Pomodoro = (global.Pomodoro = global.Pomodoro || {});

  let sharedAudioCtx = null;

  function getAudioContext() {
    const AudioContextClass = global.AudioContext || global.webkitAudioContext;
    if (!AudioContextClass) return null;
    if (!sharedAudioCtx) {
      sharedAudioCtx = new AudioContextClass();
    }
    if (sharedAudioCtx.state === "suspended") {
      sharedAudioCtx.resume().catch(() => {});
    }
    return sharedAudioCtx;
  }

  function playChime() {
    try {
      const ctx = getAudioContext();
      if (!ctx) return;

      const now = ctx.currentTime;
      const notes = [523.25, 659.25, 783.99];
      notes.forEach((freq, idx) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = "sine";
        osc.frequency.setValueAtTime(freq, now + idx * 0.14);

        gain.gain.setValueAtTime(0.0001, now + idx * 0.14);
        gain.gain.exponentialRampToValueAtTime(0.12, now + idx * 0.14 + 0.03);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + idx * 0.14 + 0.35);

        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(now + idx * 0.14);
        osc.stop(now + idx * 0.14 + 0.36);
      });
    } catch {
      // Ignore audio errors when blocked by browser autoplay policy
    }
  }

  class AmbientEngine {
    constructor() {
      this.activeNodes = null;
      this.currentType = "off";
      this.volume = 0.35;
      this.isPlaying = false;
    }

    setVolume(percent) {
      const normalized = Math.max(0, Math.min(100, Number(percent) || 0)) / 100;
      this.volume = normalized;
      if (this.activeNodes && this.activeNodes.masterGain) {
        try {
          const ctx = getAudioContext();
          if (ctx) {
            const target = this.getScaledVolume(this.currentType);
            this.activeNodes.masterGain.gain.setTargetAtTime(target, ctx.currentTime, 0.05);
          }
        } catch {
          // Ignore gain scheduling errors
        }
      }
    }

    getScaledVolume(type) {
      if (type === "brown") return this.volume * 0.45;
      if (type === "rain") return this.volume * 0.28;
      return this.volume * 0.16;
    }

    createNoiseBuffer(ctx, type) {
      const sampleRate = ctx.sampleRate || 44100;
      const length = sampleRate * 2;
      const buffer = ctx.createBuffer(1, length, sampleRate);
      const data = buffer.getChannelData(0);

      if (type === "brown") {
        let lastOut = 0;
        for (let i = 0; i < length; i += 1) {
          const white = Math.random() * 2 - 1;
          lastOut = (lastOut + 0.02 * white) / 1.02;
          data[i] = Math.max(-1, Math.min(1, lastOut * 3.2));
        }
      } else {
        for (let i = 0; i < length; i += 1) {
          data[i] = Math.random() * 2 - 1;
        }
      }
      return buffer;
    }

    start(type) {
      if (!type || type === "off") {
        this.stop();
        return false;
      }
      if (this.isPlaying && this.currentType === type) {
        return true;
      }
      this.stop();

      try {
        const ctx = getAudioContext();
        if (!ctx) return false;

        const source = ctx.createBufferSource();
        source.buffer = this.createNoiseBuffer(ctx, type);
        source.loop = true;

        const masterGain = ctx.createGain();
        masterGain.gain.setValueAtTime(0.0001, ctx.currentTime);
        masterGain.gain.setTargetAtTime(this.getScaledVolume(type), ctx.currentTime, 0.12);

        const extraNodes = [];
        let tailNode = source;

        if (type === "white") {
          const lp = ctx.createBiquadFilter();
          lp.type = "lowpass";
          lp.frequency.setValueAtTime(4800, ctx.currentTime);
          tailNode.connect(lp);
          tailNode = lp;
          extraNodes.push(lp);
        } else if (type === "brown") {
          const lp = ctx.createBiquadFilter();
          lp.type = "lowpass";
          lp.frequency.setValueAtTime(420, ctx.currentTime);
          tailNode.connect(lp);
          tailNode = lp;
          extraNodes.push(lp);
        } else if (type === "rain") {
          const hp = ctx.createBiquadFilter();
          hp.type = "highpass";
          hp.frequency.setValueAtTime(280, ctx.currentTime);

          const lp = ctx.createBiquadFilter();
          lp.type = "lowpass";
          lp.frequency.setValueAtTime(2200, ctx.currentTime);

          const modGain = ctx.createGain();
          modGain.gain.setValueAtTime(0.85, ctx.currentTime);

          const lfo = ctx.createOscillator();
          lfo.type = "sine";
          lfo.frequency.setValueAtTime(0.18, ctx.currentTime);
          const lfoDepth = ctx.createGain();
          lfoDepth.gain.setValueAtTime(0.15, ctx.currentTime);
          lfo.connect(lfoDepth);
          lfoDepth.connect(modGain.gain);
          lfo.start();

          tailNode.connect(hp);
          hp.connect(lp);
          lp.connect(modGain);
          tailNode = modGain;
          extraNodes.push(hp, lp, modGain, lfo, lfoDepth);
        }

        tailNode.connect(masterGain);
        masterGain.connect(ctx.destination);
        source.start();

        this.activeNodes = { source, masterGain, extraNodes };
        this.currentType = type;
        this.isPlaying = true;
        return true;
      } catch {
        this.activeNodes = null;
        this.isPlaying = false;
        return false;
      }
    }

    stop() {
      if (!this.activeNodes) {
        this.isPlaying = false;
        this.currentType = "off";
        return;
      }
      const { source, masterGain, extraNodes } = this.activeNodes;
      this.activeNodes = null;
      this.isPlaying = false;
      this.currentType = "off";

      try {
        source.stop();
        source.disconnect();
        masterGain.disconnect();
        for (const node of extraNodes) {
          if (typeof node.stop === "function") {
            try {
              node.stop();
            } catch {
              // Ignore already stopped oscillators
            }
          }
          if (typeof node.disconnect === "function") {
            node.disconnect();
          }
        }
      } catch {
        // Ignore teardown errors
      }
    }
  }

  Pomodoro.Audio = {
    playChime,
    AmbientEngine,
  };
})(window);
