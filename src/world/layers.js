// 텍스처 배열 레이어 번호와 1타일 크기(m)
const L = ['snow', 'packed', 'rock', 'ice', 'asphalt', 'concrete', 'planks', 'logs', 'corrugated', 'panel', 'brick', 'woodfloor', 'shingle', 'fabric', 'plaster', 'bark', 'needles', 'grate', 'tile', 'plain', 'cobble', 'rust', 'glow', 'carpet', 'chain', 'slush', 'tread', 'spruce', 'deepice', 'steel', 'plate', 'block', 'sett', 'field', 'burlap', 'canvas', 'marble', 'gravel'];
export const LAYER = {}; L.forEach((n, i) => (LAYER[n] = i)); export const LAYER_NAMES = L;
export const SCALE = { snow: 3, packed: 3, rock: 4, ice: 6, asphalt: 4, concrete: 3, planks: 2, logs: 2, corrugated: 1.6, panel: 2, brick: 1.6, woodfloor: 2, shingle: 2, fabric: 1, plaster: 3, bark: 1, needles: 1, grate: 0.8, tile: 1.6, plain: 1, cobble: 2, rust: 2, glow: 1, carpet: 1.5, chain: 0.5 };
// 충돌 재질 추정
export const PHYS = { snow: 'snow', packed: 'snow', rock: 'rock', ice: 'ice', asphalt: 'concrete', concrete: 'concrete', planks: 'wood', logs: 'wood', corrugated: 'thinmetal', panel: 'thinmetal', brick: 'brick', woodfloor: 'wood', shingle: 'wood', fabric: 'fabric', plaster: 'wood', bark: 'wood', needles: 'foliage', grate: 'metal', tile: 'concrete', plain: 'metal', cobble: 'concrete', rust: 'metal', glow: 'glass', carpet: 'fabric', chain: 'metal' };
// 색을 지정하지 않았을 때의 기본 색조(텍스처는 거의 무채색이다)
export const TINT = { planks: 0xa98258, logs: 0x94704c, woodfloor: 0xa27a50, shingle: 0x5f656f, bark: 0x5f4a39, brick: 0xa8604c, needles: 0x2f4a38, carpet: 0x7a3030, cobble: 0x9aa0a6, rock: 0x959da5, rust: 0xa0623c };
// 다듬은 돌: 벽돌 그림을 크게 늘려 성벽 돌로 쓴다
SCALE.fieldstone = 2.6; PHYS.fieldstone = 'concrete'; TINT.fieldstone = 0x9aa0a6; LAYER.fieldstone = LAYER.cobble; // 막돌 담(마감 맵에서는 field 층)
LAYER.sack = LAYER.fabric; SCALE.sack = 0.55; PHYS.sack = 'sand';
LAYER.ashlar = LAYER.brick; SCALE.ashlar = 4.6; PHYS.ashlar = 'brick';
