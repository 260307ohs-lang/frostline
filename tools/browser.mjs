// 실제 Chrome(헤드리스, 실제 GPU)으로 FROSTLINE.html 을 file:// 로 연다. 사용자의 Chrome 프로필은 건드리지 않는다.
import { load, ROOT } from './deps.mjs'; import path from 'node:path'; import { pathToFileURL } from 'node:url'; import { existsSync } from 'node:fs';
const pptr = (await load('puppeteer-core')).default; const EXE = [process.env.CHROME, 'C:/Program Files/Google/Chrome/Application/chrome.exe', 'C:/Program Files (x86)/Google/Chrome/Application/chrome.exe', 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe'].find((p) => p && existsSync(p));
export async function open(q = '', o = {}) {
  const b = await pptr.launch({ executablePath: EXE, headless: true, args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist', '--mute-audio', '--autoplay-policy=no-user-gesture-required', '--disable-background-timer-throttling', '--disable-renderer-backgrounding', ...(o.uncap ? ['--disable-frame-rate-limit', '--disable-gpu-vsync'] : [])], defaultViewport: { width: o.w || 1440, height: o.h || 900, deviceScaleFactor: o.dpr || 1 } });
  const p = await b.newPage(); const errs = []; p.on('console', (m) => { const t = m.text(); if (m.type() === 'error' || /THREE\.WebGL(Program|Renderer)|Shader Error|GL_INVALID/.test(t)) errs.push(t.slice(0, 1800)); else if (o.log) console.log('[page]', t); }); p.on('pageerror', (e) => errs.push('PAGEERROR ' + (e.stack || e.message || e).toString().slice(0, 900)));
  await p.goto(pathToFileURL(path.join(ROOT, 'FROSTLINE.html')).href + q, { waitUntil: 'domcontentloaded' }); return { b, p, errs, close: () => b.close() };
}
export const wait = (p, fn, ms = 40000, ...a) => p.waitForFunction(fn, { timeout: ms, polling: 100 }, ...a);
