import type { ToyModule } from '../../types';
import { rand } from '../../engines/utils';

/** Chocolate Snap — break the bar along its grooves, square by square. */

interface Piece {
  // grid cells this piece covers
  cells: { c: number; r: number }[];
  x: number; // offset from home position
  y: number;
  vx: number;
  vy: number;
  rot: number;
  vrot: number;
  free: boolean; // detached and falling
}

const toy: ToyModule = {
  settings: [
    { key: 'kind', label: 'Chocolate', type: 'select', default: 'milk',
      options: [
        { value: 'milk', label: 'Milk (soft snap)' },
        { value: 'dark', label: 'Dark (crisp snap)' },
        { value: 'white', label: 'White (gentle)' },
        { value: 'ruby', label: 'Ruby' },
      ] },
    { key: 'cols', label: 'Columns', type: 'range', min: 3, max: 6, default: 4 },
    { key: 'rows', label: 'Rows', type: 'range', min: 4, max: 8, default: 6 },
  ],
  create(env) {
    let pieces: Piece[] = [];
    let cols = 4;
    let rows = 6;
    let snaps = 0;
    let dragStart: { x: number; y: number } | null = null;

    const KINDS: Record<string, { top: string; side: string; hi: string; pitch: number }> = {
      milk: { top: '#8a5a30', side: '#6a4020', hi: '#a87848', pitch: 1 },
      dark: { top: '#4a2c1a', side: '#33200f', hi: '#6a4630', pitch: 1.35 },
      white: { top: '#efe3c8', side: '#d0bf9c', hi: '#fdf6e3', pitch: 0.8 },
      ruby: { top: '#c97a8a', side: '#a05a6c', hi: '#e8a4b2', pitch: 1.15 },
    };

    const cellSize = () => Math.min(64, (env.width - 80) / cols, (env.height - 120) / rows);
    const origin = () => {
      const cs = cellSize();
      return { ox: (env.width - cols * cs) / 2, oy: (env.height - rows * cs) / 2 - 14, cs };
    };

    const build = () => {
      cols = Number(env.settings.cols);
      rows = Number(env.settings.rows);
      const cells: { c: number; r: number }[] = [];
      for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) cells.push({ c, r });
      pieces = [{ cells, x: 0, y: 0, vx: 0, vy: 0, rot: 0, vrot: 0, free: false }];
      snaps = 0;
    };
    build();
    env.setCursor('pointer');

    /** Split a piece along a vertical (col boundary) or horizontal line. */
    const trySnap = (x1: number, y1: number, x2: number, y2: number) => {
      const { ox, oy, cs } = origin();
      const horizontal = Math.abs(x2 - x1) > Math.abs(y2 - y1);
      // Find the groove line nearest to the drag path midpoint.
      const mx = (x1 + x2) / 2;
      const my = (y1 + y2) / 2;
      for (const piece of pieces) {
        if (piece.free && piece.cells.length === 1) continue;
        const minC = Math.min(...piece.cells.map((c) => c.c));
        const maxC = Math.max(...piece.cells.map((c) => c.c));
        const minR = Math.min(...piece.cells.map((c) => c.r));
        const maxR = Math.max(...piece.cells.map((c) => c.r));
        if (horizontal) {
          // Snap along a horizontal groove: split rows.
          for (let r = minR + 1; r <= maxR; r++) {
            const gy = oy + r * cs + piece.y;
            if (Math.abs(my - gy) < cs * 0.4 && mx > ox + minC * cs - 20 && mx < ox + (maxC + 1) * cs + 20) {
              splitPiece(piece, (cell) => cell.r < r);
              return true;
            }
          }
        } else {
          for (let c = minC + 1; c <= maxC; c++) {
            const gx = ox + c * cs + piece.x;
            if (Math.abs(mx - gx) < cs * 0.4 && my > oy + minR * cs - 20 && my < oy + (maxR + 1) * cs + 20) {
              splitPiece(piece, (cell) => cell.c < c);
              return true;
            }
          }
        }
      }
      return false;
    };

    const splitPiece = (piece: Piece, side: (c: { c: number; r: number }) => boolean) => {
      const a = piece.cells.filter(side);
      const b = piece.cells.filter((c) => !side(c));
      if (a.length === 0 || b.length === 0) return;
      pieces.splice(pieces.indexOf(piece), 1);
      const mk = (cells: typeof a, dir: number): Piece => ({
        cells,
        x: piece.x, y: piece.y,
        vx: dir * rand(30, 80),
        vy: rand(-40, -10),
        rot: 0,
        vrot: dir * rand(0.2, 0.9),
        free: true,
      });
      pieces.push(mk(a, -1), mk(b, 1));
      snaps++;
      const kind = KINDS[String(env.settings.kind)] ?? KINDS.milk;
      env.sound.play('snap', { volume: 0.95, pitch: kind.pitch });
      env.sound.play('crack', { volume: 0.4, pitch: kind.pitch * 1.3 });
      env.caption('SNAP!');
      env.vibrate(30);
      const total = cols * rows;
      if (pieces.length === total) {
        env.complete(`All ${total} squares snapped! 🍫`);
      }
    };

    return {
      update(dt) {
        for (const p of pieces) {
          if (!p.free) continue;
          // Drift apart softly, then settle.
          p.x += p.vx * dt;
          p.y += p.vy * dt;
          p.rot += p.vrot * dt;
          p.vx *= 0.92;
          p.vy *= 0.92;
          p.vrot *= 0.9;
        }
      },

      render() {
        const { ctx, width, height, theme } = env;
        const dark = theme === 'dark';
        ctx.fillStyle = dark ? '#26222b' : '#f2e9dc';
        ctx.fillRect(0, 0, width, height);
        // Wrapper foil peeking
        const { ox, oy, cs } = origin();
        ctx.fillStyle = dark ? '#3c3648' : '#d8ccb8';
        ctx.beginPath();
        ctx.roundRect(ox - 22, oy + rows * cs * 0.45, cols * cs + 44, rows * cs * 0.62, 16);
        ctx.fill();

        const kind = KINDS[String(env.settings.kind)] ?? KINDS.milk;
        for (const p of pieces) {
          const minC = Math.min(...p.cells.map((c) => c.c));
          const minR = Math.min(...p.cells.map((c) => c.r));
          const pivotX = ox + minC * cs + p.x;
          const pivotY = oy + minR * cs + p.y;
          ctx.save();
          ctx.translate(pivotX, pivotY);
          ctx.rotate(p.rot);
          for (const cell of p.cells) {
            const cx = (cell.c - minC) * cs;
            const cy = (cell.r - minR) * cs;
            // Square with beveled top
            ctx.fillStyle = kind.side;
            ctx.beginPath();
            ctx.roundRect(cx + 2, cy + 2, cs - 4, cs - 4, 8);
            ctx.fill();
            ctx.fillStyle = kind.top;
            ctx.beginPath();
            ctx.roundRect(cx + 6, cy + 4, cs - 12, cs - 12, 6);
            ctx.fill();
            ctx.fillStyle = kind.hi;
            ctx.beginPath();
            ctx.roundRect(cx + 9, cy + 7, cs - 18, (cs - 18) * 0.32, 4);
            ctx.fill();
          }
          ctx.restore();
        }

        ctx.fillStyle = dark ? '#c8c2ba' : '#6a6258';
        ctx.font = '700 14px system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(`${pieces.length} piece${pieces.length > 1 ? 's' : ''} · drag across a groove to snap`, width / 2, height - 16);
      },

      pointerDown(p) {
        dragStart = { x: p.x, y: p.y };
      },
      pointerMove(p) {
        if (!dragStart || !p.down) return;
        const d = Math.hypot(p.x - dragStart.x, p.y - dragStart.y);
        if (d > 34) {
          if (trySnap(dragStart.x, dragStart.y, p.x, p.y)) {
            dragStart = null;
          } else {
            dragStart = { x: p.x, y: p.y };
          }
        }
      },
      pointerUp() {
        dragStart = null;
      },
      resize() { build(); },
      settingChanged(key) {
        if (key !== 'kind') build();
      },
      reset() { build(); },
      randomize() {
        const keys = Object.keys(KINDS);
        env.settings.kind = keys[Math.floor(Math.random() * keys.length)];
        env.settings.cols = Math.floor(rand(3, 7));
        env.settings.rows = Math.floor(rand(4, 9));
        build();
      },
    };
  },
};

export default toy;
