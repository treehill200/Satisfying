import type { ToyModule } from '../../types';
import { rand, shuffle } from '../../engines/utils';

/** Pixel Cleanup — repaint corrupted pixels to restore tiny pixel art. */

// 16x16 art defined as strings; each char maps to a palette color.
const ART: Record<string, { grid: string[]; pal: Record<string, string> }> = {
  heart: {
    grid: [
      '................',
      '..ss....ss......',
      '.srrs..srrs.....',
      'srrrrssrrrrs....',
      'srrrrrrrrrrs....',
      'srrhrrrrrrrs....',
      'srhhrrrrrrrs....',
      '.srrrrrrrrs.....',
      '..srrrrrrs......',
      '...srrrrs.......',
      '....srrs........',
      '.....ss.........',
      '................',
      '................',
      '................',
      '................',
    ],
    pal: { r: '#e0526a', h: '#ff9db0', s: '#8a2438', '.': '' },
  },
  mushroom: {
    grid: [
      '................',
      '.....ccccc......',
      '...ccrrrrrcc....',
      '..crrwwrrrrrc...',
      '..crwwrrwwrrc...',
      '.crrwwrrwwrrrc..',
      '.crrrrrrrrrrrc..',
      '.ccccccccccccc..',
      '...cffffffftc...',
      '...cfeffefftc...',
      '...cffffffftc...',
      '...cfffffftc....',
      '....cccccc......',
      '................',
      '................',
      '................',
    ],
    pal: { c: '#7a3b2e', r: '#e05545', w: '#f6efe0', f: '#f0dcb8', e: '#584434', t: '#d8c098', '.': '' },
  },
  cat: {
    grid: [
      '................',
      '..k.......k.....',
      '..kk.....kk.....',
      '..kgkkkkkgk.....',
      '..kgggggggk.....',
      '.kggwggwggk.....',
      '.kggbggbggk.....',
      '.kgggggggggk....',
      '.kggpppggggk....',
      '..kgggggggk.....',
      '...kkgggkk......',
      '....kgggk.......',
      '....kgggkkk.....',
      '....kkkkk.k.....',
      '..........k.....',
      '................',
    ],
    pal: { k: '#4a4048', g: '#9a8ba0', w: '#f2f2f2', b: '#3e7a5c', p: '#e8a0b0', '.': '' },
  },
};

const toy: ToyModule = {
  settings: [
    { key: 'art', label: 'Artwork', type: 'select', default: 'heart',
      options: Object.keys(ART).map((k) => ({ value: k, label: k[0].toUpperCase() + k.slice(1) })) },
    { key: 'corruption', label: 'Corruption', type: 'range', min: 10, max: 60, default: 30 },
  ],
  create(env) {
    let corrupted = new Set<number>();
    let flashes = new Map<number, number>();
    let fixedCount = 0;
    let totalCorrupt = 0;

    const artDef = () => ART[String(env.settings.art)] ?? ART.heart;

    const build = () => {
      corrupted.clear();
      flashes.clear();
      const def = artDef();
      const solid: number[] = [];
      def.grid.forEach((row, y) => {
        [...row].forEach((ch, x) => {
          if (def.pal[ch]) solid.push(y * 16 + x);
        });
      });
      const n = Math.round(solid.length * (Number(env.settings.corruption) / 100));
      shuffle(solid);
      for (let i = 0; i < n; i++) corrupted.add(solid[i]);
      totalCorrupt = corrupted.size;
      fixedCount = 0;
    };
    build();
    env.setCursor('pointer');

    const layout = () => {
      const size = Math.min(env.width, env.height) * 0.75;
      const cell = Math.floor(size / 16);
      return {
        cell,
        ox: (env.width - cell * 16) / 2,
        oy: (env.height - cell * 16) / 2,
      };
    };

    return {
      update(dt) {
        for (const [k, v] of flashes) {
          const nv = v - dt;
          if (nv <= 0) flashes.delete(k);
          else flashes.set(k, nv);
        }
      },

      render() {
        const { ctx, width, height, theme } = env;
        const dark = theme === 'dark';
        ctx.fillStyle = dark ? '#1e222c' : '#dfe6ea';
        ctx.fillRect(0, 0, width, height);
        const { cell, ox, oy } = layout();
        const def = artDef();

        // Frame
        ctx.fillStyle = dark ? '#2c3240' : '#c2ccd4';
        ctx.beginPath();
        ctx.roundRect(ox - 14, oy - 14, cell * 16 + 28, cell * 16 + 28, 12);
        ctx.fill();
        ctx.fillStyle = dark ? '#161a22' : '#f2f5f7';
        ctx.fillRect(ox, oy, cell * 16, cell * 16);

        def.grid.forEach((row, y) => {
          [...row].forEach((ch, x) => {
            const color = def.pal[ch];
            if (!color) return;
            const i = y * 16 + x;
            if (corrupted.has(i)) {
              // Glitched pixel: noisy wrong color.
              const t = performance.now() * 0.004 + i;
              const glitch = ['#ff00aa', '#00ffcc', '#ffee00', '#4444ff'][Math.floor(t) % 4];
              ctx.fillStyle = glitch;
              ctx.fillRect(ox + x * cell, oy + y * cell, cell - 1, cell - 1);
              ctx.fillStyle = 'rgba(0,0,0,0.35)';
              if (Math.sin(t * 3) > 0.4) ctx.fillRect(ox + x * cell, oy + y * cell + cell / 3, cell - 1, 2);
            } else {
              ctx.fillStyle = color;
              ctx.fillRect(ox + x * cell, oy + y * cell, cell - 1, cell - 1);
              const f = flashes.get(i);
              if (f) {
                ctx.fillStyle = `rgba(255,255,255,${f * 2})`;
                ctx.fillRect(ox + x * cell, oy + y * cell, cell - 1, cell - 1);
              }
            }
          });
        });

        // HUD
        ctx.fillStyle = dark ? '#c8d0da' : '#4a5560';
        ctx.font = '700 14px system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(`${fixedCount} / ${totalCorrupt} pixels restored`, width / 2, oy - 26);
      },

      pointerDown(p) {
        this.pointerMove!(p);
      },

      pointerMove(p) {
        if (!p.down) return;
        const { cell, ox, oy } = layout();
        const x = Math.floor((p.x - ox) / cell);
        const y = Math.floor((p.y - oy) / cell);
        if (x < 0 || x > 15 || y < 0 || y > 15) return;
        const i = y * 16 + x;
        if (corrupted.has(i)) {
          corrupted.delete(i);
          flashes.set(i, 0.5);
          fixedCount++;
          env.sound.play('click', { volume: 0.5, pitch: 1 + fixedCount * 0.01 });
          env.caption('pixel fixed');
          env.vibrate(8);
          if (corrupted.size === 0) {
            env.complete('Artwork restored! 🖼️');
          }
        }
      },

      settingChanged() { build(); },
      resize() { /* layout is computed per frame */ },
      reset() { build(); },
      randomize() {
        const keys = Object.keys(ART);
        env.settings.art = keys[Math.floor(Math.random() * keys.length)];
        env.settings.corruption = Math.round(rand(15, 55));
        build();
      },
    };
  },
};

export default toy;
