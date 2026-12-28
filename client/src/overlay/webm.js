import { draw, prepareScenes } from './render';

const FPS = 30;
const SECONDS = 10;
const FRAME_COUNT = FPS * SECONDS;

// A VP9 color track and a matching alpha block for each presentation timestamp.
function muxVP9(rgb, alpha) {
  const bytes = (n, len = Math.max(1, Math.ceil(Math.log2(n + 1) / 8))) =>
    Uint8Array.from({ length: len }, (_, i) => Math.floor(n / 256 ** (len - i - 1)) % 256);
  const element = (id, ...parts) => {
    let body = new Blob(parts),
      size = body.size,
      len = 1;
    while (size >= 128 ** len - 1) len++;
    return new Blob([bytes(id), bytes(128 ** len + size, len), body]);
  };
  const val = (id, v) => element(id, bytes(v));
  const head = element(
    0x1a45dfa3,
    val(0x4286, 1),
    val(0x42f7, 1),
    val(0x42f2, 4),
    val(0x42f3, 8),
    element(0x4282, 'webm'),
    val(0x4287, 4),
    val(0x4285, 2)
  );
  let duration = new DataView(new ArrayBuffer(8));
  duration.setFloat64(0, SECONDS * 1000);
  let info = element(
    0x1549a966,
    val(0x2ad7b1, 1000000),
    element(0x4d80, 'Overlay Creator'),
    element(0x5741, 'Overlay Creator'),
    element(0x4489, duration.buffer)
  );
  let tracks = element(
    0x1654ae6b,
    element(
      0xae,
      val(0xd7, 1),
      val(0x73c5, 1),
      val(0x83, 1),
      val(0x9c, 0),
      val(0x23e383, Math.round(1e9 / FPS)),
      element(0x86, 'V_VP9'),
      element(0xe0, val(0xb0, 1920), val(0xba, 1080), val(0x53c0, 1))
    )
  );
  let clusters = [];
  for (let j = 0; j < FRAME_COUNT; j += FPS) {
    let blocks = [];
    for (let i = j; i < j + FPS; i++) {
      let color = rgb[i],
        mask = alpha[i];
      if (!color || !mask)
        throw Error('Browser dropped a frame. Try again with fewer applications open.');
      let block = element(
        0xa1,
        bytes(129),
        bytes(Math.round(((i - j) * 1000) / FPS), 2),
        bytes(0),
        color.data
      );
      let extra = element(0x75a1, element(0xa6, val(0xee, 1), element(0xa5, mask.data)));
      blocks.push(
        element(
          0xa0,
          block,
          extra,
          ...(color.key && mask.key ? [] : [element(0xfb, bytes(256 - (i % 3 === 2 ? 34 : 33)))])
        )
      );
    }
    clusters.push(element(0x1f43b675, val(0xe7, (j * 1000) / FPS), ...blocks));
  }
  return new Blob([head, element(0x18538067, info, tracks, ...clusters)], { type: 'video/webm' });
}
export async function renderLoop(pack, scene, { signal, onFrame } = {}) {
  signal?.throwIfAborted();
  if (!window.VideoEncoder || !window.VideoFrame)
    throw Error(
      'Animated export requires WebCodecs with VP9 support. Switch to Static for a PNG pack.'
    );
  await prepareScenes([scene]);
  let encoders = [],
    err,
    canvas = document.createElement('canvas');
  canvas.width = 1920;
  canvas.height = 1080;
  let ctx = canvas.getContext('2d', { willReadFrequently: true }),
    pixels = 1920 * 1080,
    yuv = new Uint8Array(pixels * 1.5);
  yuv.fill(128, pixels);
  const outputs = [[], []];
  try {
    for (let frames of outputs) {
      let en = new VideoEncoder({
        error: (e) => (err = e),
        output: (c) => {
          let data = new Uint8Array(c.byteLength);
          c.copyTo(data);
          frames[Math.round((c.timestamp * FPS) / 1e6)] = { data, key: c.type === 'key' };
        },
      });
      encoders.push(en);
      en.configure({
        codec: 'vp09.00.40.08',
        width: 1920,
        height: 1080,
        framerate: FPS,
        bitrate: 12000000,
        hardwareAcceleration: 'prefer-software',
        latencyMode: 'quality',
      });
    }
    for (let i = 0; i < FRAME_COUNT; i++) {
      if (err) throw err;
      signal?.throwIfAborted();
      draw(canvas, scene, pack.k, pack.color, i / FRAME_COUNT, pack.handle);
      let rgba = ctx.getImageData(0, 0, 1920, 1080).data;
      for (let j = 0; j < pixels; j++) yuv[j] = rgba[4 * j + 3];
      let timestamp = Math.round((i * 1e6) / FPS),
        opts = { keyFrame: i % FPS === 0 };
      for (const [index, encoder] of encoders.entries()) {
        const frame =
          index === 0
            ? new VideoFrame(canvas, { timestamp })
            : new VideoFrame(yuv, {
                format: 'I420',
                codedWidth: canvas.width,
                codedHeight: canvas.height,
                timestamp,
              });
        try {
          encoder.encode(frame, opts);
        } finally {
          frame.close();
        }
      }
      if (i % 5 === 0) {
        onFrame?.(i + 1, FRAME_COUNT);
        await new Promise((done) => setTimeout(done, 1));
      }
      while (encoders.some((en) => en.encodeQueueSize > 10) && !err) {
        signal?.throwIfAborted();
        await new Promise((done) => setTimeout(done, 8));
      }
    }
    await Promise.all(encoders.map((e) => e.flush()));
    if (err) throw err;
    signal?.throwIfAborted();
    onFrame?.(FRAME_COUNT, FRAME_COUNT);
    return muxVP9(...outputs);
  } finally {
    for (const e of encoders) if (e.state !== 'closed') e.close();
    canvas.width = 0;
  }
}
