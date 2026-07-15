import type { ToyModule } from '../../types';
import { clamp, rand, TAU } from '../../engines/utils';

/** Lock and Key — set the pins to the shear line, then turn the key. */

const toy: ToyModule = {
  settings: [
    { key: 'pins', label: 'Pin count', type: 'range', min: 3, max: 6, default: 4 },
    { key: 'tolerance', label: 'Pin tolerance', type: 'range', min: 4, max: 14, default: 8 },
  ],
  create(env) {
    let pinHeights: number[] = []; // current 0..1
    let targets: number[] = [];
    let solvedPins: boolean[] = [];
    let keyAngle = 0;
    let unlocked = false;
    let level = 1;
    let draggingPin = -1;
    let turningKey = false;
    let lastAngle = 0;

    const build = () => {
      const n = Number(env.settings.pins);
      targets = Array.from({ length: n }, () => rand(0.2, 0.8));
      pinHeights = Array.from({ length: n }, () => rand(0, 1));
      solvedPins = Array.from({ length: n }, () => false);
      keyAngle = 0;
      unlocked = false;
    };
    build();
    env.setCursor('pointer');

    const lockRect = () => {
      const w = Math.min(env.width * 0.7, 480);
      const h = Math.min(env.height * 0.4, 220);
      return { x: (env.width - w) / 2, y: env.height * 0.2, w, h };
    };

    const keyCenter = () => ({ x: env.width / 2, y: env.height * 0.74, r: 52 });

    const tol = () => Number(env.settings.tolerance) / 100;

    return {
      update(dt) {
        // Check pin alignment
        let all = true;
        for (let i = 0; i < pinHeights.length; i++) {
          solvedPins[i] = Math.abs(pinHeights[i] - targets[i]) < tol();
          if (!solvedPins[i]) all = false;
        }
        if (unlocked) {
          keyAngle = Math.min(Math.PI / 2, keyAngle + dt * 3);
        } else if (!turningKey && keyAngle > 0) {
          keyAngle = Math.max(0, keyAngle - dt * 4);
        }
        void all;
      },

      render() {
        const { ctx, width, height, theme } = env;
        const dark = theme === 'dark';
        ctx.fillStyle = dark ? '#26232b' : '#ddd8cc';
        ctx.fillRect(0, 0, width, height);
        const L = lockRect();

        // Lock body (cutaway view)
        ctx.fillStyle = dark ? '#4d4a58' : '#8d8a7d';
        ctx.beginPath();
        ctx.roundRect(L.x - 20, L.y - 20, L.w + 40, L.h + 40, 18);
        ctx.fill();
        ctx.fillStyle = dark ? '#332f3d' : '#b5b2a4';
        ctx.fillRect(L.x, L.y, L.w, L.h);
        // Shear line
        const shearY = L.y + L.h * 0.5;
        ctx.strokeStyle = unlocked ? '#5cb87a' : '#e0a95c';
        ctx.setLineDash([8, 6]);
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.moveTo(L.x - 14, shearY);
        ctx.lineTo(L.x + L.w + 14, shearY);
        ctx.stroke();
        ctx.setLineDash([]);

        // Pins
        const n = pinHeights.length;
        for (let i = 0; i < n; i++) {
          const px = L.x + L.w * ((i + 0.5) / n);
          const pw = Math.min(34, L.w / n - 16);
          // Pin travel: height 0 → pin fully down, 1 → fully up
          const gapY = shearY - (pinHeights[i] - 0.5) * L.h * 0.7;
          // Spring above
          ctx.strokeStyle = 'rgba(0,0,0,0.35)';
          ctx.lineWidth = 3;
          ctx.beginPath();
          for (let sy = L.y + 6; sy < gapY - L.h * 0.24; sy += 7) {
            ctx.moveTo(px - pw / 3, sy);
            ctx.lineTo(px + pw / 3, sy + 3.5);
          }
          ctx.stroke();
          // Driver pin (above the gap)
          ctx.fillStyle = solvedPins[i] ? '#5cb87a' : dark ? '#8d93a4' : '#6d7484';
          ctx.beginPath();
          ctx.roundRect(px - pw / 2, gapY - L.h * 0.26, pw, L.h * 0.24, 6);
          ctx.fill();
          // Key pin (below the gap)
          ctx.fillStyle = solvedPins[i] ? '#e8b13c' : dark ? '#c0a878' : '#a89058';
          ctx.beginPath();
          ctx.moveTo(px - pw / 2, gapY + 2);
          ctx.lineTo(px + pw / 2, gapY + 2);
          ctx.lineTo(px + pw / 2, gapY + L.h * 0.2);
          ctx.lineTo(px, gapY + L.h * 0.28);
          ctx.lineTo(px - pw / 2, gapY + L.h * 0.2);
          ctx.closePath();
          ctx.fill();
        }

        // Key (turnable)
        const K = keyCenter();
        ctx.save();
        ctx.translate(K.x, K.y);
        ctx.fillStyle = dark ? '#2b2833' : '#c8c2b0';
        ctx.beginPath();
        ctx.arc(0, 0, K.r + 14, 0, TAU);
        ctx.fill();
        ctx.rotate(keyAngle);
        // Keyway
        ctx.fillStyle = dark ? '#17151c' : '#4a463c';
        ctx.beginPath();
        ctx.roundRect(-6, -K.r + 6, 12, K.r * 2 - 12, 6);
        ctx.fill();
        // Key head
        ctx.fillStyle = '#d9b23f';
        ctx.beginPath();
        ctx.arc(0, K.r - 4, 22, 0, TAU);
        ctx.fill();
        ctx.fillStyle = 'rgba(0,0,0,0.2)';
        ctx.beginPath();
        ctx.arc(0, K.r - 4, 8, 0, TAU);
        ctx.fill();
        ctx.restore();

        // Status
        ctx.fillStyle = dark ? '#c8c2b8' : '#5a544c';
        ctx.font = '700 14px system-ui, sans-serif';
        ctx.textAlign = 'center';
        const solvedCount = solvedPins.filter(Boolean).length;
        ctx.fillText(
          unlocked
            ? `unlocked! 🗝️ level ${level} — reset for the next lock`
            : `level ${level} · ${solvedCount}/${n} pins set — drag pins to the dashed line, then turn the key`,
          width / 2, height - 18
        );
      },

      pointerDown(p) {
        const L = lockRect();
        const K = keyCenter();
        if (Math.hypot(p.x - K.x, p.y - K.y) < K.r + 20) {
          turningKey = true;
          lastAngle = Math.atan2(p.y - K.y, p.x - K.x);
          return;
        }
        if (p.x > L.x && p.x < L.x + L.w && p.y > L.y - 20 && p.y < L.y + L.h + 20) {
          const n = pinHeights.length;
          draggingPin = clamp(Math.floor(((p.x - L.x) / L.w) * n), 0, n - 1);
          env.sound.play('tap', { volume: 0.3, pitch: 1.7 });
        }
      },
      pointerMove(p) {
        if (draggingPin >= 0 && p.down) {
          const before = solvedPins[draggingPin];
          pinHeights[draggingPin] = clamp(pinHeights[draggingPin] - p.dy * 0.006, 0, 1);
          const nowSolved = Math.abs(pinHeights[draggingPin] - targets[draggingPin]) < tol();
          if (nowSolved && !before) {
            env.sound.play('click', { volume: 0.6, pitch: 1.4 });
            env.caption('pin clicks at the shear line');
            env.vibrate(14);
          }
        } else if (turningKey && p.down && !unlocked) {
          const K = keyCenter();
          const a = Math.atan2(p.y - K.y, p.x - K.x);
          let da = a - lastAngle;
          if (da > Math.PI) da -= TAU;
          if (da < -Math.PI) da += TAU;
          lastAngle = a;
          const allSet = solvedPins.every(Boolean);
          if (allSet) {
            keyAngle = clamp(keyAngle + da, 0, Math.PI / 2);
            if (keyAngle >= Math.PI / 2 - 0.05) {
              unlocked = true;
              level++;
              env.sound.play('success', { volume: 0.8 });
              env.caption('the lock turns!');
              env.complete('Lock picked! 🗝️');
            } else if (Math.random() < 0.2) {
              env.sound.play('ratchet', { volume: 0.3 });
            }
          } else {
            keyAngle = clamp(keyAngle + da * 0.2, 0, 0.14);
            if (keyAngle >= 0.13 && Math.random() < 0.3) {
              env.sound.play('thud', { volume: 0.25, pitch: 2 });
              env.caption('stuck — a pin is off');
            }
          }
        }
      },
      pointerUp() {
        draggingPin = -1;
        turningKey = false;
      },
      settingChanged() { build(); },
      reset() { build(); },
      randomize() {
        env.settings.pins = Math.floor(rand(3, 7));
        build();
      },
    };
  },
};

export default toy;
