// [render/aircraft_gl.js] 오프스크린 WebGL 24비트 하드웨어 깊이 버퍼(Z-Buffer) 기체 3D 렌더러
// - 인게임 비행 · 격납고/무장/도감 프리뷰 · 멀티플레이 MVP 컷신의 모든 3D 기체 렌더링을 픽셀 단위 Z-Buffer로 처리한다.
// - 기체별 적응형 깊이 범위([zNear, zFar]) + Scissor 바운딩박스 고속 합성 + 로우폴리 패널선 은선 제거 + MSAA 지원.
// - WebGL 불가 환경(헤드리스 VM 등)에서는 자동으로 Canvas 2D 폴백으로 전환된다.

(function (global) {
  'use strict';

  const VERT_SRC = [
    'attribute vec3 a_pos;',
    'attribute vec4 a_col;',
    'uniform vec2 u_scale;',
    'uniform vec2 u_depthAB;',
    'varying vec4 v_col;',
    'void main() {',
    '  float z = a_pos.z;',
    '  gl_Position = vec4(a_pos.x * u_scale.x, a_pos.y * u_scale.y, u_depthAB.x * z + u_depthAB.y, z);',
    '  v_col = a_col;',
    '}',
  ].join('\n');

  const FRAG_SRC = [
    'precision mediump float;',
    'varying vec4 v_col;',
    'void main() {',
    '  gl_FragColor = vec4(v_col.rgb * v_col.a, v_col.a);',
    '}',
  ].join('\n');

  // 정점당 7 floats: [cx, cy, cz, r, g, b, a]
  const STRIDE_FLOATS = 7;
  const STRIDE_BYTES = STRIDE_FLOATS * 4;

  function DynamicVertexStream(initFloats) {
    this.data = new Float32Array(initFloats || 16384);
    this.len = 0;
  }
  DynamicVertexStream.prototype.reset = function () {
    this.len = 0;
  };
  DynamicVertexStream.prototype.ensure = function (extraFloats) {
    const need = this.len + extraFloats;
    if (need <= this.data.length) return;
    let cap = this.data.length;
    while (cap < need) cap *= 2;
    const next = new Float32Array(cap);
    next.set(this.data.subarray(0, this.len));
    this.data = next;
  };
  DynamicVertexStream.prototype.pushVert = function (x, y, z, r, g, b, a) {
    this.ensure(STRIDE_FLOATS);
    const d = this.data;
    let o = this.len;
    d[o++] = x; d[o++] = y; d[o++] = z;
    d[o++] = r; d[o++] = g; d[o++] = b; d[o++] = a;
    this.len = o;
  };

  let _canvas = null;
  let _gl = null;
  let _prog = null;
  let _vbo = null;
  let _locPos = -1;
  let _locCol = -1;
  let _locScale = null;
  let _locDepthAB = null;
  let _failed = false;
  let _contextLost = false;
  let _glW = 0;
  let _glH = 0;

  // 재사용 버퍼 (Zero-GC)
  const _opaqueTris = new DynamicVertexStream(32768);
  const _accentTris = new DynamicVertexStream(8192);
  const _panelLines = new DynamicVertexStream(32768);
  const _transTris = new DynamicVertexStream(8192);
  const _transList = [];

  function _compileShader(gl, type, src) {
    const sh = gl.createShader(type);
    if (!sh) return null;
    gl.shaderSource(sh, src);
    gl.compileShader(sh);
    if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) {
      gl.deleteShader(sh);
      return null;
    }
    return sh;
  }

  function _initGL() {
    if (_failed || _contextLost) return false;
    if (_gl && _prog && _vbo) return true;
    if (typeof document === 'undefined' || typeof document.createElement !== 'function') {
      _failed = true;
      return false;
    }
    try {
      if (!_canvas) {
        _canvas = document.createElement('canvas');
        _canvas.width = 2;
        _canvas.height = 2;
        if (typeof _canvas.addEventListener === 'function') {
          _canvas.addEventListener('webglcontextlost', (e) => {
            if (e && typeof e.preventDefault === 'function') e.preventDefault();
            _contextLost = true;
            _prog = null;
            _vbo = null;
          }, false);
          _canvas.addEventListener('webglcontextrestored', () => {
            _contextLost = false;
            _gl = null;
            _prog = null;
            _vbo = null;
          }, false);
        }
      }
      const opts = {
        alpha: true,
        antialias: true,
        depth: true,
        stencil: false,
        premultipliedAlpha: true,
        preserveDrawingBuffer: true,
        powerPreference: 'high-performance',
      };
      const gl = _canvas.getContext('webgl', opts) || _canvas.getContext('experimental-webgl', opts);
      if (!gl || typeof gl.createShader !== 'function') {
        _failed = true;
        return false;
      }
      const vs = _compileShader(gl, gl.VERTEX_SHADER, VERT_SRC);
      const fs = _compileShader(gl, gl.FRAGMENT_SHADER, FRAG_SRC);
      if (!vs || !fs) {
        _failed = true;
        return false;
      }
      const prog = gl.createProgram();
      gl.attachShader(prog, vs);
      gl.attachShader(prog, fs);
      gl.linkProgram(prog);
      gl.deleteShader(vs);
      gl.deleteShader(fs);
      if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) {
        gl.deleteProgram(prog);
        _failed = true;
        return false;
      }
      const vbo = gl.createBuffer();
      if (!vbo) {
        _failed = true;
        return false;
      }
      _gl = gl;
      _prog = prog;
      _vbo = vbo;
      _locPos = gl.getAttribLocation(prog, 'a_pos');
      _locCol = gl.getAttribLocation(prog, 'a_col');
      _locScale = gl.getUniformLocation(prog, 'u_scale');
      _locDepthAB = gl.getUniformLocation(prog, 'u_depthAB');
      return true;
    } catch (_) {
      _failed = true;
      return false;
    }
  }

  function _ensureSize(vw, vh, dpr) {
    const tw = Math.max(2, Math.round(vw * dpr));
    const th = Math.max(2, Math.round(vh * dpr));
    if (_glW !== tw || _glH !== th) {
      _canvas.width = tw;
      _canvas.height = th;
      _glW = tw;
      _glH = th;
    }
  }

  // CSS 색상 문자열('rgba(r,g,b,a)' / 'rgb(r,g,b)')을 [0..1] RGBA 배열로 변환 (폴백 호환용)
  const _colCache = Object.create(null);
  function parseColorRgba(str) {
    if (!str) return null;
    if (Array.isArray(str)) return str;
    const cached = _colCache[str];
    if (cached) return cached;
    const m = /rgba?\(\s*([\d.]+)\s*,\s*([\d.]+)\s*,\s*([\d.]+)(?:\s*,\s*([\d.]+))?\s*\)/i.exec(str);
    if (!m) return null;
    const out = [
      Math.max(0, Math.min(1, Number(m[1]) / 255)),
      Math.max(0, Math.min(1, Number(m[2]) / 255)),
      Math.max(0, Math.min(1, Number(m[3]) / 255)),
      m[4] != null ? Math.max(0, Math.min(1, Number(m[4]))) : 1.0,
    ];
    if (Object.keys(_colCache).length < 1024) _colCache[str] = out;
    return out;
  }

  // 기존 Canvas 2D toScr(c) 투영식과 100% 수학적으로 일치하는 WebGL 클립/NDC/화면 투영 검증 헬퍼
  function computeDepthAB(zNear, zFar) {
    const n = Math.max(0.15, zNear);
    const f = Math.max(n + 1.0, zFar);
    const inv = 1.0 / (f - n);
    return [(f + n) * inv, (-2.0 * f * n) * inv];
  }

  function projectCamPoint(c, vw, vh, focal, zNear, zFar) {
    const z = c[2];
    if (!(z > 0)) return null;
    const sxScale = (2.0 * focal) / vw;
    const syScale = (2.0 * focal) / vh;
    const ab = computeDepthAB(zNear != null ? zNear : 0.5, zFar != null ? zFar : 1000.0);
    const ndcX = (c[0] * sxScale) / z;
    const ndcY = (c[1] * syScale) / z;
    const ndcZ = (ab[0] * z + ab[1]) / z;
    return {
      ndcX,
      ndcY,
      ndcZ,
      scrX: (ndcX + 1.0) * 0.5 * vw,
      scrY: (1.0 - ndcY) * 0.5 * vh,
    };
  }

  function _drawStream(gl, stream, mode) {
    const count = (stream.len / STRIDE_FLOATS) | 0;
    if (count <= 0) return;
    gl.bufferData(gl.ARRAY_BUFFER, stream.data.subarray(0, stream.len), gl.DYNAMIC_DRAW);
    gl.drawArrays(mode, 0, count);
  }

  function _pushCamPolyTris(stream, camPts, col) {
    const n = camPts.length;
    if (n < 3 || !col) return;
    const r = col[0], g = col[1], b = col[2], a = col[3];
    const p0 = camPts[0];
    for (let i = 1; i < n - 1; i++) {
      const p1 = camPts[i];
      const p2 = camPts[i + 1];
      stream.pushVert(p0[0], p0[1], p0[2], r, g, b, a);
      stream.pushVert(p1[0], p1[1], p1[2], r, g, b, a);
      stream.pushVert(p2[0], p2[1], p2[2], r, g, b, a);
    }
  }

  function _pushCamPolyEdges(stream, camPts, col, alphaBoost) {
    const n = camPts.length;
    if (n < 2 || !col) return;
    const r = col[0], g = col[1], b = col[2];
    const a = Math.min(0.95, col[3] * (alphaBoost || 1.0));
    if (a <= 0.005) return;
    for (let i = 0; i < n; i++) {
      const p0 = camPts[i];
      const p1 = camPts[(i + 1) % n];
      stream.pushVert(p0[0], p0[1], p0[2], r, g, b, a);
      stream.pushVert(p1[0], p1[1], p1[2], r, g, b, a);
    }
  }

  function renderQueue(ctx, queue, cam, vw, vh, focal) {
    if (!ctx || !queue || !queue.length || !cam || !(vw > 1) || !(vh > 1) || !(focal > 1)) return false;
    if (!_initGL()) return false;

    const gl = _gl;
    let dpr = Math.min(2, (typeof window !== 'undefined' && window.devicePixelRatio) || 1);
    if (typeof ctx.getTransform === 'function') {
      try {
        const tf = ctx.getTransform();
        const sc = Math.hypot(tf.a, tf.b);
        if (sc > 0.25 && Number.isFinite(sc)) dpr = Math.min(2, Math.max(1, sc));
      } catch (_) { /* ignore */ }
    }
    _ensureSize(vw, vh, dpr);

    const cpx = cam.pos[0], cpy = cam.pos[1], cpz = cam.pos[2];
    const rx = cam.r[0], ry = cam.r[1], rz = cam.r[2];
    const ux = cam.u[0], uy = cam.u[1], uz = cam.u[2];
    const fx = cam.f[0], fy = cam.f[1], fz = cam.f[2];
    const halfW = vw * 0.5;
    const halfH = vh * 0.5;

    _opaqueTris.reset();
    _accentTris.reset();
    _panelLines.reset();
    _transTris.reset();
    _transList.length = 0;

    let minZ = Infinity;
    let maxZ = -Infinity;
    let minSx = Infinity;
    let minSy = Infinity;
    let maxSx = -Infinity;
    let maxSy = -Infinity;
    let anyFront = false;
    const edgeAlphaBoost = dpr >= 1.5 ? 1.15 : 1.0;

    for (let qi = 0; qi < queue.length; qi++) {
      const q = queue[qi];
      const w = q.w;
      const n = w ? w.length : 0;
      if (n < 3) continue;

      const camPts = new Array(n);
      let polyMaxZ = -Infinity;
      let polyMinZ = Infinity;
      let zSum = 0;
      for (let i = 0; i < n; i++) {
        const pt = w[i];
        const dx = pt[0] - cpx;
        const dy = pt[1] - cpy;
        const dz = pt[2] - cpz;
        const cx = dx * rx + dy * ry + dz * rz;
        const cy = dx * ux + dy * uy + dz * uz;
        const cz = dx * fx + dy * fy + dz * fz;
        camPts[i] = [cx, cy, cz];
        if (cz < polyMinZ) polyMinZ = cz;
        if (cz > polyMaxZ) polyMaxZ = cz;
        zSum += cz;
      }
      if (polyMaxZ <= 0.35) continue;
      anyFront = true;
      if (polyMinZ < minZ) minZ = polyMinZ;
      if (polyMaxZ > maxZ) maxZ = polyMaxZ;

      // 근평면 클리핑 반영 화면 바운딩 박스 누적 (카메라 뒤 정점 발산 방지)
      const clipZ = 0.5;
      for (let i = 0; i < n; i++) {
        const a = camPts[i];
        const b = camPts[(i + 1) % n];
        const ina = a[2] >= clipZ;
        const inb = b[2] >= clipZ;
        if (ina) {
          const sx = halfW + (a[0] / a[2]) * focal;
          const sy = halfH - (a[1] / a[2]) * focal;
          if (sx < minSx) minSx = sx;
          if (sx > maxSx) maxSx = sx;
          if (sy < minSy) minSy = sy;
          if (sy > maxSy) maxSy = sy;
        }
        if (ina !== inb) {
          const t = (clipZ - a[2]) / (b[2] - a[2]);
          const ix = a[0] + (b[0] - a[0]) * t;
          const iy = a[1] + (b[1] - a[1]) * t;
          const sx = halfW + (ix / clipZ) * focal;
          const sy = halfH - (iy / clipZ) * focal;
          if (sx < minSx) minSx = sx;
          if (sx > maxSx) maxSx = sx;
          if (sy < minSy) minSy = sy;
          if (sy > maxSy) maxSy = sy;
        }
      }

      const rgba = q.rgba || parseColorRgba(q.fill);
      const sRgba = q.strokeRgba || parseColorRgba(q.stroke);
      const isTrans = q.layer === 'translucent' || (rgba && rgba[3] < 0.99);

      if (isTrans) {
        _transList.push({ z: zSum / n, camPts, rgba, sRgba });
      } else if (q.layer === 'accent') {
        if (rgba) _pushCamPolyTris(_accentTris, camPts, rgba);
        if (sRgba) _pushCamPolyEdges(_panelLines, camPts, sRgba, edgeAlphaBoost);
      } else {
        if (rgba) _pushCamPolyTris(_opaqueTris, camPts, rgba);
        if (sRgba) _pushCamPolyEdges(_panelLines, camPts, sRgba, edgeAlphaBoost);
      }
    }

    if (!anyFront || !Number.isFinite(minSx) || !Number.isFinite(minSy)) return true;

    // 화면 밖 컬링 및 6px 안티앨리어싱 여유 패딩
    const pad = 6;
    const bx0 = Math.max(0, Math.floor(minSx - pad));
    const by0 = Math.max(0, Math.floor(minSy - pad));
    const bx1 = Math.min(vw, Math.ceil(maxSx + pad));
    const by1 = Math.min(vh, Math.ceil(maxSy + pad));
    const bw = bx1 - bx0;
    const bh = by1 - by0;
    if (bw <= 0 || bh <= 0) return true;

    // 반투명 요소(화염·로터 블러 등)는 원거리 -> 근거리 순 정렬
    if (_transList.length > 1) {
      _transList.sort((a, b) => b.z - a.z);
    }
    for (let i = 0; i < _transList.length; i++) {
      const it = _transList[i];
      if (it.rgba) _pushCamPolyTris(_transTris, it.camPts, it.rgba);
      if (it.sRgba) _pushCamPolyEdges(_panelLines, it.camPts, it.sRgba, 1.0);
    }

    // 기체별 적응형 24비트 깊이 범위: 2m 근접 프리뷰 ~ 50km 원거리 모두 서브밀리미터 정밀도 유지
    const span = Math.max(4.0, maxZ - Math.max(0.25, minZ));
    const zNear = Math.max(0.25, minZ - Math.max(1.5, span * 0.25));
    const zFar = Math.max(zNear + 4.0, maxZ + Math.max(2.5, span * 0.35));
    const depthAB = computeDepthAB(zNear, zFar);

    // WebGL 픽셀 단위 Scissor 영역 계산 (WebGL 원점은 좌하단)
    const srcX = Math.max(0, Math.floor(bx0 * dpr));
    const srcY = Math.max(0, Math.floor(by0 * dpr));
    const srcX1 = Math.min(_glW, Math.ceil(bx1 * dpr));
    const srcY1 = Math.min(_glH, Math.ceil(by1 * dpr));
    const srcW = srcX1 - srcX;
    const srcH = srcY1 - srcY;
    if (srcW <= 0 || srcH <= 0) return true;
    const scY = Math.max(0, _glH - srcY1);

    gl.viewport(0, 0, _glW, _glH);
    gl.enable(gl.SCISSOR_TEST);
    gl.scissor(srcX, scY, srcW, srcH);

    gl.clearColor(0, 0, 0, 0);
    gl.clearDepth(1.0);
    gl.depthMask(true);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);

    gl.useProgram(_prog);
    gl.uniform2f(_locScale, (2.0 * focal) / vw, (2.0 * focal) / vh);
    gl.uniform2f(_locDepthAB, depthAB[0], depthAB[1]);

    gl.bindBuffer(gl.ARRAY_BUFFER, _vbo);
    gl.enableVertexAttribArray(_locPos);
    gl.vertexAttribPointer(_locPos, 3, gl.FLOAT, false, STRIDE_BYTES, 0);
    gl.enableVertexAttribArray(_locCol);
    gl.vertexAttribPointer(_locCol, 4, gl.FLOAT, false, STRIDE_BYTES, 12);

    gl.enable(gl.DEPTH_TEST);
    gl.depthFunc(gl.LEQUAL);
    gl.disable(gl.CULL_FACE);

    // Pass 1: 불투명 기체 본체 (미세 후퇴 오프셋으로 데칼·패널선 Z-Fighting 원천 차단)
    if (_opaqueTris.len > 0) {
      gl.disable(gl.BLEND);
      gl.depthMask(true);
      gl.enable(gl.POLYGON_OFFSET_FILL);
      gl.polygonOffset(1.5, 2.0);
      _drawStream(gl, _opaqueTris, gl.TRIANGLES);
    }

    // Pass 2: 윙팁/미익 악센트 스트라이프 & 데칼 (전면 오프셋으로 바탕 면과 절대 깜빡이지 않음)
    if (_accentTris.len > 0) {
      gl.disable(gl.BLEND);
      gl.depthMask(true);
      gl.enable(gl.POLYGON_OFFSET_FILL);
      gl.polygonOffset(-1.0, -1.0);
      _drawStream(gl, _accentTris, gl.TRIANGLES);
    }
    gl.disable(gl.POLYGON_OFFSET_FILL);

    // Pass 3: 로우폴리 패널 외곽선 (깊이 테스트 ON + 깊이 쓰기 OFF -> 뒷면 선 자동 은선 제거)
    if (_panelLines.len > 0) {
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      gl.depthMask(false);
      gl.lineWidth(1.0);
      _drawStream(gl, _panelLines, gl.LINES);
    }

    // Pass 4: 반투명 화염 플룸 · VTOL 배기 · 로터/프로펠러 블러 디스크 (깊이 테스트 ON + 쓰기 OFF)
    if (_transTris.len > 0) {
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      gl.depthMask(false);
      _drawStream(gl, _transTris, gl.TRIANGLES);
    }

    gl.depthMask(true);
    gl.disable(gl.SCISSOR_TEST);

    // 기체가 차지하는 최소 사각형만 메인 2D 캔버스에 고속 합성 (기존 clip/translate 변환 100% 보존)
    ctx.drawImage(_canvas, srcX, srcY, srcW, srcH, srcX / dpr, srcY / dpr, srcW / dpr, srcH / dpr);
    return true;
  }

  global.AircraftGL = {
    isAvailable: function () {
      return _initGL();
    },
    computeDepthAB,
    projectCamPoint,
    parseColorRgba,
    renderQueue,
  };
})(typeof window !== 'undefined' ? window : globalThis);
