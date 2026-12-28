// IVF is a 32-byte header followed by (size, timestamp, payload) records.
export interface Packet {
  timestamp: number;
  type: 'key' | 'delta';
  data: Uint8Array<ArrayBuffer>;
}

export async function openIvf(file: Blob) {
  const header = new DataView(await file.slice(0, 32).arrayBuffer());
  if (header.byteLength !== 32 || header.getUint32(0) !== 0x444b4946 ||
      header.getUint16(4, true) !== 0 || header.getUint16(6, true) !== 32 ||
      header.getUint32(8) !== 0x56503830) {
    throw new Error('Expected a VP8 IVF file.');
  }
  const codedWidth = header.getUint16(12, true);
  const codedHeight = header.getUint16(14, true);
  const rate = header.getUint32(16, true);
  const scale = header.getUint32(20, true);
  if (!rate || !scale || !codedWidth || !codedHeight || codedWidth > 4096 || codedHeight > 4096)
    throw new Error('Invalid or unsupported IVF dimensions or time base.');

  async function* packets(): AsyncGenerator<Packet> {
    let offset = 32;
    let first: bigint | undefined;
    let previous = -1;
    while (offset < file.size) {
      const record = new DataView(await file.slice(offset, offset + 12).arrayBuffer());
      if (record.byteLength !== 12) throw new Error('Truncated IVF record.');
      offset += 12;
      const size = record.getUint32(0, true);
      if (size < 3 || size > 16 * 1024 * 1024 || offset + size > file.size)
        throw new Error('Invalid IVF frame size.');
      const ticks = record.getBigUint64(4, true);
      first ??= ticks;
      const timestamp = Math.round(Number(ticks - first) * scale * 1_000_000 / rate);
      if (!Number.isSafeInteger(timestamp) || timestamp < previous || timestamp - previous > 60_000_000)
        throw new Error('Unsupported frame timing.');
      const data = new Uint8Array(await file.slice(offset, offset + size).arrayBuffer());
      const type = data[0] & 1 ? 'delta' : 'key';
      if (previous === -1 && type !== 'key') throw new Error('First frame must be a keyframe.');
      yield { data, timestamp, type };
      previous = timestamp;
      offset += size;
    }
    if (previous === -1) throw new Error('No video frames found.');
  }
  return { config: { codec: 'vp8', codedWidth, codedHeight }, packets };
}

export async function decodeIvf(file: Blob, draw: (frame: VideoFrame) => void, signal: AbortSignal) {
  if (typeof VideoDecoder === 'undefined') throw new Error('WebCodecs requires a supported desktop browser on HTTPS or localhost.');
  const { config, packets } = await openIvf(file);
  if (!(await VideoDecoder.isConfigSupported(config)).supported) throw new Error('VP8 decoding is unavailable.');
  signal.throwIfAborted();
  let failure: Error | undefined;
  const decoder = new VideoDecoder({
    output(frame) {
      try { if (!signal.aborted) draw(frame); }
      catch (error) { failure = error as Error; }
      finally { frame.close(); }
    },
    error(error) { failure = error; }
  });

  let wake: (() => void) | undefined;
  const cancel = () => { wake?.(); };
  signal.addEventListener('abort', cancel);
  try {
    decoder.configure(config);
    const start = performance.now();
    for await (const packet of packets()) {
      signal.throwIfAborted();
      if (failure) throw failure;
      // Feed at presentation time and bound the queue on slow machines.
      while (decoder.decodeQueueSize >= 4 || start + packet.timestamp / 1000 > performance.now()) {
        const delay = decoder.decodeQueueSize >= 4 ? 4 : start + packet.timestamp / 1000 - performance.now();
        await new Promise<void>(resolve => {
          const timer = setTimeout(resolve, delay);
          wake = () => { clearTimeout(timer); resolve(); };
        });
        signal.throwIfAborted();
        if (failure) throw failure;
      }
      decoder.decode(new EncodedVideoChunk(packet));
    }
    await decoder.flush();
    if (failure) throw failure;
  } finally {
    signal.removeEventListener('abort', cancel);
    if (decoder.state !== 'closed') decoder.close();
  }
}
