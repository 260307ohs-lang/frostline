// 개발 의존성 위치: ./node_modules 가 있으면 그것을, 없으면 FROSTLINE_DEPS 환경변수를 쓴다
import { createRequire } from 'node:module'; import { existsSync } from 'node:fs'; import path from 'node:path'; import { fileURLToPath, pathToFileURL } from 'node:url';
export const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
export const DEPS = existsSync(path.join(ROOT, 'node_modules')) ? path.join(ROOT, 'node_modules') : process.env.FROSTLINE_DEPS || '';
if (!DEPS || !existsSync(DEPS)) { console.error('의존성이 없습니다. frostline 폴더에서 npm install 을 먼저 실행하세요.'); process.exit(1); }
const rq = createRequire(path.join(DEPS, 'x.js')); export const load = async (n) => import(pathToFileURL(rq.resolve(n)).href);
