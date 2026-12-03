// Frame-exact export (BRIEF v2 §4.6). Zero npm dependencies.
//   "C:\Users\Administrator\.cache\codex-runtimes\codex-primary-runtime\dependencies\node\bin\node.exe" tools/export.mjs --from 0 --to 13258 --scale 1
// Needs preview_server.py on :8765. Headless Edge renders index.html?mode=export, POSTs each frame's RGBA
// to the small sink server below, which pipes it into ffmpeg (vflip → x264) and muxes the original mp3.
// 1080p preview: crf 18 · 4K master: crf 14 · yuv420p · 60 fps. Full film = frames 0..13258.
import http from 'node:http';
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

// ---- local toolchain (no PATH changes) ----
export const NODE = 'C:\\Users\\Administrator\\.cache\\codex-runtimes\\codex-primary-runtime\\dependencies\\node\\bin\\node.exe';
const FFMPEG = 'F:\\APP\\B04-026626a\\qa-tools\\ffmpeg.exe';
const EDGE = 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe';
const AUDIO = 'F:\\MV\\03 INTERNET OVERDOSE feat. KOTOKO.mp3';
const PAGE = 'http://127.0.0.1:8765/hachimi-mv/index.html';
const SINK_PORT = 8770;
const FPS = 60;
const LAST_FRAME = 13258;
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

function parseArgs() {
  const a = { from: 0, to: LAST_FRAME, scale: 1, out: null, crf: null };
  const v = process.argv.slice(2);
  for (let i = 0; i < v.length; i++) {
    const k = v[i].replace(/^--/, '');
    if (!(k in a)) throw new Error(`unknown option --${k}`);
    a[k] = k === 'out' ? v[++i] : Number(v[++i]);
  }
  if (![1, 2].includes(a.scale)) throw new Error('--scale must be 1 or 2');
  if (!(a.from >= 0 && a.to <= LAST_FRAME && a.from <= a.to)) throw new Error(`frame range must be within 0..${LAST_FRAME}`);
  a.crf ??= a.scale === 2 ? 14 : 18;
  a.out ??= path.join(ROOT, 'out', `render_f${a.from}-${a.to}_s${a.scale}.mp4`);
  return a;
}

const A = parseArgs();
for (const p of [FFMPEG, EDGE, AUDIO]) if (!fs.existsSync(p)) throw new Error(`missing: ${p}`);
fs.mkdirSync(path.dirname(A.out), { recursive: true });
const total = A.to - A.from + 1;
console.log(`[export] frames ${A.from}-${A.to} (${total}) scale ${A.scale} crf ${A.crf} -> ${A.out}`);

let ff = null, edge = null, W = 0, H = 0, next = A.from, t0 = 0, lastBeat = Date.now(), finished = false;
const profile = fs.mkdtempSync(path.join(os.tmpdir(), 'mv-edge-'));

function startFfmpeg() {
  const args = [
    '-y', '-hide_banner', '-loglevel', 'error',
    '-f', 'rawvideo', '-pix_fmt', 'rgba', '-s', `${W}x${H}`, '-r', String(FPS), '-i', 'pipe:0',
    '-ss', (A.from / FPS).toFixed(6), '-t', (total / FPS).toFixed(6), '-i', AUDIO,
    '-map', '0:v', '-map', '1:a', '-vf', 'vflip',
    '-c:v', 'libx264', '-preset', A.scale === 2 ? 'slow' : 'medium', '-crf', String(A.crf),
    '-pix_fmt', 'yuv420p', '-r', String(FPS), '-c:a', 'aac', '-b:a', '320k', '-movflags', '+faststart', A.out,
  ];
  ff = spawn(FFMPEG, args, { stdio: ['pipe', 'inherit', 'inherit'] });
  ff.on('error', (e) => fail(`ffmpeg: ${e.message}`));
}

function cleanup() {
  try { if (edge && !edge.killed) edge.kill(); } catch {}
  setTimeout(() => { try { fs.rmSync(profile, { recursive: true, force: true }); } catch {} }, 1500);
}
function fail(msg) {
  if (finished) return;
  finished = true;
  console.error(`[export] FAILED: ${msg}`);
  try { if (ff) ff.kill(); } catch {}
  cleanup();
  server.close();
  process.exitCode = 1;
}

const cors = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Methods': 'POST, OPTIONS', 'Access-Control-Allow-Headers': 'Content-Type' };
const server = http.createServer((req, res) => {
  if (req.method === 'OPTIONS') { res.writeHead(204, cors); res.end(); return; }
  const u = new URL(req.url, 'http://x');
  const chunks = [];
  req.on('data', (c) => chunks.push(c));
  req.on('end', async () => {
    const body = Buffer.concat(chunks);
    lastBeat = Date.now();
    const ok = () => { res.writeHead(200, cors); res.end('ok'); };
    try {
      if (u.pathname === '/start') {
        W = Number(u.searchParams.get('w')); H = Number(u.searchParams.get('h'));
        if (W !== 1920 * A.scale || H !== 1080 * A.scale) throw new Error(`page size ${W}x${H} != scale ${A.scale}`);
        startFfmpeg(); t0 = Date.now(); ok();
      } else if (u.pathname === '/frame') {
        const f = Number(u.searchParams.get('f'));
        if (f !== next) throw new Error(`frame order: got ${f}, expected ${next}`);
        if (body.length !== W * H * 4) throw new Error(`frame ${f}: ${body.length} bytes, expected ${W * H * 4}`);
        if (!ff.stdin.write(body)) await new Promise((r) => ff.stdin.once('drain', r));
        next++;
        const n = next - A.from;
        if (n % 120 === 0 || next > A.to) {
          const fps = n / ((Date.now() - t0) / 1000);
          console.log(`[export] ${n}/${total}  ${fps.toFixed(1)} fps  eta ${((total - n) / fps).toFixed(0)} s`);
        }
        ok();
      } else if (u.pathname === '/done') {
        ok();
        if (next !== A.to + 1) throw new Error(`done after ${next - A.from}/${total} frames`);
        finished = true;
        ff.stdin.end();
        ff.on('close', (code) => {
          cleanup(); server.close();
          if (code !== 0) { console.error(`[export] ffmpeg exit ${code}`); process.exitCode = 1; return; }
          console.log(`[export] done ${total} frames in ${((Date.now() - t0) / 1000).toFixed(1)} s -> ${A.out}`);
        });
      } else if (u.pathname === '/error') {
        ok(); fail(`page: ${body.toString('utf8')}`);
      } else { res.writeHead(404, cors); res.end(); }
    } catch (e) {
      res.writeHead(500, cors); res.end(String(e));
      fail(e.message);
    }
  });
});

server.listen(SINK_PORT, '127.0.0.1', () => {
  const url = `${PAGE}?mode=export&scale=${A.scale}&from=${A.from}&to=${A.to}&sink=${encodeURIComponent(`http://127.0.0.1:${SINK_PORT}`)}`;
  edge = spawn(EDGE, [
    '--headless=new', `--user-data-dir=${profile}`, '--no-first-run', '--no-default-browser-check',
    '--ignore-gpu-blocklist', '--enable-gpu', '--use-angle=d3d11',
    '--disable-background-timer-throttling', '--disable-renderer-backgrounding', '--disable-backgrounding-occluded-windows',
    `--window-size=${1920 * A.scale},${1080 * A.scale}`, url,
  ], { stdio: 'ignore' });
  edge.on('error', (e) => fail(`edge: ${e.message}`));
  edge.on('exit', (code) => { if (!finished) fail(`edge exited early (${code})`); });
});
const watchdog = setInterval(() => {
  if (finished) { clearInterval(watchdog); return; }
  if (Date.now() - lastBeat > 90000) { clearInterval(watchdog); fail('no data from the page for 90 s'); }
}, 5000);
