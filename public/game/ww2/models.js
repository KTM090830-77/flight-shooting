// [ww2/models.js] 저폴리곤 3D 모델. 면 = { pts: 기체 좌표 m, col: [r,g,b], part, layer }
// 표식: RAF 원형 표식, 루프트바페 철십자만 쓴다.

function ww2BuildModel(o) {
  const faces = [];
  const add = (pts, col, part, layer) => faces.push({ pts, col, part: part || 'body', layer: layer || 'opaque' });
  const shade = (c, k) => [c[0] * k, c[1] * k, c[2] * k];

  // 동체: [z, 반폭, 윗면, 아랫면] 단면을 8각으로 잇는다
  const ring = ([z, w, t, b]) => {
    const m = (t + b) / 2, h = (t - b) / 2;
    return [[0, t, z], [w * 0.75, m + h * 0.7, z], [w, m, z], [w * 0.75, m - h * 0.7, z], [0, b, z], [-w * 0.75, m - h * 0.7, z], [-w, m, z], [-w * 0.75, m + h * 0.7, z]];
  };
  for (let i = 0; i + 1 < o.fuselage.length; i++) {
    const a = ring(o.fuselage[i]), b = ring(o.fuselage[i + 1]);
    const nose = o.noseCol && o.fuselage[i][0] > o.noseFrom;
    for (let k = 0; k < 8; k++) {
      const j = (k + 1) % 8;
      const low = k >= 2 && k <= 5;
      const col = nose ? o.noseCol : low ? o.belly : (i % 2 ? o.top : o.top2);
      add([a[k], a[j], b[j], b[k]], shade(col, k === 0 || k === 7 ? 1.06 : low ? 0.92 : 0.96), 'fuselage');
    }
  }
  // 날개·수평꼬리: 앞전/뒷전 좌표 목록. 윗면과 아랫면을 따로 칠한다
  const surface = (stations, part, dihedral) => {
    for (const s of [-1, 1]) {
      for (let i = 0; i + 1 < stations.length; i++) {
        const [x0, y0, le0, te0] = stations[i], [x1, y1, le1, te1] = stations[i + 1];
        const h0 = y0 + x0 * dihedral, h1 = y1 + x1 * dihedral;
        const camo = (i + (s > 0 ? 1 : 0)) % 2 ? o.top : o.top2;
        add([[s * x0, h0 + 0.05, le0], [s * x1, h1 + 0.03, le1], [s * x1, h1 + 0.03, te1], [s * x0, h0 + 0.05, te0]], camo, part);
        add([[s * x0, h0 - 0.08, le0], [s * x1, h1 - 0.02, le1], [s * x1, h1 - 0.02, te1], [s * x0, h0 - 0.08, te0]], o.belly, part);
      }
    }
  };
  const dih = o.dihedral == null ? 0.10 : o.dihedral;
  surface(o.wing, 'wing', dih);
  surface(o.stab, 'tail', 0);
  // 수직 꼬리
  for (const fx of o.finX || [0]) add(o.fin.map(([y, z]) => [fx, y, z]), o.top, 'tail');
  // 캐노피
  for (const c of o.canopy) add(c, [96, 140, 168], 'canopy');
  // 프로펠러 스피너와 회전면
  const zs = o.fuselage[0][0];
  const circle = (r, z, n) => Array.from({ length: n }, (_, k) => [Math.cos(k / n * Math.PI * 2) * r, Math.sin(k / n * Math.PI * 2) * r, z]);
  // 프로펠러 위치 [x, y, z]. 쌍발은 날개의 엔진실 앞에 둔다
  for (const [px, py, pz] of o.props || [[0, 0, zs]]) {
    const at = (p) => [p[0] + px, p[1] + py, p[2]];
    const sp = circle(0.3, pz, 8).map(at);
    for (let k = 0; k < 8; k++) add([sp[k], sp[(k + 1) % 8], [px, py, pz + 0.5]], o.spinner, 'nose');
    add(circle(1.55, pz + 0.12, 18).map(at), [200, 200, 200], 'prop', 'translucent');
  }
  // 엔진실: [x, y, 뒤 z, 앞 z, 반지름]
  for (const [nx, ny, z0, z1, r] of o.nacelles || []) {
    const a = circle(r * 0.5, z0, 8), b = circle(r, (z0 + z1) / 2 + 0.6, 8), c = circle(r * 0.8, z1, 8);
    for (let k = 0; k < 8; k++) {
      const j = (k + 1) % 8, col = shade(k >= 4 ? o.belly : o.top, k >= 4 ? 0.92 : 1);
      for (const [p, q] of [[a, b], [b, c]]) add([p[k], p[j], q[j], q[k]].map((v) => [v[0] + nx, v[1] + ny, v[2]]), col, 'engine');
    }
  }
  // 표식
  for (const s of [-1, 1]) {
    const x = o.markX * s, z = o.markZ, y = o.markY == null ? o.markX * 0.10 + 0.085 : o.markY;
    const disc = (r, col, lift) => add(circle(r, 0, 14).map((p) => [x + p[0], y + lift, z + p[1]]), col, 'wing', 'accent');
    if (o.roundel) {
      disc(0.62, [30, 52, 128], 0.012); disc(0.42, [232, 232, 232], 0.018); disc(0.22, [178, 40, 44], 0.024);
    } else {
      const bar = (hw, hl, col, lift) => {
        add([[x - hw, y + lift, z - hl], [x + hw, y + lift, z - hl], [x + hw, y + lift, z + hl], [x - hw, y + lift, z + hl]], col, 'wing', 'accent');
        add([[x - hl, y + lift, z - hw], [x + hl, y + lift, z - hw], [x + hl, y + lift, z + hw], [x - hl, y + lift, z + hw]], col, 'wing', 'accent');
      };
      bar(0.21, 0.58, [235, 235, 235], 0.012); bar(0.11, 0.56, [20, 20, 20], 0.022);
    }
  }
  return faces;
}

// Spitfire: 타원익
function ww2SpitWing() {
  const hs = 5.6, out = [];
  for (const x of [0.45, 1.4, 2.4, 3.3, 4.1, 4.8, 5.3, 5.58]) {
    const chord = 2.5 * Math.sqrt(Math.max(0.02, 1 - (x / hs) ** 2));
    const le = 0.45 + chord * 0.34;
    out.push([x, -0.22, le, le - chord]);
  }
  return out;
}

// 상선: 선체, 선교, 굴뚝, 돛대. z 가 선수 방향
function ww2ShipModel() {
  const faces = [];
  const add = (pts, col) => faces.push({ pts, col, part: 'body', layer: 'opaque' });
  const box = (x0, x1, y0, y1, z0, z1, col) => {
    const k = (m) => col.map((c) => c * m);
    add([[x0, y1, z0], [x1, y1, z0], [x1, y1, z1], [x0, y1, z1]], k(1.15));
    for (const x of [x0, x1]) add([[x, y0, z0], [x, y1, z0], [x, y1, z1], [x, y0, z1]], k(0.95));
    for (const z of [z0, z1]) add([[x0, y0, z], [x1, y0, z], [x1, y1, z], [x0, y1, z]], k(0.8));
  };
  const deck = [[0, 46], [7, 30], [7, -36], [4, -44], [-4, -44], [-7, -36], [-7, 30]];
  add(deck.map(([x, z]) => [x, 6, z]), [122, 88, 66]);
  for (let i = 0; i < deck.length; i++) {
    const [x0, z0] = deck[i], [x1, z1] = deck[(i + 1) % deck.length];
    add([[x0, 6, z0], [x1, 6, z1], [x1 * 0.9, 0, z1], [x0 * 0.9, 0, z0]], [44, 48, 54]);
  }
  box(-5, 5, 6, 11, -22, -6, [200, 198, 190]);
  box(-4, 4, 11, 13.5, -15, -9, [200, 198, 190]);
  box(-2, 2, 11, 19, -21, -17, [56, 56, 60]);
  box(-0.4, 0.4, 6, 24, 16, 17, [100, 80, 60]);
  box(-0.4, 0.4, 6, 20, -34, -33, [100, 80, 60]);
  box(-4, 4, 6, 7.5, 2, 24, [96, 70, 50]);
  return faces;
}
const WW2_MODELS = {
  ship: ww2ShipModel(),
  // Do 17 Z: 어깨 날개 쌍발, 둥근 유리 기수, 꼬리날개 양끝의 쌍수직미익
  do17z: ww2BuildModel({
    fuselage: [[7.8, 0.3, 0.45, -0.3], [6.6, 0.75, 1.0, -0.65], [4.4, 0.75, 1.15, -0.75], [1.5, 0.65, 0.95, -0.55], [-2.0, 0.45, 0.75, -0.35], [-5.5, 0.25, 0.55, -0.1], [-8.2, 0.08, 0.4, 0.15]],
    wing: [[0.6, 0.7, 2.6, -1.4], [3.0, 0.7, 2.5, -1.0], [6.0, 0.7, 1.7, -0.5], [8.4, 0.7, 1.0, -0.1], [9.0, 0.7, 0.5, 0.1]],
    dihedral: 0.035,
    stab: [[0.1, 0.45, -6.3, -8.1], [2.2, 0.45, -6.5, -8.2], [3.1, 0.45, -6.9, -8.1]],
    fin: [[-0.35, -7.0], [1.55, -7.2], [1.8, -7.8], [1.4, -8.4], [-0.25, -8.3], [-0.5, -7.6]],
    finX: [-3.1, 3.1],
    nacelles: [[-2.9, 0.55, -0.6, 4.1, 0.72], [2.9, 0.55, -0.6, 4.1, 0.72]],
    props: [[-2.9, 0.55, 4.15], [2.9, 0.55, 4.15]],
    canopy: [
      [[-0.6, 1.02, 6.8], [0.6, 1.02, 6.8], [0.55, 1.5, 5.9], [-0.55, 1.5, 5.9]],
      [[-0.55, 1.5, 5.9], [0.55, 1.5, 5.9], [0.55, 1.45, 4.6], [-0.55, 1.45, 4.6]],
      [[0.6, 1.02, 6.8], [0.55, 1.5, 5.9], [0.55, 1.45, 4.6], [0.65, 1.1, 4.0]],
      [[-0.6, 1.02, 6.8], [-0.55, 1.5, 5.9], [-0.55, 1.45, 4.6], [-0.65, 1.1, 4.0]],
      [[-0.3, 0.45, 7.85], [0.3, 0.45, 7.85], [0.6, 1.0, 6.7], [-0.6, 1.0, 6.7]],
    ],
    top: [70, 86, 70], top2: [92, 102, 82], belly: [140, 180, 204], spinner: [70, 86, 70],
    roundel: false, markX: 5.6, markZ: 0.4, markY: 0.99,
  }),
  spit1: ww2BuildModel({
    fuselage: [[3.55, 0.3, 0.3, -0.34], [2.7, 0.44, 0.46, -0.52], [1.0, 0.47, 0.55, -0.6], [-0.6, 0.46, 0.52, -0.56], [-2.4, 0.32, 0.42, -0.34], [-4.2, 0.17, 0.34, -0.1], [-5.4, 0.05, 0.3, 0.1]],
    wing: ww2SpitWing(),
    stab: [[0.1, 0.18, -4.0, -5.15], [0.9, 0.18, -4.12, -5.2], [1.6, 0.18, -4.5, -5.05]],
    fin: [[0.3, -3.9], [1.25, -4.6], [1.55, -5.05], [1.4, -5.45], [0.2, -5.55], [0.1, -5.0]],
    canopy: [
      [[-0.3, 0.55, 0.65], [0.3, 0.55, 0.65], [0.24, 0.98, 0.1], [-0.24, 0.98, 0.1]],
      [[-0.24, 0.98, 0.1], [0.24, 0.98, 0.1], [0.22, 0.93, -0.55], [-0.22, 0.93, -0.55]],
      [[0.3, 0.55, 0.65], [0.24, 0.98, 0.1], [0.22, 0.93, -0.55], [0.3, 0.5, -0.9]],
      [[-0.3, 0.55, 0.65], [-0.24, 0.98, 0.1], [-0.22, 0.93, -0.55], [-0.3, 0.5, -0.9]],
    ],
    top: [84, 94, 56], top2: [116, 92, 62], belly: [176, 196, 188], spinner: [60, 66, 44],
    roundel: true, markX: 3.5, markZ: -0.15,
  }),
  bf109e: ww2BuildModel({
    fuselage: [[3.4, 0.3, 0.32, -0.32], [2.6, 0.4, 0.46, -0.55], [1.0, 0.42, 0.52, -0.56], [-0.6, 0.38, 0.55, -0.48], [-2.4, 0.26, 0.45, -0.28], [-4.0, 0.14, 0.36, -0.06], [-5.0, 0.05, 0.32, 0.1]],
    noseCol: [222, 184, 40], noseFrom: 2.5,
    wing: [[0.4, -0.3, 1.2, -0.95], [2.2, -0.3, 1.0, -0.82], [4.2, -0.3, 0.72, -0.62], [4.75, -0.3, 0.6, -0.5], [4.93, -0.3, 0.38, -0.3]],
    stab: [[0.1, 0.55, -3.9, -4.85], [1.3, 0.55, -4.05, -4.8], [1.55, 0.55, -4.25, -4.7]],
    fin: [[0.3, -3.8], [1.35, -4.45], [1.45, -4.95], [1.2, -5.15], [0.2, -5.15], [0.1, -4.7]],
    canopy: [
      [[-0.28, 0.54, 0.45], [0.28, 0.54, 0.45], [0.24, 0.94, 0.15], [-0.24, 0.94, 0.15]],
      [[-0.24, 0.94, 0.15], [0.24, 0.94, 0.15], [0.22, 0.92, -0.75], [-0.22, 0.92, -0.75]],
      [[0.28, 0.54, 0.45], [0.24, 0.94, 0.15], [0.22, 0.92, -0.75], [0.26, 0.55, -1.05]],
      [[-0.28, 0.54, 0.45], [-0.24, 0.94, 0.15], [-0.22, 0.92, -0.75], [-0.26, 0.55, -1.05]],
    ],
    top: [86, 100, 90], top2: [104, 114, 104], belly: [150, 186, 206], spinner: [222, 184, 40],
    roundel: false, markX: 3.0, markZ: 0.0,
  }),
};
