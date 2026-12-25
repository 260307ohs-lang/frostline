import sys, os, glob, io
from fontTools import subset, ttLib
from fontTools.merge import Merger
fam, wt, deps, out = sys.argv[1:5]; text = sys.stdin.read()
opt = subset.Options(); opt.flavor = 'woff2'; opt.layout_features = ['kern', 'tnum']; opt.desubroutinize = True; opt.notdef_outline = True; opt.hinting = False
if fam == 'Pretendard':
    f = {'500': 'Medium', '800': 'ExtraBold'}[wt]; cands = glob.glob(os.path.join(deps, 'pretendard', 'dist', '**', f'Pretendard-{f}.*'), recursive=True); src = next((c for c in cands if c.endswith(('.otf', '.ttf'))), None) or next(c for c in cands if c.endswith('.woff2') and 'subset' not in c)
    font = ttLib.TTFont(src); font.flavor = None
else:
    # Black Han Sans 는 조각난 woff2 를 합친다
    need = set(map(ord, text)); parts = []
    for p in sorted(glob.glob(os.path.join(deps, '@fontsource', 'black-han-sans', 'files', '*-400-normal.woff2'))):
        t = ttLib.TTFont(p); cm = set(t.getBestCmap()); hit = cm & need
        if not hit: continue
        need -= hit; s = subset.Subsetter(subset.Options(layout_features=[], hinting=False, notdef_outline=True)); s.populate(unicodes=hit); s.subset(t); t.flavor = None; tmp = out + f'.{len(parts)}.ttf'; t.save(tmp); parts.append(tmp)
    font = Merger().merge(parts) if len(parts) > 1 else ttLib.TTFont(parts[0])
    for p in parts: os.remove(p)
s = subset.Subsetter(opt); s.populate(text=text); s.subset(font); font.flavor = 'woff2'; font.save(out); print(os.path.getsize(out))
