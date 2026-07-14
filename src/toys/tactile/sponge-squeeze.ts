import type { ToyModule } from '../../types';
import { ParticlePool } from '../../engines/particles';
import { clamp, rand, roundRect } from '../../engines/utils';

/** Sponge Squeeze — squeeze water out, then let the sponge soak it back up. */

const toy: ToyModule = {
  settings: [
    { key: 'capacity', label: 'Water capacity', type: 'range', min: 40, max: 100, default: 80 },
    { key: 'color', label: 'Sponge color', type: 'select', default: 'yellow',
      options: [
        { value: 'yellow', label: 'Classic yellow' },
        { value: 'pink', label: 'Pink' },
        { value: 'green', label: 'Sea green' },
        { value: 'blue', label: 'Blue' },
      ] },
  ],
  create(env) {
    let water = 1; // 0..1 how full the sponge is
    let squeeze = 0; // 0..1 current compression
    let trayWater = 0; // water in tray, 0..1
    let spongeX = 0;
    let spongeY = 0;
    let dragging = false;
    const drops = new ParticlePool(200);
    let dripSound = 0;

    const COLORS: Record<string, { a: string; b: string }> = {
      yellow: { a: '#f2d060', b: '#d9ac33' },
      pink: { a: '#f29bb5', b: '#d9668c' },
      green: { a: '#8fd6b0', b: '#5cb98a' },
      blue: { a: '#84bce8', b: '#5591c9' },
    };

    const home = () => {
      spongeX = env.width / 2;
      spongeY = env.height * 0.4;
    };
    home();
    env.setCursor('grab');

    const trayRect = () => ({
      x: env.width / 2 - 130,
      y: env.height - 90,
      w: 260,
      h: 60,
    });

    return {
      update(dt) {
        drops.update(dt, 1000, 0.2);
        const tray = trayRect();
        // Drops landing in tray fill it.
        for (const d of drops.active) {
          if (d.y > tray.y + 8 && d.x > tray.x && d.x < tray.x + tray.w) {
            d.alive = false;
            trayWater = clamp(trayWater + 0.008, 0, 1);
          } else if (d.y > env.height - 8) {
            d.alive = false;
          }
        }
        // Squeeze relaxes when released.
        if (!dragging) squeeze = Math.max(0, squeeze - dt * 2.5);
        // Reabssorb from the tray when resting in it, un-squeezed.
        const inTray = spongeY > tray.y - 40 && spongeX > tray.x && spongeX < tray.x + tray.w;
        if (inTray && trayWater > 0 && squeeze < 0.2 && water < 1) {
          const amt = Math.min(dt * 0.25, trayWater, 1 - water);
          trayWater -= amt;
          water += amt * (Number(env.settings.capacity) / 100);
          if (Math.random() < 0.08) env.caption('absorbing water');
        }
      },

      render() {
        const { ctx, width, height, theme } = env;
        const dark = theme === 'dark';
        ctx.fillStyle = dark ? '#222630' : '#e9f0f2';
        ctx.fillRect(0, 0, width, height);

        // Tray
        const tray = trayRect();
        ctx.fillStyle = dark ? '#3a3f4d' : '#c3ced4';
        roundRect(ctx, tray.x, tray.y, tray.w, tray.h, 14);
        ctx.fill();
        if (trayWater > 0.01) {
          ctx.fillStyle = 'rgba(90,170,220,0.7)';
          const wh = (tray.h - 12) * trayWater;
          roundRect(ctx, tray.x + 6, tray.y + tray.h - 6 - wh, tray.w - 12, wh, 8);
          ctx.fill();
        }

        // Sponge
        const c = COLORS[String(env.settings.color)] ?? COLORS.yellow;
        const sw = 180;
        const sh = 100 * (1 - squeeze * 0.55);
        const bulge = squeeze * 36;
        ctx.save();
        ctx.translate(spongeX, spongeY);
        const g = ctx.createLinearGradient(0, -sh / 2, 0, sh / 2);
        g.addColorStop(0, c.a);
        g.addColorStop(1, c.b);
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.moveTo(-sw / 2 - bulge, -sh / 2);
        ctx.quadraticCurveTo(0, -sh / 2 - 8, sw / 2 + bulge, -sh / 2);
        ctx.quadraticCurveTo(sw / 2 + bulge + 8, 0, sw / 2 + bulge, sh / 2);
        ctx.quadraticCurveTo(0, sh / 2 + 8, -sw / 2 - bulge, sh / 2);
        ctx.quadraticCurveTo(-sw / 2 - bulge - 8, 0, -sw / 2 - bulge, -sh / 2);
        ctx.fill();
        // Wet tint from saturation
        ctx.fillStyle = `rgba(70,140,200,${water * 0.28})`;
        ctx.fill();
        // Pores
        ctx.fillStyle = 'rgba(0,0,0,0.13)';
        for (let i = 0; i < 24; i++) {
          const px = ((i * 73) % 160) - 80;
          const py = (((i * 37) % 80) - 40) * (sh / 100);
          ctx.beginPath();
          ctx.arc(px, py, 3 + (i % 3), 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();

        drops.draw(ctx);

        // Water meter
        ctx.fillStyle = dark ? '#c7c2bb' : '#5a6570';
        ctx.font = '700 13px system-ui, sans-serif';
        ctx.textAlign = 'left';
        ctx.fillText(`sponge ${(water * 100) | 0}% · tray ${(trayWater * 100) | 0}%`, 16, 26);
      },

      pointerDown(p) {
        if (Math.abs(p.x - spongeX) < 130 && Math.abs(p.y - spongeY) < 90) {
          dragging = true;
          env.setCursor('grabbing');
        }
      },

      pointerMove(p) {
        if (!dragging || !p.down) return;
        spongeX = p.x;
        spongeY = p.y;
        // Vertical squeezing motion while holding = compression.
        const target = clamp(squeeze + Math.abs(p.dy) * 0.008, 0, 1);
        if (target > squeeze) {
          squeeze = target;
          if (water > 0.02 && squeeze > 0.25) {
            const n = Math.round(squeeze * 4);
            for (let i = 0; i < n; i++) {
              drops.spawn({
                x: spongeX + rand(-70, 70),
                y: spongeY + 40,
                vx: rand(-15, 15),
                vy: rand(20, 90),
                maxLife: 2,
                size: rand(2, 4.5),
                color: 'rgba(90,170,220,0.85)',
              });
            }
            water = clamp(water - squeeze * 0.012, 0, 1);
            const now = performance.now();
            if (now - dripSound > 200) {
              dripSound = now;
              env.sound.play('squish', { volume: 0.6 });
              env.sound.play('drip', { volume: 0.5 });
              env.caption('water dripping');
            }
          }
        }
      },

      pointerUp() {
        dragging = false;
        env.setCursor('grab');
      },
      resize() { home(); },
      reset() {
        water = 1;
        squeeze = 0;
        trayWater = 0;
        drops.clear();
        home();
      },
      randomize() {
        const keys = ['yellow', 'pink', 'green', 'blue'];
        env.settings.color = keys[Math.floor(Math.random() * keys.length)];
        water = rand(0.5, 1);
        trayWater = rand(0, 0.5);
      },
    };
  },
};

export default toy;
