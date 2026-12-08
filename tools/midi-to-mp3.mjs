import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { spawnSync } from "node:child_process";
import toneMidi from "@tonejs/midi";
import ffmpegPath from "ffmpeg-static";

const { Midi } = toneMidi;
const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(__dirname, "..");
const midiPath = path.join(root, "041.mid");
const outDir = path.join(root, "public", "audio");
const wavPath = path.join(outDir, "wedding-march.wav");
const mp3Path = path.join(outDir, "wedding-march.mp3");

const SAMPLE_RATE = 44100;
const midi = new Midi(fs.readFileSync(midiPath));

const notes = [];
for (const track of midi.tracks) {
  for (const note of track.notes) {
    notes.push({
      midi: note.midi,
      time: note.time,
      duration: Math.max(0.05, note.duration),
      velocity: note.velocity,
    });
  }
}
if (notes.length === 0) throw new Error("MIDI にノートがありません");

const endTime = Math.max(...notes.map((n) => n.time + n.duration)) + 0.5;
const totalSamples = Math.ceil(endTime * SAMPLE_RATE);
const left = new Float32Array(totalSamples);

const midiToFreq = (m) => 440 * 2 ** ((m - 69) / 12);

for (const note of notes) {
  const freq = midiToFreq(note.midi);
  const start = Math.floor(note.time * SAMPLE_RATE);
  const len = Math.floor(note.duration * SAMPLE_RATE);
  const amp = 0.2 * note.velocity;
  for (let i = 0; i < len && start + i < totalSamples; i++) {
    const t = i / SAMPLE_RATE;
    const env =
      Math.min(1, i / (0.015 * SAMPLE_RATE)) *
      Math.min(1, (len - i) / (0.08 * SAMPLE_RATE));
    const sample =
      Math.sin(2 * Math.PI * freq * t) * 0.55 +
      Math.sin(2 * Math.PI * freq * 1.5 * t) * 0.2 +
      Math.sin(2 * Math.PI * freq * 2 * t) * 0.25;
    left[start + i] += sample * amp * env;
  }
}

for (let i = 0; i < left.length; i++) left[i] = Math.tanh(left[i] * 1.35);

const pcm = Buffer.alloc(left.length * 2);
for (let i = 0; i < left.length; i++) {
  const s = Math.max(-1, Math.min(1, left[i]));
  pcm.writeInt16LE(s < 0 ? s * 0x8000 : s * 0x7fff, i * 2);
}

const dataSize = pcm.length;
const header = Buffer.alloc(44);
header.write("RIFF", 0);
header.writeUInt32LE(36 + dataSize, 4);
header.write("WAVE", 8);
header.write("fmt ", 12);
header.writeUInt32LE(16, 16);
header.writeUInt16LE(1, 20);
header.writeUInt16LE(1, 22);
header.writeUInt32LE(SAMPLE_RATE, 24);
header.writeUInt32LE(SAMPLE_RATE * 2, 28);
header.writeUInt16LE(2, 32);
header.writeUInt16LE(16, 34);
header.write("data", 36);
header.writeUInt32LE(dataSize, 40);

fs.mkdirSync(outDir, { recursive: true });
fs.writeFileSync(wavPath, Buffer.concat([header, pcm]));

if (!ffmpegPath) throw new Error("ffmpeg-static が見つかりません");
const result = spawnSync(
  ffmpegPath,
  ["-y", "-i", wavPath, "-codec:a", "libmp3lame", "-qscale:a", "4", mp3Path],
  { encoding: "utf8" },
);
if (result.status !== 0) {
  console.error(result.stderr);
  throw new Error("ffmpeg 変換に失敗しました");
}
fs.unlinkSync(wavPath);
console.log(`wrote ${mp3Path} (${notes.length} notes, ${endTime.toFixed(2)}s)`);
