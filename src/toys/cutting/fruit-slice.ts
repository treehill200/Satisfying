import type { ToyModule } from '../../types';
import { ParticlePool } from '../../engines/particles';
import { pick, pointSegDist, rand, TAU } from '../../engines/utils';

/** Fruit Slice Flow — swipe through drifting fruit; juicy, gentle, zen. */

interface Fruit {
  x: number; y: number;
  vx: number; vy: number;
  r: number;
  rot: number; vrot: number;
  kind: number;
  half: -1 | 0 | 1; // 0 whole, ±1 halves
  sliceAngle: number;
}

const FRUITS = [
  { name: 'watermelon', outer: '#3d8a4a', inner: '#e86a7a', seed: '#332', juice: '#f08a9a' },
  { name: 'orange', outer: '#e8923c', inner: '#f8b860', seed: '#fff', juice: '#f8a850' },
  { name: 'kiwi', outer: '#7a6a4a', inner: '#9ac858', seed: '#241', juice: '#a8d868' },
  { name: 'plum', outer: '#7a4a8a', inner: '#e8c060', seed: '#642', juice: '#d8a850' },
  { name: 'apple', outer: '#d94f5c', inner: '#f8ecd0', seed: '#420', juice: '#f0e0b0' },
];

const toy: ToyModule = {
  settings: [
    { key: 'rate', label: 'Fruit amount', type: 'range', min: 1, max: 6, default: 3 },
    { key: 'gravityOn', label: 'Floaty mode', type: 'toggle', default: true },
    { key: 'juice', label: 'Juice splash', type: 'range', min: 10, max: 100, default: 60 },
  ],
  create(env) {
    let fruits: Fruit[] = [];
    const juice = new ParticlePool(400);
    let trail: { x: number; y: number; t: number }[] = [];
    let sliced = 0;
    let spawnT = 0;

    const spawnFruit = () => {
      const kind = Math.floor(rand(0, FRUITS.length));
      fruits.push({
        x: rand(env.width * 0.15, env.width * 0.85),
        y: env.height + 50,
        vx: rand(-50, 50),
        vy: rand(-env.height * 0.9, -env.height * 0.65),
        r: rand(26, 46),
        rot: rand(TAU),
        vrot: rand(-2, 2),
        kind,
        half: 0,
        sliceAngle: 0,
      });
    };

    const build = () => {
      fruits = [];
      juice.clear();
      trail = [];
      sliced = 0;
      spawnT = 0;
    };
    build();
    env.setCursor('crosshair');

    return {
      update(dt) {
        const floaty = Boolean(env.settings.gravityOn);
        const g = floaty ? 240 : 620;
        spawnT -= dt;
        if (spawnT <= 0 && fruits.length < Number(env.settings.rate) * 2.5) {
          spawnT = 2.4 / Number(env.settings.rate);
          spawnFruit();
        }
        for (const f of fruits) {
          f.vy += g * dt * (floaty && f.half === 0 ? 0.55 : 1);
          f.x += f.vx * dt;
          f.y += f.vy * dt;
          f.rot += f.vrot * dt;
          if (f.x < f.r) { f.x = f.r; f.vx = Math.abs(f.vx); }
          if (f.x > env.width - f.r) { f.x = env.width - f.r; f.vx = -Math.abs(f.vx); }
        }
        fruits = fruits.filter((f) => f.y < env.height + 120);
        juice.update(dt, 500, 0.8);
        for (const t of trail) t.t -= dt * 3;
        trail = trail.filter((t) => t.t > 0);
      },

      render() {
        const { ctx, width, height, theme } = env;
        const dark = theme === 'dark';
        const bg = ctx.createLinearGradient(0, 0, 0, height);
        bg.addColorStop(0, dark ? '#20242e' : '#eaf2ee');
        bg.addColorStop(1, dark ? '#2a2432' : '#f6ecdf');
        ctx.fillStyle = bg;
        ctx.fillRect(0, 0, width, height);

        juice.draw(ctx);

        for (const f of fruits) {
          const F = FRUITS[f.kind];
          ctx.save();
          ctx.translate(f.x, f.y);
          ctx.rotate(f.rot);
          if (f.half === 0) {
            // Whole fruit
            ctx.fillStyle = F.outer;
            ctx.beginPath();
            ctx.arc(0, 0, f.r, 0, TAU);
            ctx.fill();
            ctx.fillStyle = 'rgba(255,255,255,0.28)';
            ctx.beginPath();
            ctx.ellipse(-f.r * 0.3, -f.r * 0.35, f.r * 0.28, f.r * 0.16, -0.6, 0, TAU);
            ctx.fill();
            // Stem
            ctx.strokeStyle = '#5a4a32';
            ctx.lineWidth = 3;
            ctx.beginPath();
            ctx.moveTo(0, -f.r);
            ctx.lineTo(3, -f.r - 8);
            ctx.stroke();
          } else {
            // Half fruit showing flesh
            ctx.rotate(f.sliceAngle);
            ctx.fillStyle = F.outer;
            ctx.beginPath();
            ctx.arc(0, 0, f.r, 0, Math.PI * (f.half === 1 ? 1 : -1), f.half === -1);
            ctx.closePath();
            ctx.fill();
            ctx.fillStyle = F.inner;
            ctx.beginPath();
            ctx.arc(0, 0, f.r * 0.86, 0, Math.PI * (f.half === 1 ? 1 : -1), f.half === -1);
            ctx.closePath();
            ctx.fill();
            // Seeds
            ctx.fillStyle = F.seed;
            for (let i = 0; i < 5; i++) {
              const a = (i / 5) * Math.PI * (f.half === 1 ? 1 : -1);
              ctx.beginPath();
              ctx.ellipse(Math.cos(a) * f.r * 0.5, Math.sin(a) * f.r * 0.5 * (f.half === 1 ? 1 : 1), 3, 5, a, 0, TAU);
              ctx.fill();
            }
          }
          ctx.restore();
        }

        // Swipe trail
        if (trail.length > 1) {
          ctx.strokeStyle = dark ? 'rgba(255,255,255,0.65)' : 'rgba(90,90,110,0.5)';
          ctx.lineCap = 'round';
          ctx.beginPath();
          trail.forEach((t, i) => {
            ctx.lineWidth = t.t * 6;
            i === 0 ? ctx.moveTo(t.x, t.y) : ctx.lineTo(t.x, t.y);
          });
          ctx.stroke();
        }

        ctx.fillStyle = dark ? '#c8c2ba' : '#6a645c';
        ctx.font = '700 15px system-ui, sans-serif';
        ctx.textAlign = 'left';
        ctx.fillText(`🍉 ${sliced}`, 16, 30);
      },

      pointerDown(p) {
        trail = [{ x: p.x, y: p.y, t: 1 }];
      },

      pointerMove(p) {
        if (!p.down) return;
        trail.push({ x: p.x, y: p.y, t: 1 });
        if (trail.length > 16) trail.shift();
        const prev = trail[trail.length - 2];
        if (!prev) return;
        const speed = Math.hypot(p.dx, p.dy);
        if (speed < 5) return;
        for (const f of [...fruits]) {
          if (f.half !== 0) continue;
          if (pointSegDist(f.x, f.y, prev.x, prev.y, p.x, p.y) < f.r) {
            // Slice into two halves along the swipe direction.
            const angle = Math.atan2(p.y - prev.y, p.x - prev.x);
            const F = FRUITS[f.kind];
            const mk = (side: -1 | 1): Fruit => ({
              ...f,
              half: side,
              sliceAngle: angle,
              vx: f.vx + Math.cos(angle + (Math.PI / 2) * side) * 90,
              vy: f.vy * 0.5 + Math.sin(angle + (Math.PI / 2) * side) * 90 - 60,
              vrot: side * rand(1, 3),
            });
            fruits.splice(fruits.indexOf(f), 1);
            fruits.push(mk(1), mk(-1));
            sliced++;
            const nJuice = Math.round((Number(env.settings.juice) / 100) * 22 * env.quality);
            for (let i = 0; i < nJuice; i++) {
              juice.spawn({
                x: f.x + rand(-f.r, f.r) * 0.5,
                y: f.y + rand(-f.r, f.r) * 0.5,
                vx: rand(-160, 160),
                vy: rand(-200, 40),
                maxLife: rand(0.4, 0.9),
                size: rand(2, 5),
                color: F.juice,
              });
            }
            env.sound.play('slice', { volume: 0.8 });
            env.sound.play('splash', { volume: 0.4, pitch: 1.4 });
            env.caption('juicy slice!');
            env.vibrate(18);
            if (sliced === 20) env.complete('20 fruits — smooth slicing! 🍉');
          }
        }
      },

      pointerUp() {
        trail = [];
      },
      reset() { build(); },
      randomize() {
        env.settings.rate = Math.floor(rand(1, 7));
        build();
        for (let i = 0; i < 3; i++) spawnFruit();
        void pick;
      },
    };
  },
};

export default toy;
