import type { ToyModule } from '../../types';
import { rand, TAU } from '../../engines/utils';

/** Gear Machine — place gears so motion flows from the golden drive gear. */

interface Gear {
  x: number;
  y: number;
  r: number;
  teeth: number;
  angle: number;
  speed: number; // rad/s, 0 if unpowered
  drive?: boolean;
  hue: number;
}

const toy: ToyModule = {
  settings: [
    { key: 'gearSize', label: 'New gear size', type: 'range', min: 24, max: 70, default: 42 },
    { key: 'driveSpeed', label: 'Drive speed', type: 'range', min: 10, max: 100, default: 40 },
  ],
  create(env) {
    let gears: Gear[] = [];
    let dragGear: Gear | null = null;
    let poweredCount = 0;
    let celebrated = false;

    const mkGear = (x: number, y: number, r: number, drive = false): Gear => ({
      x, y, r,
      teeth: Math.max(6, Math.round(r / 4.4)),
      angle: 0,
      speed: 0,
      drive,
      hue: drive ? 42 : rand(0, 360),
    });

    const build = () => {
      gears = [mkGear(env.width * 0.22, env.height * 0.5, 52, true)];
      celebrated = false;
    };
    build();
    env.setCursor('pointer');

    /** Propagate rotation from the drive gear through meshed neighbors. */
    const solve = () => {
      const driveSpeed = (Number(env.settings.driveSpeed) / 100) * 2.4;
      for (const g of gears) g.speed = 0;
      const drive = gears.find((g) => g.drive)!;
      drive.speed = driveSpeed;
      const queue = [drive];
      const visited = new Set<Gear>([drive]);
      while (queue.length) {
        const g = queue.shift()!;
        for (const o of gears) {
          if (visited.has(o)) continue;
          const d = Math.hypot(o.x - g.x, o.y - g.y);
          if (Math.abs(d - (g.r + o.r)) < 10) {
            o.speed = -g.speed * (g.r / o.r);
            visited.add(o);
            queue.push(o);
          }
        }
      }
      poweredCount = [...visited].length;
      if (poweredCount >= 5 && !celebrated) {
        celebrated = true;
        env.complete('Five gears meshing! ⚙️');
      }
    };
    solve();

    return {
      update(dt) {
        for (const g of gears) g.angle += g.speed * dt;
      },

      render() {
        const { ctx, width, height, theme } = env;
        const dark = theme === 'dark';
        ctx.fillStyle = dark ? '#26242e' : '#ece8de';
        ctx.fillRect(0, 0, width, height);
        // Pegboard dots
        ctx.fillStyle = dark ? 'rgba(255,255,255,0.05)' : 'rgba(90,80,70,0.1)';
        for (let y = 20; y < height; y += 40) {
          for (let x = 20; x < width; x += 40) {
            ctx.beginPath();
            ctx.arc(x, y, 2, 0, TAU);
            ctx.fill();
          }
        }

        for (const g of gears) {
          const powered = g.speed !== 0 || g.drive;
          ctx.save();
          ctx.translate(g.x, g.y);
          ctx.rotate(g.angle);
          const sat = powered ? 55 : 12;
          const light = dark ? (powered ? 55 : 38) : powered ? 58 : 66;
          const color = g.drive ? '#e8b13c' : `hsl(${g.hue} ${sat}% ${light}%)`;
          // Teeth
          ctx.fillStyle = color;
          for (let i = 0; i < g.teeth; i++) {
            const a = (i / g.teeth) * TAU;
            ctx.save();
            ctx.rotate(a);
            ctx.fillRect(g.r - 3, -4, 9, 8);
            ctx.restore();
          }
          // Body
          ctx.beginPath();
          ctx.arc(0, 0, g.r, 0, TAU);
          ctx.fill();
          ctx.fillStyle = 'rgba(0,0,0,0.16)';
          ctx.beginPath();
          ctx.arc(0, 0, g.r * 0.62, 0, TAU);
          ctx.fill();
          ctx.fillStyle = color;
          ctx.beginPath();
          ctx.arc(0, 0, g.r * 0.5, 0, TAU);
          ctx.fill();
          // Spokes
          ctx.strokeStyle = 'rgba(0,0,0,0.2)';
          ctx.lineWidth = 4;
          for (let i = 0; i < 4; i++) {
            ctx.save();
            ctx.rotate((i / 4) * TAU);
            ctx.beginPath();
            ctx.moveTo(0, 0);
            ctx.lineTo(g.r * 0.55, 0);
            ctx.stroke();
            ctx.restore();
          }
          // Hub
          ctx.fillStyle = dark ? '#1c1a22' : '#f6f2ea';
          ctx.beginPath();
          ctx.arc(0, 0, 7, 0, TAU);
          ctx.fill();
          ctx.restore();
          if (g.drive) {
            ctx.fillStyle = dark ? '#e8b13c' : '#a8781c';
            ctx.font = '800 11px system-ui, sans-serif';
            ctx.textAlign = 'center';
            ctx.fillText('DRIVE', g.x, g.y + g.r + 18);
          }
        }

        ctx.fillStyle = dark ? '#b8b2a8' : '#7a7266';
        ctx.font = '700 13px system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(`${poweredCount} / ${gears.length} gears turning · tap to add, drag to move`, width / 2, height - 14);
      },

      pointerDown(p) {
        for (const g of gears) {
          if (Math.hypot(g.x - p.x, g.y - p.y) < g.r + 8) {
            dragGear = g;
            return;
          }
        }
        if (gears.length < 14) {
          gears.push(mkGear(p.x, p.y, Number(env.settings.gearSize)));
          solve();
          const powered = gears[gears.length - 1].speed !== 0;
          env.sound.play(powered ? 'ratchet' : 'thud', { volume: 0.5, pitch: powered ? 1.2 : 1.6 });
          env.caption(powered ? 'gears mesh — it spins!' : 'gear placed (not meshing yet)');
          env.vibrate(12);
        }
      },
      pointerMove(p) {
        if (dragGear && p.down && !dragGear.drive) {
          dragGear.x = p.x;
          dragGear.y = p.y;
          solve();
        }
      },
      pointerUp() {
        if (dragGear) {
          // Snap to perfect mesh with the nearest gear if close.
          for (const o of gears) {
            if (o === dragGear) continue;
            const d = Math.hypot(o.x - dragGear.x, o.y - dragGear.y);
            const ideal = o.r + dragGear.r;
            if (Math.abs(d - ideal) < 16 && d > 0.01) {
              const nx = (dragGear.x - o.x) / d;
              const ny = (dragGear.y - o.y) / d;
              dragGear.x = o.x + nx * ideal;
              dragGear.y = o.y + ny * ideal;
              env.sound.play('snap', { volume: 0.55 });
              env.caption('perfect mesh!');
              break;
            }
          }
          solve();
          dragGear = null;
        }
      },
      settingChanged() { solve(); },
      resize() { build(); solve(); },
      reset() { build(); solve(); },
      randomize() {
        build();
        let px = gears[0].x;
        let py = gears[0].y;
        let pr = gears[0].r;
        for (let i = 0; i < 4; i++) {
          const r = rand(26, 56);
          const a = rand(-0.9, 0.9);
          px = px + Math.cos(a) * (pr + r);
          py = py + Math.sin(a) * (pr + r);
          if (px < r || px > env.width - r || py < r || py > env.height - r) break;
          gears.push(mkGear(px, py, r));
          pr = r;
        }
        solve();
      },
    };
  },
};

export default toy;
