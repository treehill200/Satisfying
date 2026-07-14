import type { ToyModule } from '../../types';
import { damp, rand } from '../../engines/utils';

/** Tile Alignment — tap crooked wall tiles until every line is straight. */

interface Tile {
  rot: number;
  targetRot: number;
  ox: number;
  oy: number;
  tox: number;
  toy: number;
  hue: number;
  fixed: boolean;
}

const toy: ToyModule = {
  settings: [
    { key: 'grid', label: 'Wall size', type: 'select', default: '6x4',
      options: [
        { value: '5x3', label: 'Small' },
        { value: '6x4', label: 'Medium' },
        { value: '8x5', label: 'Large' },
      ] },
    { key: 'messiness', label: 'Messiness', type: 'range', min: 20, max: 100, default: 60 },
    { key: 'style', label: 'Tile style', type: 'select', default: 'porcelain',
      options: [
        { value: 'porcelain', label: 'Porcelain' },
        { value: 'terracotta', label: 'Terracotta' },
        { value: 'mint', label: 'Mint' },
      ] },
  ],
  create(env) {
    let tiles: Tile[] = [];
    let cols = 6;
    let rows = 4;
    let fixedCount = 0;
    let celebrated = false;

    const build = () => {
      const [c, r] = String(env.settings.grid).split('x').map(Number);
      cols = c;
      rows = r;
      const mess = Number(env.settings.messiness) / 100;
      tiles = [];
      for (let i = 0; i < cols * rows; i++) {
        const crooked = Math.random() < 0.65;
        tiles.push({
          rot: crooked ? rand(-0.22, 0.22) * mess * 2 : 0,
          targetRot: 0,
          ox: crooked ? rand(-8, 8) * mess : 0,
          oy: crooked ? rand(-8, 8) * mess : 0,
          tox: 0,
          toy: 0,
          hue: rand(-8, 8),
          fixed: !crooked,
        });
        tiles[i].targetRot = tiles[i].rot;
        tiles[i].tox = tiles[i].ox;
        tiles[i].toy = tiles[i].oy;
      }
      fixedCount = tiles.filter((t) => t.fixed).length;
      celebrated = false;
    };
    build();
    env.setCursor('pointer');

    const layout = () => {
      const gap = 8;
      const tw = Math.min((env.width - 60) / cols, (env.height - 90) / rows);
      const ox = (env.width - cols * tw) / 2;
      const oy = (env.height - rows * tw) / 2 + 10;
      return { tw, ox, oy, gap };
    };

    const STYLES: Record<string, { h: number; s: number; l: number }> = {
      porcelain: { h: 200, s: 15, l: 88 },
      terracotta: { h: 18, s: 55, l: 62 },
      mint: { h: 155, s: 35, l: 74 },
    };

    return {
      update(dt) {
        for (const t of tiles) {
          t.rot = damp(t.rot, t.targetRot, 10, dt);
          t.ox = damp(t.ox, t.tox, 10, dt);
          t.oy = damp(t.oy, t.toy, 10, dt);
        }
        if (fixedCount === tiles.length && !celebrated) {
          celebrated = true;
          env.complete('Every line perfect! 🀄');
        }
      },

      render() {
        const { ctx, width, height, theme } = env;
        const dark = theme === 'dark';
        ctx.fillStyle = dark ? '#2b2832' : '#cbc2b4';
        ctx.fillRect(0, 0, width, height);
        const { tw, ox, oy } = layout();
        const st = STYLES[String(env.settings.style)] ?? STYLES.porcelain;

        tiles.forEach((t, i) => {
          const col = i % cols;
          const row = Math.floor(i / cols);
          const cx = ox + col * tw + tw / 2 + t.ox;
          const cy = oy + row * tw + tw / 2 + t.oy;
          ctx.save();
          ctx.translate(cx, cy);
          ctx.rotate(t.rot);
          const l = st.l + t.hue * 0.5 - (dark ? 34 : 0);
          ctx.fillStyle = `hsl(${st.h + t.hue} ${st.s}% ${l}%)`;
          ctx.beginPath();
          ctx.roundRect(-tw / 2 + 4, -tw / 2 + 4, tw - 8, tw - 8, 6);
          ctx.fill();
          // Bevel
          ctx.strokeStyle = 'rgba(255,255,255,0.4)';
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.moveTo(-tw / 2 + 7, tw / 2 - 7);
          ctx.lineTo(-tw / 2 + 7, -tw / 2 + 7);
          ctx.lineTo(tw / 2 - 7, -tw / 2 + 7);
          ctx.stroke();
          ctx.strokeStyle = 'rgba(0,0,0,0.14)';
          ctx.beginPath();
          ctx.moveTo(tw / 2 - 7, -tw / 2 + 7);
          ctx.lineTo(tw / 2 - 7, tw / 2 - 7);
          ctx.lineTo(-tw / 2 + 7, tw / 2 - 7);
          ctx.stroke();
          if (!t.fixed) {
            ctx.fillStyle = 'rgba(0,0,0,0.1)';
            ctx.beginPath();
            ctx.roundRect(-tw / 2 + 4, -tw / 2 + 4, tw - 8, tw - 8, 6);
            ctx.fill();
          }
          ctx.restore();
        });

        ctx.fillStyle = dark ? '#d8d2c8' : '#54504a';
        ctx.font = '700 14px system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(`${fixedCount} / ${tiles.length} straight`, width / 2, 26);
      },

      pointerDown(p) {
        const { tw, ox, oy } = layout();
        const col = Math.floor((p.x - ox) / tw);
        const row = Math.floor((p.y - oy) / tw);
        if (col < 0 || col >= cols || row < 0 || row >= rows) return;
        const t = tiles[row * cols + col];
        if (t.fixed) {
          // Easter egg: tapping a straight tile gives it a tiny satisfying wiggle.
          t.rot = 0.03;
          env.sound.play('tap', { volume: 0.25, pitch: 2 });
          return;
        }
        t.fixed = true;
        t.targetRot = 0;
        t.tox = 0;
        t.toy = 0;
        fixedCount++;
        env.sound.play('snap', { volume: 0.6, pitch: 1 + fixedCount * 0.03 });
        env.caption('tile clicks straight');
        env.vibrate(10);
      },
      resize() { /* layout responsive */ },
      settingChanged() { build(); },
      reset() { build(); },
      randomize() {
        const g = ['5x3', '6x4', '8x5'];
        env.settings.grid = g[Math.floor(Math.random() * g.length)];
        build();
      },
    };
  },
};

export default toy;
