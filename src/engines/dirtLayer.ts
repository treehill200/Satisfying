/**
 * Shared "dirt layer" used by cleaning toys: an offscreen canvas painted
 * with grime that gets erased (destination-out) where the user cleans.
 * Tracks percentage cleaned by sampling alpha.
 */
export class DirtLayer {
  canvas: HTMLCanvasElement;
  ctx: CanvasRenderingContext2D;
  private total = 1;

  constructor(w: number, h: number) {
    this.canvas = document.createElement('canvas');
    this.canvas.width = Math.max(2, w);
    this.canvas.height = Math.max(2, h);
    this.ctx = this.canvas.getContext('2d', { willReadFrequently: true })!;
  }

  /** Call after painting the dirt to record the baseline coverage. */
  snapshot() {
    this.total = Math.max(1, this.coverage());
  }

  /** Erase a soft circle of dirt. Returns approx how much was present. */
  erase(x: number, y: number, r: number, hardness = 0.9) {
    const c = this.ctx;
    c.save();
    c.globalCompositeOperation = 'destination-out';
    const g = c.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, `rgba(0,0,0,${hardness})`);
    g.addColorStop(1, 'rgba(0,0,0,0)');
    c.fillStyle = g;
    c.beginPath();
    c.arc(x, y, r, 0, Math.PI * 2);
    c.fill();
    c.restore();
  }

  eraseStroke(x1: number, y1: number, x2: number, y2: number, r: number, hardness = 0.9) {
    const d = Math.hypot(x2 - x1, y2 - y1);
    const steps = Math.max(1, Math.ceil(d / (r * 0.4)));
    for (let i = 0; i <= steps; i++) {
      const t = i / steps;
      this.erase(x1 + (x2 - x1) * t, y1 + (y2 - y1) * t, r, hardness);
    }
  }

  /** Total alpha remaining (sampled sparsely — cheap enough for 1/frame-ish). */
  coverage(): number {
    const { width, height } = this.canvas;
    const step = 8;
    const data = this.ctx.getImageData(0, 0, width, height).data;
    let sum = 0;
    for (let y = 0; y < height; y += step) {
      for (let x = 0; x < width; x += step) {
        sum += data[(y * width + x) * 4 + 3];
      }
    }
    return sum;
  }

  /** 0..1 fraction cleaned relative to the snapshot. */
  cleaned(): number {
    return Math.min(1, Math.max(0, 1 - this.coverage() / this.total));
  }
}
