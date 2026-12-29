import * as THREE from 'three';

// Cross sections run from hem to shoulder. Rows contain height, width and depth
// radii, optional fore/aft and lateral shifts, and local occlusion.
export function shell(parts, mat, rows, options = {}) {
  const { sides: count = 12, shape = 1, crease = 0, phase = 0, transform } = options;
  const sides = parts.distant ? (count >= 16 ? 12 : 6) : count;
  if (parts.distant && rows.length > 5 && !transform) rows = rows.filter((_, i) => i % 2 === 0 || i === rows.length - 1);
  const b = parts.get(parts.cur);
  const color = new THREE.Color(mat[0]);
  const base = b.p.length / 3;
  const rounded = x => Math.sign(x) * Math.abs(x) ** shape;
  const rings = rows.map(([y, rx, rz, z = 0, x = 0], j) => {
    const weight = Math.sin(Math.PI * j / (rows.length - 1));
    return Array.from({length: sides}, (_, i) => {
      const a = i * Math.PI * 2 / sides;
      const wave = Math.sin(a * 3 + y * 29 + phase) + 0.45 * Math.cos(a * 5 - y * 33);
      const bend = crease * weight;
      const p = new THREE.Vector3(
        x + rounded(Math.sin(a)) * (rx + wave * bend * 0.42),
        y + bend * (Math.sin(2 * a + y * 15 + phase) + 0.7 * Math.cos(a - y * 12)),
        z + rounded(Math.cos(a)) * (rz + wave * bend * 0.55)
      );
      if (transform) transform(p, a, j);
      return p;
    });
  });
  const across = new THREE.Vector3(), along = new THREE.Vector3();
  for (let j = 0; j < rows.length; j++) {
    const ring = rings[j], shade = rows[j][5] ?? 1;
    for (let i = 0; i < sides; i++) {
      const k = (i + 1) % sides;
      across.subVectors(ring[k], ring[(i + sides - 1) % sides]);
      along.subVectors(rings[Math.min(j + 1, rows.length - 1)][i], rings[Math.max(j - 1, 0)][i]);
      across.cross(along).normalize();
      b.p.push(...ring[i].toArray());
      b.n.push(across.x, across.y, across.z);
      b.c.push(color.r * shade, color.g * shade, color.b * shade);
      b.a.push(mat[1], mat[2], mat[3], mat[4]);
      const v = base + sides * j;
      if (j) b.i.push(v + i - sides, v + k - sides, v + k, v + i - sides, v + k, v + i);
      if (i > 0 && i < sides - 1) {
        if (!j) b.i.push(v, v + k, v + i);
        if (j === rows.length - 1) b.i.push(v, v + i, v + k);
      }
    }
  }
}

export function pad(parts, mat, x, y, z, rx, ry, rz, sides = 10, angle = 0) {
  const rows = [-1.55, -0.87, 0, 0.87, 1.55].map(a =>
    [Math.sin(a) * ry, Math.cos(a) * rx, Math.cos(a) * rz]);
  const c = Math.cos(angle), s = Math.sin(angle);
  shell(parts, mat, rows, { sides, transform(p) {
    p.set(x + p.x, y + p.y * c - p.z * s, z + p.y * s + p.z * c);
  } });
}

export function band(g, mat, y, width, rx, rz, options = {}) {
  const h = width / 2, lip = Math.min(0.0025, width * 0.16);
  shell(g, mat, [
    [y - h, rx - lip, rz - lip, 0, 0, 0.57],
    [y - h + lip, rx, rz],
    [y + h - lip, rx, rz],
    [y + h, rx - lip, rz - lip, 0, 0, 0.74]
  ], options);
}

export function winterArms(g, sl, trim, fur, glove, rubber, team) {
  g.to('up');
  shell(g, sl, [[-.335,.033,.038],[-.3,.054,.057],[-.23,.059,.063],[-.18,.054,.059],
    [-.12,.062,.067],[-.03,.065,.071],[.02,.043,.048]], {sides:16,crease:.005});
  band(g,team,-.17,.047,.063,.068,{sides:16});
  g.to('lo');
  // The elbow and wrist planes match the existing two-bone IK rig.
  const rows = [
    [-.216,.034,.035,0,0,.5],[-.19,.042,.043],[-.178,.042,.043,0,0,.66],
    [-.173,.045,.046],[-.166,.044,.045],[-.161,.041,.043,0,0,.7],
    [-.154,.045,.047],[-.141,.046,.047],[-.129,.043,.044],[-.125,.043,.044,0,0,.72],
    [-.121,.046,.048],[-.113,.049,.05],[-.098,.047,.048],[-.084,.046,.047],
    [-.079,.047,.048,0,0,.76],[-.074,.05,.052],[-.06,.049,.05],
    [-.04,.053,.055],[-.033,.051,.053,0,0,.83],[-.024,.054,.056],
    [-.012,.057,.056],[.008,.053,.051],[.026,.037,.037]
  ];
  shell(g, sl, rows, {sides:32, crease:.0064, phase:1.3});
  band(g,fur,-.191,.022,.044,.046,{sides:28,crease:.0015});
  band(g,trim,-.177,.021,.0466,.048,{sides:28});
  band(g,rubber,-.176,.013,.047,.0486,{sides:28});
  shell(g,glove,[[-.272,.026,.024],[-.241,.033,.033],[-.224,.037,.036],
    [-.217,.036,.038],[-.206,.04,.04],[-.197,.039,.039]],{sides:20,crease:.0018});
  band(g,rubber,-.217,.014,.039,.04,{sides:24});
  for(const side of [-1,1]){
    g.box(rubber,side*.044,-.179,0,.009,.018,.03,{b:.002});
    g.box(trim,side*.049,-.179,0,.002,.01,.019,{b:.0008});
  }
  // Low-profile wrist tab, folded back through a gunmetal keeper.
  g.box(rubber,0,-.175,.048,.041,.019,.005,{b:.0018});
  g.box(trim,.003,-.175,.051,.027,.014,.002,{b:.0008});
  for(const x of [-.012,.018])g.box(glove,x,-.175,.052,.002,.019,.003,{b:.0007});
  for(let i=0;i<6;i++)g.box(rubber,-.007+i*.0037,-.175,.052,.0012,.01,.001,{b:0});
  // Curved, insulated gloves. Padded knuckles sit above the inner leather.
  g.to('hl');
  pad(g,glove,-.006,-.017,.002,.039,.02,.054,18);
  pad(g,rubber,-.017,-.02,.001,.026,.019,.047,16);
  for (let i=0;i<4;i++){
    const z=-.033+i*.0215, bend=i===3?.006:0;
    pad(g,glove,.03,-.003-bend,z,.012,.026,.011,12,-.08);
    pad(g,rubber,.031,.015-bend,z,.011,.015,.01,12);
    pad(g,glove,.026,.025-bend,z,.011,.009,.01,12);
  }
  pad(g,glove,-.032,.001,.016,.014,.034,.016,16,-.5);
  pad(g,rubber,-.033,.024,-.003,.012,.013,.024,16,.24);
  pad(g,glove,-.032,.024,-.017,.011,.011,.014,14);
  g.to('hr');
  pad(g,glove,.005,0,.022,.036,.054,.031,16);
  pad(g,rubber,.015,.001,.04,.026,.039,.017,12);
  for(let i=0;i<3;i++){
    const y=-.004-i*.021;
    pad(g,glove,.023,y,-.008,.012,.012,.036,12);
    pad(g,rubber,.004,y,-.036,.029,.011,.011);
  }
  pad(g,glove,.022,.028,-.021,.011,.01,.043,12);
  pad(g,rubber,.01,.028,-.056,.018,.009,.009,12);
  pad(g,glove,-.026,.021,-.002,.014,.014,.036,12,.14);
  g.to('fist');
  pad(g,glove,0,0,0,.045,.046,.047,16);
  for(let i=0;i<4;i++) pad(g,rubber,0,.03-i*.02,-.034,.038,.012,.016,12);
  pad(g,glove,-.033,.026,-.019,.015,.018,.034,12);
}
