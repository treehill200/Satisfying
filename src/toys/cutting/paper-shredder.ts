import type { ToyModule } from '../../types';
import { pick, rand } from '../../engines/utils';

/** Paper Shredder — feed sheets in, watch ribbons wiggle out. */

interface Sheet {
  x: number; y: number;
  w: number; h: number;
  color: string;
  kind: string;
  feeding: boolean;
  fed: number; // px consumed
}

interface Strip {
  x: number;
  y: number;
  len: number;
  color: string;
  wave: number;
  vy: number;
  settled: boolean;
}

const SHEET_KINDS = ['note', 'stripes', 'doodle', 'invoice'];
const SHEET_COLORS = ['#fdf8ec', '#ffd8d8', '#d8ecff', '#dfffd8', '#fff3c4'];

const toy: ToyModule = {
  settings: [
    { key: 'speed', label: 'Shred speed', type: 'range', min: 30, max: 120, default: 70 },
    { key: 'stripW', label: 'Strip width', type: 'range', min: 6, max: 18, default: 10 },
  ],
  create(env) {
    let sheets: Sheet[] = [];
    let strips: Strip[] = [];
    let grabbed: Sheet | null = null;
    let grabId = -1;
    let shredded = 0;
    let soundAt = 0;

    const shredderRect = () => {
      const w = Math.min(env.width * 0.6, 380);
      return { x: (env.width - w) / 2, y: env.height * 0.42, w, h: 90 };
    };

    const newSheet = (): Sheet => ({
      x: rand(70, env.width - 70),
      y: env.height * 0.16 + rand(-30, 30),
      w: rand(100, 150),
      h: rand(130, 170),
      color: pick(SHEET_COLORS),
      kind: pick(SHEET_KINDS),
      feeding: false,
      fed: 0,
    });

    const build = () => {
      sheets = [newSheet(), newSheet(), newSheet()];
      strips = [];
      shredded = 0;
    };
    build();
    env.setCursor('grab');

    return {
      update(dt) {
        const S = shredderRect();
        const speed = Number(env.settings.speed);
        const sw = Number(env.settings.stripW);
        for (const sh of sheets) {
          if (!sh.feeding) continue;
          sh.fed += speed * dt;
          sh.y = S.y - sh.h + sh.fed;
          const now = performance.now();
          if (now - soundAt > 300) {
            soundAt = now;
            env.sound.play('ratchet', { volume: 0.4, pitch: 0.7 });
            env.caption('shredding');
          }
          // Emit strips as it feeds
          if (Math.random() < 0.35) {
            const n = Math.floor(sh.w / sw);
            const i = Math.floor(rand(0, n));
            strips.push({
              x: sh.x - sh.w / 2 + i * sw + sw / 2,
              y: S.y + S.h,
              len: rand(30, 60),
              color: sh.color,
              wave: rand(0, Math.PI * 2),
              vy: rand(40, 90),
              settled: false,
            });
          }
          if (sh.fed >= sh.h + 20) {
            sheets.splice(sheets.indexOf(sh), 1);
            shredded++;
            env.sound.play('pop', { volume: 0.4, pitch: 0.7 });
            sheets.push(newSheet());
            if (shredded === 5) env.complete('Shredding spree! 🗞️');
          }
        }
        const pileY = env.height - 24;
        for (const st of strips) {
          if (st.settled) continue;
          st.y += st.vy * dt;
          st.wave += dt * 6;
          if (st.y > pileY - strips.filter((o) => o.settled && Math.abs(o.x - st.x) < 20).length * 2) {
            st.settled = true;
          }
        }
        if (strips.length > 260) strips.splice(0, strips.length - 260);
      },

      render() {
        const { ctx, width, height, theme } = env;
        const dark = theme === 'dark';
        ctx.fillStyle = dark ? '#252230' : '#e8e2d8';
        ctx.fillRect(0, 0, width, height);
        const S = shredderRect();

        // Strips behind the shredder body
        for (const st of strips) {
          ctx.strokeStyle = st.color;
          ctx.lineWidth = Number(env.settings.stripW) * 0.7;
          ctx.beginPath();
          ctx.moveTo(st.x, st.y - st.len);
          for (let t = 0; t <= 1; t += 0.2) {
            ctx.lineTo(st.x + Math.sin(st.wave + t * 5) * 4, st.y - st.len + t * st.len);
          }
          ctx.stroke();
        }

        // Sheets
        for (const sh of sheets) {
          ctx.save();
          const visibleH = sh.feeding ? Math.max(0, sh.h - sh.fed) : sh.h;
          ctx.translate(sh.x, sh.feeding ? S.y - visibleH : sh.y);
          if (!sh.feeding) ctx.rotate(Math.sin(sh.x) * 0.05);
          ctx.shadowColor = 'rgba(0,0,0,0.18)';
          ctx.shadowBlur = 8;
          ctx.fillStyle = sh.color;
          ctx.fillRect(-sh.w / 2, 0, sh.w, visibleH);
          ctx.shadowBlur = 0;
          // Content
          ctx.strokeStyle = 'rgba(60,70,90,0.35)';
          ctx.lineWidth = 2;
          if (sh.kind === 'note' || sh.kind === 'invoice') {
            for (let y = 16; y < visibleH - 8; y += 16) {
              ctx.beginPath();
              ctx.moveTo(-sh.w / 2 + 10, y);
              ctx.lineTo(sh.w / 2 - rand(10, 40), y);
              ctx.stroke();
            }
          } else if (sh.kind === 'stripes') {
            for (let y = 8; y < visibleH - 4; y += 14) {
              ctx.fillStyle = 'rgba(230,120,140,0.3)';
              ctx.fillRect(-sh.w / 2, y, sh.w, 7);
            }
          } else {
            ctx.beginPath();
            ctx.arc(0, Math.min(50, visibleH / 2), Math.min(26, visibleH / 3), 0, Math.PI * 2);
            ctx.stroke();
          }
          ctx.restore();
        }

        // Shredder body
        ctx.fillStyle = dark ? '#4a4658' : '#6a7080';
        ctx.beginPath();
        ctx.roundRect(S.x, S.y, S.w, S.h, 16);
        ctx.fill();
        ctx.fillStyle = dark ? '#332f40' : '#4d5260';
        ctx.beginPath();
        ctx.roundRect(S.x + 14, S.y + 12, S.w - 28, 12, 6);
        ctx.fill();
        // Teeth
        ctx.fillStyle = '#2b2d36';
        for (let x = S.x + 18; x < S.x + S.w - 18; x += 10) {
          ctx.fillRect(x, S.y + 14, 5, 8);
        }
        // Light
        const anyFeeding = sheets.some((s) => s.feeding);
        ctx.fillStyle = anyFeeding ? '#7ee08e' : dark ? '#665' : '#99a';
        ctx.beginPath();
        ctx.arc(S.x + S.w - 22, S.y + S.h - 20, 6, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = dark ? '#b8b2aa' : '#6a645c';
        ctx.font = '700 13px system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(`${shredded} shredded · drag a sheet into the slot`, width / 2, 26);
      },

      pointerDown(p) {
        for (let i = sheets.length - 1; i >= 0; i--) {
          const sh = sheets[i];
          if (sh.feeding) continue;
          if (Math.abs(p.x - sh.x) < sh.w / 2 + 10 && p.y > sh.y - 12 && p.y < sh.y + sh.h + 12) {
            grabbed = sh;
            grabId = p.id;
            env.sound.play('tap', { volume: 0.4 });
            env.setCursor('grabbing');
            return;
          }
        }
      },
      pointerMove(p) {
        if (!grabbed || p.id !== grabId || !p.down) return;
        grabbed.x = p.x;
        grabbed.y = p.y - grabbed.h * 0.2;
        const S = shredderRect();
        if (Math.abs(grabbed.x - (S.x + S.w / 2)) < S.w / 2 - 20 && Math.abs(p.y - S.y) < 46) {
          grabbed.feeding = true;
          grabbed.fed = 0;
          env.sound.play('ratchet', { volume: 0.6 });
          env.vibrate(20);
          grabbed = null;
          env.setCursor('grab');
        }
      },
      pointerUp(p) {
        if (grabbed && p.id === grabId) {
          grabbed = null;
          env.setCursor('grab');
        }
      },
      resize() { build(); },
      reset() { build(); },
      randomize() {
        env.settings.speed = Math.round(rand(40, 120));
        env.settings.stripW = Math.round(rand(6, 18));
        build();
      },
    };
  },
};

export default toy;
