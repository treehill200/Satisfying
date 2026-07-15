import type { ToyModule } from '../../types';
import { rand, TAU } from '../../engines/utils';

/** Snap Buttons — line up fabric snaps and press them closed. */

interface Snap {
  baseX: number;
  baseY: number;
  capX: number;
  capY: number;
  aligned: boolean;
  closed: boolean;
  pressT: number;
  hue: number;
}

const toy: ToyModule = {
  settings: [
    { key: 'count', label: 'Snap count', type: 'range', min: 3, max: 9, default: 5 },
    { key: 'precision', label: 'Alignment precision', type: 'range', min: 8, max: 30, default: 16 },
    { key: 'fabric', label: 'Fabric', type: 'select', default: 'denim',
      options: [
        { value: 'denim', label: 'Denim' },
        { value: 'flannel', label: 'Flannel' },
        { value: 'canvas', label: 'Canvas' },
      ] },
  ],
  create(env) {
    let snaps: Snap[] = [];
    let grabbed: Snap | null = null;
    let closedCount = 0;

    const build = () => {
      const n = Number(env.settings.count);
      snaps = Array.from({ length: n }, (_, i) => ({
        baseX: env.width * ((i + 0.5) / n),
        baseY: env.height * 0.38,
        capX: rand(50, env.width - 50),
        capY: env.height * 0.78 + rand(-24, 24),
        aligned: false,
        closed: false,
        pressT: 0,
        hue: rand(0, 360),
      }));
      closedCount = 0;
    };
    build();
    env.setCursor('grab');

    return {
      update(dt) {
        for (const s of snaps) {
          s.pressT = Math.max(0, s.pressT - dt * 4);
          if (!s.closed) {
            const tol = Number(env.settings.precision);
            s.aligned = Math.hypot(s.capX - s.baseX, s.capY - s.baseY) < tol;
          }
        }
      },

      render() {
        const { ctx, width, height, theme } = env;
        const dark = theme === 'dark';
        const fab = String(env.settings.fabric);
        // Fabric background
        if (fab === 'denim') {
          ctx.fillStyle = dark ? '#2c3a52' : '#4a6a96';
          ctx.fillRect(0, 0, width, height);
          ctx.strokeStyle = 'rgba(255,255,255,0.05)';
          for (let y = 0; y < height; y += 5) {
            ctx.beginPath();
            ctx.moveTo(0, y);
            ctx.lineTo(width, y + 2);
            ctx.stroke();
          }
        } else if (fab === 'flannel') {
          ctx.fillStyle = dark ? '#5c2e2e' : '#96453d';
          ctx.fillRect(0, 0, width, height);
          ctx.fillStyle = 'rgba(0,0,0,0.16)';
          for (let x = 0; x < width; x += 60) ctx.fillRect(x, 0, 22, height);
          for (let y = 0; y < height; y += 60) ctx.fillRect(0, y, width, 22);
        } else {
          ctx.fillStyle = dark ? '#57503e' : '#c8bc9a';
          ctx.fillRect(0, 0, width, height);
        }
        // Seam where bases live
        ctx.strokeStyle = 'rgba(255,255,255,0.25)';
        ctx.setLineDash([8, 6]);
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(20, env.height * 0.38 + 26);
        ctx.lineTo(width - 20, env.height * 0.38 + 26);
        ctx.stroke();
        ctx.setLineDash([]);

        for (const s of snaps) {
          // Base (socket)
          ctx.fillStyle = dark ? '#c8ccd8' : '#dfe3ea';
          ctx.beginPath();
          ctx.arc(s.baseX, s.baseY, 17, 0, TAU);
          ctx.fill();
          ctx.strokeStyle = 'rgba(0,0,0,0.3)';
          ctx.lineWidth = 2;
          ctx.stroke();
          if (!s.closed) {
            ctx.fillStyle = 'rgba(0,0,0,0.3)';
            ctx.beginPath();
            ctx.arc(s.baseX, s.baseY, 6, 0, TAU);
            ctx.fill();
            if (s.aligned) {
              ctx.strokeStyle = '#7ec98e';
              ctx.lineWidth = 3;
              ctx.beginPath();
              ctx.arc(s.baseX, s.baseY, 22, 0, TAU);
              ctx.stroke();
            }
          }
          // Cap (stud)
          const cx = s.closed ? s.baseX : s.capX;
          const cy = s.closed ? s.baseY : s.capY;
          const squish = 1 - s.pressT * 0.2;
          ctx.save();
          ctx.translate(cx, cy);
          ctx.scale(1, squish);
          const g = ctx.createRadialGradient(-4, -4, 1, 0, 0, 15);
          g.addColorStop(0, `hsl(${s.hue} 40% 80%)`);
          g.addColorStop(1, `hsl(${s.hue} 45% 55%)`);
          ctx.fillStyle = g;
          ctx.beginPath();
          ctx.arc(0, 0, 15, 0, TAU);
          ctx.fill();
          ctx.strokeStyle = 'rgba(0,0,0,0.3)';
          ctx.lineWidth = 2;
          ctx.stroke();
          ctx.strokeStyle = 'rgba(255,255,255,0.6)';
          ctx.beginPath();
          ctx.arc(0, 0, 8, 0, TAU);
          ctx.stroke();
          ctx.restore();
        }

        ctx.fillStyle = 'rgba(255,255,255,0.85)';
        ctx.font = '700 14px system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(`${closedCount} / ${snaps.length} snapped · drag caps over bases, then press`, width / 2, 28);
      },

      pointerDown(p) {
        for (const s of snaps) {
          if (s.closed) {
            if (Math.hypot(s.baseX - p.x, s.baseY - p.y) < 20) {
              s.pressT = 1;
              env.sound.play('click', { volume: 0.3, pitch: 1.8 });
            }
            continue;
          }
          if (Math.hypot(s.capX - p.x, s.capY - p.y) < 24) {
            if (s.aligned) {
              // Press to close!
              s.closed = true;
              s.pressT = 1;
              closedCount++;
              env.sound.play('snap', { volume: 0.9, pitch: 1.3 });
              env.caption('SNAP — clicked shut');
              env.vibrate(28);
              if (closedCount === snaps.length) env.complete('All snapped up! 🧷');
            } else {
              grabbed = s;
              env.sound.play('tap', { volume: 0.4 });
              env.setCursor('grabbing');
            }
            return;
          }
        }
      },
      pointerMove(p) {
        if (grabbed && p.down) {
          grabbed.capX = p.x;
          grabbed.capY = p.y;
        }
      },
      pointerUp() {
        if (grabbed) {
          if (grabbed.aligned) {
            env.sound.play('tap', { volume: 0.3, pitch: 1.6 });
            env.caption('aligned — now press it!');
          }
          grabbed = null;
          env.setCursor('grab');
        }
      },
      resize() { build(); },
      settingChanged(key) {
        if (key === 'count') build();
      },
      reset() { build(); },
      randomize() {
        env.settings.count = Math.floor(rand(3, 10));
        const f = ['denim', 'flannel', 'canvas'];
        env.settings.fabric = f[Math.floor(Math.random() * f.length)];
        build();
      },
    };
  },
};

export default toy;
