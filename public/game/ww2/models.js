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
  surface(o.wing, 'wing', 0.10);
  surface(o.stab, 'tail', 0);
  // 수직 꼬리
  add(o.fin.map(([y, z]) => [0, y, z]), o.top, 'tail');
  // 캐노피
  for (const c of o.canopy) add(c, [96, 140, 168], 'canopy');
  // 프로펠러 스피너와 회전면
  const zs = o.fuselage[0][0];
  const circle = (r, z, n) => Array.from({ length: n }, (_, k) => [Math.cos(k / n * Math.PI * 2) * r, Math.sin(k / n * Math.PI * 2) * r, z]);
  const sp = circle(0.3, zs, 8);
  for (let k = 0; k < 8; k++) add([sp[k], sp[(k + 1) % 8], [0, 0, zs + 0.5]], o.spinner, 'nose');
  add(circle(1.55, zs + 0.12, 18), [200, 200, 200], 'prop', 'translucent');
  // 표식
  for (const s of [-1, 1]) {
    const x = o.markX * s, z = o.markZ, y = o.markX * 0.10 + 0.085;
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

const WW2_MODELS = {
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
