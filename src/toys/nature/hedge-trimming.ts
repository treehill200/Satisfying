import type { ToyModule } from '../../types';
import { clamp, rand, TAU } from '../../engines/utils';

/** Hedge Trimming — shear shaggy hedges into smooth geometric shapes. */

const toy: ToyModule = {
  settings: [
    { key: 'shape', label: 'Target shape', type: 'select', default: 'dome',
      options: [
        { value: 'dome', label: 'Dome' },
        { value: 'box', label: 'Box' },
        { value: 'ball', label: 'Sphere' },
        { value: 'spiral', label: 'Cone' },
      ] },
    { key: 'blade', label: 'Trimmer width', type: 'range', min: 20, max: 60, default: 36 },
  ],
  create(env) {
    // Hedge as radial/columnar overgrowth profile.
    const N = 90; // columns across the hedge
    let overgrow: Float32Array; // extra beyond target, 0 = perfectly trimmed
    let leaves: { x: number; y: number; vx: number; vy: number; rot: number; life: number }[] = [];
    let trimmed = 0;
    let celebrated = false;
    let soundAt = 0;

    const hedgeRect = () => {
      const w = Math.min(env.width * 0.6, 440);
      const h = Math.min(env.height * 0.6, 360);
      return { x: (env.width - w) / 2, w, base: env.height * 0.86, h };
    };

    /** Target hedge height (from base) at column t (0..1). */
    const targetH = (t: number) => {
      const { h } = hedgeRect();
      const shape = String(env.settings.shape);
      if (shape === 'dome') return h * (0.5 + 0.5 * Math.sin(Math.PI * t));
      if (shape === 'box') return h * 0.88;
      if (shape === 'ball') {
        const d = Math.abs(t - 0.5) * 2;
        return h * Math.sqrt(Math.max(0, 1 - d * d)) * 0.92;
      }
      return h * (1 - t) * 0.95 + h * 0.05; // cone
    };

    const build = () => {
      overgrow = new Float32Array(N);
      for (let i = 0; i < N; i++) overgrow[i] = rand(14, 55);
      leaves = [];
      trimmed = 0;
      celebrated = false;
    };
    build();
    env.setCursor('crosshair');

    return {
      update(dt) {
        for (const l of [...leaves]) {
          l.vy += 600 * dt;
          l.x += l.vx * dt;
          l.y += l.vy * dt;
          l.rot += dt * 4;
          l.life -= dt;
          if (l.life <= 0 || l.y > env.height) leaves.splice(leaves.indexOf(l), 1);
        }
      },

      render() {
        const { ctx, width, height, theme } = env;
        const dark = theme === 'dark';
        const bg = ctx.createLinearGradient(0, 0, 0, height);
        bg.addColorStop(0, dark ? '#232a38' : '#bfdff0');
        bg.addColorStop(1, dark ? '#2a3040' : '#e0f0e0');
        ctx.fillStyle = bg;
        ctx.fillRect(0, 0, width, height);
        // Ground
        ctx.fillStyle = dark ? '#2c3828' : '#8fbc7a';
        ctx.fillRect(0, height * 0.86, width, height);

        const r = hedgeRect();
        // Target silhouette guide
        ctx.strokeStyle = dark ? 'rgba(255,255,255,0.25)' : 'rgba(40,80,40,0.35)';
        ctx.setLineDash([6, 6]);
        ctx.lineWidth = 2;
        ctx.beginPath();
        for (let i = 0; i <= N; i++) {
          const t = i / N;
          const x = r.x + t * r.w;
          const y = r.base - targetH(t);
          i === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y);
        }
        ctx.stroke();
        ctx.setLineDash([]);

        // Hedge body (target + overgrowth), drawn as bumpy columns.
        ctx.beginPath();
        ctx.moveTo(r.x, r.base);
        for (let i = 0; i <= N; i++) {
          const t = i / N;
          const x = r.x + t * r.w;
          const bump = Math.sin(i * 7.3) * 4;
          const y = r.base - targetH(t) - (overgrow[Math.min(i, N - 1)] ?? 0) + bump;
          ctx.lineTo(x, y);
        }
        ctx.lineTo(r.x + r.w, r.base);
        ctx.closePath();
        const hg = ctx.createLinearGradient(0, r.base - r.h, 0, r.base);
        hg.addColorStop(0, dark ? '#3d6a3a' : '#4f9448');
        hg.addColorStop(1, dark ? '#28481f' : '#356a2c');
        ctx.fillStyle = hg;
        ctx.fill();
        // Leafy texture dots
        ctx.fillStyle = 'rgba(255,255,255,0.09)';
        for (let i = 0; i < N; i += 2) {
          const t = i / N;
          const x = r.x + t * r.w;
          const topY = r.base - targetH(t) - overgrow[i];
          for (let y = topY + 10; y < r.base; y += 26) {
            ctx.beginPath();
            ctx.arc(x + ((i * y) % 8), y, 3, 0, TAU);
            ctx.fill();
          }
        }
        // Trunk
        ctx.fillStyle = dark ? '#54432e' : '#6d5238';
        ctx.fillRect(r.x + r.w / 2 - 12, r.base - 8, 24, 22);

        // Falling leaves
        for (const l of leaves) {
          ctx.save();
          ctx.translate(l.x, l.y);
          ctx.rotate(l.rot);
          ctx.fillStyle = dark ? '#5c8a4c' : '#67a656';
          ctx.beginPath();
          ctx.ellipse(0, 0, 5, 2.8, 0, 0, TAU);
          ctx.fill();
          ctx.restore();
        }

        // Progress
        ctx.fillStyle = 'rgba(0,0,0,0.4)';
        ctx.beginPath();
        ctx.roundRect(14, 12, 150, 22, 11);
        ctx.fill();
        ctx.fillStyle = '#a8e07a';
        ctx.beginPath();
        ctx.roundRect(17, 15, 144 * trimmed, 16, 8);
        ctx.fill();
        ctx.fillStyle = '#fff';
        ctx.font = '700 12px system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(`${Math.round(trimmed * 100)}% shaped`, 89, 27);
      },

      pointerDown(p) {
        this.pointerMove!(p);
      },
      pointerMove(p) {
        if (!p.down) return;
        const r = hedgeRect();
        const blade = Number(env.settings.blade);
        let cutAny = false;
        for (let i = 0; i < N; i++) {
          const t = i / N;
          const x = r.x + t * r.w;
          if (Math.abs(x - p.x) > blade / 2) continue;
          const surfaceY = r.base - targetH(t) - overgrow[i];
          if (Math.abs(p.y - surfaceY) < 34 && overgrow[i] > 0) {
            const cut = Math.min(overgrow[i], 3.4);
            overgrow[i] -= cut;
            cutAny = true;
            if (leaves.length < 60 && Math.random() < 0.5) {
              leaves.push({
                x, y: surfaceY,
                vx: rand(-70, 70),
                vy: rand(-60, 10),
                rot: rand(TAU),
                life: rand(0.6, 1.4),
              });
            }
          }
        }
        if (cutAny) {
          const now = performance.now();
          if (now - soundAt > 180) {
            soundAt = now;
            env.sound.play('scrape', { volume: 0.4, pitch: 1.9 });
            env.sound.play('spray', { volume: 0.14, pitch: 0.6 });
            env.caption('shearing leaves');
          }
          let total = 0;
          for (let i = 0; i < N; i++) total += overgrow[i];
          trimmed = clamp(1 - total / (N * 30), 0, 1);
          if (trimmed > 0.985 && !celebrated) {
            celebrated = true;
            env.complete('Topiary perfection! 🌲');
          }
        }
      },
      settingChanged(key) {
        if (key === 'shape') build();
      },
      resize() { build(); },
      reset() { build(); },
      randomize() {
        const s = ['dome', 'box', 'ball', 'spiral'];
        env.settings.shape = s[Math.floor(Math.random() * s.length)];
        build();
      },
    };
  },
};

export default toy;
