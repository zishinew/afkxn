/**
 * Makes a WAV that's over the upload limit small enough to upload, in the browser, by
 * writing it again at a lower bit depth: 24-bit first, then 16-bit (with dither), and
 * 44.1 kHz if it was recorded higher. It stays a WAV, so nothing is lost to mp3-style
 * compression. Returns null when even 16-bit 44.1 kHz won't fit (a very long track),
 * which is when an mp3 is the better export.
 */

export type ShrunkWav = { file: File; bits: 16 | 24; sampleRate: number };

type Format = { channels: number; sampleRate: number; bits: number; dataBytes: number };

/** Reads the channel count, sample rate, bit depth and length from the WAV's header. */
async function readFormat(file: File): Promise<Format | null> {
  const view = new DataView(await file.slice(0, 1 << 16).arrayBuffer());
  const tag = (at: number) => String.fromCharCode(view.getUint8(at), view.getUint8(at + 1), view.getUint8(at + 2), view.getUint8(at + 3));
  if (view.byteLength < 12 || tag(0) !== "RIFF" || tag(8) !== "WAVE") return null;
  let format: Omit<Format, "dataBytes"> | null = null;
  for (let at = 12; at + 8 <= view.byteLength; ) {
    const id = tag(at);
    const size = view.getUint32(at + 4, true);
    if (id === "fmt " && at + 24 <= view.byteLength) {
      format = { channels: view.getUint16(at + 10, true), sampleRate: view.getUint32(at + 12, true), bits: view.getUint16(at + 22, true) };
    } else if (id === "data" && format) {
      // Some recorders leave the size at 0 or 0xFFFFFFFF while writing; then it's the rest of the file.
      const rest = file.size - at - 8;
      return { ...format, dataBytes: size && size !== 0xffffffff ? Math.min(size, rest) : rest };
    }
    at += 8 + size + (size % 2);
  }
  return null;
}

function encode(audio: AudioBuffer, bits: 16 | 24) {
  const channels = audio.numberOfChannels;
  const frames = audio.length;
  const bytes = bits / 8;
  const dataBytes = frames * channels * bytes;
  const out = new Uint8Array(44 + dataBytes);
  const view = new DataView(out.buffer);
  const text = (at: number, value: string) => [...value].forEach((char, i) => view.setUint8(at + i, char.charCodeAt(0)));
  text(0, "RIFF");
  view.setUint32(4, 36 + dataBytes, true);
  text(8, "WAVE");
  text(12, "fmt ");
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true); // plain PCM
  view.setUint16(22, channels, true);
  view.setUint32(24, audio.sampleRate, true);
  view.setUint32(28, audio.sampleRate * channels * bytes, true);
  view.setUint16(32, channels * bytes, true);
  view.setUint16(34, bits, true);
  text(36, "data");
  view.setUint32(40, dataBytes, true);

  const data = Array.from({ length: channels }, (_, c) => audio.getChannelData(c));
  const top = bits === 24 ? 8388607 : 32767;
  let at = 44;
  for (let i = 0; i < frames; i++) {
    for (let c = 0; c < channels; c++) {
      let sample = data[c][i] * top;
      // A little noise before rounding to 16 bits keeps quiet tails smooth instead of grainy.
      if (bits === 16) sample += Math.random() - Math.random();
      const value = Math.max(-top - 1, Math.min(top, Math.round(sample)));
      out[at++] = value & 0xff;
      out[at++] = (value >> 8) & 0xff;
      if (bits === 24) out[at++] = (value >> 16) & 0xff;
    }
  }
  return out;
}

export async function shrinkWav(file: File, maxBytes: number): Promise<ShrunkWav | null> {
  const format = await readFormat(file);
  const channels = Math.min(format?.channels || 2, 2);
  const sourceRate = format?.sampleRate || 48000;
  const sourceBits = format?.bits || 32;
  const seconds = format ? format.dataBytes / (format.sampleRate * format.channels * (format.bits / 8)) : 0;

  // Best quality first; skip anything that wouldn't be smaller than the original.
  const rates = [...new Set([Math.min(sourceRate, 48000), Math.min(sourceRate, 44100)])];
  const options = ([24, 16] as const).flatMap(bits => rates.map(sampleRate => ({ bits, sampleRate })))
    .filter(({ bits, sampleRate }) => bits < sourceBits || sampleRate < sourceRate)
    .filter(({ bits, sampleRate }) => !seconds || 44 + Math.ceil(seconds * sampleRate) * channels * (bits / 8) <= maxBytes * 0.995);
  if (!options.length) return null;

  for (const { bits, sampleRate } of options) {
    // Decoding in a context at the target rate resamples on the way in.
    const context = new OfflineAudioContext(channels, 1, sampleRate);
    const audio = await context.decodeAudioData(await file.arrayBuffer());
    const bytes = encode(audio, bits);
    if (bytes.byteLength <= maxBytes) {
      const name = file.name.replace(/\.[^.]+$/, "") + ".wav";
      return { file: new File([bytes], name, { type: "audio/wav", lastModified: file.lastModified }), bits, sampleRate };
    }
  }
  return null;
}
