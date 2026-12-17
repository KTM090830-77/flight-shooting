import 'dotenv/config';
import http from 'node:http';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import express from 'express';
import type { Request, Response, NextFunction } from 'express';
import { GoogleGenAI, Type, ThinkingLevel } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const require = createRequire(import.meta.url);
const {
  attachMultiplayerWsServer,
  listLocalNetworkAddresses,
} = require('./electron/mp-server.cjs') as {
  attachMultiplayerWsServer: (server: http.Server, opts?: { path?: string }) => {
    engine: { listRooms: () => unknown[] };
    close: () => void;
  };
  listLocalNetworkAddresses: () => Array<{ iface: string; ip: string; kind: string }>;
};

const PORT = Number(process.env.PORT || 3000);
// 디브리핑 전용 모델 (OMEGA AWACS는 100% 고빈도 로컬 전술엔진으로 전환해 쿼터 100% 격리)
const DEBRIEF_MODEL = 'gemini-4-hydrogen';
const DEBRIEF_TIMEOUT_MS = 90_000;
const SSE_HEARTBEAT_MS = 5_000;

const VALID_TRAIT_KEYS = new Set([
  'turnBias',
  'aggression',
  'circlePref',
  'deckHabit',
  'flareEarly',
  'notchSkill',
  'tunnelVision',
]);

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
        detail: 'AI 요청 빈도 제한을 초과했습니다. 잠시 후 다시 시도해 주세요.',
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

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function isTransientUpstreamError(err: unknown): boolean {
  const msg = err instanceof Error ? err.message : String(err);
  if (msg.startsWith('TIMEOUT:') || msg.includes('429') || msg.includes('RESOURCE_EXHAUSTED')) return false;
  if (msg.includes('400') || msg.includes('401') || msg.includes('403') || msg.includes('API_KEY_INVALID')) return false;
  return (
    msg.includes('503')
    || msg.includes('502')
    || msg.includes('500')
    || msg.includes('UNAVAILABLE')
    || msg.includes('ECONNRESET')
    || msg.includes('ETIMEDOUT')
    || msg.includes('fetch failed')
    || msg.includes('EMPTY_RESPONSE')
    || msg.includes('JSON_TRUNCATED')
    || msg.includes('Unexpected end of JSON')
    || msg.includes('Unterminated string')
  );
}

function classifyGeminiError(err: unknown): { status: number; code: string; detail: string } {
  const msg = err instanceof Error ? err.message : String(err);
  if (msg.startsWith('TIMEOUT:')) {
    return {
      status: 504,
      code: 'GEMINI_TIMEOUT',
      detail: 'Gemini 4 Hydrogen 분석 시간이 90초를 초과하여 로컬 전술 분석 폴백으로 전환했습니다.',
    };
  }
  if (msg.includes('429') || msg.includes('RESOURCE_EXHAUSTED')) {
    return {
      status: 429,
      code: 'RESOURCE_EXHAUSTED',
      detail: 'Gemini API 할당량(429)이 일시 초과되었습니다. 잠시 후 재분석을 시도해 주세요.',
    };
  }
  if (msg.includes('403') || msg.includes('PERMISSION_DENIED') || msg.includes('API_KEY_INVALID')) {
    return {
      status: 403,
      code: 'API_KEY_INVALID',
      detail: 'Gemini API 키 권한 또는 유효성을 확인해 주세요 (Settings > Secrets).',
    };
  }
  return {
    status: 502,
    code: 'GEMINI_API_ERROR',
    detail: `Gemini 심층 분석 오류: ${msg.slice(0, 140)}`,
  };
}

function sanitizeDebriefPayload(body: unknown) {
  if (!body || typeof body !== 'object') return null;
  const b = body as Record<string, unknown>;
  const metaRaw = (b.meta && typeof b.meta === 'object' ? b.meta : null) as Record<string, unknown> | null;
  if (!metaRaw) return null;

  const eventsRaw = Array.isArray(b.events) ? b.events : [];
  const timelineRaw = Array.isArray(b.timeline) ? b.timeline : [];
  const phaseRaw = Array.isArray(b.phaseStats) ? b.phaseStats : [];
  const profileRaw = (b.profile && typeof b.profile === 'object' ? b.profile : {}) as Record<string, unknown>;
  const specRaw = (b.playerSpec && typeof b.playerSpec === 'object' ? b.playerSpec : null) as Record<string, unknown> | null;
  const matchupRaw = (b.matchup && typeof b.matchup === 'object' ? b.matchup : null) as Record<string, unknown> | null;
  const dmgRaw = (b.damageSummary && typeof b.damageSummary === 'object' ? b.damageSummary : null) as Record<string, unknown> | null;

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

  const optBandRaw = specRaw && Array.isArray(specRaw.optimalBandKt) ? specRaw.optimalBandKt : [330, 460];
  const playerSpec = specRaw
    ? {
        name: cleanStr(specRaw.name, 32, meta.aircraft),
        airframeClass: cleanStr(specRaw.airframeClass, 32, 'GEN4_FIGHTER'),
        classLabelKo: cleanStr(specRaw.classLabelKo, 40, '4세대 전술 전투기'),
        bfmStyle: cleanStr(specRaw.bfmStyle, 20, 'TWO_CIRCLE'),
        cornerKt: Math.round(clampNum(specRaw.cornerKt, 80, 900, 400)),
        optimalBandKt: [
          Math.round(clampNum(optBandRaw[0], 70, 800, 330)),
          Math.round(clampNum(optBandRaw[1], 100, 1000, 460)),
        ],
        stallWarnKt: Math.round(clampNum(specRaw.stallWarnKt, 60, 400, 185)),
        maxKt: Math.round(clampNum(specRaw.maxKt, 180, 2200, 1150)),
        hp: Math.round(clampNum(specRaw.hp, 50, 1000, 150)),
        hasBvr: Boolean(specRaw.hasBvr),
        hasTvc: Boolean(specRaw.hasTvc),
        hasStealth: Boolean(specRaw.hasStealth),
        hasEcm: Boolean(specRaw.hasEcm),
        hasHeavyArmor: Boolean(specRaw.hasHeavyArmor),
        // 구버전 클라이언트(필드 없음)는 기존 동작대로 경보 장비 보유로 간주
        hasRwr: specRaw.hasRwr === undefined ? true : Boolean(specRaw.hasRwr),
        hasMaws: specRaw.hasMaws === undefined ? true : Boolean(specRaw.hasMaws),
        doctrineKo: cleanStr(specRaw.doctrineKo, 120, '기체 특성에 맞는 속도·에너지 관리'),
      }
    : null;

  const matchup = matchupRaw
    ? {
        tier: cleanStr(matchupRaw.tier, 24, 'EVEN'),
        labelKo: cleanStr(matchupRaw.labelKo, 48, '일반 교전'),
        powerDelta: Math.round(clampNum(matchupRaw.powerDelta, -100, 100, 0)),
        avgEnemyPower: Math.round(clampNum(matchupRaw.avgEnemyPower, 0, 120, 74)),
        enemyCount: Math.round(clampNum(matchupRaw.enemyCount, 0, 60, 1)),
        playerStrengthsKo: cleanStr(matchupRaw.playerStrengthsKo, 120, ''),
        playerWeaknessesKo: cleanStr(matchupRaw.playerWeaknessesKo, 120, ''),
        enemySummary: cleanStr(matchupRaw.enemySummary, 100, ''),
      }
    : null;

  const damageSummary = dmgRaw
    ? {
        missileHits: Math.round(clampNum(dmgRaw.missileHits, 0, 100, 0)),
        radarMissileHits: Math.round(clampNum(dmgRaw.radarMissileHits, 0, 100, 0)),
        irMissileHits: Math.round(clampNum(dmgRaw.irMissileHits, 0, 100, 0)),
        gunBursts: Math.round(clampNum(dmgRaw.gunBursts, 0, 100, 0)),
        gunRoundsHit: Math.round(clampNum(dmgRaw.gunRoundsHit, 0, 2000, 0)),
        missileDmg: Math.round(clampNum(dmgRaw.missileDmg, 0, 5000, 0)),
        gunDmg: Math.round(clampNum(dmgRaw.gunDmg, 0, 5000, 0)),
        specialHits: Math.round(clampNum(dmgRaw.specialHits, 0, 100, 0)),
      }
    : null;

  const phaseStats = phaseRaw.slice(0, 3).map((ph) => {
    const pr = (ph && typeof ph === 'object' ? ph : {}) as Record<string, unknown>;
    return {
      phase: cleanStr(pr.phase, 12, '구간'),
      rangeSec: cleanStr(pr.rangeSec, 24, ''),
      avgSpdKt: Math.round(clampNum(pr.avgSpdKt, 0, 2500, 0)),
      inOptimalBandPct: Math.round(clampNum(pr.inOptimalBandPct, 0, 100, 0)),
      lowAltPct: Math.round(clampNum(pr.lowAltPct, 0, 100, 0)),
      wvrPct: Math.round(clampNum(pr.wvrPct, 0, 100, 0)),
      turnBias: Number(clampNum(pr.turnBias, -1, 1, 0).toFixed(2)),
      kills: Math.round(clampNum(pr.kills, 0, 100, 0)),
      missileHits: Math.round(clampNum(pr.missileHits, 0, 100, 0)),
      gunBursts: Math.round(clampNum(pr.gunBursts, 0, 100, 0)),
      stalls: Math.round(clampNum(pr.stalls, 0, 100, 0)),
      cmDrops: Math.round(clampNum(pr.cmDrops, 0, 200, 0)),
    };
  });

  const events = eventsRaw.slice(0, 60).map((ev) => {
    const er = (ev && typeof ev === 'object' ? ev : {}) as Record<string, unknown>;
    return {
      t: Number(clampNum(er.t, 0, 7200, 0).toFixed(1)),
      type: cleanStr(er.type, 24, 'EVENT'),
      detail: cleanStr(er.detail, 140, ''),
      altM: Math.round(clampNum(er.altM, 0, 25000, 0)),
      spdKt: Math.round(clampNum(er.spdKt, 0, 2500, 0)),
      nearDistKm: Number(clampNum(er.nearDistKm, 0, 200, 0).toFixed(1)),
    };
  });

  const timeline = timelineRaw.slice(0, 50).map((pt) => {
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

  return { meta, playerSpec, matchup, damageSummary, phaseStats, events, timeline, profile };
}

type SanitizedDebriefPayload = NonNullable<ReturnType<typeof sanitizeDebriefPayload>>;

function buildDebriefPrompt(payload: SanitizedDebriefPayload): string {
  const optBand = payload.playerSpec
    ? `${payload.playerSpec.optimalBandKt[0]}~${payload.playerSpec.optimalBandKt[1]}kt`
    : '기체 코너 속도 대역';
  return [
    '당신은 탑건(TOPGUN) 수석 공중전 교관입니다. 아래 출격 리플레이의 기체 제원·상성·국면별 통계·핵심 이벤트·타임라인을 심층 분석하여 한국어 전술 디브리핑 리포트를 JSON으로 작성하세요.',
    '',
    '핵심 평가 원칙 (반드시 준수):',
    '1. [기체 비행 포락선 및 교리 존중 — 고속기 일괄 기준 절대 금지]',
    `   - 플레이어 기체의 실제 분류(playerSpec.airframeClass), 최적 전투 속도 대역(${optBand}), 실속 임계 속도(stallWarnKt), 레이더/BVR 유무(hasBvr), 중장갑 여부(hasHeavyArmor), 교리(doctrineKo)를 반드시 기준으로 삼으세요.`,
    '   - 아음속 공격기(A-10C)나 건십(AC-130J) 같은 저속 기체에게 "350~430kt를 유지하라", "속도를 올려 스톨을 막아라", "BVR F-Pole 크랭크를 하라" 같은 고속 제공기 기준의 비현실적 조언을 절대 하지 마세요. 저속 원서클 기동 구간은 해당 기체의 정석 강점입니다.',
    '2. [기체 상성 우위 및 언더독 성과 정당 평가]',
    '   - matchup.tier(EXTREME_UNDERDOG / UNDERDOG / EVEN / ADVANTAGED)와 enemySummary를 확인하세요.',
    '   - 예컨대 아음속 A-10C로 OMEGA 난이도의 4.5세대 Su-35S를 격추한 것과 같은 극심한 언더독 승리는 압도적인 BFM·전술적 성취이므로 BFM 점수와 종합 등급, 요약(summary)에서 그 기체 격차 극복을 명확히 높이 평가하세요.',
    '3. [피격 유형 엄격 분리 — 미사일 방어 vs 근접 기총전]',
    '   - damageSummary와 이벤트 타입(DAMAGE_MISSILE vs DAMAGE_GUN)을 정확히 구분하세요.',
    '   - DAMAGE_MISSILE은 노칭·CM·기동 방어(notchSkill/flareEarly) 영역으로 평가하고, DAMAGE_GUN(극후반 근접 기총 연사 피탄)은 기총 사선 노출·교차 직전 선회 방향 유지·중장갑 트레이드 영역으로 평가하세요.',
    '   - 근접 기총전 피탄을 "미사일 노칭 실패"로 오판하거나, 기총 피탄만으로 notchSkill을 낮추는 profileReinforcements를 절대 생성하지 마세요.',
    '4. [전 구간 균형 분석 및 정확한 타임스탬프]',
    '   - phaseStats(초반/중반/후반)와 events 전체를 참고해 장기 교전의 후반 클라이맥스까지 놓치지 말고, 실제 이벤트 시각(tSec, 0 이상 durationSec 이하)에 정확히 근거한 결정적 실수·개선 포인트 2~4개를 제시하세요.',
    '   - 각 실수에는 7개 성향 키 중 가장 관련 깊은 traitKey를 지정하고, profileReinforcements는 실제 확인된 습관 1~3개만 제시하세요(거짓 실속이나 기총 피탄을 노칭/실속으로 왜곡 금지).',
    '   - 모든 문장은 간결하고 실전적이며 구체적 수치(시각 초, 속도 kt, 고도 m, 거리 km, 피해 HP)를 포함하세요.',
    '5. [경보 장비 보유 여부와 기만체 사용 사실 엄격 확인]',
    '   - playerSpec.hasRwr=false면 레이더 미사일 경보를, playerSpec.hasMaws=false면 IR 미사일 접근 경보를 조종사가 받을 수 없습니다. ENEMY_LAUNCH 이벤트의 "경보 수신 / 경보 없음" 표기도 확인하세요.',
    '   - 경보를 받을 수 없는 위협에 대해 "미사일 경보 무시", "경보 후 회피 지연"이라고 서술하거나 그 근거로 감점하지 마세요. 대신 육안 경계(체크 식스)·예방 기동 관점으로만 평가하세요.',
    '   - CM 사용 여부는 meta.cmUsed, CM_DROP 이벤트, phaseStats.cmDrops, timeline.cm 감소로 판단합니다. 이 중 하나라도 사용 흔적이 있으면 "CM(플레어/채프)을 쓰지 않았다"고 서술하지 마세요.',
    '   - MISSILE_DEFEATED 이벤트는 해당 미사일을 피격 없이 회피한 성공 사례입니다. 실수가 아니라 방어 성과로 평가하세요.',
    '',
    `출격 리플레이 압축 분석 데이터 JSON: ${JSON.stringify(payload)}`,
  ].join('\n');
}

const DEBRIEF_RESPONSE_SCHEMA = {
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
};

function normalizeDebriefResult(
  rawText: string,
  payload: SanitizedDebriefPayload,
  elapsedSec: number,
) {
  const cleaned = rawText.trim().replace(/^```json\s*/i, '').replace(/```$/i, '').trim();
  const parsed = JSON.parse(cleaned) as Record<string, unknown>;
  const grade = ['S', 'A', 'B', 'C', 'D'].includes(String(parsed.grade)) ? String(parsed.grade) : 'B';
  const scRaw = (parsed.scores && typeof parsed.scores === 'object' ? parsed.scores : {}) as Record<string, unknown>;
  const scores = {
    bvr: Math.round(clampNum(scRaw.bvr, 0, 100, 65)),
    bfm: Math.round(clampNum(scRaw.bfm, 0, 100, 65)),
    defense: Math.round(clampNum(scRaw.defense, 0, 100, 65)),
    awareness: Math.round(clampNum(scRaw.awareness, 0, 100, 65)),
  };
  const summary = cleanStr(parsed.summary, 420, '전반적인 교전 흐름을 분석했습니다.');
  const maxT = Math.max(1, payload.meta.durationSec);
  const mistakesRaw = Array.isArray(parsed.mistakes) ? parsed.mistakes : [];
  const mistakes = mistakesRaw.slice(0, 5).map((m) => {
    const mr = (m && typeof m === 'object' ? m : {}) as Record<string, unknown>;
    const tk = VALID_TRAIT_KEYS.has(String(mr.traitKey)) ? String(mr.traitKey) : 'tunnelVision';
    return {
      tSec: Number(clampNum(mr.tSec, 0, maxT, 0).toFixed(1)),
      severity: String(mr.severity) === 'HIGH' ? 'HIGH' : 'MED',
      traitKey: tk,
      title: cleanStr(mr.title, 60, '전술 개선 지점'),
      whatHappened: cleanStr(mr.whatHappened, 170, ''),
      advice: cleanStr(mr.advice, 170, ''),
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
        reason: cleanStr(rr.reason, 96, '리플레이 핵심 실수 반영'),
      };
    });

  const matchupBanner = payload.matchup && payload.matchup.enemySummary
    ? `${payload.meta.aircraft} vs ${payload.matchup.enemySummary} (${payload.matchup.labelKo})`
    : payload.meta.aircraft;

  return {
    source: 'gemini',
    model: DEBRIEF_MODEL,
    elapsedSec: Number(elapsedSec.toFixed(1)),
    matchupBanner,
    grade,
    scores,
    summary,
    mistakes,
    profileReinforcements,
  };
}

async function runStreamingDebriefWithRetry(
  ai: GoogleGenAI,
  prompt: string,
  payload: SanitizedDebriefPayload,
  startMs: number,
  opts: {
    timeoutMs: number;
    isAborted: () => boolean;
    onStage: (stage: string, label: string) => void;
    onChars: (chars: number) => void;
  },
) {
  const deadline = Date.now() + opts.timeoutMs;
  let lastErr: unknown = null;

  for (let attempt = 1; attempt <= 2; attempt++) {
    if (opts.isAborted()) throw new Error('CLIENT_ABORTED');
    const remainingMs = deadline - Date.now();
    if (remainingMs <= 1500) throw new Error('TIMEOUT:debrief-replay');

    if (attempt === 1) {
      opts.onStage('thinking', 'Gemini 4 Hydrogen 기체 상성·교전 심층 추론 중...');
    } else {
      opts.onStage('thinking', '응답 지연·절단 감지 — Gemini 4 Hydrogen 자동 재시도 중...');
    }

    let timeoutId: ReturnType<typeof setTimeout> | null = null;
    try {
      const rawText = await Promise.race<string>([
        (async () => {
          const stream = await ai.models.generateContentStream({
            model: DEBRIEF_MODEL,
            contents: prompt,
            config: {
              thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
              responseMimeType: 'application/json',
              responseSchema: DEBRIEF_RESPONSE_SCHEMA,
            },
          });
          let fullText = '';
          let lastReported = 0;
          let notifiedStreaming = false;
          for await (const chunk of stream) {
            if (opts.isAborted()) throw new Error('CLIENT_ABORTED');
            const piece = chunk.text || '';
            if (piece) {
              fullText += piece;
              if (!notifiedStreaming) {
                notifiedStreaming = true;
                opts.onStage('streaming', 'Gemini 4 Hydrogen 코칭 리포트 수신 중...');
              }
              if (fullText.length - lastReported >= 60) {
                lastReported = fullText.length;
                opts.onChars(fullText.length);
              }
            }
          }
          if (!fullText.trim()) throw new Error('EMPTY_RESPONSE');
          opts.onChars(fullText.length);
          return fullText;
        })(),
        new Promise<never>((_, reject) => {
          timeoutId = setTimeout(() => reject(new Error('TIMEOUT:debrief-replay')), remainingMs);
        }),
      ]);
      if (timeoutId) clearTimeout(timeoutId);
      try {
        return normalizeDebriefResult(rawText, payload, (Date.now() - startMs) / 1000);
      } catch (parseErr) {
        const parseMsg = parseErr instanceof Error ? parseErr.message : String(parseErr);
        throw new Error(`JSON_TRUNCATED: ${parseMsg}`);
      }
    } catch (err) {
      if (timeoutId) clearTimeout(timeoutId);
      lastErr = err;
      if (opts.isAborted()) throw err;
      if (attempt < 2 && isTransientUpstreamError(err) && deadline - Date.now() > 6000) {
        await sleep(1200);
        continue;
      }
      throw err;
    }
  }
  throw lastErr || new Error('GEMINI_API_ERROR');
}

async function createApp() {
  const app = express();
  app.disable('x-powered-by');
  app.use(express.json({ limit: '512kb' }));

  const debriefRateLimit = createRateLimiter(20, 60_000);

  app.get('/api/ai/health', (_req: Request, res: Response) => {
    const hasKey = Boolean(getGenAiClient());
    res.json({
      ok: true,
      model: DEBRIEF_MODEL,
      debriefModel: DEBRIEF_MODEL,
      awacsMode: 'local-high-freq',
      configured: hasKey,
    });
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

    const wantsSse = String(req.headers.accept || '').includes('text/event-stream');
    const prompt = buildDebriefPrompt(payload);
    const startMs = Date.now();
    let clientClosed = false;

    // 장기 디브리핑 도중 Node 기본 소켓 타임아웃으로 끊기지 않도록 비활성화
    req.setTimeout(0);
    res.setTimeout(0);

    // Node 18+/22에서는 POST 본문 수신 완료 시 req 'close'가 즉시 발생하므로
    // 반드시 res 'close'에서 응답 완료(!res.writableEnded) 전 조기 종료만 클라이언트 이탈로 판정한다.
    res.on('close', () => {
      if (!res.writableEnded) {
        clientClosed = true;
      }
    });

    const sendSse = (event: string, data: unknown) => {
      if (clientClosed || res.writableEnded) return;
      try {
        res.write(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`);
      } catch {
        clientClosed = true;
      }
    };

    if (wantsSse) {
      res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
      res.setHeader('Cache-Control', 'no-cache, no-transform');
      res.setHeader('Connection', 'keep-alive');
      res.setHeader('X-Accel-Buffering', 'no');
      res.flushHeaders?.();

      let heartbeat: ReturnType<typeof setInterval> | null = setInterval(() => {
        if (clientClosed || res.writableEnded) {
          if (heartbeat) clearInterval(heartbeat);
          return;
        }
        try {
          res.write(': keep-alive\n\n');
          sendSse('progress', {
            elapsedSec: Math.floor((Date.now() - startMs) / 1000),
          });
        } catch {
          clientClosed = true;
        }
      }, SSE_HEARTBEAT_MS);

      try {
        const result = await runStreamingDebriefWithRetry(ai, prompt, payload, startMs, {
          timeoutMs: DEBRIEF_TIMEOUT_MS,
          isAborted: () => clientClosed,
          onStage: (stage, label) => sendSse('stage', { stage, label }),
          onChars: (chars) => sendSse('progress', { stage: 'streaming', chars }),
        });
        if (!clientClosed && !res.writableEnded) {
          sendSse('result', result);
        }
      } catch (err) {
        if (!clientClosed && !res.writableEnded) {
          const info = classifyGeminiError(err);
          sendSse('error', { error: info.code, detail: info.detail, status: info.status });
        }
      } finally {
        if (heartbeat) {
          clearInterval(heartbeat);
          heartbeat = null;
        }
        if (!res.writableEnded) res.end();
      }
      return;
    }

    // 비-SSE 일반 JSON 호환 요청 처리
    try {
      const result = await runStreamingDebriefWithRetry(ai, prompt, payload, startMs, {
        timeoutMs: DEBRIEF_TIMEOUT_MS,
        isAborted: () => clientClosed,
        onStage: () => {},
        onChars: () => {},
      });
      if (!clientClosed && !res.writableEnded) {
        res.json(result);
      }
    } catch (err) {
      if (!clientClosed && !res.writableEnded) {
        const info = classifyGeminiError(err);
        res.status(info.status).json({ error: info.code, detail: info.detail });
      }
    }
  });

  app.set('trust proxy', 1);

  const httpServer = http.createServer(app);
  const mpWs = attachMultiplayerWsServer(httpServer, { path: '/ws/mp' });
  const serverBootAt = Date.now();

  app.get('/healthz', (_req: Request, res: Response) => {
    const rooms = mpWs.engine.listRooms();
    res.status(200).json({
      ok: true,
      uptimeSec: Math.floor((Date.now() - serverBootAt) / 1000),
      activeRooms: rooms.length,
      aiMode: getGenAiClient() ? 'gemini' : 'local',
    });
  });

  app.get('/api/mp/info', (_req: Request, res: Response) => {
    const rooms = mpWs.engine.listRooms() as Array<{ playerCount?: number }>;
    const onlinePlayers = rooms.reduce((sum, r) => sum + (r.playerCount || 0), 0);
    res.json({
      ok: true,
      cloudReady: true,
      wsPath: '/ws/mp',
      port: PORT,
      onlinePlayers,
      maxCapitalConquestPlayers: 42,
      localIps: listLocalNetworkAddresses(),
      rooms,
    });
  });

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: process.env.DISABLE_HMR !== 'true',
        ws: { server: httpServer },
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir, {
      maxAge: '1h',
      setHeaders(res, filePath) {
        if (filePath.endsWith('.html')) {
          res.setHeader('Cache-Control', 'no-cache');
        }
      },
    }));
    app.get('*', (_req: Request, res: Response) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  httpServer.listen(PORT, '0.0.0.0', () => {
    console.log(`Server running on http://0.0.0.0:${PORT} (env=${process.env.NODE_ENV || 'development'})`);
  });

  let shuttingDown = false;
  const shutdown = (signal: string) => {
    if (shuttingDown) return;
    shuttingDown = true;
    console.log(`[server] ${signal} received, shutting down gracefully...`);
    try {
      mpWs.close();
    } catch {
      // ignore WS close errors during shutdown
    }
    httpServer.close(() => {
      process.exit(0);
    });
    setTimeout(() => process.exit(0), 5_000).unref();
  };
  process.on('SIGTERM', () => shutdown('SIGTERM'));
  process.on('SIGINT', () => shutdown('SIGINT'));
}

createApp().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
