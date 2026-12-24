import { FIELD_VISUAL_THEME } from './textbook-visual-theme';

/** An inlaid antique-brass plaque with chamfered gold bezel, patinated dark
 * bronze etched field, dome rivets, and serif gold engraving. The transparent
 * outer margin keeps original camera alignment and interaction planes intact. */
export function drawLabelSlip(canvas: HTMLCanvasElement, text: string, ink: string = FIELD_VISUAL_THEME.labels.ink) {
  const ctx = canvas.getContext('2d')!;
  const { width, height } = canvas;
  ctx.clearRect(0, 0, width, height);
  const font = (px: number) => `500 ${px}px FieldSerif, 'STSong', 'SimSun', serif`;
  let size = Math.floor(height * .64);
  ctx.font = font(size);
  const padding = Math.min(height * .30, width * .085);
  const available = width - 2 * padding;
  const measured = ctx.measureText(text).width;
  if (measured > available) size = Math.max(1, Math.floor(size * available / measured));
  ctx.font = font(size);
  const span = Math.min(width, Math.ceil(ctx.measureText(text).width + 2 * padding));
  const x = (width - span) / 2;
  const top = height * .04;
  const bottom = height - top;
  const chamfer = Math.min(span * .04, height * .13);
  const plate = (inset: number) => {
    const l = x + inset, r = x + span - inset;
    const t = top + inset, b = bottom - inset;
    const cut = Math.max(0, chamfer - inset * .55);
    ctx.beginPath();
    ctx.moveTo(l + cut, t); ctx.lineTo(r - cut, t); ctx.lineTo(r, t + cut);
    ctx.lineTo(r, b - cut); ctx.lineTo(r - cut, b); ctx.lineTo(l + cut, b);
    ctx.lineTo(l, b - cut); ctx.lineTo(l, t + cut); ctx.closePath(); ctx.fill();
  };
  const brass = ctx.createLinearGradient(x, top, x + span * .18, bottom);
  brass.addColorStop(0, '#78572b');
  brass.addColorStop(.18, '#e3c782');
  brass.addColorStop(.48, '#ab8848');
  brass.addColorStop(.76, '#caa866');
  brass.addColorStop(1, '#5d4627');
  ctx.fillStyle = brass;
  plate(0);
  ctx.fillStyle = '#4c3a22';
  plate(height * .048);
  const recessed = ctx.createLinearGradient(x, top, x, bottom);
  recessed.addColorStop(0, '#1d1610');
  recessed.addColorStop(.5, '#271e16');
  recessed.addColorStop(1, '#19130e');
  ctx.fillStyle = recessed;
  plate(height * .072);
  for (const center of [x + padding * .48, x + span - padding * .48]) {
    const radius = Math.min(height * .040, padding * .20);
    ctx.fillStyle = '#5c4627';
    ctx.beginPath(); ctx.arc(center, height * .5, radius, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#e5ca89';
    ctx.beginPath(); ctx.arc(center - radius * .2, height * .5 - radius * .28, radius * .60, 0, Math.PI * 2); ctx.fill();
  }
  const engravedColor = ink === FIELD_VISUAL_THEME.labels.ink ? '#f2d996' : ink;
  ctx.fillStyle = engravedColor;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, width / 2, height * .52);
  return size / height;
}

export function updateLabelSlip(mesh: any, text: string) {
  if (mesh.userData.text === text) return;
  const texture = mesh.material.map;
  mesh.userData.fontRatio = drawLabelSlip(texture.image, text);
  mesh.userData.text = text;
  texture.needsUpdate = true;
}
