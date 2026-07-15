import type { ToyModule } from '../../types';
import { damp, TAU } from '../../engines/utils';

/** Clock Assembly — fit every part into place and set it ticking. */

interface ClockPart {
  id: string;
  label: string;
  x: number;
  y: number;
  slotX: number;
  slotY: number;
  placed: boolean;
  size: number;
}

const toy: ToyModule = {
  settings: [
    { key: 'style', label: 'Clock style', type: 'select', default: 'walnut',
      options: [
        { value: 'walnut', label: 'Walnut' },
        { value: 'brass', label: 'Brass' },
        { value: 'modern', label: 'Modern white' },
      ] },
    { key: 'speed', label: 'Time speed', type: 'range', min: 1, max: 60, default: 1 },
  ],
  create(env) {
    let parts: ClockPart[] = [];
    let grabbed: ClockPart | null = null;
    let running = false;
    let clockTime = 0;
    let tickPhase = 0;
    let lastTick = 0;

    const face = () => ({
      cx: env.width / 2,
      cy: env.height * 0.42,
      r: Math.min(env.width, env.height) * 0.26,
    });

    const build = () => {
      const f = face();
      const defs: [string, string, number, number, number][] = [
        // id, label, slot dx, slot dy (relative to face center), size
        ['gear-big', 'Main gear', -f.r * 0.3, 0, 34],
        ['gear-small', 'Second gear', f.r * 0.3, f.r * 0.2, 22],
        ['spring', 'Mainspring', 0, -f.r * 0.32, 26],
        ['hour', 'Hour hand', 0, 0, 30],
        ['minute', 'Minute hand', 0, 0, 38],
        ['pendulum', 'Pendulum', 0, f.r * 1.5, 30],
      ];
      parts = defs.map(([id, label, dx, dy, size], i) => ({
        id, label,
        slotX: f.cx + dx,
        slotY: f.cy + dy,
        x: 50 + (i % 3) * ((env.width - 100) / 2.2),
        y: env.height * 0.82 + Math.floor(i / 3) * 44 - 20,
        placed: false,
        size,
      }));
      running = false;
      clockTime = 10 * 3600 + 8 * 60;
    };
    build();
    env.setCursor('grab');

    const STYLES: Record<string, { rim: string; face: string; hands: string }> = {
      walnut: { rim: '#6a4a2e', face: '#f2e8d0', hands: '#3d2c1a' },
      brass: { rim: '#a8842c', face: '#f8f0d8', hands: '#5c4416' },
      modern: { rim: '#d8d8dc', face: '#ffffff', hands: '#2b2b30' },
    };

    const drawPart = (ctx: CanvasRenderingContext2D, p: ClockPart, atSlot: boolean, dark: boolean, t: number) => {
      const x = atSlot ? p.slotX : p.x;
      const y = atSlot ? p.slotY : p.y;
      ctx.save();
      ctx.translate(x, y);
      const spin = running && atSlot ? t * (p.id === 'gear-small' ? -2 : 1) : 0;
      if (p.id.startsWith('gear')) {
        ctx.rotate(spin);
        ctx.fillStyle = '#c9a13c';
        for (let i = 0; i < 8; i++) {
          ctx.save();
          ctx.rotate((i / 8) * TAU);
          ctx.fillRect(p.size * 0.62, -3, p.size * 0.24, 6);
          ctx.restore();
        }
        ctx.beginPath();
        ctx.arc(0, 0, p.size * 0.62, 0, TAU);
        ctx.fill();
        ctx.fillStyle = 'rgba(0,0,0,0.25)';
        ctx.beginPath();
        ctx.arc(0, 0, p.size * 0.22, 0, TAU);
        ctx.fill();
      } else if (p.id === 'spring') {
        ctx.strokeStyle = '#8d93a4';
        ctx.lineWidth = 3.5;
        ctx.beginPath();
        for (let a = 0; a < TAU * 2.6; a += 0.25) {
          const rr = 3 + (a / (TAU * 2.6)) * p.size * 0.7;
          const px = Math.cos(a + spin) * rr;
          const py = Math.sin(a + spin) * rr;
          a === 0 ? ctx.moveTo(px, py) : ctx.lineTo(px, py);
        }
        ctx.stroke();
      } else if (p.id === 'hour' || p.id === 'minute') {
        const angle = atSlot && running
          ? (p.id === 'hour'
            ? ((clockTime / 3600) % 12) / 12 * TAU - Math.PI / 2
            : ((clockTime / 60) % 60) / 60 * TAU - Math.PI / 2)
          : -Math.PI / 3;
        ctx.rotate(angle + Math.PI / 2);
        ctx.fillStyle = '#3d3830';
        ctx.beginPath();
        ctx.moveTo(-3.5, 8);
        ctx.lineTo(0, -p.size);
        ctx.lineTo(3.5, 8);
        ctx.closePath();
        ctx.fill();
      } else {
        // Pendulum
        const sway = running && atSlot ? Math.sin(t * 3.2) * 0.35 : 0;
        ctx.rotate(sway);
        ctx.strokeStyle = '#a8842c';
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.moveTo(0, atSlot ? -p.size * 2 : -p.size * 0.8);
        ctx.lineTo(0, p.size * 0.6);
        ctx.stroke();
        ctx.fillStyle = '#c9a13c';
        ctx.beginPath();
        ctx.arc(0, p.size * 0.8, p.size * 0.42, 0, TAU);
        ctx.fill();
      }
      ctx.restore();
    };

    return {
      update(dt, t) {
        if (running) {
          clockTime += dt * Number(env.settings.speed);
          tickPhase = t;
          if (Math.floor(clockTime) !== lastTick && Number(env.settings.speed) <= 4) {
            lastTick = Math.floor(clockTime);
            env.sound.play('click', { volume: 0.3, pitch: lastTick % 2 ? 1.1 : 0.9 });
          }
        }
        for (const p of parts) {
          if (p.placed || p === grabbed) continue;
          p.x = damp(p.x, p.x, 1, dt);
        }
      },

      render() {
        const { ctx, width, height, theme } = env;
        const dark = theme === 'dark';
        ctx.fillStyle = dark ? '#282430' : '#e8e0d2';
        ctx.fillRect(0, 0, width, height);
        const f = face();
        const st = STYLES[String(env.settings.style)] ?? STYLES.walnut;

        // Clock rim + face
        ctx.fillStyle = st.rim;
        ctx.beginPath();
        ctx.arc(f.cx, f.cy, f.r + 16, 0, TAU);
        ctx.fill();
        ctx.fillStyle = st.face;
        ctx.beginPath();
        ctx.arc(f.cx, f.cy, f.r, 0, TAU);
        ctx.fill();
        // Numerals
        ctx.fillStyle = st.hands;
        ctx.font = `700 ${f.r * 0.16}px Georgia, serif`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        for (let i = 1; i <= 12; i++) {
          const a = (i / 12) * TAU - Math.PI / 2;
          ctx.fillText(String(i), f.cx + Math.cos(a) * f.r * 0.82, f.cy + Math.sin(a) * f.r * 0.82);
        }
        ctx.textBaseline = 'alphabetic';

        // Slots (ghosts) for unplaced parts
        for (const p of parts) {
          if (p.placed) continue;
          ctx.save();
          ctx.globalAlpha = 0.3;
          ctx.setLineDash([4, 5]);
          ctx.strokeStyle = dark ? '#e8e2d4' : '#6a645a';
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.arc(p.slotX, p.slotY, p.size * 0.75, 0, TAU);
          ctx.stroke();
          ctx.setLineDash([]);
          ctx.restore();
        }

        // Placed parts (behind the hands: gears/spring/pendulum, then hands)
        const order = ['pendulum', 'spring', 'gear-big', 'gear-small', 'hour', 'minute'];
        for (const id of order) {
          const p = parts.find((pp) => pp.id === id)!;
          if (p.placed) drawPart(ctx, p, true, dark, tickPhase);
        }
        // Center pin
        ctx.fillStyle = st.hands;
        ctx.beginPath();
        ctx.arc(f.cx, f.cy, 6, 0, TAU);
        ctx.fill();

        // Parts tray
        ctx.fillStyle = dark ? '#332f3d' : '#d6ccba';
        ctx.beginPath();
        ctx.roundRect(20, height * 0.74, width - 40, height * 0.22, 16);
        ctx.fill();
        for (const p of parts) {
          if (!p.placed && p !== grabbed) drawPart(ctx, p, false, dark, tickPhase);
        }
        if (grabbed) drawPart(ctx, grabbed, false, dark, tickPhase);

        ctx.fillStyle = dark ? '#b8b2a8' : '#6a645a';
        ctx.font = '700 13px system-ui, sans-serif';
        ctx.textAlign = 'center';
        const placedCount = parts.filter((p) => p.placed).length;
        ctx.fillText(
          running
            ? 'tick tock — the clock lives! 🕰️'
            : `${placedCount} / ${parts.length} parts fitted — drag from the tray`,
          width / 2, height * 0.74 - 10
        );
      },

      pointerDown(p) {
        for (let i = parts.length - 1; i >= 0; i--) {
          const part = parts[i];
          if (part.placed) continue;
          if (Math.hypot(part.x - p.x, part.y - p.y) < part.size + 14) {
            grabbed = part;
            env.sound.play('tap', { volume: 0.4 });
            env.setCursor('grabbing');
            return;
          }
        }
      },
      pointerMove(p) {
        if (grabbed && p.down) {
          grabbed.x = p.x;
          grabbed.y = p.y;
        }
      },
      pointerUp() {
        if (!grabbed) return;
        if (Math.hypot(grabbed.x - grabbed.slotX, grabbed.y - grabbed.slotY) < 42) {
          grabbed.placed = true;
          env.sound.play('snap', { volume: 0.7, pitch: 1.1 });
          env.caption(`${grabbed.label} clicks in`);
          env.vibrate(16);
          if (parts.every((pp) => pp.placed)) {
            running = true;
            env.sound.play('success', { volume: 0.7 });
            env.complete('It ticks! 🕰️');
          }
        }
        grabbed = null;
        env.setCursor('grab');
      },
      resize() { build(); },
      settingChanged() { /* live */ },
      reset() { build(); },
      randomize() {
        const s = ['walnut', 'brass', 'modern'];
        env.settings.style = s[Math.floor(Math.random() * s.length)];
        build();
      },
    };
  },
};

export default toy;
