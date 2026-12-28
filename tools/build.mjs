// 모든 것을 FROSTLINE.html 한 파일로 묶는다(서버 없이 더블클릭으로 실행)
import { readFileSync, writeFileSync, existsSync, mkdirSync, readdirSync, statSync } from 'node:fs'; import path from 'node:path'; import { spawn } from 'node:child_process';
import { ROOT, DEPS, load } from './deps.mjs';
const t0 = Date.now(), esbuild = await load('esbuild'), dev = process.argv.includes('--dev'); const walk = (d) => readdirSync(d).flatMap((f) => { const p = path.join(d, f); return statSync(p).isDirectory() ? walk(p) : [p]; });
const r = await esbuild.build({ entryPoints: [path.join(ROOT, 'src/main.js')], bundle: true, minify: !dev, format: 'iife', target: ['chrome110', 'safari16', 'firefox115'], write: false, nodePaths: [DEPS], legalComments: 'none', charset: 'utf8', logLevel: 'error', keepNames: false, loader: { '.jpg': 'dataurl', '.aac': 'dataurl' } });
const js = r.outputFiles[0].text.replace(/<\/script/gi, '<\\/script'); let css = readFileSync(path.join(ROOT, 'src/ui/style.css'), 'utf8'); const html = readFileSync(path.join(ROOT, 'src/index.html'), 'utf8');
// 글꼴: 실제로 쓰는 글자만 남긴다
const text = [...new Set(walk(path.join(ROOT, 'src')).filter((f) => /\.(js|css|html)$/.test(f)).map((f) => readFileSync(f, 'utf8')).join(''))].filter((c) => c.charCodeAt(0) > 31).sort().join(''), ko = [...text].filter((c) => c >= '가' && c <= '힣').join(''); const cache = path.join(ROOT, 'tools/fontcache'); mkdirSync(cache, { recursive: true });
const ascii = Array.from({ length: 95 }, (_, i) => String.fromCharCode(32 + i)).join('') + '·×°→←↑↓…–—−±%“”‘’★☆●○◆◇▲▼■□∞'; const F = [
  ['Pretendard', 'pretendard/dist/public/static/Pretendard-Medium.otf', 500, ko + ascii], ['Pretendard', 'pretendard/dist/public/static/Pretendard-ExtraBold.otf', 800, ko + ascii],
  ['Black Han Sans', null, 400, ko + ascii], ['Barlow Condensed', '@fontsource/barlow-condensed/files/barlow-condensed-latin-600-normal.woff2', 600, null], ['Barlow Condensed', '@fontsource/barlow-condensed/files/barlow-condensed-latin-700-normal.woff2', 700, null]];
const py = process.env.FROSTLINE_PYLIB ? { ...process.env, PYTHONPATH: process.env.FROSTLINE_PYLIB } : process.env;
// 이미 만든 글꼴이 필요한 글자를 모두 담고 있으면 재사용하고, 새 글자가 생긴 것만 동시에 다시 만든다
const run = (args, input) => new Promise((ok) => { const c = spawn('python', args, { env: { ...py, PYTHONIOENCODING: 'utf-8', PYTHONUTF8: '1' } }); let e = ''; c.stderr.on('data', (d) => (e += d)); c.on('close', (k) => ok([k, e])); c.on('error', (x) => ok([1, String(x)])); c.stdin.end(input); });
const one = async ([fam, file, wt, txt]) => {
  const base = path.join(cache, `${fam.replace(/ /g, '')}-${wt}`), out = base + '.woff2', meta = base + '.txt';
  if (!txt) { if (!existsSync(out)) writeFileSync(out, readFileSync(path.join(DEPS, file))); return face(fam, wt, out); }
  const have = existsSync(out) && existsSync(meta) ? new Set(readFileSync(meta, 'utf8')) : new Set(), miss = [...txt].some((c) => !have.has(c));
  if (miss) { const all = [...new Set([...have, ...txt])].join(''), [k, e] = await run([path.join(ROOT, 'tools/subset.py'), fam, String(wt), DEPS, out], all); if (k === 0) writeFileSync(meta, all); else console.warn('글꼴 서브셋 실패:', fam, e.split('\n').slice(-3).join(' ')); }
  return existsSync(out) ? face(fam, wt, out) : '';
};
const ff = (await Promise.all(F.map(one))).join('');
function face(fam, wt, f) { return `@font-face{font-family:"${fam}";font-weight:${wt};font-display:block;src:url(data:font/woff2;base64,${readFileSync(f).toString('base64')}) format("woff2")}\n`; }
const outp = html.replace('/*CSS*/', () => ff + css).replace('/*JS*/', () => js); writeFileSync(path.join(ROOT, 'FROSTLINE.html'), outp); console.log(`빌드 완료 ${(outp.length / 1024 / 1024).toFixed(2)}MB, ${Date.now() - t0}ms`);
