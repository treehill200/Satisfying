import type { ToyModule } from '../../types';
import { rand, shuffle } from '../../engines/utils';

/** Shape Packing — rotate and place polyomino pieces to fill the tray. */

interface Piece {
  cells: [number, number][]; // relative cells, rotatable
  hue: number;
  x: number; // px center of cell (0,0)
  y: number;
  gx: number; // grid position when placed, else -1
  gy: number;
  placed: boolean;
}

const SHAPES: [number, number][][] = [
  [[0, 0], [1, 0], [0, 1], [1, 1]], // square
  [[0, 0], [1, 0], [2, 0], [3, 0]], // I
  [[0, 0], [1, 0], [2, 0], [2, 1]], // L
  [[0, 0], [1, 0], [2, 0], [0, 1]], // J
  [[0, 0], [1, 0], [1, 1], [2, 1]], // S
  [[0, 1], [1, 1], [1, 0], [2, 0]], // Z
  [[0, 0], [1, 0], [2, 0], [1, 1]], // T
  [[0, 0], [1, 0]], // domino
  [[0, 0], [1, 0], [1, 1]], // corner
];

const toy: ToyModule = {
  settings: [
    { key: 'size', label: 'Tray size', type: 'select', default: '4x4',
      options: [
        { value: '4x4', label: '4 × 4' },
        { value: '5x4', label: '5 × 4' },
        { value: '6x4', label: '6 × 4' },
      ] },
  ],
  create(env) {
    let pieces: Piece[] = [];
    let cols = 4;
    let rows = 4;
    let grabbed: Piece | null = null;
    let grabId = -1;
    let moved = false;
    let celebrated = false;

    const cellSize = () => Math.min(56, (env.width - 60) / Math.max(6, cols + 2), (env.height * 0.45) / rows);
    const trayOrigin = () => {
      const cs = cellSize();
      return { ox: (env.width - cols * cs) / 2, oy: 34, cs };
    };

    /** Generate a solvable puzzle by tiling the tray with random pieces. */
    const build = () => {
      const [c, r] = String(env.settings.size).split('x').map(Number);
      cols = c;
      rows = r;
      const grid: boolean[][] = Array.from({ length: rows }, () => Array(cols).fill(false));
      pieces = [];
      let hue = rand(0, 360);
      const fits = (shape: [number, number][], gx: number, gy: number) =>
        shape.every(([sx, sy]) => {
          const x = gx + sx;
          const y = gy + sy;
          return x >= 0 && x < cols && y >= 0 && y < rows && !grid[y][x];
        });
      // Greedy tiling
      for (let y = 0; y < rows; y++) {
        for (let x = 0; x < cols; x++) {
          if (grid[y][x]) continue;
          const candidates = shuffle([...SHAPES]);
          let chosen: [number, number][] | null = null;
          for (const s of candidates) {
            // try 4 rotations
            let sh = s;
            for (let rot = 0; rot < 4; rot++) {
              sh = sh.map(([a, b]) => [b, -a] as [number, number]);
              const minX = Math.min(...sh.map(([a]) => a));
              const minY = Math.min(...sh.map(([, b]) => b));
              const norm = sh.map(([a, b]) => [a - minX, b - minY] as [number, number]);
              if (fits(norm, x, y)) { chosen = norm; break; }
            }
            if (chosen) break;
          }
          if (!chosen) chosen = [[0, 0]];
          for (const [sx, sy] of chosen) grid[y + sy][x + sx] = true;
          pieces.push({
            cells: chosen,
            hue: (hue += 47) % 360,
            x: 0, y: 0, gx: -1, gy: -1,
            placed: false,
          });
        }
      }
      // Scatter pieces below the tray.
      const { cs } = trayOrigin();
      pieces.forEach((p, i) => {
        p.x = 50 + ((i * 137) % Math.max(60, env.width - 140));
        p.y = env.height * 0.62 + ((i * 71) % (env.height * 0.28));
        void cs;
      });
      celebrated = false;
    };
    build();
    env.setCursor('grab');

    const occupancy = (): (Piece | null)[][] => {
      const g: (Piece | null)[][] = Array.from({ length: rows }, () => Array(cols).fill(null));
      for (const p of pieces) {
        if (!p.placed) continue;
        for (const [sx, sy] of p.cells) {
          const x = p.gx + sx;
          const y = p.gy + sy;
          if (x >= 0 && x < cols && y >= 0 && y < rows) g[y][x] = p;
        }
      }
      return g;
    };

    const rotatePiece = (p: Piece) => {
      p.cells = p.cells.map(([a, b]) => [b, -a] as [number, number]);
      const minX = Math.min(...p.cells.map(([a]) => a));
      const minY = Math.min(...p.cells.map(([, b]) => b));
      p.cells = p.cells.map(([a, b]) => [a - minX, b - minY] as [number, number]);
      env.sound.play('click', { volume: 0.5, pitch: 1.3 });
      env.caption('rotate');
    };

    return {
      update() { /* static puzzle */ },

      render() {
        const { ctx, width, height, theme } = env;
        const dark = theme === 'dark';
        ctx.fillStyle = dark ? '#242230' : '#ece7de';
        ctx.fillRect(0, 0, width, height);
        const { ox, oy, cs } = trayOrigin();

        // Tray
        ctx.fillStyle = dark ? '#322e40' : '#dcd2c0';
        ctx.beginPath();
        ctx.roundRect(ox - 10, oy - 10, cols * cs + 20, rows * cs + 20, 14);
        ctx.fill();
        for (let y = 0; y < rows; y++) {
          for (let x = 0; x < cols; x++) {
            ctx.fillStyle = dark ? '#28242f' : '#efe8db';
            ctx.fillRect(ox + x * cs + 1.5, oy + y * cs + 1.5, cs - 3, cs - 3);
          }
        }

        const drawPiece = (p: Piece) => {
          const cs2 = cs;
          for (const [sx, sy] of p.cells) {
            let px: number;
            let py: number;
            if (p.placed) {
              px = ox + (p.gx + sx) * cs2;
              py = oy + (p.gy + sy) * cs2;
            } else {
              px = p.x + sx * cs2 - cs2 / 2;
              py = p.y + sy * cs2 - cs2 / 2;
            }
            ctx.fillStyle = `hsl(${p.hue} ${dark ? 45 : 60}% ${dark ? 52 : 62}%)`;
            ctx.beginPath();
            ctx.roundRect(px + 2, py + 2, cs2 - 4, cs2 - 4, 8);
            ctx.fill();
            ctx.fillStyle = 'rgba(255,255,255,0.22)';
            ctx.beginPath();
            ctx.roundRect(px + 5, py + 5, cs2 - 10, (cs2 - 10) / 2.5, 6);
            ctx.fill();
          }
        };
        for (const p of pieces) if (p.placed) drawPiece(p);
        for (const p of pieces) if (!p.placed && p !== grabbed) drawPiece(p);
        if (grabbed) drawPiece(grabbed);

        ctx.fillStyle = dark ? '#b8b2aa' : '#7a7268';
        ctx.font = '700 13px system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('tap a piece to rotate · drag into the tray', width / 2, height - 14);
      },

      pointerDown(p) {
        const { cs } = trayOrigin();
        for (let i = pieces.length - 1; i >= 0; i--) {
          const pc = pieces[i];
          const hit = pc.cells.some(([sx, sy]) => {
            let px: number;
            let py: number;
            if (pc.placed) {
              const { ox, oy } = trayOrigin();
              px = ox + (pc.gx + sx) * cs + cs / 2;
              py = oy + (pc.gy + sy) * cs + cs / 2;
            } else {
              px = pc.x + sx * cs;
              py = pc.y + sy * cs;
            }
            return Math.abs(p.x - px) < cs / 2 + 6 && Math.abs(p.y - py) < cs / 2 + 6;
          });
          if (hit) {
            if (pc.placed) {
              pc.placed = false;
              pc.x = p.x;
              pc.y = p.y;
            }
            grabbed = pc;
            grabId = p.id;
            moved = false;
            // Bring to front
            pieces.splice(pieces.indexOf(pc), 1);
            pieces.push(pc);
            env.sound.play('tap', { volume: 0.5 });
            return;
          }
        }
      },
      pointerMove(p) {
        if (grabbed && p.id === grabId && p.down) {
          if (Math.hypot(p.dx, p.dy) > 1.5) moved = true;
          grabbed.x = p.x;
          grabbed.y = p.y;
        }
      },
      pointerUp(p) {
        if (!grabbed || p.id !== grabId) return;
        const pc = grabbed;
        grabbed = null;
        if (!moved) {
          rotatePiece(pc);
          return;
        }
        // Try to snap into the tray.
        const { ox, oy, cs } = trayOrigin();
        const gx = Math.round((pc.x - cs / 2 - ox) / cs);
        const gy = Math.round((pc.y - cs / 2 - oy) / cs);
        const occ = occupancy();
        const fits = pc.cells.every(([sx, sy]) => {
          const x = gx + sx;
          const y = gy + sy;
          return x >= 0 && x < cols && y >= 0 && y < rows && !occ[y][x];
        });
        if (fits) {
          pc.placed = true;
          pc.gx = gx;
          pc.gy = gy;
          env.sound.play('snap', { volume: 0.7 });
          env.caption('piece clicks in');
          env.vibrate(15);
          const totalCells = pieces.reduce((s, x) => s + x.cells.length, 0);
          const placedCells = pieces.filter((x) => x.placed).reduce((s, x) => s + x.cells.length, 0);
          if (placedCells === totalCells && totalCells >= cols * rows && !celebrated) {
            celebrated = true;
            env.complete('Perfectly packed! 📦');
          }
        } else {
          env.sound.play('thud', { volume: 0.3, pitch: 1.8 });
        }
      },
      resize() { build(); },
      settingChanged() { build(); },
      reset() { build(); },
      randomize() {
        const sizes = ['4x4', '5x4', '6x4'];
        env.settings.size = sizes[Math.floor(Math.random() * sizes.length)];
        build();
      },
    };
  },
};

export default toy;
