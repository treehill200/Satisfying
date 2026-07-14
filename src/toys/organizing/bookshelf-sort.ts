import type { ToyModule } from '../../types';
import { damp, rand, shuffle } from '../../engines/utils';

/** Bookshelf Sort — drag books into height or color order. */

interface Book {
  h: number;
  w: number;
  hue: number;
  x: number; // animated position
  slot: number;
  title: string;
}

const TITLES = ['Poems', 'Atlas', 'Ferns', 'Waves', 'Dust', 'Clouds', 'Roots', 'Tides', 'Moss', 'Echo', 'Slow', 'Calm'];

const toy: ToyModule = {
  settings: [
    { key: 'mode', label: 'Sort by', type: 'select', default: 'height',
      options: [
        { value: 'height', label: '📏 Height' },
        { value: 'color', label: '🌈 Color' },
      ] },
    { key: 'count', label: 'Books', type: 'range', min: 5, max: 12, default: 8 },
  ],
  create(env) {
    let books: Book[] = [];
    let grabbed: Book | null = null;
    let grabId = -1;
    let grabX = 0;
    let celebrated = false;

    const shelfY = () => env.height * 0.68;
    const bookArea = () => {
      const totalW = books.reduce((s, b) => s + b.w, 0);
      const x0 = (env.width - totalW) / 2;
      return { x0, totalW };
    };

    const slotX = (slot: number) => {
      const { x0 } = bookArea();
      let x = x0;
      const sorted = [...books].sort((a, b) => a.slot - b.slot);
      for (const b of sorted) {
        if (b.slot === slot) return x + b.w / 2;
        x += b.w;
      }
      return x;
    };

    const build = () => {
      const n = Number(env.settings.count);
      const maxH = Math.min(env.height * 0.4, 240);
      books = Array.from({ length: n }, (_, i) => ({
        h: maxH * (0.45 + (i / (n - 1)) * 0.55),
        w: rand(34, 52),
        hue: (i / n) * 300 + 10,
        x: 0,
        slot: i,
        title: TITLES[i % TITLES.length],
      }));
      // Shuffle both slots and hues so neither order starts solved.
      const slots = shuffle(books.map((b) => b.slot));
      books.forEach((b, i) => {
        b.slot = slots[i];
        b.x = slotX(b.slot);
      });
      celebrated = false;
    };
    build();
    env.setCursor('grab');

    const isSorted = () => {
      const mode = String(env.settings.mode);
      const bySlot = [...books].sort((a, b) => a.slot - b.slot);
      for (let i = 1; i < bySlot.length; i++) {
        if (mode === 'height' && bySlot[i].h < bySlot[i - 1].h - 0.5) return false;
        if (mode === 'color' && bySlot[i].hue < bySlot[i - 1].hue - 0.5) return false;
      }
      return true;
    };

    return {
      update(dt) {
        for (const b of books) {
          const target = b === grabbed ? grabX : slotX(b.slot);
          b.x = damp(b.x, target, 14, dt);
        }
        if (!grabbed && isSorted() && !celebrated) {
          celebrated = true;
          env.complete('Beautifully shelved! 📚');
        }
      },

      render() {
        const { ctx, width, height, theme } = env;
        const dark = theme === 'dark';
        ctx.fillStyle = dark ? '#2a2530' : '#f0e8dc';
        ctx.fillRect(0, 0, width, height);
        const sy = shelfY();
        // Shelf
        ctx.fillStyle = dark ? '#54432f' : '#a8794e';
        ctx.fillRect(width * 0.04, sy, width * 0.92, 16);
        ctx.fillStyle = dark ? '#43351f' : '#8d6540';
        ctx.fillRect(width * 0.04, sy + 16, width * 0.92, 6);

        const drawOrder = [...books].sort((a, b) => (a === grabbed ? 1 : b === grabbed ? -1 : 0));
        for (const b of drawOrder) {
          const lift = b === grabbed ? -26 : 0;
          const x = b.x - b.w / 2;
          const y = sy - b.h + lift;
          ctx.fillStyle = `hsl(${b.hue} ${dark ? 42 : 55}% ${dark ? 48 : 58}%)`;
          ctx.beginPath();
          ctx.roundRect(x, y, b.w, b.h, 5);
          ctx.fill();
          // Spine details
          ctx.fillStyle = 'rgba(255,255,255,0.28)';
          ctx.fillRect(x + 4, y + 10, b.w - 8, 5);
          ctx.fillRect(x + 4, y + b.h - 18, b.w - 8, 5);
          ctx.save();
          ctx.translate(b.x, y + b.h / 2);
          ctx.rotate(-Math.PI / 2);
          ctx.fillStyle = 'rgba(255,255,255,0.85)';
          ctx.font = `700 ${Math.min(14, b.w * 0.36)}px Georgia, serif`;
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText(b.title, 0, 0);
          ctx.restore();
          if (b === grabbed) {
            ctx.strokeStyle = 'rgba(255,255,255,0.6)';
            ctx.lineWidth = 2.5;
            ctx.beginPath();
            ctx.roundRect(x, y, b.w, b.h, 5);
            ctx.stroke();
          }
        }

        ctx.fillStyle = dark ? '#c8c2ba' : '#6a6258';
        ctx.font = '700 14px system-ui, sans-serif';
        ctx.textAlign = 'center';
        const mode = String(env.settings.mode);
        ctx.fillText(mode === 'height' ? 'Sort short → tall' : 'Sort into a rainbow', width / 2, sy + 56);
      },

      pointerDown(p) {
        const sy = shelfY();
        for (const b of books) {
          if (Math.abs(p.x - b.x) < b.w / 2 && p.y > sy - b.h - 30 && p.y < sy + 10) {
            grabbed = b;
            grabId = p.id;
            grabX = p.x;
            env.sound.play('tap', { volume: 0.5, pitch: 0.8 });
            env.setCursor('grabbing');
            return;
          }
        }
      },
      pointerMove(p) {
        if (!grabbed || p.id !== grabId || !p.down) return;
        grabX = p.x;
        // Swap slots when dragged past a neighbor's center.
        for (const other of books) {
          if (other === grabbed) continue;
          const otherX = slotX(other.slot);
          const mySlot = grabbed.slot;
          if (
            (other.slot < mySlot && grabX < otherX) ||
            (other.slot > mySlot && grabX > otherX)
          ) {
            const tmp = grabbed.slot;
            grabbed.slot = other.slot;
            other.slot = tmp;
            env.sound.play('clack', { volume: 0.4, pitch: 1.3 });
            env.caption('books shuffle');
            break;
          }
        }
      },
      pointerUp(p) {
        if (grabbed && p.id === grabId) {
          grabbed = null;
          env.sound.play('thud', { volume: 0.5, pitch: 1.6 });
          env.setCursor('grab');
        }
      },
      resize() {
        for (const b of books) b.x = slotX(b.slot);
      },
      settingChanged(key) {
        if (key === 'count') build();
        celebrated = false;
      },
      reset() { build(); },
      randomize() {
        env.settings.count = Math.floor(rand(5, 13));
        env.settings.mode = Math.random() < 0.5 ? 'height' : 'color';
        build();
      },
    };
  },
};

export default toy;
