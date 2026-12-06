import { Mp3Encoder } from "@breezystack/lamejs";

/**
 * Turns a WAV into a 192 kbps mp3 in the browser, about a fifth of the size or less.
 * The entry music downloads for everyone who clicks in, straight from Supabase, which
 * charges for every byte it sends, so a 30 MB wav there adds up fast. Browser only.
 */

const KBPS = 192;
// mp3 tops out at 48 kHz; decoding at 44.1 kHz resamples anything recorded higher.
const SAMPLE_RATE = 44100;
// Frames per encoder call (a multiple of the 1152-frame mp3 frame), under a second of audio.
const BLOCK = 1152 * 32;

function toInt16(from: Float32Array, start: number, count: number, into: Int16Array) {
  for (let i = 0; i < count; i++) {
    const sample = Math.max(-1, Math.min(1, from[start + i]));
    into[i] = sample < 0 ? sample * 32768 : sample * 32767;
  }
  return into.subarray(0, count);
}

/** Throws if the browser can't read the file. `onProgress` gets 0 to 1. */
export async function wavToMp3(file: File, onProgress?: (share: number) => void): Promise<File> {
  // Decoding keeps the file's channels, so the 2 here only sizes the context.
  const audio = await new OfflineAudioContext(2, 1, SAMPLE_RATE).decodeAudioData(await file.arrayBuffer());
  // Anything with more than two channels keeps the front left and right.
  const channels = Math.min(audio.numberOfChannels, 2);
  const data = Array.from({ length: channels }, (_, c) => audio.getChannelData(c));
  const buffers = data.map(() => new Int16Array(BLOCK));
  const encoder = new Mp3Encoder(channels, audio.sampleRate, KBPS);
  const parts: Uint8Array[] = [];
  let breather = performance.now();

  for (let start = 0; start < audio.length; start += BLOCK) {
    const count = Math.min(BLOCK, audio.length - start);
    const [left, right] = data.map((channel, c) => toInt16(channel, start, count, buffers[c]));
    parts.push(encoder.encodeBuffer(left, right));
    // Hands the page back now and then, so the progress bar moves and the tab doesn't freeze.
    if (performance.now() - breather > 40) {
      onProgress?.((start + count) / audio.length);
      await new Promise(resolve => setTimeout(resolve, 0));
      breather = performance.now();
    }
  }
  parts.push(encoder.flush());
  onProgress?.(1);

  const bytes = new Uint8Array(parts.reduce((total, part) => total + part.length, 0));
  let at = 0;
  for (const part of parts) {
    // The encoder really hands back signed bytes; read them as plain bytes.
    bytes.set(new Uint8Array(part.buffer, part.byteOffset, part.byteLength), at);
    at += part.length;
  }
  const name = file.name.replace(/\.[^.]+$/, "") + ".mp3";
  return new File([bytes], name, { type: "audio/mpeg", lastModified: file.lastModified });
}
