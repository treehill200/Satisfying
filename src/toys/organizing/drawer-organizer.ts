import type { ToyModule } from '../../types';
import { rand, shuffle, TAU } from '../../engines/utils';

/** Perfect Drawer Organizer — every item snaps into its exact outline. */

interface Item {
  kind: string;
  x: number; y: number;
  slotX: number; slotY: number;
  w: number; h: number;
  color: string;
  placed: boolean;
  wobble: number;
}

const KINDS = [
  { kind: 'scissors', w: 40, h: 100, color: '#e05c7a' },
  { kind: 'pen', w: 22, h: 110, color: '#4a90d9' },
  { kind: 'eraser', w: 52, h: 32, color: '#f2b544' },
  { kind: 'tape', w: 60, h: 60, color: '#5cb8a0' },
  { kind: 'clip', w: 30, h: 62, color: '#a678c9' },
  { kind: 'battery', w: 30, h: 66, color: '#6a9c48' },
  { kind: 'usb', w: 26, h: 70, color: '#5a6478' },
  { kind: 'key', w: 32, h: 78, color: '#d9a93f' },
];

const toy: ToyModule = {
  settings: [
    { key: 'items', label: 'Item count', type: 'range', min: 4, max: 8, default: 6 },
    { key: 'snap', label: 'Snap distance', type: 'range', min: 15, max: 60, default: 34 },
  ],
  create(env) {
    let items: Item[] = [];
    let grabbed: Item | null = null;
    let grabId = -1;
    let placedCount = 0;

    const build = () => {
      const n = Number(env.settings.items);
      const kinds = shuffle([...KINDS]).slice(0, n);
      const drawerW = Math.min(env.width * 0.85, 600);
      const drawerH = Math.min(env.height * 0.5, 300);
      const dx = (env.width - drawerW) / 2;
      const dy = 30;
      items = kinds.map((k, i) => {
        const cols = Math.ceil(n / 2);
        const col = i % cols;
        const row = Math.floor(i / cols);
        return {
          kind: k.kind,
          w: k.w,
          h: k.h,
          color: k.color,
          slotX: dx + drawerW * ((col + 0.5) / cols),
          slotY: dy + drawerH * ((row + 0.5) / 2),
          x: rand(60, env.width - 60),
          y: rand(env.height * 0.62, env.height - 60),
          placed: false,
          wobble: rand(TAU),
        };
      });
      placedCount = 0;
    };
    build();
    env.setCursor('grab');

    const drawItem = (ctx: CanvasRenderingContext2D, it: Item, ghost: boolean) => {
      ctx.save();
      ctx.translate(ghost ? it.slotX : it.x, ghost ? it.slotY : it.y);
      if (!ghost && !it.placed) ctx.rotate(Math.sin(it.wobble) * 0.06);
      if (ghost) {
        ctx.strokeStyle = 'rgba(120,110,95,0.55)';
        ctx.setLineDash([5, 5]);
        ctx.lineWidth = 2.5;
        ctx.strokeRect(-it.w / 2 - 5, -it.h / 2 - 5, it.w + 10, it.h + 10);
        ctx.setLineDash([]);
        ctx.globalAlpha = 0.18;
      }
      ctx.fillStyle = it.color;
      const { kind, w, h } = it;
      if (kind === 'scissors') {
        ctx.beginPath();
        ctx.arc(-8, h / 2 - 12, 9, 0, TAU);
        ctx.arc(8, h / 2 - 12, 9, 0, TAU);
        ctx.fill();
        ctx.strokeStyle = it.color;
        ctx.lineWidth = 6;
        ctx.beginPath();
        ctx.moveTo(-8, h / 2 - 16);
        ctx.lineTo(6, -h / 2);
        ctx.moveTo(8, h / 2 - 16);
        ctx.lineTo(-6, -h / 2);
        ctx.stroke();
      } else if (kind === 'tape') {
        ctx.beginPath();
        ctx.arc(0, 0, w / 2, 0, TAU);
        ctx.fill();
        ctx.fillStyle = ghost ? it.color : '#fff';
        ctx.globalAlpha = ghost ? 0.15 : 0.85;
        ctx.beginPath();
        ctx.arc(0, 0, w / 5, 0, TAU);
        ctx.fill();
        ctx.globalAlpha = ghost ? 0.18 : 1;
      } else if (kind === 'clip') {
        ctx.strokeStyle = it.color;
        ctx.lineWidth = 5;
        ctx.beginPath();
        ctx.roundRect(-w / 2, -h / 2, w, h, w / 2);
        ctx.stroke();
        ctx.beginPath();
        ctx.roundRect(-w / 4, -h / 2 + 8, w / 2, h * 0.6, w / 4);
        ctx.stroke();
      } else {
        ctx.beginPath();
        ctx.roundRect(-w / 2, -h / 2, w, h, Math.min(w, h) * 0.3);
        ctx.fill();
        if (kind === 'pen') {
          ctx.beginPath();
          ctx.moveTo(-w / 2, -h / 2);
          ctx.lineTo(0, -h / 2 - 12);
          ctx.lineTo(w / 2, -h / 2);
          ctx.fill();
        }
        if (kind === 'battery') {
          ctx.fillRect(-6, -h / 2 - 6, 12, 6);
          ctx.fillStyle = ghost ? it.color : 'rgba(255,255,255,0.75)';
          ctx.font = '900 16px system-ui';
          ctx.textAlign = 'center';
          ctx.fillText('+', 0, -h / 4);
        }
        if (kind === 'key') {
          ctx.beginPath();
          ctx.arc(0, -h / 2, 14, 0, TAU);
          ctx.fill();
          ctx.fillStyle = ghost ? '#00000000' : '#00000030';
          ctx.beginPath();
          ctx.arc(0, -h / 2, 6, 0, TAU);
          ctx.fill();
        }
        if (kind === 'usb') {
          ctx.fillStyle = ghost ? it.color : '#c8ced8';
          ctx.fillRect(-w / 2 + 4, -h / 2 + 4, w - 8, 18);
        }
      }
      ctx.restore();
      ctx.globalAlpha = 1;
    };

    return {
      update(dt) {
        for (const it of items) it.wobble += dt * 2;
      },

      render() {
        const { ctx, width, height, theme } = env;
        const dark = theme === 'dark';
        ctx.fillStyle = dark ? '#282430' : '#efe7db';
        ctx.fillRect(0, 0, width, height);
        // Drawer
        const drawerW = Math.min(width * 0.85, 600);
        const drawerH = Math.min(height * 0.5, 300);
        const dx = (width - drawerW) / 2;
        ctx.fillStyle = dark ? '#3d3648' : '#d8c8ae';
        ctx.beginPath();
        ctx.roundRect(dx - 16, 14, drawerW + 32, drawerH + 32, 18);
        ctx.fill();
        ctx.fillStyle = dark ? '#332d3d' : '#e8dcc4';
        ctx.beginPath();
        ctx.roundRect(dx, 30, drawerW, drawerH, 10);
        ctx.fill();

        // Slots + items
        for (const it of items) if (!it.placed) drawItem(ctx, it, true);
        for (const it of items) if (it.placed) drawItem(ctx, { ...it, x: it.slotX, y: it.slotY }, false);
        for (const it of items) if (!it.placed) drawItem(ctx, it, false);

        ctx.fillStyle = dark ? '#c8c2ba' : '#6a6258';
        ctx.font = '700 14px system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(`${placedCount} / ${items.length} in place`, width / 2, height - 16);
      },

      pointerDown(p) {
        for (let i = items.length - 1; i >= 0; i--) {
          const it = items[i];
          if (it.placed) continue;
          if (Math.abs(p.x - it.x) < it.w / 2 + 14 && Math.abs(p.y - it.y) < it.h / 2 + 14) {
            grabbed = it;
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
        const snap = Number(env.settings.snap);
        if (Math.hypot(grabbed.x - grabbed.slotX, grabbed.y - grabbed.slotY) < snap) {
          grabbed.placed = true;
          grabbed.x = grabbed.slotX;
          grabbed.y = grabbed.slotY;
          placedCount++;
          env.sound.play('snap', { volume: 0.7, pitch: 1.2 });
          env.caption('click — perfect fit');
          env.vibrate(20);
          if (placedCount === items.length) {
            env.complete('Drawer of dreams! 🗄️');
          }
        }
        grabbed = null;
        env.setCursor('grab');
      },
      resize() { build(); },
      settingChanged(key) {
        if (key === 'items') build();
      },
      reset() { build(); },
      randomize() {
        env.settings.items = Math.floor(rand(4, 9));
        build();
      },
    };
  },
};

export default toy;
