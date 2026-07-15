import type { ToyModule } from '../../types';
import { rand, seededRandom, TAU } from '../../engines/utils';

/** Bonsai Trimmer — snip stray branches into a graceful silhouette. */

interface Branch {
  x1: number; y1: number; x2: number; y2: number;
  width: number;
  depth: number;
  alive: boolean;
  children: number[];
  leafy: boolean;
  stray: boolean; // outside the ideal silhouette
}

interface FallingLeaf {
  x: number; y: number;
  vx: number; vy: number;
  rot: number; vrot: number;
  hue: number;
}

const toy: ToyModule = {
  settings: [
    { key: 'season', label: 'Season', type: 'select', default: 'spring',
      options: [
        { value: 'spring', label: '🌸 Spring' },
        { value: 'summer', label: '🌿 Summer' },
        { value: 'autumn', label: '🍁 Autumn' },
      ] },
    { key: 'bushiness', label: 'Bushiness', type: 'range', min: 3, max: 6, default: 5 },
  ],
  create(env) {
    let branches: Branch[] = [];
    let falling: FallingLeaf[] = [];
    let strayCount = 0;
    let celebrated = false;

    const LEAF_HUES: Record<string, number> = { spring: 330, summer: 120, autumn: 24 };

    const grow = () => {
      branches = [];
      falling = [];
      celebrated = false;
      const rnd = seededRandom(Math.floor(Math.random() * 1e9));
      const baseX = env.width / 2;
      const baseY = env.height * 0.82;
      const maxDepth = Number(env.settings.bushiness);
      const H = Math.min(env.height * 0.5, 340);

      const addBranch = (x: number, y: number, angle: number, len: number, width: number, depth: number): number => {
        const x2 = x + Math.cos(angle) * len;
        const y2 = y + Math.sin(angle) * len;
        const idx = branches.length;
        const b: Branch = {
          x1: x, y1: y, x2, y2,
          width,
          depth,
          alive: true,
          children: [],
          leafy: depth >= maxDepth - 1,
          stray: false,
        };
        branches.push(b);
        if (depth < maxDepth) {
          const nKids = depth === 0 ? 3 : rnd() < 0.75 ? 2 : 1;
          for (let k = 0; k < nKids; k++) {
            const spread = 0.55 + rnd() * 0.5;
            const na = angle + (k - (nKids - 1) / 2) * spread + (rnd() - 0.5) * 0.4;
            const child = addBranch(x2, y2, na, len * (0.68 + rnd() * 0.14), width * 0.62, depth + 1);
            b.children.push(child);
          }
        }
        return idx;
      };
      addBranch(baseX, baseY, -Math.PI / 2 + rand(-0.14, 0.14), H * 0.32, 20, 0);

      // Mark strays: leafy tips outside an ideal dome.
      const cx = baseX;
      const cy = baseY - H * 0.52;
      const rx = env.width * 0.24;
      const ry = H * 0.42;
      strayCount = 0;
      for (const b of branches) {
        if (!b.leafy) continue;
        const dx = (b.x2 - cx) / rx;
        const dy = (b.y2 - cy) / ry;
        if (dx * dx + dy * dy > 1) {
          b.stray = true;
          strayCount++;
        }
      }
      if (strayCount === 0) {
        // Ensure there's always something to trim.
        const tips = branches.filter((b) => b.leafy);
        for (let i = 0; i < Math.min(4, tips.length); i++) {
          tips[Math.floor(rnd() * tips.length)].stray = true;
        }
        strayCount = branches.filter((b) => b.stray).length;
      }
    };
    grow();
    env.setCursor('pointer');

    const cutBranch = (idx: number) => {
      const b = branches[idx];
      if (!b.alive) return;
      b.alive = false;
      const hue = LEAF_HUES[String(env.settings.season)] ?? 120;
      falling.push({
        x: b.x2, y: b.y2,
        vx: rand(-30, 30),
        vy: rand(-20, 10),
        rot: rand(TAU),
        vrot: rand(-4, 4),
        hue: hue + rand(-16, 16),
      });
      for (const c of b.children) cutBranch(c);
    };

    return {
      update(dt) {
        for (const l of falling) {
          l.vy += 300 * dt;
          l.vx += Math.sin(performance.now() * 0.003 + l.rot) * 20 * dt;
          l.x += l.vx * dt;
          l.y += l.vy * dt;
          l.rot += l.vrot * dt;
        }
        falling = falling.filter((l) => l.y < env.height + 20);
        const remainingStray = branches.filter((b) => b.alive && b.stray && b.leafy).length;
        if (remainingStray === 0 && !celebrated && branches.some((b) => !b.alive)) {
          celebrated = true;
          env.complete('A graceful bonsai! 🌳');
        }
      },

      render() {
        const { ctx, width, height, theme } = env;
        const dark = theme === 'dark';
        const bg = ctx.createLinearGradient(0, 0, 0, height);
        bg.addColorStop(0, dark ? '#232030' : '#eef2e8');
        bg.addColorStop(1, dark ? '#2b2632' : '#e2e8d4');
        ctx.fillStyle = bg;
        ctx.fillRect(0, 0, width, height);

        // Pot
        const px = width / 2;
        const py = height * 0.82;
        ctx.fillStyle = dark ? '#7a4a3a' : '#9c5a42';
        ctx.beginPath();
        ctx.moveTo(px - 110, py);
        ctx.lineTo(px + 110, py);
        ctx.lineTo(px + 84, py + 52);
        ctx.lineTo(px - 84, py + 52);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = dark ? '#93594a' : '#b06a50';
        ctx.fillRect(px - 118, py - 8, 236, 14);

        // Branches
        const hue = LEAF_HUES[String(env.settings.season)] ?? 120;
        for (const b of branches) {
          if (!b.alive) continue;
          ctx.strokeStyle = dark ? '#6d5138' : '#5c4228';
          ctx.lineWidth = b.width;
          ctx.lineCap = 'round';
          ctx.beginPath();
          ctx.moveTo(b.x1, b.y1);
          ctx.lineTo(b.x2, b.y2);
          ctx.stroke();
          if (b.leafy) {
            const leafR = 13 + b.width;
            const g = ctx.createRadialGradient(b.x2, b.y2, 1, b.x2, b.y2, leafR);
            g.addColorStop(0, `hsl(${hue} 55% ${dark ? 55 : 62}%)`);
            g.addColorStop(1, `hsl(${hue} 50% ${dark ? 38 : 46}%)`);
            ctx.fillStyle = g;
            ctx.beginPath();
            ctx.arc(b.x2, b.y2, leafR, 0, TAU);
            ctx.fill();
            if (b.stray) {
              ctx.strokeStyle = dark ? 'rgba(255,190,120,0.8)' : 'rgba(200,100,40,0.7)';
              ctx.setLineDash([3, 4]);
              ctx.lineWidth = 2;
              ctx.beginPath();
              ctx.arc(b.x2, b.y2, leafR + 5, 0, TAU);
              ctx.stroke();
              ctx.setLineDash([]);
            }
          }
        }
        // Falling leaves
        for (const l of falling) {
          ctx.save();
          ctx.translate(l.x, l.y);
          ctx.rotate(l.rot);
          ctx.fillStyle = `hsl(${l.hue} 60% 55%)`;
          ctx.beginPath();
          ctx.ellipse(0, 0, 8, 4.5, 0, 0, TAU);
          ctx.fill();
          ctx.restore();
        }

        const remaining = branches.filter((b) => b.alive && b.stray && b.leafy).length;
        ctx.fillStyle = dark ? '#b8b2a8' : '#5c6a4c';
        ctx.font = '700 14px system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(
          remaining > 0 ? `✂ snip the ${remaining} marked stray branch${remaining > 1 ? 'es' : ''}` : 'beautifully balanced 🧘',
          width / 2, 28
        );
      },

      pointerDown(p) {
        // Find nearest leafy branch tip.
        let best = -1;
        let bd = 30;
        branches.forEach((b, i) => {
          if (!b.alive || !b.leafy) return;
          const d = Math.hypot(b.x2 - p.x, b.y2 - p.y);
          if (d < bd) { bd = d; best = i; }
        });
        if (best >= 0) {
          cutBranch(best);
          env.sound.play('snap', { volume: 0.6, pitch: 1.6 });
          env.caption('snip!');
          env.vibrate(14);
        }
      },
      resize() { grow(); },
      settingChanged(key) {
        if (key === 'bushiness') grow();
      },
      reset() { grow(); },
      randomize() {
        const s = ['spring', 'summer', 'autumn'];
        env.settings.season = s[Math.floor(Math.random() * s.length)];
        grow();
      },
    };
  },
};

export default toy;
