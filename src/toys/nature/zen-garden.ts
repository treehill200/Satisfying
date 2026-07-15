import type { ToyModule } from '../../types';
import { rand, TAU } from '../../engines/utils';

/** Zen Garden — rake calm ripples of sand around weathered stones. */

interface Stone {
  x: number;
  y: number;
  r: number;
  shade: number;
  rot: number;
}

const toy: ToyModule = {
  settings: [
    { key: 'tines', label: 'Rake tines', type: 'range', min: 2, max: 7, default: 4 },
    { key: 'spacing', label: 'Tine spacing', type: 'range', min: 6, max: 18, default: 10 },
    { key: 'stones', label: 'Stones', type: 'range', min: 1, max: 6, default: 3 },
  ],
  create(env) {
    let acc: HTMLCanvasElement;
    let accCtx: CanvasRenderingContext2D;
    let stones: Stone[] = [];
    let last: { x: number; y: number } | null = null;
    let dragStone: Stone | null = null;
    let soundAt = 0;

    const paintSand = () => {
      accCtx.fillStyle = env.theme === 'dark' ? '#8d8268' : '#e8dcbe';
      accCtx.fillRect(0, 0, acc.width, acc.height);
      // Fine grain
      for (let i = 0; i < acc.width * acc.height * 0.0015; i++) {
        accCtx.fillStyle = Math.random() < 0.5 ? 'rgba(255,255,255,0.07)' : 'rgba(90,75,45,0.06)';
        accCtx.fillRect(rand(acc.width), rand(acc.height), 2, 2);
      }
    };

    const build = () => {
      acc = document.createElement('canvas');
      acc.width = Math.max(2, env.width);
      acc.height = Math.max(2, env.height);
      accCtx = acc.getContext('2d')!;
      paintSand();
      stones = [];
      const n = Number(env.settings.stones);
      for (let i = 0; i < n; i++) {
        stones.push({
          x: rand(env.width * 0.2, env.width * 0.8),
          y: rand(env.height * 0.25, env.height * 0.75),
          r: rand(24, 46),
          shade: rand(-14, 10),
          rot: rand(TAU),
        });
      }
    };
    build();
    env.setCursor('pointer');

    const rake = (x1: number, y1: number, x2: number, y2: number) => {
      const d = Math.hypot(x2 - x1, y2 - y1);
      if (d < 1) return;
      const nx = -(y2 - y1) / d;
      const ny = (x2 - x1) / d;
      const tines = Number(env.settings.tines);
      const spacing = Number(env.settings.spacing);
      const c = accCtx;
      c.lineCap = 'round';
      for (let i = 0; i < tines; i++) {
        const off = (i - (tines - 1) / 2) * spacing;
        // Ridge highlight
        c.strokeStyle = env.theme === 'dark' ? 'rgba(230,215,175,0.5)' : 'rgba(255,250,230,0.85)';
        c.lineWidth = 3.4;
        c.beginPath();
        c.moveTo(x1 + nx * off - nx, y1 + ny * off - ny);
        c.lineTo(x2 + nx * off - nx, y2 + ny * off - ny);
        c.stroke();
        // Groove shadow
        c.strokeStyle = env.theme === 'dark' ? 'rgba(70,58,35,0.6)' : 'rgba(120,100,60,0.5)';
        c.lineWidth = 2.4;
        c.beginPath();
        c.moveTo(x1 + nx * off + nx * 1.6, y1 + ny * off + ny * 1.6);
        c.lineTo(x2 + nx * off + nx * 1.6, y2 + ny * off + ny * 1.6);
        c.stroke();
      }
    };

    return {
      update() { /* garden is still */ },

      render() {
        const { ctx, width, height, theme } = env;
        const dark = theme === 'dark';
        ctx.drawImage(acc, 0, 0);
        // Stones with shadows
        for (const s of stones) {
          ctx.fillStyle = 'rgba(40,32,20,0.28)';
          ctx.beginPath();
          ctx.ellipse(s.x + 5, s.y + 7, s.r * 1.02, s.r * 0.8, s.rot, 0, TAU);
          ctx.fill();
          const g = ctx.createRadialGradient(s.x - s.r * 0.3, s.y - s.r * 0.4, 2, s.x, s.y, s.r * 1.2);
          g.addColorStop(0, `hsl(210 8% ${(dark ? 52 : 62) + s.shade}%)`);
          g.addColorStop(1, `hsl(215 12% ${(dark ? 30 : 38) + s.shade}%)`);
          ctx.fillStyle = g;
          ctx.beginPath();
          ctx.ellipse(s.x, s.y, s.r, s.r * 0.82, s.rot, 0, TAU);
          ctx.fill();
          // Moss fleck
          ctx.fillStyle = 'rgba(110,140,80,0.35)';
          ctx.beginPath();
          ctx.ellipse(s.x + s.r * 0.3, s.y + s.r * 0.2, s.r * 0.22, s.r * 0.12, s.rot + 0.5, 0, TAU);
          ctx.fill();
        }
        // Frame
        ctx.strokeStyle = dark ? '#4a3d28' : '#8d6f48';
        ctx.lineWidth = 16;
        ctx.strokeRect(8, 8, width - 16, height - 16);
      },

      pointerDown(p) {
        for (const s of stones) {
          if (Math.hypot(s.x - p.x, s.y - p.y) < s.r + 8) {
            dragStone = s;
            env.sound.play('scrape', { volume: 0.4, pitch: 0.5 });
            env.caption('stone slides');
            env.setCursor('grabbing');
            return;
          }
        }
        last = { x: p.x, y: p.y };
      },
      pointerMove(p) {
        if (!p.down) return;
        if (dragStone) {
          // Stone drags through the sand, leaving a broad trail.
          const c = accCtx;
          c.strokeStyle = env.theme === 'dark' ? 'rgba(112,96,64,0.6)' : 'rgba(190,168,120,0.7)';
          c.lineWidth = dragStone.r * 1.7;
          c.lineCap = 'round';
          c.beginPath();
          c.moveTo(dragStone.x, dragStone.y);
          c.lineTo(p.x, p.y);
          c.stroke();
          dragStone.x = p.x;
          dragStone.y = p.y;
          return;
        }
        if (!last) return;
        rake(last.x, last.y, p.x, p.y);
        last = { x: p.x, y: p.y };
        const now = performance.now();
        if (now - soundAt > 240) {
          soundAt = now;
          env.sound.play('sand', { volume: 0.4, pitch: 0.8 });
          env.caption('sand raking');
        }
      },
      pointerUp() {
        last = null;
        if (dragStone) {
          dragStone = null;
          env.setCursor('pointer');
          env.sound.play('thud', { volume: 0.3, pitch: 0.7 });
        }
      },
      resize() { build(); },
      themeChanged() { paintSand(); },
      settingChanged(key) {
        if (key === 'stones') build();
      },
      reset() { build(); },
      randomize() {
        build();
        // Serene concentric arcs around the first stone
        const s = stones[0];
        if (s) {
          for (let ring = s.r + 20; ring < s.r + 90; ring += 16) {
            let prev: { x: number; y: number } | null = null;
            for (let a = 0; a <= TAU + 0.1; a += 0.22) {
              const pt = { x: s.x + Math.cos(a) * ring, y: s.y + Math.sin(a) * ring };
              if (prev) rake(prev.x, prev.y, pt.x, pt.y);
              prev = pt;
            }
          }
        }
      },
    };
  },
};

export default toy;
