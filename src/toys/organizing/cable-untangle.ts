import type { ToyModule } from '../../types';
import { rand, shuffle } from '../../engines/utils';

/** Cable Untangler — drag plug ends until no cables cross. */

interface Cable {
  hue: number;
  leftY: number; // fixed socket on the left
  rightY: number; // draggable plug on the right (animated)
  targetY: number;
  sag: number;
}

const toy: ToyModule = {
  settings: [
    { key: 'cables', label: 'Cables', type: 'range', min: 3, max: 8, default: 5 },
    { key: 'thickness', label: 'Cable thickness', type: 'range', min: 4, max: 12, default: 7 },
  ],
  create(env) {
    let cables: Cable[] = [];
    let grabbed: Cable | null = null;
    let grabId = -1;
    let celebrated = false;

    const laneY = (i: number, n: number) => env.height * ((i + 1) / (n + 1));

    const build = () => {
      const n = Number(env.settings.cables);
      const rights = shuffle(Array.from({ length: n }, (_, i) => i));
      cables = Array.from({ length: n }, (_, i) => ({
        hue: (i / n) * 320,
        leftY: laneY(i, n),
        rightY: laneY(rights[i], n),
        targetY: laneY(rights[i], n),
        sag: rand(20, 60),
      }));
      // Ensure it actually starts tangled.
      if (crossings() === 0 && n > 2) {
        const a = cables[0];
        const b = cables[n - 1];
        const t = a.targetY;
        a.targetY = b.targetY;
        b.targetY = t;
        a.rightY = a.targetY;
        b.rightY = b.targetY;
      }
      celebrated = false;
    };

    const crossings = () => {
      let count = 0;
      for (let i = 0; i < cables.length; i++) {
        for (let j = i + 1; j < cables.length; j++) {
          const a = cables[i];
          const b = cables[j];
          if ((a.leftY - b.leftY) * (a.targetY - b.targetY) < 0) count++;
        }
      }
      return count;
    };

    build();
    env.setCursor('grab');

    return {
      update(dt) {
        for (const c of cables) {
          if (c !== grabbed) c.rightY += (c.targetY - c.rightY) * Math.min(1, dt * 12);
        }
        if (!grabbed && crossings() === 0 && !celebrated) {
          celebrated = true;
          env.complete('Untangled! 🔌');
          env.sound.play('success', { volume: 0.6 });
        }
      },

      render() {
        const { ctx, width, height, theme } = env;
        const dark = theme === 'dark';
        ctx.fillStyle = dark ? '#232028' : '#ece6dd';
        ctx.fillRect(0, 0, width, height);
        const th = Number(env.settings.thickness);
        const lx = 46;
        const rx = width - 46;

        // Wall strips
        ctx.fillStyle = dark ? '#332f3d' : '#d8cfc0';
        ctx.fillRect(0, 0, lx - 12, height);
        ctx.fillRect(rx + 12, 0, width - rx, height);

        for (const c of cables) {
          const color = `hsl(${c.hue} 65% ${dark ? 55 : 48}%)`;
          // Cable curve with sag
          ctx.strokeStyle = color;
          ctx.lineWidth = th;
          ctx.lineCap = 'round';
          ctx.beginPath();
          ctx.moveTo(lx, c.leftY);
          const midY = (c.leftY + c.rightY) / 2 + c.sag;
          ctx.bezierCurveTo(width * 0.33, c.leftY + c.sag * 0.6, width * 0.66, c.rightY + c.sag * 0.6, rx, c.rightY);
          ctx.stroke();
          void midY;
          // Left socket
          ctx.fillStyle = dark ? '#4d4758' : '#8d8578';
          ctx.beginPath();
          ctx.roundRect(lx - 26, c.leftY - 12, 26, 24, 6);
          ctx.fill();
          ctx.fillStyle = color;
          ctx.beginPath();
          ctx.arc(lx - 13, c.leftY, 5, 0, Math.PI * 2);
          ctx.fill();
          // Right plug (draggable)
          ctx.fillStyle = color;
          ctx.beginPath();
          ctx.roundRect(rx, c.rightY - 14, 30, 28, 8);
          ctx.fill();
          ctx.fillStyle = 'rgba(255,255,255,0.4)';
          ctx.fillRect(rx + 6, c.rightY - 4, 18, 3);
          ctx.fillRect(rx + 6, c.rightY + 3, 18, 3);
        }

        // Crossing counter
        const n = crossings();
        ctx.fillStyle = n === 0 ? '#5fc98e' : dark ? '#e0a95c' : '#c07d2c';
        ctx.font = '800 16px system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(n === 0 ? '✓ no crossings' : `${n} crossing${n > 1 ? 's' : ''}`, width / 2, 30);
      },

      pointerDown(p) {
        const rx = env.width - 46;
        if (p.x < rx - 40) return;
        let best: Cable | null = null;
        let bd = 46;
        for (const c of cables) {
          const d = Math.abs(c.rightY - p.y);
          if (d < bd) { bd = d; best = c; }
        }
        if (best) {
          grabbed = best;
          grabId = p.id;
          env.sound.play('tap', { volume: 0.5 });
          env.setCursor('grabbing');
        }
      },
      pointerMove(p) {
        if (!grabbed || p.id !== grabId || !p.down) return;
        grabbed.rightY = Math.max(24, Math.min(env.height - 24, p.y));
        grabbed.targetY = grabbed.rightY;
        // Snap-swap lanes with the nearest lane center.
        const n = cables.length;
        let nearest = 0;
        let nd = Infinity;
        for (let i = 0; i < n; i++) {
          const d = Math.abs(laneY(i, n) - p.y);
          if (d < nd) { nd = d; nearest = i; }
        }
        const targetLaneY = laneY(nearest, n);
        const occupant = cables.find((c) => c !== grabbed && Math.abs(c.targetY - targetLaneY) < 2);
        const myLane = cables.filter((c) => c !== grabbed).every(() => true);
        void myLane;
        if (occupant && nd < 20) {
          // Push occupant to the grabbed cable's previous lane.
          const freeLanes = Array.from({ length: n }, (_, i) => laneY(i, n)).filter(
            (ly) => !cables.some((c) => c !== occupant && Math.abs(c.targetY - ly) < 2)
          );
          if (freeLanes.length > 0) {
            occupant.targetY = freeLanes[0];
            env.sound.play('clack', { volume: 0.35, pitch: 1.5 });
          }
        }
      },
      pointerUp(p) {
        if (!grabbed || p.id !== grabId) return;
        // Snap to nearest free lane.
        const n = cables.length;
        const lanes = Array.from({ length: n }, (_, i) => laneY(i, n));
        const taken = cables.filter((c) => c !== grabbed).map((c) => c.targetY);
        const free = lanes.filter((ly) => !taken.some((t) => Math.abs(t - ly) < 2));
        let best = free[0] ?? lanes[0];
        for (const ly of free) {
          if (Math.abs(ly - grabbed.rightY) < Math.abs(best - grabbed.rightY)) best = ly;
        }
        grabbed.targetY = best;
        env.sound.play('snap', { volume: 0.5, pitch: 1.4 });
        env.caption('plug snaps into place');
        grabbed = null;
        env.setCursor('grab');
      },
      resize() { build(); },
      settingChanged(key) {
        if (key === 'cables') build();
      },
      reset() { build(); },
      randomize() {
        env.settings.cables = Math.floor(rand(3, 9));
        build();
      },
    };
  },
};

export default toy;
