import type { ToyModule } from '../../types';
import { damp, rand, shuffle } from '../../engines/utils';

/** Grocery Shelf Restock — face up every product into perfect rows. */

interface Product {
  typeIdx: number;
  x: number;
  y: number;
  tx: number;
  ty: number;
  row: number; // -1 = loose in the crate
  slot: number;
  pulled: boolean; // pulled to the front edge
}

const TYPES = [
  { name: 'Juice', color: '#e8873c', w: 34, h: 52 },
  { name: 'Milk', color: '#7fa8d9', w: 34, h: 56 },
  { name: 'Beans', color: '#5cb87a', w: 34, h: 40 },
  { name: 'Jam', color: '#c96a8e', w: 34, h: 36 },
];

const toy: ToyModule = {
  settings: [
    { key: 'perRow', label: 'Items per row', type: 'range', min: 3, max: 7, default: 5 },
    { key: 'rows', label: 'Product types', type: 'range', min: 2, max: 4, default: 3 },
  ],
  create(env) {
    let products: Product[] = [];
    let grabbed: Product | null = null;
    let grabId = -1;
    let celebrated = false;
    let nRows = 3;
    let perRow = 5;

    const shelfRect = () => {
      const w = Math.min(env.width * 0.86, 620);
      const h = Math.min(env.height * 0.55, 320);
      return { x: (env.width - w) / 2, y: 26, w, h };
    };

    const rowY = (row: number) => {
      const s = shelfRect();
      return s.y + s.h * ((row + 1) / nRows) - 12;
    };

    const slotX = (slot: number) => {
      const s = shelfRect();
      return s.x + s.w * ((slot + 0.5) / perRow);
    };

    const build = () => {
      nRows = Number(env.settings.rows);
      perRow = Number(env.settings.perRow);
      products = [];
      const positions = shuffle(
        Array.from({ length: nRows * perRow }, (_, i) => i)
      );
      let k = 0;
      for (let r = 0; r < nRows; r++) {
        for (let s = 0; s < perRow; s++) {
          const loose = positions[k++] % 2 === 0;
          const p: Product = {
            typeIdx: r,
            row: loose ? -1 : r,
            slot: s,
            pulled: false,
            x: 0, y: 0, tx: 0, ty: 0,
          };
          if (loose) {
            p.x = p.tx = rand(50, env.width - 50);
            p.y = p.ty = env.height * 0.82 + rand(-26, 26);
          } else {
            p.x = p.tx = slotX(s) + rand(-8, 8);
            p.y = p.ty = rowY(r) - rand(4, 26); // pushed back = higher
            p.pulled = false;
          }
          products.push(p);
        }
      }
      celebrated = false;
    };
    build();
    env.setCursor('grab');

    const checkDone = () => {
      const done = products.every(
        (p) => p.row === p.typeIdx && p.pulled
      );
      if (done && !celebrated) {
        celebrated = true;
        env.complete('Faced-up perfection! 🛒');
      }
    };

    return {
      update(dt) {
        for (const p of products) {
          if (p === grabbed) continue;
          p.x = damp(p.x, p.tx, 12, dt);
          p.y = damp(p.y, p.ty, 12, dt);
        }
      },

      render() {
        const { ctx, width, height, theme } = env;
        const dark = theme === 'dark';
        ctx.fillStyle = dark ? '#262229' : '#efe9e0';
        ctx.fillRect(0, 0, width, height);
        const s = shelfRect();
        // Shelf back
        ctx.fillStyle = dark ? '#332e3a' : '#ddd2c0';
        ctx.beginPath();
        ctx.roundRect(s.x - 14, s.y - 14, s.w + 28, s.h + 28, 14);
        ctx.fill();
        // Row boards + type labels
        for (let r = 0; r < nRows; r++) {
          const y = rowY(r);
          ctx.fillStyle = dark ? '#4a4254' : '#b89e7c';
          ctx.fillRect(s.x - 8, y + 2, s.w + 16, 8);
          const t = TYPES[r];
          ctx.fillStyle = t.color;
          ctx.beginPath();
          ctx.roundRect(s.x - 8, y - 60 - 14, 8, 60, 3);
          ctx.fill();
        }
        // Crate
        ctx.fillStyle = dark ? '#3d3630' : '#c9ac82';
        ctx.beginPath();
        ctx.roundRect(width * 0.1, height * 0.76, width * 0.8, height * 0.18, 12);
        ctx.fill();
        ctx.fillStyle = 'rgba(0,0,0,0.14)';
        ctx.beginPath();
        ctx.roundRect(width * 0.12, height * 0.78, width * 0.76, height * 0.14, 8);
        ctx.fill();

        const drawProduct = (p: Product) => {
          const t = TYPES[p.typeIdx];
          const depth = p.row >= 0 && !p.pulled ? 0.88 : 1;
          const w = t.w * depth;
          const h = t.h * depth;
          ctx.save();
          ctx.translate(p.x, p.y);
          ctx.globalAlpha = depth === 1 ? 1 : 0.8;
          ctx.fillStyle = t.color;
          ctx.beginPath();
          ctx.roundRect(-w / 2, -h, w, h, 6);
          ctx.fill();
          ctx.fillStyle = 'rgba(255,255,255,0.85)';
          ctx.beginPath();
          ctx.roundRect(-w / 2 + 4, -h * 0.62, w - 8, h * 0.3, 4);
          ctx.fill();
          ctx.fillStyle = t.color;
          ctx.font = `800 ${Math.max(7, w * 0.24)}px system-ui, sans-serif`;
          ctx.textAlign = 'center';
          ctx.fillText(t.name, 0, -h * 0.4);
          ctx.restore();
          ctx.globalAlpha = 1;
        };
        const sorted = [...products].sort((a, b) => a.y - b.y);
        for (const p of sorted) if (p !== grabbed) drawProduct(p);
        if (grabbed) drawProduct(grabbed);

        ctx.fillStyle = dark ? '#b8b2aa' : '#7a7268';
        ctx.font = '700 13px system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('drag to the matching row · tap a shelved item to pull it forward', width / 2, height - 8);
      },

      pointerDown(p) {
        for (let i = products.length - 1; i >= 0; i--) {
          const pr = products[i];
          const t = TYPES[pr.typeIdx];
          if (Math.abs(p.x - pr.x) < t.w / 2 + 10 && p.y > pr.y - t.h - 12 && p.y < pr.y + 12) {
            if (pr.row >= 0 && !pr.pulled) {
              // Tap to pull forward.
              pr.pulled = true;
              pr.ty = rowY(pr.row);
              pr.tx = slotX(pr.slot);
              env.sound.play('clack', { volume: 0.55, pitch: 1.3 });
              env.caption('pulled to the front');
              env.vibrate(10);
              checkDone();
              return;
            }
            grabbed = pr;
            grabId = p.id;
            env.sound.play('tap', { volume: 0.5 });
            env.setCursor('grabbing');
            return;
          }
        }
      },
      pointerMove(p) {
        if (grabbed && p.id === grabId && p.down) {
          grabbed.x = p.x;
          grabbed.y = p.y;
        }
      },
      pointerUp(p) {
        if (!grabbed || p.id !== grabId) return;
        const pr = grabbed;
        grabbed = null;
        env.setCursor('grab');
        // Which row was it dropped on?
        let dropRow = -1;
        for (let r = 0; r < nRows; r++) {
          if (Math.abs(p.y - (rowY(r) - 24)) < 40) dropRow = r;
        }
        const s = shelfRect();
        if (dropRow >= 0 && p.x > s.x && p.x < s.x + s.w) {
          if (dropRow === pr.typeIdx) {
            // Find nearest free slot in this row.
            const taken = products.filter((o) => o !== pr && o.row === dropRow).map((o) => o.slot);
            let bestSlot = -1;
            let bd = Infinity;
            for (let sl = 0; sl < perRow; sl++) {
              if (taken.includes(sl)) continue;
              const d = Math.abs(slotX(sl) - p.x);
              if (d < bd) { bd = d; bestSlot = sl; }
            }
            if (bestSlot >= 0) {
              pr.row = dropRow;
              pr.slot = bestSlot;
              pr.pulled = true;
              pr.tx = slotX(bestSlot);
              pr.ty = rowY(dropRow);
              env.sound.play('snap', { volume: 0.65 });
              env.caption('product shelved');
              env.vibrate(14);
              checkDone();
              return;
            }
          } else {
            env.sound.play('thud', { volume: 0.3, pitch: 1.7 });
            env.caption('wrong row');
          }
        }
        // Back to the crate.
        pr.row = -1;
        pr.pulled = false;
        pr.tx = rand(60, env.width - 60);
        pr.ty = env.height * 0.84;
      },
      resize() { build(); },
      settingChanged() { build(); },
      reset() { build(); },
      randomize() {
        env.settings.rows = Math.floor(rand(2, 5));
        env.settings.perRow = Math.floor(rand(3, 8));
        build();
      },
    };
  },
};

export default toy;
