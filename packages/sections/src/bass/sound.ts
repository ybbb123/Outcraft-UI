/**
 * Plays a loop and measures the low notes that are really in the sound at this moment.
 * Any music works. Give the file one spare bar at each end, and say where the loop starts and stops, in seconds.
 */
export interface Low { /** Loudness of everything under 110 Hz, 0 to about 1. */ level: number; /** Its pitch, or 0 when there is none. */ hertz: number }

export function createSound(src: string, from: number, to: number) {
  const ctx = new AudioContext(), rate = ctx.sampleRate;
  const make = (type: BiquadFilterType, frequency: number, q: number) => new BiquadFilterNode(ctx, { type, frequency, Q: q });
  const chain = (...nodes: AudioNode[]) => { nodes.reduce((a, b) => (a.connect(b), b)); };
  // Two ways through: whole, or with the bass cut away. Fading between them avoids a click.
  const input = new GainNode(ctx), whole = new GainNode(ctx), thin = new GainNode(ctx, { gain: 0 }), out = new GainNode(ctx, { gain: 0.8 }), finger = new GainNode(ctx, { gain: 0 });
  const limit = new DynamicsCompressorNode(ctx, { threshold: -6, ratio: 12, attack: 0.002, release: 0.12 });
  chain(input, whole, out);
  chain(input, make("highpass", 210, 0.54), make("highpass", 210, 1.3), thin, out);
  chain(out, limit, ctx.destination);
  // The picture waits as long as the headphones do, so wireless ones stay in step.
  const wait = new DelayNode(ctx, { maxDelayTime: 1 }), ear = new AnalyserNode(ctx, { fftSize: 8192 });
  chain(out, wait, make("lowpass", 110, 0.54), make("lowpass", 110, 1.3), ear);

  const heard = new Float32Array(ear.fftSize);
  let loop: AudioBufferSourceNode | null = null, music: Promise<AudioBuffer> | null = null, note: OscillatorNode | null = null, closed = false, wanted = false, at = 0, begun = 0, hertz = 0;
  const load = () => (music ??= fetch(src).then(r => { if (!r.ok) throw new Error(`${src}: ${r.status}`); return r.arrayBuffer(); }).then(b => ctx.decodeAudioData(b)).catch(e => { music = null; throw e; }));

  return {
    load,
    async play() {
      wanted = true;
      void ctx.resume();
      const buffer = await load();
      if (closed || !wanted || loop) return;
      loop = new AudioBufferSourceNode(ctx, { buffer, loop: true, loopStart: from, loopEnd: to });
      loop.connect(input);
      loop.start(0, from + at);
      begun = ctx.currentTime;
    },
    stop() {
      wanted = false;
      if (!loop) return;
      at = (at + ctx.currentTime - begun) % (to - from);
      loop.stop(); loop.disconnect(); loop = null;
    },
    bass(on: boolean) {
      whole.gain.setTargetAtTime(on ? 1 : 0, ctx.currentTime, 0.02);
      thin.gain.setTargetAtTime(on ? 0 : 1, ctx.currentTime, 0.02);
    },
    /** Hold a note of your own, and slide it while it sounds. */
    press(hertz: number) {
      void ctx.resume();
      if (!note) {
        note = new OscillatorNode(ctx, { frequency: hertz, periodicWave: ctx.createPeriodicWave([0, 0, 0, 0], [0, 1, 0.16, 0.07]) });
        note.connect(finger).connect(out);
        note.start();
      }
      note.frequency.setTargetAtTime(hertz, ctx.currentTime, 0.03);
      finger.gain.cancelScheduledValues(ctx.currentTime);
      finger.gain.setTargetAtTime(0.6, ctx.currentTime, 0.012);
    },
    release() { finger.gain.setTargetAtTime(0, ctx.currentTime, 0.09); },
    listen(): Low {
      wait.delayTime.value = Math.min(1, ctx.outputLatency || 0);
      ear.getFloatTimeDomainData(heard);
      const n = heard.length, recent = Math.round(rate * 0.045);
      let sum = 0, first = -1, last = -1, turns = -1;
      for (let i = n - recent; i < n; i++) sum += heard[i]! * heard[i]!;
      // Pitch from the time between upward crossings: steadier than a spectrum this far down.
      for (let i = n - Math.min(n, Math.round(rate * 0.13)) + 1; i < n; i++) {
        const a = heard[i - 1]!, b = heard[i]!;
        if (a < 0 && b >= 0) { last = i - b / (b - a); if (first < 0) first = last; turns++; }
      }
      const level = Math.min(1, Math.sqrt(sum / recent) * 1.9);
      // A drum and a note together can confuse the count, so a pitch that can't be bass keeps the last good one.
      const heardAt = turns > 1 ? (turns * rate) / (last - first) : 0;
      if (heardAt > 25 && heardAt < 75) hertz = heardAt;
      if (level < 0.04) hertz = 0;
      return { level, hertz };
    },
    close() { closed = true; void ctx.close(); },
  };
}
export type Sound = ReturnType<typeof createSound>;
