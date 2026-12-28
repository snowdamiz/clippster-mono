export function drawVideoCover(
  ctx: CanvasRenderingContext2D,
  video: HTMLVideoElement,
  x: number,
  y: number,
  w: number,
  h: number
) {
  const vw = video.videoWidth;
  const vh = video.videoHeight;
  if (!vw || !vh) return;
  if (w <= 0 || h <= 0) return;
  // Crop the input, so a wide camera cannot paint into a neighboring source.
  const scale = Math.min(vw / w, vh / h);
  const sw = w * scale;
  const sh = h * scale;
  ctx.drawImage(video, (vw - sw) / 2, (vh - sh) / 2, sw, sh, x, y, w, h);
}

export function drawVideoContain(
  ctx: CanvasRenderingContext2D,
  video: HTMLVideoElement,
  x: number,
  y: number,
  w: number,
  h: number
) {
  const vw = video.videoWidth;
  const vh = video.videoHeight;
  if (!vw || !vh) return;
  const scale = Math.min(w / vw, h / vh);
  const sw = vw * scale;
  const sh = vh * scale;
  const dx = x + (w - sw) / 2;
  const dy = y + (h - sh) / 2;
  ctx.drawImage(video, dx, dy, sw, sh);
}
