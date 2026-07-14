import type { ToyModule } from '../../types';
import { getPalette, paletteOptions, rand } from '../../engines/utils';

/** Domino Builder — lay winding trails of dominoes and knock them down. */

interface Domino {
  x: number;
  y: number;
  angle: number; // trail direction
  fall: number; // 0 upright .. 1 flat
  falling: boolean;
  fallDir: 1 | -1;
  color: string;
}

const toy: ToyModule = {
  settings: [
    { key: 'spacing', label: 'Spacing', type: 'range', min: 18, max: 40, default: 26 },
    { key: 'speed', label: 'Topple speed', type: 'range', min: 30, max: 150, default: 80 },
    { key: 'palette', label: 'Colors', type: 'select', default: 'rainbow', options: paletteOptions },
  ],
  create(env) {
    let dominoes: Domino[] = [];
    let lastPlace: { x: number; y: number } | null = null;
    let fallen = 0;
    let celebrated = false;

    const build = () => {
      dominoes = [];
      lastPlace = null;
      fallen = 0;
      celebrated = false;
    };
    build();
    env.setCursor('pointer');

    const place = (x: number, y: number) => {
      const colors = getPalette(env.settings.palette);
      const angle = lastPlace ? Math.atan2(y - lastPlace.y, x - lastPlace.x) : 0;
      dominoes.push({
        x, y, angle,
        fall: 0,
        falling: false,
        fallDir: 1,
        color: colors[dominoes.length % colors.length],
      });
      lastPlace = { x, y };
      env.sound.play('tap', { volume: 0.3, pitch: 1.2 + (dominoes.length % 12) * 0.04 });
      if (dominoes.length === 50) env.caption('50 dominoes!');
    };

    return {
      update(dt) {
        const speed = Number(env.settings.speed) / 100;
        for (let i = 0; i < dominoes.length; i++) {
          const d = dominoes[i];
          if (!d.falling || d.fall >= 1) continue;
          d.fall = Math.min(1, d.fall + dt * 3.4 * speed);
          // When tipped far enough, knock the nearest untoppled neighbor ahead.
          if (d.fall > 0.55) {
            for (let j = 0; j < dominoes.length; j++) {
              const n = dominoes[j];
              if (n.falling || n === d) continue;
              const dist = Math.hypot(n.x - d.x, n.y - d.y);
              if (dist < Number(env.settings.spacing) * 1.6) {
                // Must be roughly in the fall direction.
                const dirX = Math.cos(d.angle) * d.fallDir;
                const dirY = Math.sin(d.angle) * d.fallDir;
                const toN = ((n.x - d.x) * dirX + (n.y - d.y) * dirY) / dist;
                if (toN > 0.3) {
                  n.falling = true;
                  n.fallDir = d.fallDir;
                  fallen++;
                  env.sound.play('clack', {
                    volume: 0.45,
                    pitch: 0.9 + (fallen % 20) * 0.02,
                    pan: (n.x / env.width - 0.5) * 1.4,
                  });
                  if ((fallen & 7) === 0) env.caption('clack clack clack');
                }
              }
            }
          }
        }
        if (!celebrated && dominoes.length >= 10 && dominoes.every((d) => d.fall >= 1)) {
          celebrated = true;
          env.complete(`${dominoes.length} dominoes down! 🁢`);
        }
      },

      render() {
        const { ctx, width, height, theme } = env;
        const dark = theme === 'dark';
        // Wooden floor
        ctx.fillStyle = dark ? '#2c2620' : '#e2cfae';
        ctx.fillRect(0, 0, width, height);
        ctx.strokeStyle = dark ? 'rgba(255,255,255,0.04)' : 'rgba(120,90,50,0.15)';
        ctx.lineWidth = 1.5;
        for (let y = 0; y < height; y += 44) {
          ctx.beginPath();
          ctx.moveTo(0, y);
          ctx.lineTo(width, y);
          ctx.stroke();
        }

        // Sort by y for painter's ordering
        const sorted = [...dominoes].sort((a, b) => a.y - b.y);
        for (const d of sorted) {
          ctx.save();
          ctx.translate(d.x, d.y);
          ctx.rotate(d.angle);
          const H = 34;
          const W = 9;
          // Top-down-ish view: falling squashes the standing height along the direction.
          const lean = d.fall * d.fallDir;
          ctx.transform(1, 0, lean * 0.9, 1 - d.fall * 0.65, lean * H * 0.55, 0);
          // Shadow
          ctx.fillStyle = 'rgba(0,0,0,0.16)';
          ctx.fillRect(-W / 2 + 3, -H / 2 + 4, W, H);
          ctx.fillStyle = d.color;
          ctx.beginPath();
          ctx.roundRect(-W / 2, -H / 2, W, H, 3);
          ctx.fill();
          ctx.fillStyle = 'rgba(255,255,255,0.5)';
          ctx.fillRect(-W / 2 + 1.5, -1, W - 3, 2);
          ctx.restore();
        }

        ctx.fillStyle = dark ? '#c8bfae' : '#6a5a42';
        ctx.font = '700 13px system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(
          dominoes.length === 0
            ? 'drag to lay a trail of dominoes, then tap the first one'
            : `${dominoes.length} placed · ${fallen} toppled`,
          width / 2, 24
        );
      },

      pointerDown(p) {
        // Tap on a domino → topple it.
        for (const d of dominoes) {
          if (!d.falling && Math.hypot(d.x - p.x, d.y - p.y) < 22) {
            d.falling = true;
            // Fall away from the tap side along the trail
            d.fallDir = 1;
            fallen++;
            env.sound.play('clack', { volume: 0.5 });
            env.caption('topple!');
            env.vibrate(15);
            return;
          }
        }
        lastPlace = null;
        place(p.x, p.y);
      },
      pointerMove(p) {
        if (!p.down || !lastPlace) return;
        const spacing = Number(env.settings.spacing);
        if (Math.hypot(p.x - lastPlace.x, p.y - lastPlace.y) >= spacing) {
          if (dominoes.length < 400) place(p.x, p.y);
        }
      },
      pointerUp() {
        lastPlace = null;
      },
      reset() { build(); },
      randomize() {
        build();
        // Spiral trail
        const cx = env.width / 2;
        const cy = env.height / 2;
        const spacing = Number(env.settings.spacing);
        let r = Math.min(env.width, env.height) * 0.38;
        let a = rand(Math.PI * 2);
        while (r > 30) {
          const x = cx + Math.cos(a) * r;
          const y = cy + Math.sin(a) * r;
          place(x, y);
          const da = spacing / r;
          a += da;
          r -= spacing * da * 1.9;
        }
        lastPlace = null;
      },
    };
  },
};

export default toy;
