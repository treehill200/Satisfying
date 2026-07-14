import type { ToyModule } from '../../types';
import { DirtLayer } from '../../engines/dirtLayer';
import { rand } from '../../engines/utils';

/** Paint Roller — roll smooth, even coats of fresh paint onto a wall. */

const toy: ToyModule = {
  settings: [
    { key: 'color', label: 'Paint color', type: 'select', default: 'sage',
      options: [
        { value: 'sage', label: 'Sage green' },
        { value: 'terracotta', label: 'Terracotta' },
        { value: 'dusk', label: 'Dusk blue' },
        { value: 'butter', label: 'Buttercream' },
        { value: 'plum', label: 'Plum' },
      ] },
    { key: 'width', label: 'Roller width', type: 'range', min: 50, max: 140, default: 90 },
  ],
  create(env) {
    // We paint onto an offscreen and track coverage with a DirtLayer trick:
    // the "dirt" is the unpainted wall; erasing it = painting.
    let unpainted!: DirtLayer;
    let paintCanvas!: HTMLCanvasElement;
    let paintCtx!: CanvasRenderingContext2D;
    let rolling = false;
    let rx = 0;
    let ry = 0;
    let lastY = 0;
    let coverage = 0;
    let checkT = 0;
    let celebrated = false;
    let rollAngle = 0;
    let soundAt = 0;

    const COLORS: Record<string, { a: string; b: string }> = {
      sage: { a: '#9db892', b: '#87a47c' },
      terracotta: { a: '#cd7d5c', b: '#b8684a' },
      dusk: { a: '#7f93b8', b: '#68809f' },
      butter: { a: '#efe0a8', b: '#e0cd8a' },
      plum: { a: '#9a7aa8', b: '#856793' },
    };

    const build = () => {
      unpainted = new DirtLayer(env.width, env.height);
      unpainted.ctx.fillStyle = 'rgba(0,0,0,1)';
      unpainted.ctx.fillRect(0, 0, env.width, env.height);
      unpainted.snapshot();
      paintCanvas = document.createElement('canvas');
      paintCanvas.width = Math.max(2, env.width);
      paintCanvas.height = Math.max(2, env.height);
      paintCtx = paintCanvas.getContext('2d')!;
      coverage = 0;
      celebrated = false;
    };
    build();
    env.setCursor('grab');

    const roll = (x: number, y: number, dy: number) => {
      const w = Number(env.settings.width);
      const c = COLORS[String(env.settings.color)] ?? COLORS.sage;
      paintCtx.fillStyle = Math.random() < 0.5 ? c.a : c.b;
      paintCtx.globalAlpha = 0.55;
      paintCtx.beginPath();
      paintCtx.roundRect(x - w / 2, y - Math.abs(dy) / 2 - 12, w, Math.abs(dy) + 24, 10);
      paintCtx.fill();
      // Edge texture streaks
      paintCtx.globalAlpha = 0.25;
      paintCtx.fillRect(x - w / 2, y - Math.abs(dy) / 2 - 12, 6, Math.abs(dy) + 24);
      paintCtx.fillRect(x + w / 2 - 6, y - Math.abs(dy) / 2 - 12, 6, Math.abs(dy) + 24);
      paintCtx.globalAlpha = 1;
      unpainted.eraseStroke(x, y - dy, x, y, w / 2, 0.8);
    };

    return {
      update(dt) {
        checkT += dt;
        if (checkT > 0.5) {
          checkT = 0;
          coverage = unpainted.cleaned();
          if (coverage > 0.985 && !celebrated) {
            celebrated = true;
            env.complete('Fresh new wall! 🎨');
          }
        }
      },

      render() {
        const { ctx, width, height, theme } = env;
        const dark = theme === 'dark';
        // Old wall
        ctx.fillStyle = dark ? '#4a4640' : '#d8d2c4';
        ctx.fillRect(0, 0, width, height);
        ctx.fillStyle = dark ? 'rgba(255,255,255,0.03)' : 'rgba(120,110,90,0.1)';
        for (let i = 0; i < 24; i++) {
          ctx.fillRect((i * 173) % width, (i * 89) % height, 40 + (i % 5) * 14, 3);
        }
        // Paint layer
        ctx.drawImage(paintCanvas, 0, 0);
        // Baseboard
        ctx.fillStyle = dark ? '#33302c' : '#f2eee6';
        ctx.fillRect(0, height - 26, width, 26);

        // Roller
        if (rx > 0) {
          const w = Number(env.settings.width);
          const c = COLORS[String(env.settings.color)] ?? COLORS.sage;
          ctx.save();
          ctx.translate(rx, ry);
          // Handle
          ctx.strokeStyle = dark ? '#8f96a8' : '#5f6b80';
          ctx.lineWidth = 7;
          ctx.beginPath();
          ctx.moveTo(w * 0.3, 10);
          ctx.quadraticCurveTo(w * 0.55, 46, w * 0.35, 92);
          ctx.stroke();
          // Roller sleeve
          ctx.fillStyle = c.a;
          ctx.beginPath();
          ctx.roundRect(-w / 2, -16, w, 32, 16);
          ctx.fill();
          // Rolling texture
          ctx.strokeStyle = 'rgba(0,0,0,0.14)';
          ctx.lineWidth = 2;
          for (let i = 0; i < 4; i++) {
            const off = ((rollAngle * 12 + i * 8) % 32) - 16;
            ctx.beginPath();
            ctx.moveTo(-w / 2 + 4, off);
            ctx.lineTo(w / 2 - 4, off);
            ctx.stroke();
          }
          ctx.restore();
        }

        // Coverage bar
        ctx.fillStyle = 'rgba(0,0,0,0.4)';
        ctx.beginPath();
        ctx.roundRect(14, 12, 150, 22, 11);
        ctx.fill();
        const cc = COLORS[String(env.settings.color)] ?? COLORS.sage;
        ctx.fillStyle = cc.a;
        ctx.beginPath();
        ctx.roundRect(17, 15, 144 * coverage, 16, 8);
        ctx.fill();
        ctx.fillStyle = '#fff';
        ctx.font = '700 12px system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(`${Math.round(coverage * 100)}% covered`, 89, 27);
      },

      pointerDown(p) {
        rolling = true;
        rx = p.x;
        ry = p.y;
        lastY = p.y;
        env.setCursor('grabbing');
      },
      pointerMove(p) {
        if (!rolling || !p.down) {
          rx = p.x;
          ry = p.y;
          return;
        }
        rx = p.x;
        ry = p.y;
        rollAngle += (p.y - lastY) * 0.05;
        roll(p.x, p.y, p.y - lastY);
        lastY = p.y;
        const now = performance.now();
        if (now - soundAt > 280 && Math.abs(p.dy) > 4) {
          soundAt = now;
          env.sound.play('squish', { volume: 0.3, pitch: 1.6 });
          env.caption('roller squelch');
        }
      },
      pointerUp() {
        rolling = false;
        env.setCursor('grab');
      },
      resize() { build(); },
      settingChanged(key) {
        if (key === 'color' && coverage > 0.95) build();
      },
      reset() { build(); },
      randomize() {
        const keys = Object.keys(COLORS);
        env.settings.color = keys[Math.floor(Math.random() * keys.length)];
        env.settings.width = Math.round(rand(60, 140));
        build();
      },
    };
  },
};

export default toy;
