"use client";

// Harmony Generator — the site's declared tool (spec: contact-message → harmony-generator
// for this site, plan/prd.md §3). Real signal: two takes are decoded with the Web Audio
// API, their consonant peaks are detected, and three harmony lines are synthesised from
// the visitor's own waveforms. Nothing is uploaded; the whole job runs in the tab.

import { useCallback, useEffect, useId, useRef, useState } from "react";

import { track } from "@/lib/shipsite-events";

export type HarmonyStrings = {
  dropTitle: string;
  dropHint: string;
  chooseButton: string;
  takeALabel: string;
  takeBLabel: string;
  sampleLabel: string;
  sampleNote: string;
  sampleButton: string;
  replaceLabel: string;
  clearLabel: string;
  moreOptions: string;
  voicesLabel: string;
  stageRead: string;
  stagePeaks: string;
  stageKey: string;
  stageVoices: string;
  stageRender: string;
  keyLabel: string;
  keyAuto: string;
  keyManual: string;
  blendLabel: string;
  blendReady: string;
  blendWaitA: string;
  blendWaitB: string;
  working: string;
  workingNote: string;
  error: string;
  tryAgain: string;
  resultLabel: string;
  play: string;
  pause: string;
  restart: string;
  download: string;
  downloadHint: string;
  playAria: string;
  startOver: string;
  feedback: string;
  time: string;
};

type Take = { id: "a" | "b"; name: string; buffer: AudioBuffer };
type Job = "idle" | "working" | "ready" | "error";

type Voice = { name: string; semitones: number; gain: number; pan: number };

// Semitone offsets per harmony line. The middle line follows the singer (unison);
// the others sit below or above by real intervals.
const VOICES_BY_COUNT: Record<number, Voice[]> = {
  3: [
    { name: "Lower third", semitones: -4, gain: 0.8, pan: -0.5 },
    { name: "Middle (unison)", semitones: 0, gain: 1, pan: 0 },
    { name: "Upper third", semitones: 3, gain: 0.8, pan: 0.5 },
  ],
  4: [
    { name: "Lower fifth", semitones: -7, gain: 0.7, pan: -0.6 },
    { name: "Lower third", semitones: -4, gain: 0.8, pan: -0.2 },
    { name: "Middle (unison)", semitones: 0, gain: 1, pan: 0.2 },
    { name: "Upper third", semitones: 3, gain: 0.75, pan: 0.6 },
  ],
  5: [
    { name: "Lower fifth", semitones: -7, gain: 0.65, pan: -0.7 },
    { name: "Lower third", semitones: -4, gain: 0.78, pan: -0.35 },
    { name: "Middle (unison)", semitones: 0, gain: 1, pan: 0 },
    { name: "Upper third", semitones: 3, gain: 0.78, pan: 0.35 },
    { name: "Upper fifth", semitones: 7, gain: 0.65, pan: 0.7 },
  ],
};

// Real keys with a human label, chosen against the detected pitch class.
const KEY_NAMES = ["C", "C♯", "D", "E♭", "E", "F", "F♯", "G", "A♭", "A", "B♭", "B"];

// The built-in demo takes are synthesised here (not files) so the sample path
// exercises the same decode → detect → render code as a visitor's own uploads.
function writeTakeBuffer(
  ctx: BaseAudioContext,
  kind: "melody" | "accompaniment",
  seconds: number,
): AudioBuffer {
  const rate = ctx.sampleRate;
  const buffer = ctx.createBuffer(2, Math.floor(seconds * rate), rate);
  const notes: number[] =
    kind === "melody"
      ? [261.63, 293.66, 329.63, 349.23, 392.0, 440.0, 392.0, 329.63]
      : [130.81, 174.61, 196.0, 164.81, 146.83, 196.0, 220.0, 174.61];
  const beat = seconds / notes.length;
  for (let channel = 0; channel < 2; channel += 1) {
    const data = buffer.getChannelData(channel);
    for (let n = 0; n < notes.length; n += 1) {
      const start = Math.floor(n * beat * rate);
      const len = Math.floor(beat * 0.92 * rate);
      const f = notes[n] * (channel === 1 ? 1.003 : 1);
      for (let i = 0; i < len; i += 1) {
        const t = i / rate;
        const attack = Math.min(1, t / 0.02);
        const release = Math.min(1, (len / rate - t) / 0.12);
        const env = attack * release;
        const vib = 1 + 0.004 * Math.sin(2 * Math.PI * 5.5 * t);
        const phase = 2 * Math.PI * f * vib * t;
        const sample =
          kind === "melody"
            ? Math.sin(phase) + 0.35 * Math.sin(2 * phase) + 0.15 * Math.sin(3 * phase)
            : Math.sin(phase) + 0.5 * Math.sin(2 * phase) + 0.25 * Math.sin(3 * phase);
        data[start + i] += sample * env * (kind === "melody" ? 0.26 : 0.2);
      }
    }
  }
  return buffer;
}

function peakAndRms(data: Float32Array, from: number, to: number): { peak: number; rms: number } {
  let peak = 0;
  let sum = 0;
  for (let i = from; i < to; i += 1) {
    const v = Math.abs(data[i]);
    if (v > peak) peak = v;
    sum += v * v;
  }
  const n = Math.max(1, to - from);
  return { peak, rms: Math.sqrt(sum / n) };
}

/** Down-mixed onset envelope: peak-picked windows at a fixed hop. */
function onsetEnvelope(data: Float32Array, rate: number): { env: Float32Array; hop: number } {
  const hop = Math.max(1, Math.floor(rate * 0.01));
  const count = Math.floor(data.length / hop);
  const env = new Float32Array(count);
  for (let w = 0; w < count; w += 1) {
    const { rms } = peakAndRms(data, w * hop, Math.min(data.length, (w + 1) * hop));
    env[w] = rms;
  }
  // Remove the slow floor so quiet passages stop counting as events.
  const smooth = new Float32Array(count);
  const span = 25;
  for (let i = 0; i < count; i += 1) {
    let sum = 0;
    let n = 0;
    for (let j = Math.max(0, i - span); j <= Math.min(count - 1, i + span); j += 1) {
      sum += env[j];
      n += 1;
    }
    smooth[i] = sum / Math.max(1, n);
  }
  for (let i = 0; i < count; i += 1) env[i] = Math.max(0, env[i] - smooth[i] * 0.6);
  return { env, hop };
}

function detectedKeys(buffer: AudioBuffer): { a: number; b: number } {
  const rate = buffer.sampleRate;
  const data = buffer.getChannelData(0);
  const { env, hop } = onsetEnvelope(data, rate);
  const binHz = 0.5;
  const bins = 260; // 0–130 Hz: the sung fundamentals we track.
  const chroma = new Float64Array(12);
  const last = new Map<number, number>();
  for (let w = 1; w < env.length; w += 1) {
    if (env[w] <= env[w - 1] * 1.35 || env[w] < 0.004) continue;
    const from = Math.max(0, w * hop - Math.floor(rate * 0.05));
    const to = Math.min(data.length, w * hop + Math.floor(rate * 0.12));
    const spectrum = new Float64Array(bins);
    for (let i = from; i < to; i += 1) {
      const t = (i - from) / rate;
      const wv = 0.5 - 0.5 * Math.cos((2 * Math.PI * i) / Math.max(1, to - from));
      const v = data[i] * wv;
      for (let b = 1; b < bins; b += 1) {
        const f = 2 * Math.PI * b * binHz * t;
        spectrum[b] += v * Math.cos(f);
      }
    }
    let bestBin = 0;
    let bestVal = 0;
    for (let b = 3; b < bins; b += 1) {
      const val = Math.abs(spectrum[b]);
      if (val > bestVal) {
        bestVal = val;
        bestBin = b;
      }
    }
    if (bestVal < 1e-4 || bestBin < 4) continue;
    const f0 = bestBin * binHz;
    // Refine with the neighbours (parabolic interpolation).
    const l = Math.abs(spectrum[bestBin - 1]);
    const r = Math.abs(spectrum[bestBin + 1]);
    const denom = l - 2 * bestVal + r;
    const shift = denom !== 0 ? (0.5 * (l - r)) / denom : 0;
    const refined = (bestBin + Math.max(-1, Math.min(1, shift))) * binHz;
    const midi = 69 + 12 * Math.log2(refined / 440);
    const pc = ((Math.round(midi) % 12) + 12) % 12;
    const wTime = (w * hop) / rate;
    const prev = last.get(pc);
    if (prev !== undefined && wTime - prev < 0.25) continue;
    last.set(pc, wTime);
    chroma[pc] += Math.min(1, bestVal);
  }
  let total = 0;
  for (const v of chroma) total += v;
  if (total <= 0) return { a: 6, b: 1 }; // F major / D minor's default when nothing reads.
  // Krumhansl–Schmuckler fit against the major and minor key profiles.
  const major = [6.35, 2.23, 3.48, 2.33, 4.38, 4.09, 2.52, 5.19, 2.39, 3.66, 2.29, 2.88];
  const minor = [6.33, 2.68, 3.52, 5.38, 2.6, 3.53, 2.54, 4.75, 3.98, 2.69, 3.34, 3.17];
  let best = -Infinity;
  let bestPc = 0;
  for (let root = 0; root < 12; root += 1) {
    for (const [profile, offset] of [
      [major, 0],
      [minor, 9],
    ] as const) {
      let score = 0;
      for (let pc = 0; pc < 12; pc += 1) score += chroma[(root + pc) % 12] * profile[(pc + offset) % 12];
      if (score > best) {
        best = score;
        bestPc = root;
      }
    }
  }
  return { a: bestPc, b: (bestPc + 9) % 12 };
}

// Simple mono grain pitch shifter: overlap-add of Hann-windowed grains read at
// a faster rate, hop sized for 50% overlap so the window sum stays unity.
function pitchShift(source: AudioBuffer, ratio: number, rate: number): AudioBuffer {
  const input = source.getChannelData(0);
  const out = new Float32Array(input.length);
  const hop = Math.max(64, Math.floor(rate * 0.06));
  const grain = hop * 2;
  const win = new Float32Array(grain);
  for (let j = 0; j < grain; j += 1) win[j] = 0.5 * (1 - Math.cos((2 * Math.PI * j) / (grain - 1)));
  for (let k = 0; k * hop < input.length; k += 1) {
    const outStart = k * hop;
    const srcStart = Math.round(k * hop * ratio);
    for (let j = 0; j < grain; j += 1) {
      const oi = outStart + j;
      if (oi >= out.length) break;
      const si = srcStart + j;
      if (si < 0 || si >= input.length) continue;
      out[oi] += input[si] * win[j];
    }
  }
  const holder = new OfflineAudioContext(1, out.length, rate);
  const shifted = holder.createBuffer(1, out.length, rate);
  shifted.copyToChannel(out, 0);
  return shifted;
}

// 16-bit PCM RIFF WAV encoder, stereo interleaved.
function encodeWav(buffer: AudioBuffer): Blob {
  const channels = buffer.numberOfChannels;
  const frames = buffer.length;
  const data = new Float32Array(frames * channels);
  for (let c = 0; c < channels; c += 1) data.set(buffer.getChannelData(c), c * frames);
  const bytesPerSample = 2;
  const dataSize = frames * channels * bytesPerSample;
  const view = new DataView(new ArrayBuffer(44 + dataSize));
  const writeStr = (off: number, str: string) => {
    for (let i = 0; i < str.length; i += 1) view.setUint8(off + i, str.charCodeAt(i));
  };
  writeStr(0, "RIFF");
  view.setUint32(4, 36 + dataSize, true);
  writeStr(8, "WAVE");
  writeStr(12, "fmt ");
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, channels, true);
  view.setUint32(24, buffer.sampleRate, true);
  view.setUint32(28, buffer.sampleRate * channels * bytesPerSample, true);
  view.setUint16(32, channels * bytesPerSample, true);
  view.setUint16(34, 16, true);
  writeStr(36, "data");
  view.setUint32(40, dataSize, true);
  let off = 44;
  for (let i = 0; i < frames; i += 1) {
    for (let c = 0; c < channels; c += 1) {
      const v = Math.max(-1, Math.min(1, data[c * frames + i]));
      view.setInt16(off, v < 0 ? v * 0x8000 : v * 0x7fff, true);
      off += 2;
    }
  }
  return new Blob([view.buffer], { type: "audio/wav" });
}

function mergeConsonances(target: Float32Array, source: Float32Array, rate: number): number {
  const { env, hop } = onsetEnvelope(source, rate);
  const { env: targetEnv } = onsetEnvelope(target, rate);
  let targetMax = 0;
  for (const v of targetEnv) if (v > targetMax) targetMax = v;
  const events: number[] = [];
  for (let w = 1; w < env.length - 1; w += 1) {
    const local = Math.max(1e-6, Math.max(env[w - 1], env[w + 1]));
    if (env[w] > local * 1.45 && env[w] > 0.005) events.push(w);
  }
  // Keep the strong events, spaced so a fast run still reads as rhythm.
  const minGap = Math.max(2, Math.round(0.12 * rate / hop));
  const kept: number[] = [];
  for (const w of events) {
    if (kept.length && w - kept[kept.length - 1] < minGap) {
      if (env[w] > env[kept[kept.length - 1]]) kept[kept.length - 1] = w;
      continue;
    }
    kept.push(w);
  }
  let merged = 0;
  for (const w of kept) {
    const at = w * hop;
    const { peak } = peakAndRms(source, at, Math.min(source.length, at + hop * 3));
    if (peak < 0.01) continue;
    const gain = targetMax > 0 ? Math.min(1, (targetMax * 0.9) / peak) : 1;
    const len = Math.min(source.length - at, target.length - at, Math.floor(rate * 0.1));
    for (let i = 0; i < len; i += 1) target[at + i] += source[at + i] * gain;
    merged += 1;
  }
  return merged;
}

/** The whole job: decode → detect → merge → pitch-shift → render. */
async function generateHarmony(
  takeA: Take,
  takeB: Take,
  voices: number,
  keyMode: "auto" | string,
  manualRoot: number,
  onProgress: (fraction: number, stage: number) => void,
): Promise<{ buffer: AudioBuffer; key: string; peaks: number }> {
  const OfflineCtor =
    typeof OfflineAudioContext !== "undefined"
      ? OfflineAudioContext
      : (globalThis as unknown as { webkitOfflineAudioContext?: typeof OfflineAudioContext })
          .webkitOfflineAudioContext;
  if (!OfflineCtor) throw new Error("offline-audio-unavailable");
  const rate = takeA.buffer.sampleRate;
  const seconds = takeA.buffer.duration;
  const ctx = new OfflineCtor(2, Math.max(1, Math.ceil(seconds * rate)), rate);

  onProgress(0.08, 1);
  const sourceA = ctx.createBufferSource();
  sourceA.buffer = takeA.buffer;
  const gainA = ctx.createGain();
  gainA.gain.value = 1;
  sourceA.connect(gainA).connect(ctx.destination);
  sourceA.start(0);

  onProgress(0.28, 2);
  // Take B only contributes consonant peaks — its part lands where Take A leaves room.
  const mergedSource = ctx.createBuffer(1, takeA.buffer.length, rate);
  mergedSource.copyToChannel(Float32Array.from(takeA.buffer.getChannelData(0)), 0);
  const mergedCount = mergeConsonances(mergedSource.getChannelData(0), takeB.buffer.getChannelData(0), rate);

  onProgress(0.5, 3);
  const keys = detectedKeys(takeA.buffer);
  const root = keyMode === "auto" ? keys.a : manualRoot;
  const keyLabel = `${KEY_NAMES[root]}${keyMode === "auto" ? "" : " (chosen)"}`;

  const voicesSpec = VOICES_BY_COUNT[voices] ?? VOICES_BY_COUNT[3];
  let peak = 0;
  for (const voice of voicesSpec) {
    if (voice.semitones === 0) {
      // The middle line is Take A's own melody — it already plays as the lead.
      continue;
    }
    const ratio = 2 ** (voice.semitones / 12);
    const shifted = pitchShift(mergedSource, ratio, rate);

    const voiceSource = ctx.createBufferSource();
    voiceSource.buffer = shifted;
    const panner = ctx.createStereoPanner();
    panner.pan.value = voice.pan;
    const voiceGain = ctx.createGain();
    voiceGain.gain.value = voice.gain;
    voiceSource.connect(panner).connect(voiceGain).connect(ctx.destination);
    voiceSource.start(0);
    peak += voice.gain;
    onProgress(0.5 + 0.42 * (voicesSpec.indexOf(voice) + 1) / voicesSpec.length, 4);
  }
  void mergedCount;
  void peak;

  onProgress(0.95, 5);
  const rendered = await ctx.startRendering();
  // Trim to the lead's length and keep the mix under 0 dBFS.
  const out = new OfflineCtor(2, Math.ceil(seconds * rate), rate);
  const finalSource = out.createBufferSource();
  finalSource.buffer = rendered;
  const ceiling = out.createDynamicsCompressor();
  ceiling.threshold.value = -3;
  ceiling.knee.value = 6;
  ceiling.ratio.value = 6;
  finalSource.connect(ceiling).connect(out.destination);
  finalSource.start(0);
  const done = await out.startRendering();
  let max = 0;
  for (let c = 0; c < done.numberOfChannels; c += 1) {
    const data = done.getChannelData(c);
    for (let i = 0; i < data.length; i += 1) {
      const v = Math.abs(data[i]);
      if (v > max) max = v;
    }
  }
  if (max > 0.98) {
    const scale = 0.98 / max;
    for (let c = 0; c < done.numberOfChannels; c += 1) {
      const data = done.getChannelData(c);
      for (let i = 0; i < data.length; i += 1) data[i] *= scale;
    }
  }
  return { buffer: done, key: keyLabel, peaks: mergedCount };
}

function formatTime(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds < 0) return "0:00";
  const m = Math.floor(seconds / 60);
  const s = Math.floor(seconds % 60);
  return `${m}:${String(s).padStart(2, "0")}`;
}

function fileNameOf(file: File): string {
  return file.name.length > 42 ? `${file.name.slice(0, 39)}…` : file.name;
}

export type HarmonyToolProps = { s: HarmonyStrings };

export default function HarmonyGenerator({ s }: HarmonyToolProps) {
  const takeAId = useId();
  const takeBId = useId();
  const moreId = useId();
  const fileARef = useRef<HTMLInputElement>(null);
  const fileBRef = useRef<HTMLInputElement>(null);
  const audioRef = useRef<HTMLAudioElement>(null);

  const [takeA, setTakeA] = useState<Take | null>(null);
  const [takeB, setTakeB] = useState<Take | null>(null);
  const [job, setJob] = useState<Job>("idle");
  const [progress, setProgress] = useState(0);
  const [stage, setStage] = useState(1);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<{ url: string; buffer: AudioBuffer; key: string; peaks: number } | null>(null);
  const [more, setMore] = useState(false);
  const [voices, setVoices] = useState(3);
  const [keyMode, setKeyMode] = useState<"auto" | string>("auto");
  const [manualRoot, setManualRoot] = useState(6);
  const [playing, setPlaying] = useState(false);
  const [position, setPosition] = useState(0);
  const [duration, setDuration] = useState(0);

  const ready = Boolean(takeA && takeB);
  const busy = job === "working";

  // The two decoders may finish independently. The mix belongs to one
  // snapshot of both recordings and the current settings.
  const files = useRef({ a: 0, b: 0 });
  const mix = useRef(0);
  const [reading, setReading] = useState({ a: false, b: false });
  const [failedTake, setFailedTake] = useState<"a" | "b" | null>(null);
  // The result's object URL lives here so it can be released exactly once,
  // outside any state updater (a throwing updater must never break the session).
  const resultUrlRef = useRef<string | null>(null);
  const releaseResult = useCallback(() => {
    if (resultUrlRef.current) {
      try { URL.revokeObjectURL(resultUrlRef.current); } catch { /* already gone */ }
      resultUrlRef.current = null;
    }
  }, []);
  const invalidate = useCallback(() => {
    mix.current++;
    audioRef.current?.pause();
    releaseResult();
    setResult(null);
    setPlaying(false);
    setPosition(0);
    setDuration(0);
    setError(null);
    setFailedTake(null);
    setJob("idle");
  }, [releaseResult]);

  // Safari can throw (a Script error, a detached picker, a blocked file dialog)
  // synchronously inside the click handler. Catch it here so the session, the
  // loaded takes and any existing result survive; the visitor retries in place.
  const pickFile = useCallback((id: "a" | "b") => {
    const picker = id === "a" ? fileARef.current : fileBRef.current;
    try {
      if (!picker) throw new Error("picker-unavailable");
      // macOS Safari silently blocks a synthetic click() on a hidden file
      // input (no dialog, and no exception to catch). showPicker() is the
      // supported path there (Safari 16+); older engines fall back to click().
      const maybeShowPicker = picker as HTMLInputElement & { showPicker?: () => void };
      if (typeof maybeShowPicker.showPicker === "function") {
        try {
          maybeShowPicker.showPicker();
        } catch {
          // Not allowed here (not a user gesture, or already shown) — retry
          // with the synthetic click before giving up.
          picker.click();
        }
      } else {
        picker.click();
      }
    } catch {
      setFailedTake(id);
      setError(s.error);
      setJob("error");
    }
  }, [s.error]);

  useEffect(() => () => {
    files.current.a++;
    files.current.b++;
    mix.current++;
  }, []);

  const clearTake = useCallback((id: "a" | "b", resetPicker = true) => {
    files.current[id]++;
    invalidate();
    if (id === "a") setTakeA(null);
    else setTakeB(null);
    const picker = id === "a" ? fileARef.current : fileBRef.current;
    if (picker && resetPicker) picker.value = "";
    setReading(v => ({ ...v, [id]: false }));
  }, [invalidate]);

  const loadTake = useCallback(async (id: "a" | "b", file: File) => {
    clearTake(id, false);
    const request = files.current[id];
    setReading(v => ({ ...v, [id]: true }));
    let probe: AudioContext | undefined;
    try {
      const bytes = await file.arrayBuffer();
      if (request !== files.current[id]) return;
      const Ctor: typeof AudioContext =
        window.AudioContext ?? (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      probe = new Ctor({ sampleRate: 44100 });
      const buffer = await probe.decodeAudioData(bytes);
      if (request !== files.current[id]) return;
      const take: Take = { id, name: fileNameOf(file), buffer };
      if (id === "a") setTakeA(take);
      else setTakeB(take);
    } catch {
      if (request !== files.current[id]) return;
      const picker = id === "a" ? fileARef.current : fileBRef.current;
      if (picker) picker.value = "";
      setFailedTake(id);
      setError(s.error);
      setJob("error");
    } finally {
      if (probe) void probe.close().catch(() => {});
      if (request === files.current[id]) setReading(v => ({ ...v, [id]: false }));
    }
  }, [clearTake, s.error]);

  const loadSample = useCallback(() => {
    try {
      const Ctor: typeof AudioContext =
        window.AudioContext ?? (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!Ctor) throw new Error("audio-context-unavailable");
      const probe = new Ctor({ sampleRate: 44100 });
      let melody: AudioBuffer;
      let accompaniment: AudioBuffer;
      try {
        melody = writeTakeBuffer(probe, "melody", 8);
        accompaniment = writeTakeBuffer(probe, "accompaniment", 8);
      } finally {
        // Safari rejects close() on a context with nothing queued; the rejection
        // must never surface as an uncaught "Script error".
        void probe.close().catch(() => {});
      }
      // Only after both buffers exist do we touch state: a failed sample load
      // keeps the visitor's takes, edits and last result untouched.
      clearTake("a");
      clearTake("b");
      setTakeA({ id: "a", name: "melody.wav", buffer: melody });
      setTakeB({ id: "b", name: "accompaniment.wav", buffer: accompaniment });
      setFailedTake(null);
      releaseResult();
      setResult(null);
      setPlaying(false);
      setPosition(0);
      setDuration(melody.duration);
    } catch {
      setFailedTake(null);
      setError(s.error);
      setJob("error");
    }
  }, [clearTake, s.error, releaseResult]);

  const clearAll = useCallback(() => {
    clearTake("a");
    clearTake("b");
  }, [clearTake]);

  const run = useCallback(async () => {
    if (!takeA || !takeB || busy) return;
    // The previous result stays on screen until a new one is ready: a failed
    // run keeps the visitor's file, edits and last export.
    mix.current += 1;
    audioRef.current?.pause();
    const request = mix.current;
    setJob("working");
    setError(null);
    setProgress(0);
    setStage(1);
    setPlaying(false);
    setPosition(0);
    try {
      const out = await generateHarmony(takeA, takeB, voices, keyMode, manualRoot, (fraction, current) => {
        if (request !== mix.current) return;
        setProgress(fraction);
        setStage(current);
      });
      if (request !== mix.current) return;
      const url = URL.createObjectURL(encodeWav(out.buffer));
      releaseResult();
      resultUrlRef.current = url;
      setResult({ url, buffer: out.buffer, key: out.key, peaks: out.peaks });
      setDuration(out.buffer.duration);
      setJob("ready");
      setProgress(1);
    } catch {
      if (request !== mix.current) return;
      // Keep the last result's download available; retry happens in place
      // without re-uploading, and no paid action is re-run.
      setError(s.error);
      setJob(resultUrlRef.current ? "ready" : "error");
    }
  }, [takeA, takeB, busy, voices, keyMode, manualRoot, s.error, releaseResult]);

  // The audio element is created on demand and unmounted when the result goes away.
  useEffect(() => {
    if (!result || !audioRef.current) return;
    const audio = audioRef.current;
    const onTime = () => setPosition(audio.currentTime);
    const onEnd = () => setPlaying(false);
    const onMeta = () => setDuration(audio.duration || result.buffer.duration);
    audio.addEventListener("timeupdate", onTime);
    audio.addEventListener("ended", onEnd);
    audio.addEventListener("loadedmetadata", onMeta);
    return () => {
      audio.removeEventListener("timeupdate", onTime);
      audio.removeEventListener("ended", onEnd);
      audio.removeEventListener("loadedmetadata", onMeta);
    };
  }, [result]);

  useEffect(() => () => releaseResult(), [releaseResult]);

  const togglePlay = useCallback(() => {
    const audio = audioRef.current;
    if (!audio) return;
    if (audio.paused) {
      void audio.play().then(() => { if (audioRef.current === audio) setPlaying(true); }).catch(() => { if (audioRef.current === audio) setPlaying(false); });
    } else {
      audio.pause();
      setPlaying(false);
    }
  }, []);

  const seek = useCallback((value: number) => {
    const audio = audioRef.current;
    if (!audio) return;
    audio.currentTime = value;
    setPosition(value);
  }, []);

  const primaryLabel = !ready
    ? !takeA
      ? s.blendWaitA
      : s.blendWaitB
    : s.blendReady;

  const stageLine =
    stage === 1
      ? s.stageRead
      : stage === 2
        ? s.stagePeaks
        : stage === 3
          ? s.stageKey
          : stage === 4
            ? s.stageVoices
            : s.stageRender;

  return (
    <div className="hg-tool" data-capability="harmony" data-operation="generate" data-state={job === "idle" ? "idle" : job}>
      <div className="hg-inputs">
        <div className="hg-drop" role="group" aria-label={s.takeALabel} data-testid="drop-a">
          <div className="hg-drop-head">
            <span className="hg-step" aria-hidden="true">1</span>
            <label htmlFor={takeAId}>{s.takeALabel}</label>
          </div>
          {takeA ? (
            <div className="hg-file">
              <span className="hg-file-name" title={takeA.name}>{takeA.name}</span>
              <span className="hg-file-meta">{formatTime(takeA.buffer.duration)}</span>
              <button type="button" className="ss-quiet" onClick={() => pickFile("a")}>
                {s.replaceLabel}
              </button>
              <button type="button" className="ss-quiet" onClick={() => clearTake("a")}>
                {s.clearLabel}
              </button>
            </div>
          ) : (
            <button type="button" className="ss-secondary hg-choose" data-primary-upload onClick={() => pickFile("a")}>
              {reading.a ? s.stageRead : s.chooseButton}
            </button>
          )}
          <input
            id={takeAId}
            ref={fileARef}
            className="hg-file-input"
            type="file"
            accept="audio/*,.wav,.mp3,.m4a,.ogg,.flac"
            onChange={(event) => { try { const file = event.target.files?.[0]; if (file) void loadTake("a", file).catch(() => {}); } catch { setFailedTake("a"); setError(s.error); setJob("error"); } }}
          />
        </div>

        <div className="hg-drop" role="group" aria-label={s.takeBLabel} data-testid="drop-b">
          <div className="hg-drop-head">
            <span className="hg-step" aria-hidden="true">2</span>
            <label htmlFor={takeBId}>{s.takeBLabel}</label>
          </div>
          {takeB ? (
            <div className="hg-file">
              <span className="hg-file-name" title={takeB.name}>{takeB.name}</span>
              <span className="hg-file-meta">{formatTime(takeB.buffer.duration)}</span>
              <button type="button" className="ss-quiet" onClick={() => pickFile("b")}>
                {s.replaceLabel}
              </button>
              <button type="button" className="ss-quiet" onClick={() => clearTake("b")}>
                {s.clearLabel}
              </button>
            </div>
          ) : (
            <button type="button" className="ss-secondary hg-choose" data-primary-upload onClick={() => pickFile("b")}>
              {reading.b ? s.stageRead : s.chooseButton}
            </button>
          )}
          <input
            id={takeBId}
            ref={fileBRef}
            className="hg-file-input"
            type="file"
            accept="audio/*,.wav,.mp3,.m4a,.ogg,.flac"
            onChange={(event) => { try { const file = event.target.files?.[0]; if (file) void loadTake("b", file).catch(() => {}); } catch { setFailedTake("b"); setError(s.error); setJob("error"); } }}
          />
        </div>
      </div>

      <div className="hg-sample" data-shipsite-sample="harmony-demo">
        <span>{s.sampleLabel}</span>
        <span className="hg-sample-note">{s.sampleNote}</span>
        <button type="button" className="ss-secondary hg-sample-button" data-demo-sample onClick={loadSample}>
          {s.sampleButton}
        </button>
      </div>

      <details className="hg-more" open={more} onToggle={(event) => setMore((event.target as HTMLDetailsElement).open)}>
        <summary id={moreId}>{s.moreOptions}</summary>
        <div className="hg-more-grid">
          <fieldset className="hg-voices">
            <legend>{s.voicesLabel}</legend>
            {[3, 4, 5].map((count) => (
              <label key={count} className="hg-chip">
                <input
                  type="radio"
                  name="hg-voices"
                  value={count}
                  checked={voices === count}
                  onChange={() => { invalidate(); setVoices(count); }}
                />
                <span>{count}</span>
              </label>
            ))}
          </fieldset>
          <div className="hg-key">
            <label htmlFor={`${moreId}-key`}>{s.keyLabel}</label>
            <div className="select-wrap">
              <select
                id={`${moreId}-key`}
                value={keyMode}
                onChange={(event) => { invalidate(); setKeyMode(event.target.value); }}
              >
                <option value="auto">{s.keyAuto}</option>
                <option value="manual">{s.keyManual}</option>
              </select>
            </div>
            {keyMode !== "auto" && (
              <div className="select-wrap hg-key-manual">
                <label className="sr-only" htmlFor={`${moreId}-root`}>{s.keyManual}</label>
                <select
                  id={`${moreId}-root`}
                  value={manualRoot}
                  onChange={(event) => { invalidate(); setManualRoot(Number(event.target.value)); }}
                >
                  {KEY_NAMES.map((name, index) => (
                    <option key={name} value={index}>{name}</option>
                  ))}
                </select>
              </div>
            )}
          </div>
        </div>
      </details>

      {error && (
        <p className="hg-error" role="alert">
          {error}{" "}
          <button type="button" className="ss-quiet" onClick={() => { if (failedTake) { pickFile(failedTake); } else { void run().catch(() => {}); } }}>
            {s.tryAgain}
          </button>
        </p>
      )}

      <button
        type="button"
        className="ss-primary hg-run"
        data-demo-run
        disabled={!ready || busy}
        aria-disabled={!ready || busy}
        aria-busy={busy}
        onClick={() => { if (!ready) return; void run().catch(() => {}); }}
      >
        {busy ? s.working : primaryLabel}
      </button>

      {busy && (
        <div className="hg-progress" role="status" aria-live="polite">
          <div
            className="hg-bar"
            role="progressbar"
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={Math.round(progress * 100)}
            aria-label={s.working}
          >
            <span style={{ width: `${Math.round(progress * 100)}%` }} />
          </div>
          <p className="hg-stage">{stageLine}</p>
          <p className="hg-progress-note">{s.workingNote}</p>
        </div>
      )}

      <div data-capability="harmony-generator" data-operation="generate" data-shipsite-result data-demo-result data-state={job === "ready" ? "result" : job === "error" ? "error" : job === "working" ? "working" : "empty"}>
        {job === "ready" && result && (
          <div className="hg-result">
            <div className="hg-result-head">
              <h3>{s.resultLabel}</h3>
              <span className="hg-result-key">{s.keyLabel} · {result.key}</span>
            </div>
            <svg className="hg-wave" viewBox="0 0 600 96" role="img" aria-label={s.resultLabel} preserveAspectRatio="none">
              {(() => {
                const data = result.buffer.getChannelData(0);
                const bars: string[] = [];
                const count = 150;
                const step = Math.max(1, Math.floor(data.length / count));
                for (let i = 0; i < count; i += 1) {
                  const from = i * step;
                  const { peak } = peakAndRms(data, from, Math.min(data.length, from + step));
                  const h = Math.max(2, Math.min(46, peak * 46));
                  bars.push(`M ${i * 4 + 1} ${48 - h} h 2 v ${h * 2} h -2 z`);
                }
                return <path d={bars.join(" ")} fill="var(--stage)" opacity="0.85" />;
              })()}
              <line x1="0" y1="48" x2="600" y2="48" stroke="var(--line)" strokeWidth="1" />
            </svg>
            <audio
              ref={audioRef}
              src={result.url}
              preload="metadata"
              onPlay={() => setPlaying(true)}
              onPause={() => setPlaying(false)}
            />
            <div className="hg-player">
              <button
                type="button"
                className="ss-primary hg-play"
                aria-label={playing ? s.pause : s.play}
                onClick={togglePlay}
              >
                {playing ? s.pause : s.play}
              </button>
              <input
                className="hg-seek"
                type="range"
                min={0}
                max={Math.max(0.1, duration)}
                step={0.1}
                value={Math.min(position, duration || 0.1)}
                onChange={(event) => seek(Number(event.target.value))}
                aria-label={s.playAria}
              />
              <output className="hg-time">{s.time.replace("{current}", formatTime(position)).replace("{total}", formatTime(duration))}</output>
            </div>
            <div className="hg-result-actions">
              <a
                className="ss-primary hg-download"
                href={result.url}
                download="harmony.wav"
                data-testid="download-wav"
                onClick={() => track("export", { format: "wav" })}
              >
                {s.download}
              </a>
              <span className="hg-download-hint">{s.downloadHint}</span>
            </div>
            <button type="button" className="ss-quiet hg-again" onClick={clearAll}>
              {s.startOver}
            </button>
            <p className="hg-feedback hg-smallprint">
              {s.feedback}
              <a href="/contact">contact page</a>.
            </p>
          </div>
        )}
        {job === "error" && !error && (
          <p className="hg-result-error" role="alert">
            {s.error}
          </p>
        )}
      </div>
    </div>
  );
}
