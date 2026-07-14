import type { ToyModule } from '../../types';
import { rand, TAU } from '../../engines/utils';

/** Glass Fracture — procedural cracks spider across tempered glass. */

interface Impact {
  x: number;
  y: number;
  spokes: { angle: number; len: number; jitter: number[] }[];
  rings: number[];
  grow: number;
}

interface Shard {
  x: number; y: number; vx: number; vy: number; rot: number; vrot: number;
  pts: [number, number][];
}

const toy: ToyModule = {
  settings: [
    { key: 'strength', label: 'Glass strength', type: 'range', min: 3, max: 10, default: 5 },
    { key: 'slowmo', label: 'Slow motion', type: 'toggle', default: false },
    { key: 'spokes', label: 'Crack density', type: 'range', min: 6, max: 16, default: 10 },
  ],
  create(env) {
    let impacts: Impact[] = [];
    let shattered = false;
    let shards: Shard[] = [];
    let resetT = 0;

    const build = () => {
      impacts = [];
      shattered = false;
      shards = [];
      resetT = 0;
    };
    build();
    env.setCursor('pointer');

    const makeImpact = (x: number, y: number): Impact => {
      const n = Number(env.settings.spokes);
      return {
        x, y,
        spokes: Array.from({ length: n }, (_, i) => ({
          angle: (i / n) * TAU + rand(-0.2, 0.2),
          len: rand(60, 170),
          jitter: Array.from({ length: 6 }, () => rand(-9, 9)),
        })),
        rings: [rand(18, 30), rand(40, 60), rand(75, 100)],
        grow: 0,
      };
    };

    const shatter = () => {
      shattered = true;
      shards = [];
      const cols = 6;
      const rows = 5;
      for (let j = 0; j < rows; j++) {
        for (let i = 0; i < cols; i++) {
          const cx = ((i + 0.5) / cols) * env.width;
          const cy = ((j + 0.5) / rows) * env.height;
          const pts: [number, number][] = [];
          const n = 3 + Math.floor(rand(0, 3));
          for (let k = 0; k < n; k++) {
            const a = (k / n) * TAU + rand(-0.4, 0.4);
            const rad = rand(0.5, 1.1) * Math.min(env.width / cols, env.height / rows) * 0.6;
            pts.push([Math.cos(a) * rad, Math.sin(a) * rad]);
          }
          shards.push({
            x: cx, y: cy,
            vx: rand(-60, 60),
            vy: rand(-40, 60),
            rot: 0, vrot: rand(-3, 3),
            pts,
          });
        }
      }
      env.sound.play('crack', { volume: 1, pitch: 0.6 });
      env.sound.play('chime', { volume: 0.5, pitch: 2 });
      env.caption('glass shatters (safely!)');
      env.vibrate(70);
      env.complete('Fully fractured! 🪞');
      resetT = 3;
    };

    return {
      update(dt) {
        const slow = env.settings.slowmo ? 0.22 : 1;
        for (const im of impacts) im.grow = Math.min(1, im.grow + dt * 4 * slow + dt);
        if (shattered) {
          for (const s of shards) {
            s.vy += 1100 * dt * slow;
            s.x += s.vx * dt * slow;
            s.y += s.vy * dt * slow;
            s.rot += s.vrot * dt * slow;
          }
          resetT -= dt;
          if (resetT <= 0) build();
        }
      },

      render() {
        const { ctx, width, height, theme } = env;
        const dark = theme === 'dark';
        // Scene behind the glass
        const g = ctx.createLinearGradient(0, 0, 0, height);
        g.addColorStop(0, dark ? '#2a3450' : '#9fc4e8');
        g.addColorStop(1, dark ? '#3c3050' : '#e8c9a8');
        ctx.fillStyle = g;
        ctx.fillRect(0, 0, width, height);
        ctx.fillStyle = dark ? 'rgba(255,235,180,0.75)' : 'rgba(255,250,235,0.9)';
        ctx.beginPath();
        ctx.arc(width * 0.75, height * 0.25, 40, 0, TAU);
        ctx.fill();

        if (!shattered) {
          // Glass tint
          ctx.fillStyle = dark ? 'rgba(150,190,220,0.09)' : 'rgba(255,255,255,0.16)';
          ctx.fillRect(0, 0, width, height);
          ctx.strokeStyle = dark ? 'rgba(200,230,255,0.75)' : 'rgba(255,255,255,0.95)';
          ctx.lineCap = 'round';
          for (const im of impacts) {
            // Spokes
            for (const sp of im.spokes) {
              ctx.lineWidth = 1.6;
              ctx.beginPath();
              ctx.moveTo(im.x, im.y);
              const L = sp.len * im.grow;
              const steps = sp.jitter.length;
              for (let s = 1; s <= steps; s++) {
                const t = s / steps;
                const px = im.x + Math.cos(sp.angle) * L * t + Math.cos(sp.angle + Math.PI / 2) * sp.jitter[s - 1] * t;
                const py = im.y + Math.sin(sp.angle) * L * t + Math.sin(sp.angle + Math.PI / 2) * sp.jitter[s - 1] * t;
                ctx.lineTo(px, py);
              }
              ctx.stroke();
            }
            // Concentric rings (partial arcs)
            for (const ring of im.rings) {
              const rr = ring * im.grow;
              ctx.lineWidth = 1.1;
              for (let a = 0; a < TAU; a += rand(0.5, 1.1)) {
                ctx.beginPath();
                ctx.arc(im.x, im.y, rr, a, a + rand(0.3, 0.8));
                ctx.stroke();
              }
            }
            // Impact center
            ctx.fillStyle = 'rgba(255,255,255,0.85)';
            ctx.beginPath();
            ctx.arc(im.x, im.y, 4, 0, TAU);
            ctx.fill();
          }
          // Frame + integrity
          ctx.strokeStyle = dark ? '#4d4a58' : '#7d7a72';
          ctx.lineWidth = 10;
          ctx.strokeRect(5, 5, width - 10, height - 10);
          const strength = Number(env.settings.strength);
          ctx.fillStyle = 'rgba(0,0,0,0.4)';
          ctx.beginPath();
          ctx.roundRect(14, 14, 130, 20, 10);
          ctx.fill();
          ctx.fillStyle = '#a8d8f0';
          ctx.beginPath();
          ctx.roundRect(17, 17, 124 * Math.max(0, 1 - impacts.length / strength), 14, 7);
          ctx.fill();
        } else {
          for (const s of shards) {
            ctx.save();
            ctx.translate(s.x, s.y);
            ctx.rotate(s.rot);
            ctx.beginPath();
            s.pts.forEach(([px, py], i) => (i === 0 ? ctx.moveTo(px, py) : ctx.lineTo(px, py)));
            ctx.closePath();
            ctx.fillStyle = dark ? 'rgba(170,210,240,0.3)' : 'rgba(235,248,255,0.5)';
            ctx.fill();
            ctx.strokeStyle = 'rgba(255,255,255,0.9)';
            ctx.lineWidth = 1.6;
            ctx.stroke();
            ctx.restore();
          }
        }
      },

      pointerDown(p) {
        if (shattered) return;
        impacts.push(makeImpact(p.x, p.y));
        env.sound.play('crack', { volume: 0.75, pitch: 1.1 + impacts.length * 0.08 });
        env.caption('crack spreads');
        env.vibrate(25);
        if (impacts.length >= Number(env.settings.strength)) shatter();
      },
      resize() { build(); },
      reset() { build(); },
      randomize() {
        build();
        const n = Math.max(1, Math.floor(rand(1, Number(env.settings.strength) - 1)));
        for (let i = 0; i < n; i++) {
          impacts.push(makeImpact(rand(env.width * 0.2, env.width * 0.8), rand(env.height * 0.2, env.height * 0.8)));
        }
      },
    };
  },
};

export default toy;
