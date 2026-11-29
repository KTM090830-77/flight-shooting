import 'dotenv/config';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express from 'express';
import type { Request, Response, NextFunction } from 'express';
import { GoogleGenAI, Type, ThinkingLevel } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 3000);
const MODEL_NAME = 'gemini-4-hydrogen';

const VALID_TRAIT_KEYS = new Set([
  'turnBias',
  'aggression',
  'circlePref',
  'deckHabit',
  'flareEarly',
  'notchSkill',
  'tunnelVision',
]);

const VALID_DIRECTIVES = new Set([
  'PINCER_TRAP',
  'ENERGY_DRAIN',
  'HIGH_LOW_AMBUSH',
  'NOTCH_PUNISH',
  'ALL_OUT_PRESSURE',
]);

const VALID_ROLES = new Set(['BAIT', 'FLANKER', 'COVER', 'BRACKET']);

// Simple per-IP sliding-window rate limiter
function createRateLimiter(maxRequests: number, windowMs: number) {
  const hits = new Map<string, number[]>();
  return (req: Request, res: Response, next: NextFunction) => {
    const ip = req.ip || req.socket.remoteAddress || 'unknown';
    const now = Date.now();
    const list = (hits.get(ip) || []).filter((t) => now - t < windowMs);
    if (list.length >= maxRequests) {
      res.status(429).json({
        error: 'RATE_LIMITED',
        detail: 'AI 요청 빈도 제한을 초과했습니다. 잠시 후 다시 시도하거나 로컬 폴백을 사용합니다.',
      });
      return;
    }
    list.push(now);
    hits.set(ip, list);
    if (hits.size > 500) {
      for (const [k, v] of hits.entries()) {
        if (!v.length || now - v[v.length - 1] > windowMs) hits.delete(k);
      }
    }
    next();
  };
}

function clampNum(v: unknown, lo: number, hi: number, fallback: number): number {
  const n = Number(v);
  if (!Number.isFinite(n)) return fallback;
  return Math.max(lo, Math.min(hi, n));
}

function cleanStr(v: unknown, maxLen: number, fallback = ''): string {
  if (typeof v !== 'string') return fallback;
  return v.replace(/[\r\n\t]+/g, ' ').trim().slice(0, maxLen);
}

function getGenAiClient(): GoogleGenAI | null {
  const apiKey = (process.env.GEMINI_API_KEY || '').trim();
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') return null;
  return new GoogleGenAI({
    apiKey,
    httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
  });
}

async function withTimeout<T>(promise: Promise<T>, ms: number, label: string): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | null = null;
  try {
    return await Promise.race([
      promise,
      new Promise<never>((_, reject) => {
        timer = setTimeout(() => reject(new Error(`TIMEOUT:${label}`)), ms);
      }),
    ]);
  } finally {
    if (timer) clearTimeout(timer);
  }
}

function sanitizeTacticalPayload(body: unknown) {
  if (!body || typeof body !== 'object') return null;
  const b = body as Record<string, unknown>;
  const playerRaw = b.player as Record<string, unknown> | undefined;
  const unitsRaw = Array.isArray(b.units) ? b.units : [];
  if (!playerRaw || !unitsRaw.length) return null;

  const profileRaw = (b.profile && typeof b.profile === 'object' ? b.profile : {}) as Record<string, unknown>;
  const profile = {
    sorties: Math.round(clampNum(profileRaw.sorties, 0, 9999, 0)),
    turnBias: Number(clampNum(profileRaw.turnBias, -1, 1, 0).toFixed(2)),
    aggression: Number(clampNum(profileRaw.aggression, 0, 1, 0.5).toFixed(2)),
    circlePref: Number(clampNum(profileRaw.circlePref, -1, 1, 0).toFixed(2)),
    deckHabit: Number(clampNum(profileRaw.deckHabit, 0, 1, 0.3).toFixed(2)),
    flareEarly: Number(clampNum(profileRaw.flareEarly, 0, 1, 0.4).toFixed(2)),
    notchSkill: Number(clampNum(profileRaw.notchSkill, 0, 1, 0.35).toFixed(2)),
    tunnelVision: Number(clampNum(profileRaw.tunnelVision, 0, 1, 0.35).toFixed(2)),
  };

  const units = unitsRaw.slice(0, 12).map((u) => {
    const ur = (u && typeof u === 'object' ? u : {}) as Record<string, unknown>;
    return {
      id: Math.round(clampNum(ur.id, 0, 1e9, 0)),
      code: cleanStr(ur.code, 20, 'F16'),
      distKm: Number(clampNum(ur.distKm, 0, 200, 10).toFixed(1)),
      altM: Math.round(clampNum(ur.altM, 0, 25000, 3000)),
      spdMs: Math.round(clampNum(ur.spdMs, 0, 1500, 240)),
      hpPct: Math.round(clampNum(ur.hpPct, 0, 100, 100)),
      aim120: Math.round(clampNum(ur.aim120, 0, 30, 0)),
      aim9: Math.round(clampNum(ur.aim9, 0, 30, 0)),
      cm: Math.round(clampNum(ur.cm, 0, 120, 0)),
      offAxisDeg: Math.round(clampNum(ur.offAxisDeg, 0, 180, 45)),
      playerOnTail: Boolean(ur.playerOnTail),
      defending: Boolean(ur.defending),
      curRole: cleanStr(ur.curRole, 16, 'SOLO'),
    };
  });

  return {
    tSec: Number(clampNum(b.tSec, 0, 7200, 0).toFixed(1)),
    mission: cleanStr(b.mission, 40, 'M1'),
    player: {
      ac: cleanStr(playerRaw.ac, 24, 'F-16C'),
      altM: Math.round(clampNum(playerRaw.altM, 0, 25000, 3000)),
      aglM: Math.round(clampNum(playerRaw.aglM, 0, 25000, 2500)),
      spdMs: Math.round(clampNum(playerRaw.spdMs, 0, 1500, 250)),
      hpPct: Math.round(clampNum(playerRaw.hpPct, 0, 100, 100)),
      cm: Math.round(clampNum(playerRaw.cm, 0, 120, 20)),
      activeMissilesIncoming: Math.round(clampNum(playerRaw.activeMissilesIncoming, 0, 30, 0)),
    },
    profile,
    units,
  };
}

function sanitizeDebriefPayload(body: unknown) {
  if (!body || typeof body !== 'object') return null;
  const b = body as Record<string, unknown>;
  const metaRaw = (b.meta && typeof b.meta === 'object' ? b.meta : null) as Record<string, unknown> | null;
  if (!metaRaw) return null;

  const eventsRaw = Array.isArray(b.events) ? b.events : [];
  const timelineRaw = Array.isArray(b.timeline) ? b.timeline : [];
  const profileRaw = (b.profile && typeof b.profile === 'object' ? b.profile : {}) as Record<string, unknown>;

  const meta = {
    missionName: cleanStr(metaRaw.missionName, 60, 'MISSION'),
    aircraft: cleanStr(metaRaw.aircraft, 32, 'F-16C'),
    difficulty: cleanStr(metaRaw.difficulty, 16, 'normal'),
    outcome: cleanStr(metaRaw.outcome, 16, 'END'),
    deathCause: cleanStr(metaRaw.deathCause, 90, ''),
    durationSec: Number(clampNum(metaRaw.durationSec, 1, 7200, 30).toFixed(1)),
    kills: Math.round(clampNum(metaRaw.kills, 0, 200, 0)),
    damageTakenCount: Math.round(clampNum(metaRaw.damageTakenCount, 0, 200, 0)),
    cmUsed: Math.round(clampNum(metaRaw.cmUsed, 0, 300, 0)),
    shotsFired: Math.round(clampNum(metaRaw.shotsFired, 0, 300, 0)),
    hits: Math.round(clampNum(metaRaw.hits, 0, 300, 0)),
  };

  const events = eventsRaw.slice(0, 80).map((ev) => {
    const er = (ev && typeof ev === 'object' ? ev : {}) as Record<string, unknown>;
    return {
      t: Number(clampNum(er.t, 0, 7200, 0).toFixed(1)),
      type: cleanStr(er.type, 24, 'EVENT'),
      detail: cleanStr(er.detail, 120, ''),
      altM: Math.round(clampNum(er.altM, 0, 25000, 0)),
      spdKt: Math.round(clampNum(er.spdKt, 0, 2500, 0)),
      nearDistKm: Number(clampNum(er.nearDistKm, 0, 200, 0).toFixed(1)),
    };
  });

  const timeline = timelineRaw.slice(0, 90).map((pt) => {
    const pr = (pt && typeof pt === 'object' ? pt : {}) as Record<string, unknown>;
    return {
      t: Number(clampNum(pr.t, 0, 7200, 0).toFixed(1)),
      altM: Math.round(clampNum(pr.altM, 0, 25000, 0)),
      aglM: Math.round(clampNum(pr.aglM, 0, 25000, 0)),
      spdKt: Math.round(clampNum(pr.spdKt, 0, 2500, 0)),
      hpPct: Math.round(clampNum(pr.hpPct, 0, 100, 100)),
      cm: Math.round(clampNum(pr.cm, 0, 200, 0)),
      nearEnemyKm: Number(clampNum(pr.nearEnemyKm, 0, 200, 50).toFixed(1)),
      enemyCount: Math.round(clampNum(pr.enemyCount, 0, 40, 0)),
      incomingMsl: Math.round(clampNum(pr.incomingMsl, 0, 20, 0)),
      bankDeg: Math.round(clampNum(pr.bankDeg, -180, 180, 0)),
    };
  });

  const profile = {
    sorties: Math.round(clampNum(profileRaw.sorties, 0, 9999, 0)),
    turnBias: Number(clampNum(profileRaw.turnBias, -1, 1, 0).toFixed(2)),
    aggression: Number(clampNum(profileRaw.aggression, 0, 1, 0.5).toFixed(2)),
    circlePref: Number(clampNum(profileRaw.circlePref, -1, 1, 0).toFixed(2)),
    deckHabit: Number(clampNum(profileRaw.deckHabit, 0, 1, 0.3).toFixed(2)),
    flareEarly: Number(clampNum(profileRaw.flareEarly, 0, 1, 0.4).toFixed(2)),
    notchSkill: Number(clampNum(profileRaw.notchSkill, 0, 1, 0.35).toFixed(2)),
    tunnelVision: Number(clampNum(profileRaw.tunnelVision, 0, 1, 0.35).toFixed(2)),
  };

  return { meta, events, timeline, profile };
}

async function createApp() {
  const app = express();
  app.disable('x-powered-by');
  app.use(express.json({ limit: '512kb' }));

  const cmdRateLimit = createRateLimiter(45, 60_000);
  const debriefRateLimit = createRateLimiter(15, 60_000);

  app.get('/api/ai/health', (_req: Request, res: Response) => {
    const hasKey = Boolean(getGenAiClient());
    res.json({ ok: true, model: MODEL_NAME, configured: hasKey });
  });

  app.post('/api/ai/tactical-command', cmdRateLimit, async (req: Request, res: Response) => {
    const payload = sanitizeTacticalPayload(req.body);
    if (!payload) {
      res.status(400).json({ error: 'INVALID_PAYLOAD', detail: '전술 스냅샷 형식이 올바르지 않습니다.' });
      return;
    }

    const ai = getGenAiClient();
    if (!ai) {
      res.status(503).json({
        error: 'API_KEY_MISSING',
        detail: '서버에 GEMINI_API_KEY가 설정되어 있지 않아 로컬 전술 폴백으로 전환합니다.',
      });
      return;
    }

    try {
      const prompt = [
        '당신은 공중전 시뮬레이터 최상위 OMEGA 난이도의 적 편대 AWACS 전술 지휘관입니다.',
        '스펙 치트 없이 순수 전술·편대 협공·사각지대 침투·교차 사격 시차만으로 플레이어를 압박하는 작전 명령을 내리세요.',
        '규칙:',
        '- 1기뿐이면 BAIT 역할을 부여하고 emcon=false로 두세요.',
        '- 2기 이상이면 최소 1기는 BAIT(레이더 점등으로 시선/RWR 유인), 나머지는 FLANKER/COVER/BRACKET으로 역할 분담하세요.',
        '- playerOnTail=true인 아군이 있으면 다른 여유 기체 1기를 즉시 COVER로 지정하세요.',
        '- profile.turnBias > 0.15(좌선회 편향)이면 FLANKER는 flankSide=-1(우측 사각) 우선, < -0.15이면 flankSide=1(좌측 사각) 우선.',
        '- profile.tunnelVision > 0.5이면 FLANKER에 emcon=true(레이더 침묵 매복)와 salvoDelaySec 2.5~3.5s 브래킷 시차를 부여하세요.',
        '- radioCallout은 40자 이내의 간결한 한국어 무전 1줄로 작성하세요.',
        '',
        `전장 스냅샷 JSON: ${JSON.stringify(payload)}`,
      ].join('\n');

      const response = await withTimeout(
        ai.models.generateContent({
          model: MODEL_NAME,
          contents: prompt,
          config: {
            thinkingConfig: { thinkingLevel: ThinkingLevel.MINIMAL },
            responseMimeType: 'application/json',
            responseSchema: {
              type: Type.OBJECT,
              properties: {
                squadDirective: {
                  type: Type.STRING,
                  enum: ['PINCER_TRAP', 'ENERGY_DRAIN', 'HIGH_LOW_AMBUSH', 'NOTCH_PUNISH', 'ALL_OUT_PRESSURE'],
                },
                radioCallout: { type: Type.STRING },
                unitOrders: {
                  type: Type.ARRAY,
                  items: {
                    type: Type.OBJECT,
                    properties: {
                      id: { type: Type.INTEGER },
                      role: { type: Type.STRING, enum: ['BAIT', 'FLANKER', 'COVER', 'BRACKET'] },
                      flankSide: { type: Type.INTEGER },
                      emcon: { type: Type.BOOLEAN },
                      salvoDelaySec: { type: Type.NUMBER },
                      preferredRangeKm: { type: Type.NUMBER },
                    },
                    required: ['id', 'role', 'flankSide', 'emcon', 'salvoDelaySec', 'preferredRangeKm'],
                  },
                },
              },
              required: ['squadDirective', 'radioCallout', 'unitOrders'],
            },
          },
        }),
        15000,
        'tactical-command',
      );

      const text = response.text;
      if (!text) {
        res.status(502).json({ error: 'EMPTY_RESPONSE', detail: 'Gemini 응답이 비어 있습니다.' });
        return;
      }
      const parsed = JSON.parse(text) as Record<string, unknown>;
      const directive = VALID_DIRECTIVES.has(String(parsed.squadDirective))
        ? String(parsed.squadDirective)
        : 'PINCER_TRAP';
      const radioCallout = cleanStr(parsed.radioCallout, 52, '전 편대 협공 대형 전개. 사각을 포위하라.');
      const validIds = new Set(payload.units.map((u) => u.id));
      const ordersRaw = Array.isArray(parsed.unitOrders) ? parsed.unitOrders : [];
      const unitOrders = ordersRaw
        .filter((o) => o && typeof o === 'object' && validIds.has(Number((o as Record<string, unknown>).id)))
        .slice(0, 12)
        .map((o) => {
          const or = o as Record<string, unknown>;
          const role = VALID_ROLES.has(String(or.role)) ? String(or.role) : 'FLANKER';
          return {
            id: Number(or.id),
            role,
            flankSide: Number(or.flankSide) < 0 ? -1 : 1,
            emcon: Boolean(or.emcon) && role !== 'BAIT',
            salvoDelaySec: Number(clampNum(or.salvoDelaySec, 0, 4.5, 0).toFixed(2)),
            preferredRangeKm: Number(clampNum(or.preferredRangeKm, 2, 30, 12).toFixed(1)),
          };
        });

      res.json({
        source: 'gemini',
        model: MODEL_NAME,
        squadDirective: directive,
        radioCallout,
        unitOrders,
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      const isTimeout = msg.startsWith('TIMEOUT:');
      res.status(isTimeout ? 504 : 502).json({
        error: isTimeout ? 'GEMINI_TIMEOUT' : 'GEMINI_API_ERROR',
        detail: isTimeout
          ? 'Gemini 지휘 응답 시간이 초과되어 로컬 전술 폴백으로 전환했습니다.'
          : `Gemini 지휘 호출 오류: ${msg.slice(0, 140)}`,
      });
    }
  });

  app.post('/api/ai/debrief-replay', debriefRateLimit, async (req: Request, res: Response) => {
    const payload = sanitizeDebriefPayload(req.body);
    if (!payload) {
      res.status(400).json({ error: 'INVALID_PAYLOAD', detail: '리플레이 분석 데이터가 올바르지 않습니다.' });
      return;
    }

    const ai = getGenAiClient();
    if (!ai) {
      res.status(503).json({
        error: 'API_KEY_MISSING',
        detail: '서버에 GEMINI_API_KEY가 설정되어 있지 않아 로컬 전술 분석 폴백으로 전환합니다.',
      });
      return;
    }

    try {
      const prompt = [
        '당신은 탑건(TOPGUN) 수석 공중전 교관입니다. 아래 출격 전체 리플레이의 타임라인과 교전 이벤트를 심층 분석하여 한국어 전술 디브리핑 리포트를 JSON으로 작성하세요.',
        '분석 요구사항:',
        '1. 실제 이벤트 시각(tSec)에 정확히 근거하여 결정적 실수 또는 개선 포인트 2~5개를 뽑아주세요 (tSec는 반드시 0 이상 durationSec 이하).',
        '2. 각 실수에는 플레이어 성향 프로필 7개 키 중 가장 관련 깊은 traitKey를 지정하세요:',
        '   - turnBias (-1: 우선회 편향 ~ +1: 좌선회 편향)',
        '   - aggression (0: BVR 원거리형 ~ 1: WVR 근접 돌진형)',
        '   - circlePref (-1: 저속 원서클/실속 경향 ~ +1: 고속 투서클 에너지전)',
        '   - deckHabit (0: 고고도 ~ 1: 저공 비행 편향)',
        '   - flareEarly (0: 정밀 CM ~ 1: 조기/과다 CM 남발)',
        '   - notchSkill (0: 노칭 미숙/미사일 피격 ~ 1: 고숙련 노칭)',
        '   - tunnelVision (0: 시야 분산 우수 ~ 1: 단일 표적 고착/측면 피격)',
        '3. profileReinforcements 배열에는 이번 출격의 실수/습관이 APEX·OMEGA 적응형 AI에 더 높은 가중치(1.6×)로 반영되어야 할 핵심 성향 1~3개를 targetValue와 함께 제시하세요.',
        '4. 문장은 간결하고 실전적이며 구체적 수치(속도 kt, 고도 m, 거리 km, 시각 초)를 포함하세요.',
        '',
        `출격 리플레이 요약 JSON: ${JSON.stringify(payload)}`,
      ].join('\n');

      const response = await withTimeout(
        ai.models.generateContent({
          model: MODEL_NAME,
          contents: prompt,
          config: {
            thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
            responseMimeType: 'application/json',
            responseSchema: {
              type: Type.OBJECT,
              properties: {
                grade: { type: Type.STRING, enum: ['S', 'A', 'B', 'C', 'D'] },
                scores: {
                  type: Type.OBJECT,
                  properties: {
                    bvr: { type: Type.INTEGER },
                    bfm: { type: Type.INTEGER },
                    defense: { type: Type.INTEGER },
                    awareness: { type: Type.INTEGER },
                  },
                  required: ['bvr', 'bfm', 'defense', 'awareness'],
                },
                summary: { type: Type.STRING },
                mistakes: {
                  type: Type.ARRAY,
                  items: {
                    type: Type.OBJECT,
                    properties: {
                      tSec: { type: Type.NUMBER },
                      severity: { type: Type.STRING, enum: ['HIGH', 'MED'] },
                      traitKey: {
                        type: Type.STRING,
                        enum: ['turnBias', 'aggression', 'circlePref', 'deckHabit', 'flareEarly', 'notchSkill', 'tunnelVision'],
                      },
                      title: { type: Type.STRING },
                      whatHappened: { type: Type.STRING },
                      advice: { type: Type.STRING },
                    },
                    required: ['tSec', 'severity', 'traitKey', 'title', 'whatHappened', 'advice'],
                  },
                },
                profileReinforcements: {
                  type: Type.ARRAY,
                  items: {
                    type: Type.OBJECT,
                    properties: {
                      traitKey: {
                        type: Type.STRING,
                        enum: ['turnBias', 'aggression', 'circlePref', 'deckHabit', 'flareEarly', 'notchSkill', 'tunnelVision'],
                      },
                      targetValue: { type: Type.NUMBER },
                      reason: { type: Type.STRING },
                    },
                    required: ['traitKey', 'targetValue', 'reason'],
                  },
                },
              },
              required: ['grade', 'scores', 'summary', 'mistakes', 'profileReinforcements'],
            },
          },
        }),
        35000,
        'debrief-replay',
      );

      const text = response.text;
      if (!text) {
        res.status(502).json({ error: 'EMPTY_RESPONSE', detail: 'Gemini 디브리핑 응답이 비어 있습니다.' });
        return;
      }
      const parsed = JSON.parse(text) as Record<string, unknown>;
      const grade = ['S', 'A', 'B', 'C', 'D'].includes(String(parsed.grade)) ? String(parsed.grade) : 'B';
      const scRaw = (parsed.scores && typeof parsed.scores === 'object' ? parsed.scores : {}) as Record<string, unknown>;
      const scores = {
        bvr: Math.round(clampNum(scRaw.bvr, 0, 100, 65)),
        bfm: Math.round(clampNum(scRaw.bfm, 0, 100, 65)),
        defense: Math.round(clampNum(scRaw.defense, 0, 100, 65)),
        awareness: Math.round(clampNum(scRaw.awareness, 0, 100, 65)),
      };
      const summary = cleanStr(parsed.summary, 360, '전반적인 교전 흐름을 분석했습니다.');
      const maxT = Math.max(1, payload.meta.durationSec);
      const mistakesRaw = Array.isArray(parsed.mistakes) ? parsed.mistakes : [];
      const mistakes = mistakesRaw.slice(0, 5).map((m) => {
        const mr = (m && typeof m === 'object' ? m : {}) as Record<string, unknown>;
        const tk = VALID_TRAIT_KEYS.has(String(mr.traitKey)) ? String(mr.traitKey) : 'notchSkill';
        return {
          tSec: Number(clampNum(mr.tSec, 0, maxT, 0).toFixed(1)),
          severity: String(mr.severity) === 'HIGH' ? 'HIGH' : 'MED',
          traitKey: tk,
          title: cleanStr(mr.title, 56, '전술 개선 지점'),
          whatHappened: cleanStr(mr.whatHappened, 150, ''),
          advice: cleanStr(mr.advice, 150, ''),
        };
      });

      const reinfRaw = Array.isArray(parsed.profileReinforcements) ? parsed.profileReinforcements : [];
      const profileReinforcements = reinfRaw
        .filter((r) => r && typeof r === 'object' && VALID_TRAIT_KEYS.has(String((r as Record<string, unknown>).traitKey)))
        .slice(0, 4)
        .map((r) => {
          const rr = r as Record<string, unknown>;
          const tk = String(rr.traitKey);
          const lo = tk === 'turnBias' || tk === 'circlePref' ? -1 : 0;
          return {
            traitKey: tk,
            targetValue: Number(clampNum(rr.targetValue, lo, 1, 0.5).toFixed(2)),
            reason: cleanStr(rr.reason, 90, '리플레이 핵심 실수 반영'),
          };
        });

      res.json({
        source: 'gemini',
        model: MODEL_NAME,
        grade,
        scores,
        summary,
        mistakes,
        profileReinforcements,
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      const isTimeout = msg.startsWith('TIMEOUT:');
      res.status(isTimeout ? 504 : 502).json({
        error: isTimeout ? 'GEMINI_TIMEOUT' : 'GEMINI_API_ERROR',
        detail: isTimeout
          ? 'Gemini 심층 분석 응답 시간이 초과되어 로컬 전술 분석 폴백으로 전환했습니다.'
          : `Gemini 분석 호출 오류: ${msg.slice(0, 140)}`,
      });
    }
  });

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req: Request, res: Response) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Server running on http://0.0.0.0:${PORT}`);
  });
}

createApp().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
