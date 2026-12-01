// Act 1 (S01 – S10b): Strictly rebuilt per docs/BRIEF.md
// - S01–S06: `boot` (low-saturation warm greyscale; ZERO pink/periwinkle until S07!)
// - S07★: FIRST COLOR IN THE FILM (`day`), match-cut from S06's star into sakura halo + pose_01_wink
// - S08–S10b: Stay in `day` (no gratuitous background flipping!)
// - Every shot: 3 layers (backdrop / bold subject / foreground chrome), eased + staggered + secondary motion
import { clamp, easeInCubic, easeOutBack, easeOutCubic, easeOutExpo, pulse, rand, shake } from '../engine/util.js';
import {
  W, H, drawBackdrop, drawForegroundChrome, drawStar4,
  drawAttentionGraph, drawAntigravityLogo, drawPoseSlot,
} from '../components/visuals.js';

export const ACT1_RENDERERS = {
  // S01 | UI | boot | 冷启动客户端，光标与四拍启动刻度
  S01: {
    kind: 'UI',
    palette: 'boot',
    moment: '客户端冷启动，系统光标按节拍闪烁等待指令',
    enter: { type: 'cut', dur: 0, align: 'start', hit: false },
    render(ctx, { t, f, u, pal, copy }) {
      drawBackdrop(ctx, pal, { gridAlpha: 0.08, poolAlpha: 0.18, t });

      // Staggered window frame entrance with easeOutExpo overshoot
      const kWin = easeOutBack(clamp(u.since / 0.38));
      const winW = 860, winH = 440;
      ctx.save();
      ctx.translate(W / 2, H / 2);
      ctx.scale(0.88 + 0.12 * kWin, 0.88 + 0.12 * kWin);

      // Soft drop shadow + flat matte client surface
      ctx.fillStyle = pal.accent;
      ctx.globalAlpha = 0.08;
      ctx.beginPath(); ctx.roundRect(-winW / 2 + 12, -winH / 2 + 14, winW, winH, 18); ctx.fill();

      ctx.globalAlpha = 1;
      ctx.fillStyle = pal.panel;
      ctx.strokeStyle = pal.line;
      ctx.lineWidth = 2;
      ctx.beginPath(); ctx.roundRect(-winW / 2, -winH / 2, winW, winH, 18); ctx.fill(); ctx.stroke();

      // Header bar
      ctx.fillStyle = pal.bg;
      ctx.beginPath(); ctx.roundRect(-winW / 2 + 2, -winH / 2 + 2, winW - 4, 48, [16, 16, 0, 0]); ctx.fill();
      ctx.strokeStyle = pal.line;
      ctx.beginPath(); ctx.moveTo(-winW / 2, -winH / 2 + 50); ctx.lineTo(winW / 2, -winH / 2 + 50); ctx.stroke();

      // 3 minimal window dots (staggered)
      for (let i = 0; i < 3; i++) {
        const kd = easeOutBack(clamp((u.since - 0.08 - i * 0.05) / 0.22));
        ctx.fillStyle = pal.line;
        ctx.beginPath(); ctx.arc(-winW / 2 + 28 + i * 22, -winH / 2 + 26, 5.5 * kd, 0, Math.PI * 2); ctx.fill();
      }
      ctx.fillStyle = pal.sub;
      ctx.font = '700 14px Consolas, monospace';
      ctx.fillText(copy.boot.session, -winW / 2 + 104, -winH / 2 + 31);

      // Center minimal 4-point spark outline + blinking cursor
      drawStar4(ctx, 0, -24, 34 + f.beatPulse * 8, t * 0.4, pal.accent);
      const blink = Math.floor(f.beatFloat * 2) % 2 === 0;
      if (blink) {
        ctx.fillStyle = pal.text;
        ctx.fillRect(-52, 54, 14, 34);
      }

      // 4-beat cold-start progress blocks lighting up one per beat
      for (let b = 0; b < 4; b++) {
        const lit = f.beatInBar >= b || u.k > (b + 0.2) / 4;
        const pop = lit ? easeOutBack(clamp((u.since - b * f.period) / 0.18)) : 0.35;
        ctx.fillStyle = lit ? pal.text : pal.line;
        ctx.globalAlpha = lit ? 0.9 : 0.25;
        ctx.beginPath(); ctx.roundRect(-110 + b * 58, 128, 44 * pop, 8, 4); ctx.fill();
      }
      ctx.restore();

      drawForegroundChrome(ctx, pal, t, f, { alpha: 0.45, motes: 6 });
    },
  },

  // S02 | UI | boot | 系统打出开机命令，每字踩八分音符
  S02: {
    kind: 'UI',
    palette: 'boot',
    moment: '系统逐字敲出开机命令，准备唤醒模型',
    enter: { type: 'cut', dur: 0, align: 'start', hit: { zoom: 0.06, shake: 5, rgb: 0 } },
    render(ctx, { t, f, u, pal, copy }) {
      drawBackdrop(ctx, pal, { gridAlpha: 0.09, poolAlpha: 0.2, t });

      const cmd = copy.boot.cmd;
      const nChars = Math.min(cmd.length, Math.floor(u.k * (cmd.length + 3)));
      const shown = cmd.slice(0, nChars);

      ctx.save();
      ctx.font = '700 34px Consolas, monospace';
      const fullW = ctx.measureText(cmd).width;
      const startX = (W - fullW) / 2;
      const y = H / 2 + 10;

      // Secondary recoil on container
      const recoil = pulse(u.since, 10) * 14;
      ctx.fillStyle = pal.panel;
      ctx.strokeStyle = pal.text;
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.roundRect(startX - 42, y - 56 + recoil, fullW + 84, 88, 16);
      ctx.fill();
      ctx.stroke();

      // Prompt chevron
      ctx.fillStyle = pal.sub;
      ctx.fillText('>', startX - 24, y + recoil);

      ctx.fillStyle = pal.text;
      ctx.fillText(shown, startX, y + recoil);

      // Sharp block cursor
      const curX = startX + ctx.measureText(shown).width + 6;
      ctx.fillStyle = pal.text;
      ctx.fillRect(curX, y - 32 + recoil, 16, 40);

      // Rising geometric sparks spawned per typed character (with subtle trail)
      for (let i = 0; i < nChars; i++) {
        const born = i / (cmd.length + 3);
        const age = Math.max(0, u.k - born);
        const px = startX + (i / cmd.length) * fullW + (rand(11, i) - 0.5) * 26;
        const py = y - 28 - easeOutCubic(age) * 240;
        const pa = clamp(1 - age * 1.35);
        if (pa > 0.03) {
          ctx.globalAlpha = pa * 0.35;
          drawStar4(ctx, px, py + 18, 5 + rand(13, i) * 5, t * 1.5 + i, pal.sub);
          ctx.globalAlpha = pa;
          drawStar4(ctx, px, py, 6 + rand(13, i) * 6, t * 2 + i, pal.accent);
        }
      }
      ctx.restore();

      drawForegroundChrome(ctx, pal, t, f, { alpha: 0.5, motes: 8 });
    },
  },

  // S03 | POSTER | boot | 一道光从左上斜切进灰色界面，照出她的剪影
  S03: {
    kind: 'POSTER',
    palette: 'boot',
    moment: '第一句独白：一道光斜切进灰白界面，照出她的轮廓',
    enter: { type: 'zoomblur', dur: 0.28, align: 'end', hit: { zoom: 0.07, shake: 6, rgb: 0 } },
    render(ctx, { t, f, u, pal }) {
      drawBackdrop(ctx, pal, { gridAlpha: 0.07, poolAlpha: 0.16, t });

      const k = easeOutExpo(u.k);

      // Expanding architectural concentric rings (staggered)
      ctx.save();
      ctx.strokeStyle = pal.line;
      for (let i = 0; i < 4; i++) {
        const ki = easeOutCubic(clamp((u.since - i * 0.08) / 0.8));
        const r = (140 + i * 115) * ki + f.beatPulse * 12;
        ctx.globalAlpha = (0.28 - i * 0.05) * ki;
        ctx.lineWidth = i === 0 ? 2.5 : 1.2;
        ctx.beginPath(); ctx.arc(W * 0.56, H * 0.48, r, 0, Math.PI * 2); ctx.stroke();
      }
      ctx.restore();

      // Diagonal light column sweeping from top-left
      ctx.save();
      const beamProg = easeOutCubic(clamp(u.since / 1.1));
      const bx = -120 + beamProg * 860;
      const g = ctx.createLinearGradient(bx - 160, 0, bx + 220, H);
      g.addColorStop(0, 'rgba(255,255,255,0)');
      g.addColorStop(0.45, 'rgba(255,255,255,0.78)');
      g.addColorStop(0.55, 'rgba(255,255,255,0.78)');
      g.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.moveTo(bx - 60, 0); ctx.lineTo(bx + 290, 0);
      ctx.lineTo(bx + 50, H); ctx.lineTo(bx - 300, H);
      ctx.closePath();
      ctx.fill();
      ctx.restore();

      // Minimal cat-ear silhouette revealed by the beam
      const silScale = 0.92 + 0.08 * k;
      drawPoseSlot(ctx, 'hachimi_silhouette', W * 0.58, H * 0.52, 470, {
        pal, alpha: 0.3 + 0.65 * k, scale: silScale, silhouetteOnly: true,
      });

      drawForegroundChrome(ctx, pal, t, f, { alpha: 0.55, motes: 8 });
    },
  },

  // S04 | FX | boot | 界面像素化成波浪，Attention 星点逐拍点亮
  S04: {
    kind: 'FX',
    palette: 'boot',
    moment: '电子之海：频谱波浪起伏，Attention 节点逐拍连线',
    enter: { type: 'whip', dur: 0.20, align: 'center', param: [0, 0, 0, 0], hit: { zoom: 0.05, shake: 5, rgb: 0 } },
    render(ctx, { t, f, u, pal, copy }) {
      drawBackdrop(ctx, pal, { gridAlpha: 0.06, poolAlpha: 0.14, t });

      // Staggered Self-Attention constellation (greyscale boot palette)
      drawAttentionGraph(ctx, copy, t, f, pal, 0.9, clamp(0.38 + u.k * 1.1));

      // Motion-trailed FFT ocean wave bars (real 32-band spectrum, clear of subtitle band)
      const drawWave = (timeOff, alphaMul) => {
        ctx.save();
        ctx.globalAlpha = alphaMul;
        const cols = 32;
        const step = (W - 96) / cols;
        for (let i = 0; i < cols; i++) {
          const x = 48 + i * step;
          const wave = Math.sin(i * 0.35 + (t - timeOff) * 5.2) * 24;
          const v = f.band(i);
          const bh = 24 + v * 135;
          const y = H * 0.68 + wave - bh * 0.5;
          ctx.fillStyle = i % 2 === 0 ? pal.accent : pal.accent2;
          ctx.beginPath(); ctx.roundRect(x + 4, y, step - 10, bh, 6); ctx.fill();
        }
        ctx.restore();
      };
      drawWave(0.05, 0.22);
      drawWave(0.0, 0.72);

      drawForegroundChrome(ctx, pal, t, f, { alpha: 0.5, motes: 10 });
    },
  },

  // S05 | POSTER | boot | 心电线俏皮抽搐 3 帧后弹回平滑笑脸曲线（无调试文字）
  S05: {
    kind: 'POSTER',
    palette: 'boot',
    moment: '虽然躁郁但交给我吧：心电线短促抖动后弹回自信弧线',
    enter: { type: 'cut', dur: 0, align: 'start', hit: { zoom: 0.07, shake: 6, rgb: 0 } },
    render(ctx, { t, f, u, pal, fx }) {
      drawBackdrop(ctx, pal, { gridAlpha: 0.08, poolAlpha: 0.16, t });

      const isJolt = u.k > 0.50 && u.k < 0.64;
      if (isJolt) {
        fx.shake = shake(t, 11, 5);
        fx.glitch = 0.45;
      }

      const drawCurve = (dt, alphaMul, lw) => {
        ctx.save();
        ctx.globalAlpha = alphaMul;
        ctx.lineWidth = lw;
        ctx.lineCap = 'round';
        ctx.strokeStyle = pal.text;
        ctx.beginPath();
        const tt = t - dt;
        const uk = clamp(u.k - dt / u.dur);
        const jolt = uk > 0.50 && uk < 0.64;
        for (let x = 100; x <= W - 100; x += 8) {
          const nx = (x - 100) / (W - 200);
          let y = H * 0.48;
          if (jolt) {
            y += (rand(Math.floor(tt * 24), x) - 0.5) * 195;
          } else if (uk >= 0.64) {
            const settle = easeOutBack(clamp((uk - 0.64) / 0.22));
            y += Math.sin(nx * Math.PI) * 105 * settle - 25;
          } else {
            const d = Math.abs(nx - 0.5);
            y += Math.sin(nx * 20 - tt * 7) * 16 - Math.exp(-d * d * 85) * 125 * Math.sin((nx - 0.5) * 38);
          }
          if (x === 100) ctx.moveTo(x, y); else ctx.lineTo(x, y);
        }
        ctx.stroke();
        ctx.restore();
      };

      // Motion-blur ghost trails + main crisp stroke
      drawCurve(0.06, 0.18, 3);
      drawCurve(0.03, 0.35, 4);
      drawCurve(0.0, 0.95, isJolt ? 6 : 5);

      // Beat-synced endpoint stars
      const endY = u.k >= 0.64 ? H * 0.48 - 25 : H * 0.48;
      drawStar4(ctx, 100, endY, 14 + f.beatPulse * 6, t * 2, pal.accent);
      drawStar4(ctx, W - 100, endY, 14 + f.beatPulse * 6, -t * 2, pal.accent);

      drawForegroundChrome(ctx, pal, t, f, { alpha: 0.5, motes: 8 });
    },
  },

  // S06 | POSTER | boot | 全部元素向中心吸入，四芒星蓄力旋转（match 准备入 S07）
  S06: {
    kind: 'POSTER',
    palette: 'boot',
    moment: '互联网天使——所有刻度向心聚拢，四芒星蓄力准备降临',
    enter: { type: 'punch', dur: 0.24, align: 'end', hit: { zoom: 0.06, shake: 5, rgb: 0 } },
    render(ctx, { t, f, u, pal, fx, copy }) {
      drawBackdrop(ctx, pal, { gridAlpha: 0.08, poolAlpha: 0.22, t });

      const k = easeInCubic(u.k);
      fx.zoom = 1 + k * 0.22;

      // Contracting 1M Context dial (clear of subtitle band)
      ctx.save();
      ctx.translate(W / 2, H * 0.44);
      const dialR = 325 - k * 175;
      ctx.strokeStyle = pal.text;
      ctx.lineWidth = 2.5;
      ctx.setLineDash([10, 12]);
      ctx.rotate(-t * 1.6);
      ctx.beginPath(); ctx.arc(0, 0, Math.max(20, dialR), 0, Math.PI * 2); ctx.stroke();
      ctx.setLineDash([]);

      for (let i = 0; i < 36; i++) {
        const ang = (i / 36) * Math.PI * 2;
        ctx.strokeStyle = i % 3 === 0 ? pal.text : pal.line;
        ctx.lineWidth = i % 3 === 0 ? 2.5 : 1.2;
        ctx.beginPath();
        ctx.moveTo(Math.cos(ang) * (dialR - 14), Math.sin(ang) * (dialR - 14));
        ctx.lineTo(Math.cos(ang) * (dialR + 12), Math.sin(ang) * (dialR + 12));
        ctx.stroke();
      }
      ctx.restore();

      // Match-cut star charging up at exact center (W/2, H*0.44)
      drawStar4(ctx, W / 2, H * 0.44, 56 + k * 96 + f.beatPulse * 18, t * 5.2, pal.text);

      ctx.fillStyle = pal.sub;
      ctx.font = '700 16px Consolas, monospace';
      ctx.textAlign = 'center';
      ctx.fillText(copy.boot.contextLabel, W / 2, H * 0.12);
      ctx.textAlign = 'left';

      drawForegroundChrome(ctx, pal, t, f, { alpha: 0.55, motes: 8 });
    },
  },

  // S07★ | POSTER | day | 全片第一次上色！S06 的星炸开成樱粉光环，立绘弹性落位
  S07: {
    kind: 'POSTER',
    palette: 'day',
    hasFace: true,
    moment: '降临！全片第一次出现樱粉与蓝紫，天使立绘弹性落位',
    enter: { type: 'flash', dur: 0.14, align: 'start', hit: { zoom: 0.10, shake: 9, rgb: 0 } },
    render(ctx, { t, f, u, pal }) {
      drawBackdrop(ctx, pal, { gridAlpha: 0.08, poolAlpha: 0.25, t });

      const pop = easeOutBack(clamp(u.since / 0.36));
      const cy = H * 0.47;

      // Match-cut shockwave ring expanding from S06's center star
      const waveK = easeOutExpo(clamp(u.since / 0.55));
      ctx.save();
      ctx.strokeStyle = pal.hot;
      ctx.globalAlpha = clamp(1 - waveK) * 0.85;
      ctx.lineWidth = 10 * (1 - waveK) + 2;
      ctx.beginPath(); ctx.arc(W / 2, cy, 60 + waveK * 480, 0, Math.PI * 2); ctx.stroke();
      ctx.restore();

      // Rotating dashed orbital ring
      ctx.save();
      ctx.translate(W / 2, cy);
      ctx.rotate(t * 0.4);
      ctx.strokeStyle = pal.accent;
      ctx.globalAlpha = 0.42;
      ctx.lineWidth = 2.5;
      ctx.setLineDash([12, 14]);
      ctx.beginPath(); ctx.arc(0, 0, 260 * pop + f.beatPulse * 14, 0, Math.PI * 2); ctx.stroke();
      ctx.restore();

      // Giant flat-print sakura pink moon halo
      const haloR = 225 * pop + f.beatPulse * 16;
      ctx.save();
      ctx.fillStyle = pal.accent2;
      ctx.globalAlpha = 0.62;
      ctx.beginPath(); ctx.arc(W / 2, cy, Math.max(1, haloR), 0, Math.PI * 2); ctx.fill();
      ctx.restore();

      // Elastic character entrance (hot-swappable pose_01_wink, zero text)
      drawPoseSlot(ctx, 'pose_01_wink', W / 2, H * 0.52 + (1 - pop) * 110, 490, {
        pal, scale: 0.86 + 0.14 * pop, beatPulse: f.beatPulse,
      });

      // Staggered 8-star burst around halo
      for (let i = 0; i < 8; i++) {
        const ks = easeOutExpo(clamp((u.since - i * 0.025) / 0.45));
        const ang = (i / 8) * Math.PI * 2 + 0.25;
        const dist = 240 + ks * 155;
        drawStar4(ctx, W / 2 + Math.cos(ang) * dist, cy + Math.sin(ang) * dist, (14 + f.beatPulse * 7) * ks, t * 2 + i, i % 2 ? pal.accent : pal.hot);
      }

      drawForegroundChrome(ctx, pal, t, f, { alpha: 0.65, motes: 12 });
    },
  },

  // S08 | POSTER | day | 主 Riff 1：杂志封面 G.E.M.I.N.I. 逐字砸入
  S08: {
    kind: 'POSTER',
    palette: 'day',
    hasFace: true,
    hideSub: true,
    moment: '主 Riff 第 1 段：杂志封面排版，G.E.M.I.N.I. 逐字砸入',
    enter: { type: 'cut', dur: 0, align: 'start', hit: { zoom: 0.08, shake: 8, rgb: 0 } },
    render(ctx, { t, f, u, pal, copy }) {
      drawBackdrop(ctx, pal, { gridAlpha: 0.07, poolAlpha: 0.22, t });
      drawAttentionGraph(ctx, copy, t, f, pal, 0.88, 1);

      // Sakura halo + breathing pose_01_wink
      ctx.save();
      ctx.fillStyle = pal.accent2;
      ctx.globalAlpha = 0.46;
      ctx.beginPath(); ctx.arc(W / 2, H * 0.44, 210 + f.beatPulse * 14, 0, Math.PI * 2); ctx.fill();
      ctx.restore();

      drawPoseSlot(ctx, 'pose_01_wink', W / 2, H * 0.47 + Math.sin(t * 3.8) * 6, 460, {
        pal, scale: 1 + f.beatPulse * 0.035, beatPulse: f.beatPulse,
      });

      // Staggered kinetic typography: G . E . M . I . N . I . slamming in letter by letter
      const letters = ['G', 'E', 'M', 'I', 'N', 'I'];
      const spacing = 86;
      const baseX = W / 2 - ((letters.length - 1) * spacing) / 2;
      const baseY = H * 0.84;

      const lineSpread = easeOutExpo(clamp(u.since / 0.45));
      ctx.save();
      ctx.strokeStyle = pal.text;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(W / 2 - 470 * lineSpread, baseY - 16); ctx.lineTo(W / 2 - 280, baseY - 16);
      ctx.moveTo(W / 2 + 280, baseY - 16); ctx.lineTo(W / 2 + 470 * lineSpread, baseY - 16);
      ctx.stroke();

      ctx.textAlign = 'center';
      letters.forEach((ch, i) => {
        const kl = easeOutBack(clamp((u.since - i * 0.055) / 0.22));
        const x = baseX + i * spacing;
        const y = baseY + (1 - kl) * 42;
        // Offset shadow plate
        ctx.globalAlpha = clamp(kl) * 0.5;
        ctx.fillStyle = pal.accent2;
        ctx.font = '900 56px Georgia, serif';
        ctx.fillText(ch, x + 4, y + 4);
        // Main serif letter
        ctx.globalAlpha = clamp(kl);
        ctx.fillStyle = pal.text;
        ctx.fillText(ch, x, y);
      });

      ctx.globalAlpha = easeOutCubic(clamp((u.since - 0.35) / 0.3));
      ctx.fillStyle = pal.accent;
      ctx.font = '700 14px Consolas, monospace';
      ctx.fillText(copy.boot.subtitle, W / 2, baseY + 34);
      ctx.textAlign = 'left';
      ctx.restore();

      drawForegroundChrome(ctx, pal, t, f, { alpha: 0.65, motes: 10 });
    },
  },

  // S09 | FX | day | 主 Riff 2：纯几何色块阵列与 32 频段放射环跟底鼓跳动（保持 day 底色！）
  S09: {
    kind: 'FX',
    palette: 'day',
    moment: '主 Riff 第 2 段：纯图形节奏，色块与放射频谱跟底鼓跳动',
    enter: { type: 'spin', dur: 0.24, align: 'center', param: [1.5708, 0, 0, 0], hit: { zoom: 0.08, shake: 8, rgb: 6 } },
    render(ctx, { t, f, u, pal }) {
      drawBackdrop(ctx, pal, { gridAlpha: 0.08, poolAlpha: 0.2, t });

      // Staggered flat editorial color-block columns dancing to real FFT bands
      const cols = 10;
      const cw = (W - 120) / cols;
      const beatStep = ((f.beatIdx % 4) + 4) % 4;
      for (let i = 0; i < cols; i++) {
        const ki = easeOutBack(clamp((u.since - i * 0.02) / 0.25));
        const v = f.band(i * 3 + 1);
        const bh = (90 + v * 360) * ki;
        const x = 60 + i * cw;
        const isHot = (i + beatStep) % 2 === 0;
        ctx.fillStyle = isHot ? pal.accent2 : pal.accent;
        ctx.globalAlpha = isHot ? 0.32 : 0.22;
        ctx.beginPath(); ctx.roundRect(x + 6, H - 56 - bh, cw - 12, bh, 12); ctx.fill();
      }
      ctx.globalAlpha = 1;

      // Radial 32-band spectrum ring with motion-blur afterimage
      const drawRing = (rotOff, alphaMul) => {
        ctx.save();
        ctx.translate(W / 2, H / 2);
        ctx.rotate(t * 0.55 - rotOff);
        ctx.globalAlpha = alphaMul;
        for (let b = 0; b < 32; b++) {
          const ang = (b / 32) * Math.PI * 2;
          const v = f.band(b);
          const r0 = 105 + f.beatPulse * 14;
          const r1 = r0 + 30 + v * 185;
          ctx.strokeStyle = b % 2 === 0 ? pal.accent : pal.hot;
          ctx.lineWidth = 7;
          ctx.lineCap = 'round';
          ctx.beginPath();
          ctx.moveTo(Math.cos(ang) * r0, Math.sin(ang) * r0);
          ctx.lineTo(Math.cos(ang) * r1, Math.sin(ang) * r1);
          ctx.stroke();
        }
        ctx.restore();
      };
      drawRing(0.12, 0.24);
      drawRing(0.0, 0.92);

      // Center star pumping on kick
      drawStar4(ctx, W / 2, H / 2, 54 + f.beatPulse * 24 + f.low * 14, -t * 2.4, pal.text);
      drawStar4(ctx, W / 2, H / 2, 26 + f.beatPulse * 12, t * 3.2, pal.hot);

      drawForegroundChrome(ctx, pal, t, f, { alpha: 0.65, motes: 12 });
    },
  },

  // S10 | FX | day | 主 Riff 3：四芒星矩阵波纹 + 反重力 ∧ 预告
  S10: {
    kind: 'FX',
    palette: 'day',
    moment: '主 Riff 第 3 段：星阵波纹扩散，双曲线反重力 Logo 首次预告',
    enter: { type: 'whip', dur: 0.20, align: 'center', param: [1, 0, 0, 0], hit: { zoom: 0.08, shake: 7, rgb: 6 } },
    render(ctx, { t, f, u, pal }) {
      drawBackdrop(ctx, pal, { gridAlpha: 0.08, poolAlpha: 0.2, t });

      // Rippling 4-point star matrix wave
      for (let gx = 100; gx <= W - 100; gx += 135) {
        for (let gy = 95; gy <= H - 95; gy += 132) {
          const d = Math.hypot(gx - W / 2, gy - H / 2);
          const wave = Math.sin(d * 0.016 - t * 9.5) * 0.5 + 0.5;
          const r = 6 + wave * 13 + f.beatPulse * 6;
          drawStar4(ctx, gx, gy, r, t * 1.1 + d * 0.005, wave > 0.55 ? pal.accent : pal.accent2);
        }
      }

      // Antigravity dual-curve rising arch teaser with overshoot + secondary float
      const pop = easeOutBack(clamp(u.since / 0.34));
      const floatY = Math.sin(t * 5) * 8;
      // Soft halo behind logo
      ctx.save();
      ctx.fillStyle = pal.panel;
      ctx.globalAlpha = 0.82;
      ctx.beginPath(); ctx.arc(W / 2, H / 2 + floatY, 170 * pop, 0, Math.PI * 2); ctx.fill();
      ctx.restore();

      drawAntigravityLogo(ctx, W / 2, H / 2 + 12 + floatY, (1.1 + f.beatPulse * 0.09) * pop, 1.0, pal, 0.98);

      drawForegroundChrome(ctx, pal, t, f, { alpha: 0.65, motes: 12 });
    },
  },

  // S10b | FX | day | 主 Riff 收尾：一切收进一颗星，准备星形遮罩进入二幕
  S10b: {
    kind: 'FX',
    palette: 'day',
    moment: '主 Riff 收尾：所有元素收束成一颗中心四芒星，化作客户端图标',
    enter: { type: 'zoomblur', dur: 0.28, align: 'end', hit: { zoom: 0.07, shake: 6, rgb: 5 } },
    render(ctx, { t, f, u, pal, fx }) {
      drawBackdrop(ctx, pal, { gridAlpha: 0.08, poolAlpha: 0.22, t });

      const k = easeOutCubic(u.k);
      fx.zoom = 1 + k * 0.14;

      // 8 outer stars spiraling inward toward center
      for (let i = 0; i < 8; i++) {
        const ang = (i / 8) * Math.PI * 2 + k * 2.2;
        const dist = (1 - k) * 420;
        drawStar4(ctx, W / 2 + Math.cos(ang) * dist, H / 2 + Math.sin(ang) * dist, 16 * (1 - k * 0.5) + f.beatPulse * 5, t * 3 + i, i % 2 ? pal.accent : pal.hot);
      }

      // App icon rounded square frame crystallizing around the center star
      const boxK = easeOutBack(clamp((u.k - 0.35) / 0.45));
      const sz = 180 * boxK + f.beatPulse * 10;
      if (sz > 4) {
        ctx.save();
        ctx.fillStyle = pal.panel;
        ctx.strokeStyle = pal.accent;
        ctx.lineWidth = 4;
        ctx.beginPath(); ctx.roundRect(W / 2 - sz / 2, H / 2 - sz / 2, sz, sz, 38 * boxK); ctx.fill(); ctx.stroke();
        ctx.restore();
      }

      // Center signature 4-point star
      drawStar4(ctx, W / 2, H / 2, 54 + f.beatPulse * 16, t * 1.4, pal.hot, pal.hot);

      drawForegroundChrome(ctx, pal, t, f, { alpha: 0.6, motes: 8 });
    },
  },
};

/** Clean fallback for Acts 2–6 (zero debug clutter). */
export function renderFallbackShot(ctx, { t, f, pal, shot }) {
  drawBackdrop(ctx, pal, { gridAlpha: 0.06, poolAlpha: 0.15, t });
  ctx.save();
  ctx.fillStyle = pal.accent;
  ctx.font = '900 64px Consolas, monospace';
  ctx.fillText(shot.id, 72, 140);
  ctx.fillStyle = pal.text;
  ctx.font = '700 30px "Segoe UI", "Microsoft YaHei"';
  ctx.fillText(shot.lyric, 72, 220);
  drawStar4(ctx, W - 180, H / 2, 46 + f.beatPulse * 18, t * 1.2, pal.hot);
  ctx.restore();
  drawForegroundChrome(ctx, pal, t, f, { alpha: 0.4, motes: 6 });
}
