import type { ToyModule } from '../../types';
import { damp, randInt, shuffle } from '../../engines/utils';

/** Gradient Sort — swap shuffled tiles until the gradient flows. */

interface GTile {
  order: number; // correct index
  slot: number; // current slot
  x: number;
  y: number;
  scale: number;
}

const toy: ToyModule = {
  settings: [
    { key: 'tiles', label: 'Tile count', type: 'range', min: 6, max: 16, default: 10 },
    { key: 'hueFrom', label: 'Start hue', type: 'range', min: 0, max: 360, default: 180 },
    { key: 'hueTo', label: 'End hue', type: 'range', min: 0, max: 360, default: 330 },
    { key: 'timer', label: 'Show timer', type: 'toggle', default: false },
  ],
  create(env) {
    let tiles: GTile[] = [];
    let selected: GTile | null = null;
    let solved = false;
    let startTime = 0;
    let solveTime = 0;
    let swaps = 0;

    const layout = () => {
      const n = tiles.length;
      const tw = Math.min(74, (env.width - 60) / n);
      const ox = (env.width - n * tw) / 2;
      return { tw, ox, oy: env.height / 2 };
    };

    const slotPos = (slot: number) => {
      const { tw, ox, oy } = layout();
      return { x: ox + slot * tw + tw / 2, y: oy };
    };

    const build = () => {
      const n = Number(env.settings.tiles);
      let slots = shuffle(Array.from({ length: n }, (_, i) => i));
      // guarantee not already solved
      if (slots.every((s, i) => s === i)) slots = [...slots.slice(1), slots[0]];
      tiles = slots.map((slot, order) => {
        const p = slotPos(slot);
        return { order, slot, x: p.x, y: p.y, scale: 1 };
      });
      selected = null;
      solved = false;
      swaps = 0;
      startTime = performance.now();
    };
    build();
    env.setCursor('pointer');

    const tileHue = (order: number) => {
      const from = Number(env.settings.hueFrom);
      let to = Number(env.settings.hueTo);
      if (to < from) to += 360;
      const n = tiles.length;
      return (from + ((to - from) * order) / Math.max(1, n - 1)) % 360;
    };

    const checkSolved = () => {
      const asc = tiles.every((t) => t.slot === t.order);
      const desc = tiles.every((t) => t.slot === tiles.length - 1 - t.order);
      if ((asc || desc) && !solved) {
        solved = true;
        solveTime = (performance.now() - startTime) / 1000;
        env.complete(`Gradient restored in ${swaps} swaps! 🌈`);
      }
    };

    return {
      update(dt) {
        for (const t of tiles) {
          const p = slotPos(t.slot);
          t.x = damp(t.x, p.x, 12, dt);
          t.y = damp(t.y, p.y, 12, dt);
          t.scale = damp(t.scale, t === selected ? 1.16 : 1, 14, dt);
        }
      },

      render() {
        const { ctx, width, height, theme } = env;
        const dark = theme === 'dark';
        ctx.fillStyle = dark ? '#232028' : '#f0ebe3';
        ctx.fillRect(0, 0, width, height);
        const { tw } = layout();
        const th = Math.min(150, env.height * 0.34);

        // Target hint strip
        ctx.globalAlpha = 0.5;
        tiles.forEach((_, i) => {
          const p = slotPos(i);
          ctx.fillStyle = `hsl(${tileHue(i)} 70% ${dark ? 55 : 60}%)`;
          ctx.fillRect(p.x - tw / 2 + 4, p.y - th / 2 - 26, tw - 8, 8);
        });
        ctx.globalAlpha = 1;

        for (const t of [...tiles].sort((a, b) => (a === selected ? 1 : b === selected ? -1 : 0))) {
          ctx.save();
          ctx.translate(t.x, t.y);
          ctx.scale(t.scale, t.scale);
          ctx.fillStyle = `hsl(${tileHue(t.order)} 70% ${dark ? 55 : 60}%)`;
          ctx.beginPath();
          ctx.roundRect(-tw / 2 + 3, -th / 2, tw - 6, th, 10);
          ctx.fill();
          if (t === selected) {
            ctx.strokeStyle = dark ? '#fff' : '#332f2a';
            ctx.lineWidth = 3;
            ctx.stroke();
          }
          if (solved) {
            ctx.fillStyle = 'rgba(255,255,255,0.3)';
            ctx.beginPath();
            ctx.roundRect(-tw / 2 + 3, -th / 2, tw - 6, th / 3, 10);
            ctx.fill();
          }
          ctx.restore();
        }

        ctx.fillStyle = dark ? '#c8c2ba' : '#6a645c';
        ctx.font = '700 14px system-ui, sans-serif';
        ctx.textAlign = 'center';
        if (solved) {
          ctx.fillText(`solved in ${swaps} swaps · ${solveTime.toFixed(1)}s`, width / 2, height * 0.8);
        } else {
          ctx.fillText('tap two tiles to swap them', width / 2, height * 0.8);
          if (env.settings.timer) {
            ctx.fillText(`${((performance.now() - startTime) / 1000).toFixed(0)}s · ${swaps} swaps`, width / 2, 30);
          }
        }
      },

      pointerDown(p) {
        if (solved) return;
        const { tw } = layout();
        const th = Math.min(150, env.height * 0.34);
        for (const t of tiles) {
          if (Math.abs(p.x - t.x) < tw / 2 && Math.abs(p.y - t.y) < th / 2) {
            if (!selected) {
              selected = t;
              env.sound.play('tap', { volume: 0.5, pitch: 1.2 });
            } else if (selected === t) {
              selected = null;
              env.sound.play('tap', { volume: 0.35, pitch: 0.8 });
            } else {
              const tmp = selected.slot;
              selected.slot = t.slot;
              t.slot = tmp;
              selected = null;
              swaps++;
              env.sound.play('swoosh', { volume: 0.5, pitch: 1.3 });
              env.caption('tiles swap');
              env.vibrate(10);
              checkSolved();
            }
            return;
          }
        }
      },
      resize() { /* responsive layout */ },
      settingChanged(key) {
        if (key === 'tiles') build();
      },
      reset() { build(); },
      randomize() {
        env.settings.hueFrom = randInt(0, 360);
        env.settings.hueTo = randInt(0, 360);
        env.settings.tiles = randInt(6, 16);
        build();
      },
    };
  },
};

export default toy;
