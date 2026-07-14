import type { ToyModule } from '../../types';
import { clamp, rand } from '../../engines/utils';

/** Tape Pull — pull crisp strips off the roll and cut them on the blade. */

interface Strip {
  x1: number; y1: number; x2: number; y2: number;
  hue: number;
  settleT: number;
}

const toy: ToyModule = {
  settings: [
    { key: 'width', label: 'Tape width', type: 'range', min: 14, max: 40, default: 24 },
    { key: 'tapeColor', label: 'Tape', type: 'select', default: 'washi',
      options: [
        { value: 'clear', label: 'Clear' },
        { value: 'washi', label: 'Washi pink' },
        { value: 'blue', label: 'Painter blue' },
        { value: 'kraft', label: 'Kraft brown' },
      ] },
  ],
  create(env) {
    let pulling = false;
    let px = 0;
    let py = 0;
    let strips: Strip[] = [];
    let rollAngle = 0;
    let lastLen = 0;
    let soundAt = 0;

    const roll = () => ({ x: 90, y: 90, r: 46 });

    const COLORS: Record<string, { fill: string; edge: string }> = {
      clear: { fill: 'rgba(220,230,240,0.45)', edge: 'rgba(255,255,255,0.8)' },
      washi: { fill: 'rgba(240,150,180,0.75)', edge: 'rgba(255,210,225,0.9)' },
      blue: { fill: 'rgba(90,150,220,0.8)', edge: 'rgba(160,200,245,0.9)' },
      kraft: { fill: 'rgba(190,140,80,0.85)', edge: 'rgba(225,190,140,0.9)' },
    };

    env.setCursor('grab');

    return {
      update(dt) {
        for (const s of strips) s.settleT = Math.min(1, s.settleT + dt * 3);
      },

      render() {
        const { ctx, width, height, theme } = env;
        const dark = theme === 'dark';
        ctx.fillStyle = dark ? '#282430' : '#efe8dc';
        ctx.fillRect(0, 0, width, height);
        const col = COLORS[String(env.settings.tapeColor)] ?? COLORS.washi;
        const tw = Number(env.settings.width);

        // Placed strips
        for (const s of strips) {
          ctx.save();
          ctx.globalAlpha = 0.7 + s.settleT * 0.3;
          ctx.strokeStyle = col.fill;
          ctx.lineWidth = tw;
          ctx.lineCap = 'butt';
          ctx.beginPath();
          ctx.moveTo(s.x1, s.y1);
          ctx.lineTo(s.x2, s.y2);
          ctx.stroke();
          ctx.strokeStyle = col.edge;
          ctx.lineWidth = 1.5;
          const a = Math.atan2(s.y2 - s.y1, s.x2 - s.x1);
          const nx = Math.sin(a) * tw / 2;
          const ny = -Math.cos(a) * tw / 2;
          ctx.beginPath();
          ctx.moveTo(s.x1 + nx, s.y1 + ny);
          ctx.lineTo(s.x2 + nx, s.y2 + ny);
          ctx.moveTo(s.x1 - nx, s.y1 - ny);
          ctx.lineTo(s.x2 - nx, s.y2 - ny);
          ctx.stroke();
          ctx.restore();
        }

        const R = roll();
        // Active tape from roll to pointer
        if (pulling) {
          ctx.strokeStyle = col.fill;
          ctx.lineWidth = tw;
          ctx.beginPath();
          ctx.moveTo(R.x + R.r * 0.9, R.y);
          ctx.lineTo(px, py);
          ctx.stroke();
          // Slight stretch shimmer
          ctx.strokeStyle = 'rgba(255,255,255,0.35)';
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.moveTo(R.x + R.r * 0.9, R.y - tw / 4);
          ctx.lineTo(px, py - tw / 4);
          ctx.stroke();
        }

        // Dispenser + roll
        ctx.fillStyle = dark ? '#443e52' : '#8d8578';
        ctx.beginPath();
        ctx.roundRect(R.x - 66, R.y - 20, 66, 78, 12);
        ctx.fill();
        ctx.save();
        ctx.translate(R.x, R.y);
        ctx.rotate(rollAngle);
        ctx.fillStyle = col.fill;
        ctx.beginPath();
        ctx.arc(0, 0, R.r, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = dark ? '#2b2833' : '#f4efe6';
        ctx.beginPath();
        ctx.arc(0, 0, R.r * 0.45, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = 'rgba(0,0,0,0.15)';
        for (let i = 0; i < 3; i++) {
          ctx.beginPath();
          ctx.arc(0, 0, R.r * (0.6 + i * 0.13), 0, Math.PI * 2);
          ctx.stroke();
        }
        ctx.restore();
        // Blade
        ctx.fillStyle = dark ? '#c8ccd8' : '#5a616e';
        ctx.beginPath();
        const bx = R.x + R.r + 26;
        const by = R.y + 44;
        ctx.moveTo(bx - 20, by);
        for (let i = 0; i < 6; i++) {
          ctx.lineTo(bx - 20 + i * 8 + 4, by + 8);
          ctx.lineTo(bx - 20 + (i + 1) * 8, by);
        }
        ctx.lineTo(bx + 28, by - 8);
        ctx.lineTo(bx - 20, by - 8);
        ctx.fill();

        ctx.fillStyle = dark ? '#b8b2aa' : '#7a7268';
        ctx.font = '700 13px system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(pulling ? 'flick down past the blade to cut ✂' : 'grab the roll and pull', width / 2, height - 16);
      },

      pointerDown(p) {
        const R = roll();
        if (!pulling && Math.hypot(p.x - R.x, p.y - R.y) < R.r + 30) {
          pulling = true;
          px = p.x;
          py = p.y;
          lastLen = 0;
          env.sound.play('tap', { volume: 0.5 });
          env.setCursor('grabbing');
        } else if (pulling) {
          px = p.x;
          py = p.y;
        }
      },
      pointerMove(p) {
        if (!pulling || !p.down) return;
        px = p.x;
        py = p.y;
        const R = roll();
        const len = Math.hypot(px - R.x, py - R.y);
        rollAngle += (len - lastLen) / R.r;
        const now = performance.now();
        if (len > lastLen + 4 && now - soundAt > 150) {
          soundAt = now;
          env.sound.play('zip', { volume: 0.35, pitch: 0.9 + len * 0.0012 });
          env.caption('tape unrolling');
        }
        lastLen = len;
        // Cut: fast downward flick near the blade.
        const bladeX = R.x + R.r + 26;
        const bladeY = R.y + 44;
        if (p.dy > 14 && Math.abs(px - bladeX) < 90 && py > bladeY - 30) {
          strips.push({
            x1: R.x + R.r * 0.9,
            y1: R.y,
            x2: px,
            y2: py,
            hue: 0,
            settleT: 0,
          });
          if (strips.length > 26) strips.shift();
          pulling = false;
          env.sound.play('snap', { volume: 0.8, pitch: 1.2 });
          env.caption('snip!');
          env.vibrate(25);
          env.setCursor('grab');
        }
      },
      pointerUp(p) {
        if (pulling) {
          // Place the strip where released (if long enough).
          const R = roll();
          if (Math.hypot(p.x - R.x, p.y - R.y) > R.r * 2) {
            strips.push({ x1: R.x + R.r * 0.9, y1: R.y, x2: p.x, y2: p.y, hue: 0, settleT: 0 });
            if (strips.length > 26) strips.shift();
            env.sound.play('tear', { volume: 0.5, pitch: 1.4 });
            env.caption('tape placed');
          }
          pulling = false;
          env.setCursor('grab');
        }
      },
      reset() {
        strips = [];
        pulling = false;
      },
      randomize() {
        const keys = Object.keys(COLORS);
        env.settings.tapeColor = keys[Math.floor(Math.random() * keys.length)];
        env.settings.width = Math.round(rand(14, 40));
      },
    };
  },
};

export default toy;
