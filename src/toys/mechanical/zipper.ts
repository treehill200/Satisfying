import type { ToyModule } from '../../types';
import { clamp, damp } from '../../engines/utils';

/** Zipper — glide the pull tab up and down a cozy jacket. */

const toy: ToyModule = {
  settings: [
    { key: 'style', label: 'Fabric', type: 'select', default: 'jacket',
      options: [
        { value: 'jacket', label: 'Puffer jacket' },
        { value: 'hoodie', label: 'Hoodie' },
        { value: 'tent', label: 'Tent' },
        { value: 'cosmic', label: 'Cosmic void' },
      ] },
    { key: 'teeth', label: 'Teeth size', type: 'range', min: 6, max: 14, default: 9 },
  ],
  create(env) {
    let zip = 0.1; // 0 top (open) .. 1 bottom? Use 0 = fully open at bottom... define: 0 = unzipped (slider at bottom), 1 = zipped to top.
    let zipTarget = 0.1;
    let dragging = false;
    let zipsSoundAt = 0;
    let fullZips = 0;
    let wasFull = false;

    const track = () => {
      const x = env.width / 2;
      const top = env.height * 0.12;
      const bottom = env.height * 0.88;
      return { x, top, bottom };
    };

    const sliderPos = () => {
      const t = track();
      return { x: t.x + Math.sin(zip * 2.2) * 8 * (1 - zip), y: t.bottom - (t.bottom - t.top) * zip };
    };

    env.setCursor('grab');

    const STYLES: Record<string, { l: string; r: string; inner: string }> = {
      jacket: { l: '#c9573c', r: '#b84a30', inner: '#7a2f1e' },
      hoodie: { l: '#5f7d9c', r: '#54718f', inner: '#33475e' },
      tent: { l: '#5c9c6e', r: '#4f8d61', inner: '#2c5c3a' },
      cosmic: { l: '#3d3554', r: '#332c48', inner: '#0d0a1a' },
    };

    return {
      update(dt) {
        zip = damp(zip, zipTarget, 18, dt);
        const full = zip > 0.97;
        if (full && !wasFull) {
          fullZips++;
          env.sound.play('snap', { volume: 0.6, pitch: 1.3 });
          env.caption('zipped snug!');
          if (fullZips === 3) env.complete('Zip maestro! 🧥');
        }
        wasFull = full;
      },

      render() {
        const { ctx, width, height, theme } = env;
        const dark = theme === 'dark';
        ctx.fillStyle = dark ? '#221f28' : '#e8e2d8';
        ctx.fillRect(0, 0, width, height);
        const t = track();
        const s = sliderPos();
        const st = STYLES[String(env.settings.style)] ?? STYLES.jacket;
        const gapMax = Math.min(width * 0.3, 180);

        // Inner layer (visible where unzipped)
        if (String(env.settings.style) === 'cosmic') {
          ctx.fillStyle = st.inner;
          ctx.fillRect(t.x - gapMax, t.top - 20, gapMax * 2, t.bottom - t.top + 40);
          // stars in the void
          ctx.fillStyle = '#fff';
          for (let i = 0; i < 30; i++) {
            const sx = t.x - gapMax + ((i * 97) % (gapMax * 2));
            const sy = t.top + ((i * 173) % (t.bottom - t.top));
            ctx.globalAlpha = 0.3 + ((i * 31) % 10) / 14;
            ctx.fillRect(sx, sy, 2, 2);
          }
          ctx.globalAlpha = 1;
        } else {
          ctx.fillStyle = st.inner;
          ctx.fillRect(t.x - gapMax, t.top - 20, gapMax * 2, t.bottom - t.top + 40);
        }

        // Fabric panels: open in a V below the slider.
        const drawPanel = (side: -1 | 1) => {
          ctx.fillStyle = side === -1 ? st.l : st.r;
          ctx.beginPath();
          ctx.moveTo(side * width * 0.5 + t.x, t.top - 20);
          ctx.lineTo(t.x + side * 2, t.top - 20);
          ctx.lineTo(t.x + side * 2, s.y);
          // Below slider, panels swing open
          const openAmt = gapMax * (1 - zip) * 0.9;
          ctx.quadraticCurveTo(
            t.x + side * (2 + openAmt * 0.4), (s.y + t.bottom) / 2,
            t.x + side * (2 + openAmt), t.bottom + 20
          );
          ctx.lineTo(side * width * 0.5 + t.x, t.bottom + 20);
          ctx.closePath();
          ctx.fill();
          // Quilted texture
          if (String(env.settings.style) === 'jacket') {
            ctx.strokeStyle = 'rgba(0,0,0,0.14)';
            ctx.lineWidth = 2;
            for (let y = t.top; y < t.bottom; y += 44) {
              ctx.beginPath();
              ctx.moveTo(t.x + side * 10, y);
              ctx.quadraticCurveTo(t.x + side * width * 0.25, y + 12, t.x + side * width * 0.5, y);
              ctx.stroke();
            }
          }
        };
        drawPanel(-1);
        drawPanel(1);

        // Teeth: closed above slider, split below.
        const teethSize = Number(env.settings.teeth);
        const openAmt = gapMax * (1 - zip) * 0.9;
        for (let y = t.top; y < t.bottom; y += teethSize) {
          const closed = y < s.y;
          const prog = clamp((y - s.y) / Math.max(1, t.bottom - s.y), 0, 1);
          const off = closed ? 0 : prog * openAmt;
          const even = Math.floor(y / teethSize) % 2 === 0;
          ctx.fillStyle = dark ? '#c8ccd8' : '#8d94a4';
          if (closed) {
            ctx.fillRect(t.x - (even ? teethSize * 0.7 : 0), y, teethSize * 0.7, teethSize * 0.72);
          } else {
            const sideCurve = (yy: number, sd: number) =>
              t.x + sd * (2 + (clamp((yy - s.y) / Math.max(1, t.bottom - s.y), 0, 1)) * openAmt);
            ctx.fillRect(sideCurve(y, -1) - teethSize * 0.7, y, teethSize * 0.7, teethSize * 0.72);
            ctx.fillRect(sideCurve(y, 1), y, teethSize * 0.7, teethSize * 0.72);
          }
          void off;
        }

        // Slider + pull tab
        ctx.fillStyle = dark ? '#e0e4ec' : '#5c6474';
        ctx.beginPath();
        ctx.roundRect(s.x - 13, s.y - 10, 26, 26, 7);
        ctx.fill();
        ctx.fillStyle = dark ? '#b0b6c4' : '#434a58';
        ctx.beginPath();
        ctx.roundRect(s.x - 7, s.y + 14, 14, 34, 7);
        ctx.fill();
        ctx.fillStyle = 'rgba(255,255,255,0.3)';
        ctx.beginPath();
        ctx.roundRect(s.x - 3, s.y + 22, 6, 16, 3);
        ctx.fill();

        ctx.fillStyle = dark ? '#8d8880' : '#6a645c';
        ctx.font = '700 13px system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(`${Math.round(zip * 100)}% zipped`, width / 2, 28);
      },

      pointerDown(p) {
        const s = sliderPos();
        if (Math.hypot(p.x - s.x, p.y - s.y - 16) < 60) {
          dragging = true;
          env.sound.play('tap', { volume: 0.4 });
          env.setCursor('grabbing');
        }
      },
      pointerMove(p) {
        if (!dragging || !p.down) return;
        const t = track();
        const newZip = clamp((t.bottom - p.y) / (t.bottom - t.top), 0, 1);
        const delta = Math.abs(newZip - zipTarget);
        zipTarget = newZip;
        const now = performance.now();
        if (delta > 0.002 && now - zipsSoundAt > 70) {
          zipsSoundAt = now;
          env.sound.play('zip', { volume: Math.min(0.6, 0.2 + delta * 14), pitch: 0.8 + newZip * 0.7 });
          env.caption('zzzip');
          env.vibrate(4);
        }
      },
      pointerUp() {
        dragging = false;
        env.setCursor('grab');
      },
      reset() {
        zipTarget = 0.1;
        fullZips = 0;
      },
      randomize() {
        const keys = Object.keys(STYLES);
        env.settings.style = keys[Math.floor(Math.random() * keys.length)];
        zipTarget = Math.random();
      },
    };
  },
};

export default toy;
