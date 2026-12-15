'use strict';

const os = require('node:os');
const http = require('node:http');
const crypto = require('node:crypto');
const { WebSocketServer, WebSocket } = require('ws');

const MP_MODES = ['TDM', 'TDM_TICKET', 'FFA', 'DOMINATION', 'CAPITAL_CONQUEST'];
const DEFAULT_RULES = {
  mode: 'TDM',
  maxPlayers: 8,         // 2 (1v1) ~ 8 (4v4 / 8P FFA), up to 20 (10v10) in CAPITAL_CONQUEST
  targetKills: 15,       // TDM / FFA target kills (FFA score = targetKills * 100)
  startTickets: 16,      // TDM_TICKET / DOMINATION starting tickets per team
  timeLimitSec: 600,     // 10 min (15 min default for CAPITAL_CONQUEST)
  respawnSec: 5.0,
  startDistKm: 24,       // 8 (WVR), 24 (BVR), 50 (Long), 56 (Capital Conquest)
  terrain: 'FLAT',       // FLAT, MOUNTAIN, CANYON
  botFill: false,
  testNoEnemyFire: true, // 테스트용: 적 AI 미사일/무장 발사 억제
  genLimit: 'ALL',       // ALL, 3G, 4G, 4.5G, 5G
  presetLimit: 'ALL',    // ALL, WVR, BVR, CONQUEST
  baseMaxHp: 12000,      // CAPITAL_CONQUEST HQ HP per side
};

const EMERGENCY_BOMBERS = ['b1b', 'b2a', 'tu22', 'tu160m2', 'h6k', 'h20', 'pakda'];
const AWACS_FACTION_BOMBERS = {
  e737: ['b1b', 'b2a'],
  a100: ['tu22', 'tu160m2', 'pakda'],
  kj2000: ['h6k', 'h20'],
};
const LINDWURM_KEY = 'bm335';
const NUKE_KEY = 'f35c_nuke';
const NUKE_STREAK_REQ = 8;
const CONQUEST_TEAM_COST_BUDGET = 50.0;
const CONQUEST_RESPAWN_SEC = 20.0;
const CONQUEST_MAX_BOTS_PER_SIDE = 6;

function roundHalf(n) {
  return Math.round((Number(n) || 0) * 2) / 2;
}

function getModeMaxPlayersCap(mode) {
  return mode === 'CAPITAL_CONQUEST' ? 22 : 8; // 공방전: 양 팀 AWACS +1인 포함 최대 22인 (11 vs 11)
}

function getSpecialConquestAssetKind(acKey) {
  const k = String(acKey || '').trim().toLowerCase();
  if (k === NUKE_KEY) return 'NUKE';
  if (k === LINDWURM_KEY) return 'LINDWURM';
  if (EMERGENCY_BOMBERS.includes(k)) return 'BOMBER';
  return null;
}

// Canonical aircraft generation numbers synced 100% with public/game/data/techtree.js (GEN_NUM_BY_IDX = [3, 4, 4.5, 5, 6, 7])
const AIRCRAFT_GEN_MAP = {
  // 1~2G Classic Jets (0.5 PT)
  f86f: 0.5, f84f: 0.5, f9f: 0.5, fj4b: 0.5,
  mig17f: 0.5, mig19s: 0.5, f86f_rok: 0.5,
  hunter_f6: 0.5, mystere4: 0.5, sea_hawk: 0.5, j29f: 0.5,
  j5: 0.5, j6: 0.5, f86f_jp: 0.5,
  // 3.0G (3 PT)
  f4e: 3.0, f4ej_kai: 3.0, f1_jp: 3.0, mig21: 3.0, mirage3: 3.0, j7e: 3.0, kf5e: 3.0, f8e: 3.0,
  a4m: 3.0, a7d: 3.0, harrier_gr3: 3.0,
  su17m4: 3.0, yak38m: 3.0, jaguar: 3.0, q5e: 3.0, j35j: 3.0,
  // 4.0G (4 PT)
  f16: 4.0, f15: 4.0, f15j: 4.0, f14d: 4.0, f18c: 4.0, a6e: 4.0, a10: 4.0, ac130: 4.0, b1b: 4.0, f117a: 4.0, f16xl: 4.0,
  su24: 4.0, su24mp: 4.0, su27: 4.0, su33: 4.0, tu22: 4.0, h6k: 4.0, mig29smt: 4.0, mig31: 4.0,
  su25sm3: 4.0, m2000: 4.0, tornado_ids: 4.0, harrier_na: 4.0, super_etendard: 4.0, ja37: 4.0,
  fa50: 4.0, j10c: 4.0, jh7a: 4.0, j15: 4.0, yak141: 4.0, bm335: 4.0,
  // 4.5G (4.5 PT)
  f16v: 4.5, f15e: 4.5, f15ex: 4.5, f15smtd: 4.5, f15jsi: 4.5, f18: 4.5, f2a: 4.5, ea18g: 4.5, x2_jp: 4.5,
  su34: 4.5, su35: 4.5, su30sm2: 4.5, su47: 4.5, mig29kr: 4.5, mig31k: 4.5, tu160m2: 4.5,
  rafale: 4.5, rafale_m: 4.5, rafale_f5: 4.5, ef2000: 4.5, gripen_c: 4.5, gripen_e: 4.5,
  tornado_gr4: 4.5, tornado_ecr: 4.5, harrier2p: 4.5,
  kf16u: 4.5, kf21: 4.5, kf21_b2: 4.5, f15k: 4.5, f15k_upg: 4.5, j16: 4.5, j16d: 4.5, j15dt: 4.5, jh7a2: 4.5, j15t: 4.5,
  // 5.0G (5 PT)
  f22: 5.0, f35a: 5.0, f35b: 5.0, f35c: 5.0, f35a_eur: 5.0, f35b_eur: 5.0, f35a_jp: 5.0, f35b_jp: 5.0, f35a_rok: 5.0, f35c_nuke: 5.0,
  b2a: 5.0, su57: 5.0, su75: 5.0, j20: 5.0, j35: 5.0, j35_cn: 5.0, h20: 5.0, kf21_b3: 5.0,
  // 6.0G (6 PT — Next-Gen & Superplanes)
  f47: 6.0, faxx: 6.0, gcap: 6.0, fcas: 6.0, kfxx: 6.0, f3_jp: 6.0, j50: 6.0, j36: 6.0, pakdp: 6.0, pakda: 6.0,
  x40: 6.0, cfa44: 6.0, pwmk1: 6.0, adfx02: 6.0, adf01: 6.0, x02s: 6.0, xfa27: 6.0,
  // 7.0G (7 PT)
  adf11f: 7.0,
  sr71a: 2.0, mig25rb: 2.0, tornado_gr4a: 2.0, j8fr: 2.0,
  // Helicopters (Attack: 3.5 PT, Transport: 2.5 PT)
  ah64e: 3.5, ka52: 3.5, z10me: 3.5,
  uh60m: 2.5, mi8amtsh: 2.5, z20: 2.5,
};

// Canonical 10-role categories synced with AIRCRAFT_CLASS in public/game/data/profiles.js
const AIRCRAFT_ROLE_MAP = {
  // FIGHTER (제공기)
  f22: 'FIGHTER', f15: 'FIGHTER', f15j: 'FIGHTER', f15smtd: 'FIGHTER', f8e: 'FIGHTER',
  su27: 'FIGHTER', su33: 'FIGHTER', su47: 'FIGHTER', su35: 'FIGHTER', su57: 'FIGHTER',
  ef2000: 'FIGHTER', j20: 'FIGHTER', kf21: 'FIGHTER', kf5e: 'FIGHTER', mig21: 'FIGHTER',
  mirage3: 'FIGHTER', j7e: 'FIGHTER', yak141: 'FIGHTER', f47: 'FIGHTER', j50: 'FIGHTER',
  x2_jp: 'FIGHTER', f3_jp: 'FIGHTER', j35j: 'FIGHTER',
  f86f: 'FIGHTER', f86f_rok: 'FIGHTER', f86f_jp: 'FIGHTER', mig17f: 'FIGHTER', mig19s: 'FIGHTER',
  hunter_f6: 'FIGHTER', mystere4: 'FIGHTER', sea_hawk: 'FIGHTER', j29f: 'FIGHTER', j5: 'FIGHTER', j6: 'FIGHTER',
  // INTERCEPTOR (요격기)
  mig31: 'INTERCEPTOR', mig31k: 'INTERCEPTOR', pakdp: 'INTERCEPTOR', f14d: 'INTERCEPTOR', f15jsi: 'INTERCEPTOR',
  // SEAD_EW (전자전기)
  ea18g: 'SEAD_EW', tornado_ecr: 'SEAD_EW', su24mp: 'SEAD_EW', j16d: 'SEAD_EW', j15dt: 'SEAD_EW',
  // PENETRATOR (침투공격기)
  f117a: 'PENETRATOR', tornado_ids: 'PENETRATOR', su24: 'PENETRATOR', a6e: 'PENETRATOR', jh7a: 'PENETRATOR',
  // STRIKE (전폭기)
  f4e: 'STRIKE', f15e: 'STRIKE', f15ex: 'STRIKE', f15k: 'STRIKE', f15k_upg: 'STRIKE', f16xl: 'STRIKE',
  su34: 'STRIKE', tornado_gr4: 'STRIKE', j16: 'STRIKE', j36: 'STRIKE', jh7a2: 'STRIKE',
  f84f: 'STRIKE', fj4b: 'STRIKE', f9f: 'STRIKE',
  // ATTACK (공격기)
  a10: 'ATTACK', ac130: 'ATTACK', su25sm3: 'ATTACK',
  harrier_gr3: 'ATTACK', harrier_na: 'ATTACK', harrier2p: 'ATTACK',
  a7d: 'ATTACK', a4m: 'ATTACK', su17m4: 'ATTACK', yak38m: 'ATTACK',
  jaguar: 'ATTACK', super_etendard: 'ATTACK', q5e: 'ATTACK', f1_jp: 'ATTACK',
  // BOMBER (전략폭격기)
  b1b: 'BOMBER', b2a: 'BOMBER', tu22: 'BOMBER', tu160m2: 'BOMBER', h6k: 'BOMBER', h20: 'BOMBER', pakda: 'BOMBER', bm335: 'BOMBER',
  // RECON (정찰기)
  sr71a: 'RECON', mig25rb: 'RECON', tornado_gr4a: 'RECON', j8fr: 'RECON',
  // ATTACK_HELI (공격헬기)
  ah64e: 'ATTACK_HELI', ka52: 'ATTACK_HELI', z10me: 'ATTACK_HELI',
  // TRANSPORT_HELI (수송헬기)
  uh60m: 'TRANSPORT_HELI', mi8amtsh: 'TRANSPORT_HELI', z20: 'TRANSPORT_HELI',
  // SPECIAL (가상 슈퍼플레인 전용)
  x40: 'SPECIAL', cfa44: 'SPECIAL', pwmk1: 'SPECIAL', adfx02: 'SPECIAL', adf01: 'SPECIAL', x02s: 'SPECIAL', xfa27: 'SPECIAL', adf11f: 'SPECIAL',
};

function resolveAircraftRole(acKey) {
  const k = String(acKey || 'f16').trim().toLowerCase();
  if (Object.prototype.hasOwnProperty.call(AIRCRAFT_ROLE_MAP, k)) {
    return AIRCRAFT_ROLE_MAP[k];
  }
  return 'MULTIROLE';
}

const EW_JAM_AIRCRAFT = new Set(['ea18g', 'j16d', 'j15dt', 'su24mp', 'tornado_ecr']);
const RECON_AIRCRAFT = new Set(['sr71a', 'mig25rb', 'tornado_gr4a', 'j8fr']);
const INTERCEPTOR_AIRCRAFT = new Set(['mig31', 'mig31k', 'f14d', 'f15jsi', 'pakdp']);
const HELI_AIRCRAFT = new Set(['ah64e', 'ka52', 'z10me', 'uh60m', 'mi8amtsh', 'z20']);
const STEALTH_MULTIROLE_AIRCRAFT = new Set([
  'f35a', 'f35b', 'f35c', 'f35a_eur', 'f35b_eur', 'f35a_jp', 'f35b_jp', 'f35a_rok', 'f35c_nuke',
  'su75', 'j35', 'j35_cn', 'kf21_b3', 'faxx', 'gcap', 'fcas', 'kfxx',
]);

function hasTeamReconAirborne(room, team) {
  if (!room || !room.players || !team) return false;
  for (const pl of room.players.values()) {
    if (pl && pl.alive && pl.team === team && RECON_AIRCRAFT.has(String(pl.aircraft || '').toLowerCase())) return true;
  }
  if (room.match && room.match.aiRoster) {
    for (const bot of room.match.aiRoster.values()) {
      if (bot && bot.alive && bot.team === team && RECON_AIRCRAFT.has(String(bot.aircraft || '').toLowerCase())) return true;
    }
  }
  return false;
}

function getActiveReconMarkMul(room, team, key) {
  const m = room && room.match && room.match.reconMarks;
  if (!m || !key) return 1.0;
  const rec = m.get(String(key));
  if (!rec || rec.untilMs <= Date.now()) return 1.0;
  if (rec.byTeam && team && rec.byTeam !== team) return 1.0;
  return rec.dmgMul || 1.0;
}

function isPeerReconMarkedByOpponents(room, peer) {
  const m = room && room.match && room.match.reconMarks;
  if (!m || !peer || !peer.id) return false;
  const rec = m.get(String(peer.id));
  if (!rec || rec.untilMs <= Date.now()) return false;
  return !rec.byTeam || rec.byTeam !== peer.team;
}

function getCapitalRoleDamageProfile(acKey, weaponLabel, isNukeFlag) {
  const k = String(acKey || 'f16').trim().toLowerCase();
  const wpn = String(weaponLabel || '').toLowerCase();
  if (k === NUKE_KEY) {
    const isNukeStrike = !!(isNukeFlag || /b61|nuke|핵|tactical/i.test(wpn));
    return {
      role: 'MULTIROLE',
      airMul: 1.00,
      specialAirMul: 1.00,
      groundMul: 1.00,
      adMul: 1.00,
      mul: 1.00,
      canDfm: false,
      canAsm: true,
      canPreStrikeBase: false,
      strictDfmAsm: true,
      isNukeStrike,
      nukeHpFrac: isNukeStrike ? 0.40 : 0,
    };
  }
  if (k === LINDWURM_KEY) {
    return {
      role: 'LINDWURM',
      airMul: 0.25,
      specialAirMul: 1.00,
      groundMul: 2.20,
      adMul: 2.20,
      mul: 2.20,
      canDfm: false,
      canAsm: true,
      canPreStrikeBase: false,
      strictDfmAsm: false,
      isNukeStrike: false,
      nukeHpFrac: 0,
    };
  }
  const role = resolveAircraftRole(k);
  if (role === 'BOMBER') {
    return { role, airMul: 0.50, specialAirMul: 1.00, groundMul: 1.80, adMul: 1.80, mul: 1.80, canDfm: false, canAsm: true, canPreStrikeBase: false, strictDfmAsm: false, isNukeStrike: false, nukeHpFrac: 0 };
  }
  if (role === 'ATTACK') {
    return { role, airMul: 0.80, specialAirMul: 1.00, groundMul: 1.25, adMul: 1.25, mul: 1.25, canDfm: false, canAsm: true, canPreStrikeBase: false, strictDfmAsm: false, isNukeStrike: false, nukeHpFrac: 0 };
  }
  if (role === 'PENETRATOR') {
    return { role, airMul: 0.75, specialAirMul: 1.00, groundMul: 1.30, adMul: 1.30, mul: 1.30, canDfm: false, canAsm: true, canPreStrikeBase: true, strictDfmAsm: false, isNukeStrike: false, nukeHpFrac: 0 };
  }
  if (role === 'STRIKE') {
    return { role, airMul: 0.95, specialAirMul: 1.00, groundMul: 1.35, adMul: 1.35, mul: 1.35, canDfm: false, canAsm: true, canPreStrikeBase: false, strictDfmAsm: false, isNukeStrike: false, nukeHpFrac: 0 };
  }
  if (role === 'SEAD_EW') {
    return { role, airMul: 0.90, specialAirMul: 1.00, groundMul: 1.05, adMul: 1.60, mul: 1.05, canDfm: false, canAsm: true, canPreStrikeBase: false, strictDfmAsm: false, isNukeStrike: false, nukeHpFrac: 0 };
  }
  if (role === 'INTERCEPTOR') {
    return { role, airMul: 1.15, specialAirMul: 1.25, groundMul: 0.70, adMul: 0.70, mul: 0.70, canDfm: false, canAsm: false, canPreStrikeBase: false, strictDfmAsm: false, isNukeStrike: false, nukeHpFrac: 0 };
  }
  if (role === 'FIGHTER') {
    return { role, airMul: 1.20, specialAirMul: 1.00, groundMul: 0.80, adMul: 0.80, mul: 0.80, canDfm: true, canAsm: false, canPreStrikeBase: false, strictDfmAsm: false, isNukeStrike: false, nukeHpFrac: 0 };
  }
  if (role === 'RECON') {
    const canDfm = (k === 'j8fr' || k === 'mig25rb');
    return { role, airMul: canDfm ? 0.95 : 0.85, specialAirMul: 1.00, groundMul: 0.50, adMul: 0.50, mul: 0.50, canDfm, canAsm: false, canPreStrikeBase: false, strictDfmAsm: false, isNukeStrike: false, nukeHpFrac: 0 };
  }
  if (role === 'ATTACK_HELI') {
    return { role, airMul: 0.75, specialAirMul: 1.00, groundMul: 1.30, adMul: 1.45, mul: 0.90, canDfm: false, canAsm: false, canPreStrikeBase: false, strictDfmAsm: false, isNukeStrike: false, nukeHpFrac: 0 };
  }
  if (role === 'TRANSPORT_HELI') {
    return { role, airMul: 0.65, specialAirMul: 1.00, groundMul: 0.85, adMul: 0.85, mul: 0.70, canDfm: false, canAsm: false, canPreStrikeBase: false, strictDfmAsm: false, isNukeStrike: false, nukeHpFrac: 0 };
  }
  if (role === 'SPECIAL') {
    return { role, airMul: 1.10, specialAirMul: 1.00, groundMul: 1.10, adMul: 1.10, mul: 1.10, canDfm: true, canAsm: true, canPreStrikeBase: false, strictDfmAsm: true, isNukeStrike: false, nukeHpFrac: 0 };
  }
  // MULTIROLE: 공중 100%, 지상/해상 100%, DFM·ASM 양용 (스텔스 기종은 은밀 ASM)
  return { role: 'MULTIROLE', airMul: 1.00, specialAirMul: 1.00, groundMul: 1.00, adMul: 1.00, mul: 1.00, canDfm: true, canAsm: true, canPreStrikeBase: false, strictDfmAsm: true, isNukeStrike: false, nukeHpFrac: 0 };
}

function getCapitalBaseDamageProfile(acKey, weaponLabel, isNukeFlag) {
  return getCapitalRoleDamageProfile(acKey, weaponLabel, isNukeFlag);
}

function resolveAircraftGen(acKey, fallbackGen) {
  const k = String(acKey || 'f16').trim().toLowerCase();
  if (Object.prototype.hasOwnProperty.call(AIRCRAFT_GEN_MAP, k)) {
    return AIRCRAFT_GEN_MAP[k];
  }
  const n = Number(fallbackGen);
  if (Number.isFinite(n) && n >= 0.5 && n <= 7.0) return Math.round(n * 2) / 2;
  return 4.0;
}

function clamp(v, lo, hi) {
  const n = Number(v);
  if (!Number.isFinite(n)) return lo;
  return Math.max(lo, Math.min(hi, n));
}

function cleanStr(v, maxLen, fallback = '') {
  if (typeof v !== 'string') return fallback;
  return v.replace(/[\r\n\t<>]+/g, ' ').trim().slice(0, maxLen) || fallback;
}

function listLocalNetworkAddresses() {
  const ifaces = os.networkInterfaces();
  const out = [];
  for (const [name, list] of Object.entries(ifaces || {})) {
    if (!Array.isArray(list)) continue;
    for (const info of list) {
      if (!info || info.internal) continue;
      if (info.family !== 'IPv4' && info.family !== 4) continue;
      const ip = info.address;
      let kind = 'LAN';
      if (/tailscale|wg|wireguard|tun|tap|radmin|hamachi|zerotier|zt/i.test(name)) {
        kind = 'VPN';
      } else if (ip.startsWith('26.') || ip.startsWith('25.') || ip.startsWith('100.')) {
        kind = 'VPN';
      }
      out.push({ iface: name, ip, kind });
    }
  }
  out.sort((a, b) => (a.kind === 'VPN' ? -1 : 1) - (b.kind === 'VPN' ? -1 : 1));
  return out;
}

// AI Bot pools keyed by team & exact generation cost (matching ENEMY_TYPES codes in public/game/data/core.js)
const CONQUEST_BOT_POOLS = {
  BLUE: {
    '3.0': [
      { code: 'f4', acKey: 'f4e', name: 'F-4E', cost: 3.0 },
      { code: 'f5', acKey: 'kf5e', name: 'F-5E', cost: 3.0 },
      { code: 'm3', acKey: 'mirage3', name: 'Mirage III', cost: 3.0 },
    ],
    '4.0': [
      { code: '16', acKey: 'f16', name: 'F-16', cost: 4.0 },
      { code: '15', acKey: 'f15', name: 'F-15', cost: 4.0 },
      { code: 'm2', acKey: 'm2000', name: 'Mirage 2000', cost: 4.0 },
    ],
    '4.5': [
      { code: '16v', acKey: 'f16v', name: 'F-16V', cost: 4.5 },
      { code: '15x', acKey: 'f15ex', name: 'F-15EX', cost: 4.5 },
      { code: 'ef', acKey: 'ef2000', name: 'EF2000', cost: 4.5 },
      { code: 'rf', acKey: 'rafale', name: 'Rafale F4', cost: 4.5 },
      { code: 'k21', acKey: 'kf21', name: 'KF-21', cost: 4.5 },
    ],
    '5.0': [
      { code: '35', acKey: 'f35a', name: 'F-35A', cost: 5.0 },
      { code: '22s', acKey: 'f22', name: 'F-22A', cost: 5.0 },
      { code: '35c', acKey: 'f35c', name: 'F-35C', cost: 5.0 },
      { code: 'k21b3', acKey: 'kf21_b3', name: 'KF-21 B3', cost: 5.0 },
    ],
  },
  RED: {
    '3.0': [
      { code: '21', acKey: 'mig21', name: 'MiG-21bis', cost: 3.0 },
      { code: 'j7', acKey: 'j7e', name: 'J-7E', cost: 3.0 },
      { code: 'f4', acKey: 'f4e', name: 'F-4E', cost: 3.0 },
    ],
    '4.0': [
      { code: '27', acKey: 'su27', name: 'Su-27', cost: 4.0 },
      { code: '29', acKey: 'mig29smt', name: 'MiG-29SMT', cost: 4.0 },
      { code: 'j10', acKey: 'j10c', name: 'J-10C', cost: 4.0 },
      { code: '33', acKey: 'su33', name: 'Su-33', cost: 4.0 },
    ],
    '4.5': [
      { code: '34', acKey: 'su34', name: 'Su-34', cost: 4.5 },
      { code: 'j16', acKey: 'j16', name: 'J-16', cost: 4.5 },
      { code: '47', acKey: 'su47', name: 'Su-47', cost: 4.5 },
      { code: 'rf', acKey: 'rafale', name: 'Rafale F4', cost: 4.5 },
    ],
    '5.0': [
      { code: '57s', acKey: 'su57', name: 'Su-57', cost: 5.0 },
      { code: 'j20', acKey: 'j20', name: 'J-20', cost: 5.0 },
      { code: '75', acKey: 'su75', name: 'Su-75', cost: 5.0 },
      { code: '35', acKey: 'f35a', name: 'F-35A', cost: 5.0 },
    ],
  },
};

/**
 * Deterministically allocates AI bots for a Capital Conquest team strictly within
 * remaining cost budget (CONQUEST_TEAM_COST_BUDGET - humanCost) and empty team slots.
 */
function computeConquestTeamBotPlan(team, humanCount, humanCost, maxPerTeam, botFill, maxBotTier) {
  const safeSide = team === 'RED' ? 'RED' : 'BLUE';
  if (!botFill) {
    return { bots: [], botCount: 0, botCost: 0 };
  }
  const emptySlots = Math.max(0, (maxPerTeam || 10) - (humanCount || 0));
  const maxSlots = Math.min(CONQUEST_MAX_BOTS_PER_SIDE, emptySlots);
  const remBudget = roundHalf(Math.max(0, CONQUEST_TEAM_COST_BUDGET - (humanCost || 0)));
  if (maxSlots <= 0 || remBudget < 3.0) {
    return { bots: [], botCount: 0, botCost: 0 };
  }

  // Cap bot generation tier to match human players' generation (e.g., 3G player -> 3.0 PT bots)
  const tierCap = (typeof maxBotTier === 'number' && Number.isFinite(maxBotTier))
    ? clamp(roundHalf(maxBotTier), 3.0, 5.0)
    : 5.0;

  // Fit as many empty slots as possible at 3.0 PT base, then upgrade tiers up to tierCap (3.0 -> 4.0 -> 4.5 -> 5.0)
  const count = Math.min(maxSlots, Math.floor((remBudget + 0.0001) / 3.0));
  const tiers = new Array(count).fill(3.0);
  let used = roundHalf(count * 3.0);
  const upgradeSteps = [
    { from: 3.0, to: 4.0, delta: 1.0 },
    { from: 4.0, to: 4.5, delta: 0.5 },
    { from: 4.5, to: 5.0, delta: 0.5 },
  ];
  for (const step of upgradeSteps) {
    if (step.to > tierCap + 0.001) continue;
    for (let i = 0; i < count; i++) {
      if (tiers[i] === step.from && roundHalf(used + step.delta) <= remBudget + 0.0001) {
        tiers[i] = step.to;
        used = roundHalf(used + step.delta);
      }
    }
  }

  const sidePools = CONQUEST_BOT_POOLS[safeSide] || CONQUEST_BOT_POOLS.BLUE;
  const bots = tiers.map((tier, idx) => {
    const pool = sidePools[tier.toFixed(1)] || sidePools['4.0'];
    const pick = pool[idx % pool.length];
    return {
      slot: idx,
      code: pick.code,
      acKey: pick.acKey,
      name: pick.name,
      cost: tier,
    };
  });
  // 팀당 AI 봇이 2기 이상이면 마지막 슬롯 1기를 전술 정찰기(2.0 PT)로 자동 편성
  if (bots.length >= 2 && tierCap >= 3.5) {
    const last = bots[bots.length - 1];
    used = roundHalf(used - last.cost + 2.0);
    const reconPick = safeSide === 'RED'
      ? { code: 'MIG25RB', acKey: 'mig25rb', name: 'MiG-25RB Foxbat' }
      : { code: 'SR71A', acKey: 'sr71a', name: 'SR-71A Blackbird' };
    bots[bots.length - 1] = {
      slot: last.slot,
      code: reconPick.code,
      acKey: reconPick.acKey,
      name: reconPick.name,
      cost: 2.0,
      isRecon: true,
    };
  }
  return {
    bots,
    botCount: bots.length,
    botCost: roundHalf(used),
  };
}

function getConquestPlayerBudgetAircraft(p) {
  if (!p) return 'f16';
  // During match, special assets (Bomber / Lindwurm / F-35C NUKE) are cost exceptions;
  // the player keeps their locked baseAircraft cost.
  if (p.baseAircraft) return p.baseAircraft;
  return p.aircraft || 'f16';
}

function getAffordableStandardAircraftForBudget(remBudget) {
  const rem = roundHalf(remBudget);
  if (rem >= 5.0) return 'f35a';
  if (rem >= 4.5) return 'f15ex';
  if (rem >= 4.0) return 'f16';
  if (rem >= 3.0) return 'f4e';
  return null;
}

/**
 * Validates balance rules by mode:
 * - CAPITAL_CONQUEST: 50.0 PT team cost budget per team (exact generation = cost; AI bots auto-allocated within remaining budget; ±0.5G rule removed)
 * - Other modes (TDM, TDM_TICKET, FFA, DOMINATION): ±0.5 generation difference relative to opposing side's maximum generation
 */
function validateGenerationBalance(playersList, mode, rules) {
  const allNonSpec = (playersList || []).filter((p) => p && !p.isSpectator);

  if (mode === 'CAPITAL_CONQUEST') {
    const maxPlayers = clamp((rules && rules.maxPlayers) || 22, 2, 22);
    const maxPerTeam = Math.max(1, Math.ceil(maxPlayers / 2));
    const botFill = !!(rules && rules.botFill);
    const blue = allNonSpec.filter((p) => p.team === 'BLUE');
    const red = allNonSpec.filter((p) => p.team === 'RED');

    // Match AI bot generation tier to human players' highest selected generation in the room
    let roomHumanMaxGen = null;
    for (const p of allNonSpec) {
      const ac = getConquestPlayerBudgetAircraft(p);
      if (getSpecialConquestAssetKind(ac)) continue;
      const g = roundHalf(resolveAircraftGen(ac, p.gen));
      if (g > 0) roomHumanMaxGen = roomHumanMaxGen == null ? g : Math.max(roomHumanMaxGen, g);
    }
    const genLimitMax = (rules && rules.genLimit === '3G') ? 3.0
      : (rules && rules.genLimit === '4G') ? 4.0
      : (rules && rules.genLimit === '4.5G') ? 4.5
      : (rules && rules.genLimit === '5G') ? 5.0
      : 5.0;
    const rawBotTierCap = roomHumanMaxGen == null
      ? 4.0
      : roomHumanMaxGen < 3.75 ? 3.0
      : roomHumanMaxGen < 4.35 ? 4.0
      : roomHumanMaxGen < 4.85 ? 4.5
      : 5.0;
    const botTierCap = Math.min(rawBotTierCap, genLimitMax);

    const buildTeamSummary = (side, list) => {
      let humanCost = 0;
      let maxGen = null;
      for (const p of list) {
        const ac = getConquestPlayerBudgetAircraft(p);
        const c = getSpecialConquestAssetKind(ac) ? 0 : roundHalf(resolveAircraftGen(ac, p.gen));
        humanCost = roundHalf(humanCost + c);
        if (c > 0) maxGen = maxGen == null ? c : Math.max(maxGen, c);
      }
      const overBudget = humanCost > CONQUEST_TEAM_COST_BUDGET + 0.001;
      const botPlan = overBudget
        ? { bots: [], botCount: 0, botCost: 0 }
        : computeConquestTeamBotPlan(side, list.length, humanCost, maxPerTeam, botFill, botTierCap);
      const totalCost = roundHalf(humanCost + botPlan.botCost);
      const remainingForHumans = roundHalf(CONQUEST_TEAM_COST_BUDGET - humanCost);
      const remainingTotal = roundHalf(CONQUEST_TEAM_COST_BUDGET - totalCost);
      return {
        team: side,
        humanCount: list.length,
        humanCost,
        botCount: botPlan.botCount,
        botCost: botPlan.botCost,
        totalCost,
        remainingForHumans,
        remaining: remainingTotal,
        budgetCap: CONQUEST_TEAM_COST_BUDGET,
        overBudget,
        overBy: overBudget ? roundHalf(humanCost - CONQUEST_TEAM_COST_BUDGET) : 0,
        maxGen,
        bots: botPlan.bots,
      };
    };

    const blueTeam = buildTeamSummary('BLUE', blue);
    const redTeam = buildTeamSummary('RED', red);
    const teams = { BLUE: blueTeam, RED: redTeam };

    const allowedRangeByPeer = {};
    const violations = [];
    for (const p of allNonSpec) {
      const tInfo = p.team === 'RED' ? redTeam : blueTeam;
      const ac = getConquestPlayerBudgetAircraft(p);
      const myCost = getSpecialConquestAssetKind(ac) ? 0 : roundHalf(resolveAircraftGen(ac, p.gen));
      const othersCost = roundHalf(tInfo.humanCost - myCost);
      const maxAffordable = roundHalf(Math.max(0, CONQUEST_TEAM_COST_BUDGET - othersCost));
      allowedRangeByPeer[p.id] = [0.5, Math.min(7.0, maxAffordable)];
      if (tInfo.overBudget) {
        violations.push({
          peerId: p.id,
          callsign: p.callsign,
          team: p.team,
          gen: myCost,
          cost: myCost,
          teamCost: tInfo.humanCost,
          budgetCap: CONQUEST_TEAM_COST_BUDGET,
          overBy: tInfo.overBy,
          allowedMin: 0.5,
          allowedMax: Math.min(7.0, maxAffordable),
          reason: 'COST_BUDGET',
        });
      }
    }

    const overallMaxGen = (blueTeam.maxGen != null || redTeam.maxGen != null)
      ? Math.max(blueTeam.maxGen || 0, redTeam.maxGen || 0)
      : null;

    return {
      ok: !blueTeam.overBudget && !redTeam.overBudget,
      mode,
      ruleType: 'COST_BUDGET',
      budgetCap: CONQUEST_TEAM_COST_BUDGET,
      teams,
      blueMaxGen: blueTeam.maxGen,
      redMaxGen: redTeam.maxGen,
      overallMaxGen,
      allowedRangeByPeer,
      violations,
    };
  }

  const active = allNonSpec.filter((p) => !p.bypassGenBalance);
  const isFfa = mode === 'FFA';
  const blue = active.filter((p) => p.team === 'BLUE');
  const red = active.filter((p) => p.team === 'RED');
  const blueMaxGen = blue.length ? Math.max(...blue.map((p) => resolveAircraftGen(p.aircraft, p.gen))) : null;
  const redMaxGen = red.length ? Math.max(...red.map((p) => resolveAircraftGen(p.aircraft, p.gen))) : null;
  const overallMaxGen = active.length ? Math.max(...active.map((p) => resolveAircraftGen(p.aircraft, p.gen))) : null;

  const allowedRangeByPeer = {};
  const violations = [];
  const EPS = 0.001;

  if (isFfa) {
    for (const p of active) {
      const pGen = resolveAircraftGen(p.aircraft, p.gen);
      const others = active.filter((q) => q.id !== p.id);
      if (!others.length) {
        allowedRangeByPeer[p.id] = [3.0, 7.0];
        continue;
      }
      const otherMax = Math.max(...others.map((q) => resolveAircraftGen(q.aircraft, q.gen)));
      const lo = Math.max(3.0, +(otherMax - 0.5).toFixed(1));
      const hi = Math.min(7.0, +(otherMax + 0.5).toFixed(1));
      allowedRangeByPeer[p.id] = [lo, hi];
      if (pGen < lo - EPS || pGen > hi + EPS) {
        violations.push({
          peerId: p.id,
          callsign: p.callsign,
          team: 'FFA',
          gen: pGen,
          oppMaxGen: otherMax,
          allowedMin: lo,
          allowedMax: hi,
        });
      }
    }
  } else {
    for (const p of active) {
      const pGen = resolveAircraftGen(p.aircraft, p.gen);
      const oppMax = p.team === 'BLUE' ? redMaxGen : blueMaxGen;
      if (oppMax == null) {
        allowedRangeByPeer[p.id] = [3.0, 7.0];
        continue;
      }
      const lo = Math.max(3.0, +(oppMax - 0.5).toFixed(1));
      const hi = Math.min(7.0, +(oppMax + 0.5).toFixed(1));
      allowedRangeByPeer[p.id] = [lo, hi];
      if (pGen < lo - EPS || pGen > hi + EPS) {
        violations.push({
          peerId: p.id,
          callsign: p.callsign,
          team: p.team,
          gen: pGen,
          oppMaxGen: oppMax,
          allowedMin: lo,
          allowedMax: hi,
        });
      }
    }
  }

  return {
    ok: violations.length === 0,
    mode,
    ruleType: 'GEN_DIFF',
    blueMaxGen,
    redMaxGen,
    overallMaxGen,
    allowedRangeByPeer,
    violations,
  };
}

function makeRoomCode(existingRooms) {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  for (let attempt = 0; attempt < 40; attempt++) {
    let code = '';
    for (let i = 0; i < 5; i++) {
      code += chars[crypto.randomInt(0, chars.length)];
    }
    if (!existingRooms.has(code)) return code;
  }
  return String(Date.now()).slice(-5);
}

function createDominationZones() {
  return [
    { id: 'A', label: 'ALPHA',   pos: [-8500, 2600, 0], radius: 3500, minAlt: 300, maxAlt: 7500, progress: 0, owner: 'NEUTRAL', contested: false, blueIn: 0, redIn: 0 },
    { id: 'B', label: 'BRAVO',   pos: [0,     2800, 0], radius: 3500, minAlt: 300, maxAlt: 7500, progress: 0, owner: 'NEUTRAL', contested: false, blueIn: 0, redIn: 0 },
    { id: 'C', label: 'CHARLIE', pos: [8500,  2600, 0], radius: 3500, minAlt: 300, maxAlt: 7500, progress: 0, owner: 'NEUTRAL', contested: false, blueIn: 0, redIn: 0 },
  ];
}

function createRadarDefenses(owner = 'NEUTRAL') {
  return [
    { id: 'RS_SAM_NW', kind: 'sam', label: '레이더 방공 SAM-1', pos: [-950, 0, -950], hp: 180, hpMax: 180, alive: true, owner },
    { id: 'RS_SAM_NE', kind: 'sam', label: '레이더 방공 SAM-2', pos: [950,  0, -950], hp: 180, hpMax: 180, alive: true, owner },
    { id: 'RS_AAA_SW', kind: 'aaa', label: '레이더 방공 AAA-1', pos: [-950, 0, 950],  hp: 150, hpMax: 150, alive: true, owner },
    { id: 'RS_AAA_SE', kind: 'aaa', label: '레이더 방공 AAA-2', pos: [950,  0, 950],  hp: 150, hpMax: 150, alive: true, owner },
  ];
}

const CONQUEST_MAPS = {
  URBAN_CAPITAL: {
    id: 'URBAN_CAPITAL',
    name: '도시 수도 (URBAN CAPITAL)',
    shortName: '도시 수도',
    subtitle: '고층 마천루 시가전 · 중앙 레이더 점령 후 적 사령부 타격',
    terrain: 'FLAT',
    baseZ: 28000,
    spawnZ: 24500,
    isNaval: false,
  },
  NAVAL_FLEET: {
    id: 'NAVAL_FLEET',
    name: '해상 항모전단 (NAVAL FLEET STRIKE)',
    shortName: '해상 항모전단',
    subtitle: '±42km 대함 해역 · 호위구축함 3척 격침(60초 증원) → 적 기함 항모 타격',
    terrain: 'OCEAN',
    baseZ: 42000,
    spawnZ: 38200,
    isNaval: true,
  },
  MOUNTAIN_FORTRESS: {
    id: 'MOUNTAIN_FORTRESS',
    name: '산악 요새 (MOUNTAIN FORTRESS)',
    shortName: '산악 요새',
    subtitle: '고산 능선 침투전 · 중앙 계곡 레이더 점령 후 요새 사령부 타격',
    terrain: 'MOUNTAIN',
    baseZ: 28000,
    spawnZ: 24500,
    isNaval: false,
  },
  CANYON_CORRIDOR: {
    id: 'CANYON_CORRIDOR',
    name: '협곡 분지 (CANYON CORRIDOR)',
    shortName: '협곡 분지',
    subtitle: '수직 협곡 저공 침투 · 중앙 협곡 레이더 점령 후 적 본진 타격',
    terrain: 'CANYON',
    baseZ: 28000,
    spawnZ: 24500,
    isNaval: false,
  },
};
const CONQUEST_MAP_IDS = Object.keys(CONQUEST_MAPS);
const ESCORT_REINFORCE_DEFAULT_SEC = 120.0; // AB 연료 페널티 보완: 해군 기함 타격 윈도우 2배(120초)

function createNavalEscorts(team, baseZ, reinforceSec = ESCORT_REINFORCE_DEFAULT_SEC) {
  const sign = team === 'BLUE' ? 1 : -1;
  const frontZ = sign * (baseZ - 2600);
  const wingZ = sign * (baseZ - 1900);
  return [
    { id: `ESC_${team}_1`, team, shipType: 'ddg', label: `${team} 이지스 구축함 1번함`, pos: [-1650, 0, wingZ],  hp: 420, hpMax: 420, alive: true, reinforceT: 0, reinforceMaxSec: reinforceSec },
    { id: `ESC_${team}_2`, team, shipType: 'ddg', label: `${team} 이지스 구축함 2번함`, pos: [0,     0, frontZ], hp: 420, hpMax: 420, alive: true, reinforceT: 0, reinforceMaxSec: reinforceSec },
    { id: `ESC_${team}_3`, team, shipType: 'ddg', label: `${team} 이지스 구축함 3번함`, pos: [1650,  0, wingZ],  hp: 420, hpMax: 420, alive: true, reinforceT: 0, reinforceMaxSec: reinforceSec },
  ];
}

const ASM_SLALOM_GATES = [
  { dist: 14500, xOff: 0 },
  { dist: 11400, xOff: 1050 },
  { dist: 8300, xOff: -1050 },
  { dist: 5200, xOff: 900 },
  { dist: 2100, xOff: 0 },
];

function getAsmSlalomCenterX(dzAlong, dirFromBase) {
  if (dzAlong >= ASM_SLALOM_GATES[0].dist) return ASM_SLALOM_GATES[0].xOff * dirFromBase;
  for (let i = 0; i < ASM_SLALOM_GATES.length - 1; i++) {
    const a = ASM_SLALOM_GATES[i], b = ASM_SLALOM_GATES[i + 1];
    if (dzAlong <= a.dist && dzAlong >= b.dist) {
      const f = (a.dist - dzAlong) / Math.max(1, a.dist - b.dist);
      return (a.xOff + (b.xOff - a.xOff) * f) * dirFromBase;
    }
  }
  return 0;
}

function isPointInAsmCorridor(pos, basePos, shooterTeam, spd, strictMode) {
  if (!Array.isArray(pos) || pos.length < 3 || !Array.isArray(basePos) || basePos.length < 3) return false;
  const dirFromBase = shooterTeam === 'BLUE' ? 1 : -1;
  const dzAlong = (pos[2] - basePos[2]) * dirFromBase;
  const centerX = basePos[0] + getAsmSlalomCenterX(dzAlong, dirFromBase);
  const dx = Math.abs(pos[0] - centerX);
  const alt = pos[1];
  const minSpd = strictMode ? 285 : 180;
  if (spd != null && spd < minSpd) return false;
  const maxDx = strictMode ? 1050 : 1450;
  const maxAlt = strictMode ? 1250 : 1550;
  return dzAlong >= 250 && dzAlong <= 15200 && dx <= maxDx && alt >= 15 && alt <= maxAlt;
}

function createCapitalConquestState(baseMaxHp = 12000, mapId = 'URBAN_CAPITAL', escortReinforceSec = ESCORT_REINFORCE_DEFAULT_SEC) {
  const maxHp = clamp(baseMaxHp || 12000, 4000, 40000);
  const mapDef = CONQUEST_MAPS[mapId] || CONQUEST_MAPS.URBAN_CAPITAL;
  const isNaval = !!mapDef.isNaval;
  const baseZ = mapDef.baseZ || 28000;
  const reinforceSec = clamp(escortReinforceSec || ESCORT_REINFORCE_DEFAULT_SEC, 0.2, 300);
  return {
    mapId: mapDef.id,
    mapName: mapDef.name,
    mapShortName: mapDef.shortName,
    mapSubtitle: mapDef.subtitle,
    terrain: mapDef.terrain,
    isNaval,
    baseZ,
    spawnZ: mapDef.spawnZ || 24500,
    strikeWindowT: 0,
    strikeWindowMax: 150, // AB 연료 페널티 보완: 본진 타격 시간 2배 증가 (75초 -> 150초)
    strikeWindowTeam: null,
    _lastAsmAlertMs: { BLUE: 0, RED: 0 },
    bases: {
      BLUE: {
        team: 'BLUE',
        label: isNaval ? 'BLUE 기함 항공모함 (CVN)' : 'BLUE 수도 사령부 HQ',
        pos: [0, 0, baseZ],
        radius: isNaval ? 2600 : 2800,
        hp: maxHp,
        hpMax: maxHp,
        bomberAlerted: false,
        lindwurmAlerted: false,
      },
      RED: {
        team: 'RED',
        label: isNaval ? 'RED 기함 항공모함 (CVN)' : 'RED 수도 사령부 HQ',
        pos: [0, 0, -baseZ],
        radius: isNaval ? 2600 : 2800,
        hp: maxHp,
        hpMax: maxHp,
        bomberAlerted: false,
        lindwurmAlerted: false,
      },
    },
    escorts: isNaval
      ? {
          BLUE: createNavalEscorts('BLUE', baseZ, reinforceSec),
          RED: createNavalEscorts('RED', baseZ, reinforceSec),
        }
      : { BLUE: [], RED: [] },
    radarSite: {
      id: 'RADAR',
      enabled: !isNaval,
      label: mapDef.id === 'CANYON_CORRIDOR'
        ? '협곡 중앙 레이더 사이트'
        : mapDef.id === 'MOUNTAIN_FORTRESS'
          ? '산악 계곡 레이더 요새'
          : '중앙 레이더 사이트',
      pos: [0, 2200, 0],
      groundPos: [0, 0, 0],
      radius: 4500,
      minAlt: 200,
      maxAlt: 8000,
      progress: 0,       // -100 (RED) .. +100 (BLUE)
      owner: 'NEUTRAL',  // 'NEUTRAL' | 'BLUE' | 'RED'
      contested: false,
      blueIn: 0,
      redIn: 0,
      rebuildT: 0,
      defenses: isNaval ? [] : createRadarDefenses('NEUTRAL'),
    },
    runways: {
      BLUE: {
        team: 'BLUE',
        enabled: !isNaval,
        label: 'BLUE 진영 활주로',
        pos: [-1250, 0, baseZ],
        helipadPos: [-1440, 0, baseZ - 260],
        halfL: 1100,
        halfW: 45,
        hp: 2400,
        hpMax: 2400,
        disabledT: 0,
        disableDur: 240,
        repairBoostMul: 1.0,
        repairActiveUntil: 0,
        repairPilot: '',
        craters: [],
      },
      RED: {
        team: 'RED',
        enabled: !isNaval,
        label: 'RED 진영 활주로',
        pos: [-1250, 0, -baseZ],
        helipadPos: [-1440, 0, -baseZ + 260],
        halfL: 1100,
        halfW: 45,
        hp: 2400,
        hpMax: 2400,
        disabledT: 0,
        disableDur: 240,
        repairBoostMul: 1.0,
        repairActiveUntil: 0,
        repairPilot: '',
        craters: [],
      },
    },
    fieldSupplies: [],
    ewBeacons: [],
    laserMarks: [],
    slots: {
      BLUE: { bomberPeerId: null, lindwurmPeerId: null },
      RED:  { bomberPeerId: null, lindwurmPeerId: null },
    },
  };
}

function computeSpawnPoint(room, peer, slotIdx) {
  if (room.rules.mode === 'CAPITAL_CONQUEST') {
    const c = room.match && room.match.conquest;
    const baseSpawnZ = (c && c.spawnZ) || 24500;
    const sideSign = peer.team === 'BLUE' ? 1 : -1;
    const isHeliPeer = HELI_AIRCRAFT.has(String(peer.aircraft || '').toLowerCase());
    if (isHeliPeer && c && c.runways && c.runways[peer.team] && c.runways[peer.team].enabled) {
      const hp = c.runways[peer.team].helipadPos;
      const fz = -sideSign;
      const latOff = ((slotIdx % 3) - 1) * 65;
      return {
        pos: [hp[0] + latOff, 85 + (slotIdx % 3) * 20, hp[2]],
        fwd: [0, 0, fz],
        vel: [0, 0, fz * 26],
      };
    }
    const col = slotIdx % 5;
    const row = Math.floor(slotIdx / 5);
    const x = (col - 2) * (c && c.isNaval ? 1150 : 950);
    const z = sideSign * (baseSpawnZ + row * 1400);
    const alt = isHeliPeer ? 140 + (col % 3) * 30 : ((c && c.isNaval ? 2600 : 2400) + (col % 3) * 220 + row * 180);
    const fz = -sideSign;
    return { pos: [x, alt, z], fwd: [0, 0, fz], vel: [0, 0, fz * (isHeliPeer ? 28 : 245)] };
  }
  const distM = clamp(room.rules.startDistKm || 24, 6, 60) * 500; // half distance from origin
  const alt = 2800 + (slotIdx % 4) * 180;
  if (room.rules.mode === 'FFA') {
    const count = Math.max(2, room.players.size);
    const angle = (slotIdx / count) * Math.PI * 2;
    const x = Math.cos(angle) * distM;
    const z = Math.sin(angle) * distM;
    const fx = -Math.cos(angle);
    const fz = -Math.sin(angle);
    return { pos: [x, alt, z], fwd: [fx, 0, fz], vel: [fx * 240, 0, fz * 240] };
  }
  const sideSign = peer.team === 'BLUE' ? 1 : -1;
  const lat = ((slotIdx % 4) - 1.5) * 900;
  const x = lat;
  const z = sideSign * distM;
  const fz = -sideSign;
  return { pos: [x, alt, z], fwd: [0, 0, fz], vel: [0, 0, fz * 240] };
}

function createMultiplayerEngine(engineOpts = {}) {
  const rooms = new Map();
  const socketsByPeer = new Map();
  const forcedConquestMapQueue = Array.isArray(engineOpts.forcedConquestMapQueue)
    ? engineOpts.forcedConquestMapQueue.slice()
    : [];
  const escortReinforceSec = engineOpts.escortReinforceSec != null
    ? clamp(engineOpts.escortReinforceSec, 0.2, 300)
    : ESCORT_REINFORCE_DEFAULT_SEC;

  function rollConquestMapId(room) {
    if (forcedConquestMapQueue.length > 0) {
      const next = forcedConquestMapQueue.shift();
      if (CONQUEST_MAPS[next]) {
        room.lastConquestMapId = next;
        return next;
      }
    }
    const candidates = CONQUEST_MAP_IDS.filter((id) => id !== room.lastConquestMapId);
    const pool = candidates.length ? candidates : CONQUEST_MAP_IDS;
    const picked = pool[crypto.randomInt(0, pool.length)];
    room.lastConquestMapId = picked;
    return picked;
  }

  function sendJson(ws, payload) {
    if (!ws || ws.readyState !== WebSocket.OPEN) return;
    try {
      ws.send(JSON.stringify(payload));
    } catch {
      // ignore closed socket race
    }
  }

  function broadcastRoom(room, payload, excludePeerId = null) {
    for (const peer of room.players.values()) {
      if (excludePeerId && peer.id === excludePeerId) continue;
      if (peer.ws && peer.connected) sendJson(peer.ws, payload);
    }
  }

  function serializeRoomSummary(room) {
    return {
      roomId: room.id,
      name: room.name,
      hostCallsign: (room.players.get(room.hostId) && room.players.get(room.hostId).callsign) || 'HOST',
      mode: room.rules.mode,
      status: room.status,
      botFill: !!room.rules.botFill,
      playerCount: Array.from(room.players.values()).filter((p) => p.connected).length,
      maxPlayers: room.rules.maxPlayers,
    };
  }

  function serializeConquestState(room) {
    const c = room.match && room.match.conquest;
    if (!c) return null;
    const getCallsign = (pid) => {
      if (!pid) return null;
      const p = room.players.get(pid);
      return p ? p.callsign : null;
    };
    const mkBase = (b) => {
      const pct = b.hpMax > 0 ? +((b.hp / b.hpMax) * 100).toFixed(1) : 0;
      const teamEscorts = (c.escorts && c.escorts[b.team]) || [];
      const aliveEscorts = teamEscorts.filter((e) => e.alive).length;
      return {
        team: b.team,
        label: b.label,
        pos: b.pos,
        radius: b.radius,
        hp: Math.round(b.hp),
        hpMax: Math.round(b.hpMax),
        pct,
        bomberUnlocked: pct <= 20.0,
        lindwurmUnlocked: pct <= 5.0,
        escortsAlive: aliveEscorts,
        escortsTotal: teamEscorts.length,
        carrierVulnerable: c.isNaval ? aliveEscorts === 0 : false,
      };
    };
    const mkEscort = (e) => ({
      id: e.id,
      team: e.team,
      shipType: e.shipType || 'ddg',
      label: e.label,
      pos: e.pos,
      hp: Math.round(e.hp),
      hpMax: Math.round(e.hpMax),
      alive: !!e.alive,
      reinforceT: +(e.reinforceT || 0).toFixed(1),
      reinforceMaxSec: e.reinforceMaxSec || ESCORT_REINFORCE_DEFAULT_SEC,
    });
    const rs = c.radarSite;
    const blueEscorts = (c.escorts && c.escorts.BLUE) || [];
    const redEscorts = (c.escorts && c.escorts.RED) || [];
    return {
      mapId: c.mapId || 'URBAN_CAPITAL',
      mapName: c.mapName || CONQUEST_MAPS.URBAN_CAPITAL.name,
      mapShortName: c.mapShortName || CONQUEST_MAPS.URBAN_CAPITAL.shortName,
      mapSubtitle: c.mapSubtitle || CONQUEST_MAPS.URBAN_CAPITAL.subtitle,
      terrain: c.terrain || 'FLAT',
      isNaval: !!c.isNaval,
      baseZ: c.baseZ || 28000,
      bases: {
        BLUE: mkBase(c.bases.BLUE),
        RED: mkBase(c.bases.RED),
      },
      escorts: {
        BLUE: blueEscorts.map(mkEscort),
        RED: redEscorts.map(mkEscort),
      },
      aliveEscorts: {
        BLUE: blueEscorts.filter((e) => e.alive).length,
        RED: redEscorts.filter((e) => e.alive).length,
      },
      strikeWindowT: +(c.strikeWindowT || 0).toFixed(1),
      strikeWindowMax: c.strikeWindowMax || 75,
      strikeWindowTeam: c.strikeWindowTeam || null,
      runways: c.runways ? {
        BLUE: {
          team: 'BLUE',
          enabled: !!c.runways.BLUE.enabled,
          label: c.runways.BLUE.label,
          pos: c.runways.BLUE.pos,
          helipadPos: c.runways.BLUE.helipadPos,
          halfL: c.runways.BLUE.halfL,
          halfW: c.runways.BLUE.halfW,
          hp: Math.round(c.runways.BLUE.hp),
          hpMax: Math.round(c.runways.BLUE.hpMax),
          disabledT: +(c.runways.BLUE.disabledT || 0).toFixed(1),
          disableDur: c.runways.BLUE.disableDur || 240,
          repairBoostMul: c.runways.BLUE.repairBoostMul || 1.0,
          repairPilot: c.runways.BLUE.repairPilot || '',
          craters: c.runways.BLUE.craters || [],
        },
        RED: {
          team: 'RED',
          enabled: !!c.runways.RED.enabled,
          label: c.runways.RED.label,
          pos: c.runways.RED.pos,
          helipadPos: c.runways.RED.helipadPos,
          halfL: c.runways.RED.halfL,
          halfW: c.runways.RED.halfW,
          hp: Math.round(c.runways.RED.hp),
          hpMax: Math.round(c.runways.RED.hpMax),
          disabledT: +(c.runways.RED.disabledT || 0).toFixed(1),
          disableDur: c.runways.RED.disableDur || 240,
          repairBoostMul: c.runways.RED.repairBoostMul || 1.0,
          repairPilot: c.runways.RED.repairPilot || '',
          craters: c.runways.RED.craters || [],
        },
      } : null,
      fieldSupplies: (c.fieldSupplies || []).map((z) => ({
        id: z.id, team: z.team, pos: z.pos, radius: z.radius,
        pilot: z.pilot || '', ttlSec: +Math.max(0, (z.expiresAt - Date.now()) / 1000).toFixed(1),
      })),
      ewBeacons: (c.ewBeacons || []).map((z) => ({
        id: z.id, team: z.team, pos: z.pos, radius: z.radius,
        pilot: z.pilot || '', ttlSec: +Math.max(0, (z.expiresAt - Date.now()) / 1000).toFixed(1),
      })),
      laserMarks: (c.laserMarks || []).map((lm) => ({
        id: lm.id, team: lm.team, pilotId: lm.pilotId, pilot: lm.pilot || '',
        pos: lm.pos, targetId: lm.targetId || '', targetLabel: lm.targetLabel || '',
        ttlSec: +Math.max(0, (lm.expiresAt - Date.now()) / 1000).toFixed(1),
      })),
      radarSite: {
        id: rs.id,
        enabled: rs.enabled !== false,
        label: rs.label,
        pos: rs.pos,
        groundPos: rs.groundPos,
        radius: rs.radius,
        minAlt: rs.minAlt,
        maxAlt: rs.maxAlt,
        progress: +rs.progress.toFixed(1),
        owner: rs.owner,
        contested: !!rs.contested,
        blueIn: rs.blueIn || 0,
        redIn: rs.redIn || 0,
        aliveDefenses: rs.defenses.filter((d) => d.alive).length,
        totalDefenses: rs.defenses.length,
        defenses: rs.defenses.map((d) => ({
          id: d.id,
          kind: d.kind,
          label: d.label,
          pos: d.pos,
          hp: Math.round(d.hp),
          hpMax: Math.round(d.hpMax),
          alive: !!d.alive,
          owner: d.owner,
        })),
      },
      slots: {
        BLUE: {
          bomberPeerId: c.slots.BLUE.bomberPeerId,
          bomberCallsign: getCallsign(c.slots.BLUE.bomberPeerId),
          lindwurmPeerId: c.slots.BLUE.lindwurmPeerId,
          lindwurmCallsign: getCallsign(c.slots.BLUE.lindwurmPeerId),
        },
        RED: {
          bomberPeerId: c.slots.RED.bomberPeerId,
          bomberCallsign: getCallsign(c.slots.RED.bomberPeerId),
          lindwurmPeerId: c.slots.RED.lindwurmPeerId,
          lindwurmCallsign: getCallsign(c.slots.RED.lindwurmPeerId),
        },
      },
      budgetCap: CONQUEST_TEAM_COST_BUDGET,
      teamBudgets: validateGenerationBalance(Array.from(room.players.values()), 'CAPITAL_CONQUEST', room.rules).teams,
    };
  }

  function buildTeamSquadrons(room, balance) {
    const out = { BLUE: [], RED: [] };
    if (!room || room.rules.mode !== 'CAPITAL_CONQUEST') return out;
    const names = ['ALPHA', 'BRAVO', 'CHARLIE', 'DELTA'];
    const roleOrder = { FIGHTER: 0, MULTIROLE: 1, ATTACK: 2, BOMBER: 3, LINDWURM: 3, NUKE: 1 };
    const list = Array.from(room.players.values());
    for (const team of ['BLUE', 'RED']) {
      const humans = list
        .filter((p) => p.team === team && !p.isAwacs)
        .map((p) => ({
          id: p.id,
          callsign: p.callsign,
          aircraft: p.aircraft || 'f16',
          role: resolveAircraftRole(p.aircraft),
          gen: resolveAircraftGen(p.aircraft, p.gen),
          isAi: false,
          record: (p.careerWins || 0) * 100 + (p.careerKills || 0) * 10 + (p.score || 0),
        }));
      const budgetMap = (balance && (balance.teams || balance.teamBudgets)) || null;
      const teamBots = (budgetMap && budgetMap[team] && Array.isArray(budgetMap[team].bots))
        ? budgetMap[team].bots.map((b, bi) => ({
            id: `AI_${team}_${b.slot != null ? b.slot : bi}`,
            callsign: `${team}-AI-${(b.slot != null ? b.slot : bi) + 1}`,
            aircraft: b.acKey || b.code || 'f16',
            role: resolveAircraftRole(b.acKey || b.code),
            gen: b.cost || resolveAircraftGen(b.acKey || b.code),
            isAi: true,
            botSlot: b.slot != null ? b.slot : bi,
            record: 0,
          }))
        : [];
      const members = [...humans, ...teamBots].sort((a, b) => {
        const ra = roleOrder[a.role] != null ? roleOrder[a.role] : 1;
        const rb = roleOrder[b.role] != null ? roleOrder[b.role] : 1;
        if (ra !== rb) return ra - rb;
        return (b.gen || 0) - (a.gen || 0);
      });
      for (let i = 0; i < members.length; i += 4) {
        const chunk = members.slice(i, i + 4);
        const sqIdx = out[team].length;
        const humanChunk = chunk.filter((m) => !m.isAi);
        let leader = chunk[0];
        if (humanChunk.length > 0) {
          // 유저가 있는 편대: 가장 전적이 좋은 유저가 편대장
          leader = humanChunk.slice().sort((a, b) => (b.record || 0) - (a.record || 0))[0];
        } else {
          // AI 편대: 최고 단계(세대)의 공중우세기 탑승 AI가 편대장 (없으면 최고 세대 AI)
          const fighters = chunk.filter((m) => m.role === 'FIGHTER');
          const pool = fighters.length ? fighters : chunk;
          leader = pool.slice().sort((a, b) => (b.gen || 0) - (a.gen || 0))[0];
        }
        out[team].push({
          id: `${team}_SQ_${sqIdx + 1}`,
          name: `${names[sqIdx] || ('SQ-' + (sqIdx + 1))} 편대`,
          team,
          leaderId: leader ? leader.id : null,
          leaderCallsign: leader ? leader.callsign : '',
          leaderIsAi: !!(leader && leader.isAi),
          members: chunk,
        });
      }
    }
    return out;
  }

  function serializeRoomState(room) {
    const list = Array.from(room.players.values());
    const balance = validateGenerationBalance(list, room.rules.mode, room.rules);
    const squadrons = buildTeamSquadrons(room, balance);
    return {
      type: 'room:state',
      roomId: room.id,
      name: room.name,
      hostId: room.hostId,
      status: room.status,
      countdownT: room.countdownT,
      rules: Object.assign({}, room.rules),
      balance,
      squadrons,
      awacs: {
        candidates: room.awacsCandidates || { BLUE: [], RED: [] },
        commander: room.awacsCommander || { BLUE: null, RED: null },
        awacsType: room.awacsType || { BLUE: 'e737', RED: 'a100' },
        votes: room.awacsVotes || { BLUE: {}, RED: {} },
      },
      players: list.map((p) => ({
        id: p.id,
        callsign: p.callsign,
        skinId: p.skinId || 'default',
        flameId: p.flameId || 'default',
        titleTag: p.titleTag || '',
        team: p.team,
        aircraft: p.aircraft,
        baseAircraft: p.baseAircraft || null,
        role: resolveAircraftRole(p.aircraft),
        gen: resolveAircraftGen(p.aircraft, p.gen),
        cost: resolveAircraftGen(getConquestPlayerBudgetAircraft(p), p.gen),
        presetIdx: p.presetIdx || 0,
        customLoadout: p.customLoadout || null,
        ready: !!p.ready,
        connected: !!p.connected,
        pingMs: p.pingMs || 0,
        kills: p.kills || 0,
        deaths: p.deaths || 0,
        assists: p.assists || 0,
        score: Math.round(p.score || 0),
        capPts: Math.round(p.capPts || 0),
        baseDmg: Math.round(p.baseDmg || 0),
        a2aStreak: p.a2aStreak || 0,
        nukeReady: !!p.nukeReady,
        pendingAircraft: p.pendingAircraft || null,
        alive: !!p.alive,
        hp: Math.round(p.hp || 0),
        hpMax: Math.round(p.hpMax || 150),
        respawnT: +(p.respawnT || 0).toFixed(1),
      })),
      match: room.match ? serializeMatchMeta(room) : null,
    };
  }

  function serializeMatchMeta(room) {
    const m = room.match;
    if (!m) return null;
    return {
      mode: room.rules.mode,
      elapsedSec: +m.elapsedSec.toFixed(1),
      timeLeftSec: +Math.max(0, room.rules.timeLimitSec - m.elapsedSec).toFixed(1),
      scores: Object.assign({}, m.scores),
      tickets: {
        BLUE: +Math.max(0, m.tickets.BLUE).toFixed(1),
        RED: +Math.max(0, m.tickets.RED).toFixed(1),
      },
      bleedTeam: m.bleedTeam || null,
      bleedRate: m.bleedRate || 0,
      zones: (m.zones || []).map((z) => ({
        id: z.id,
        label: z.label,
        pos: z.pos,
        radius: z.radius,
        minAlt: z.minAlt,
        maxAlt: z.maxAlt,
        progress: +z.progress.toFixed(1),
        owner: z.owner,
        contested: !!z.contested,
        blueIn: z.blueIn || 0,
        redIn: z.redIn || 0,
      })),
      conquest: m.conquest ? serializeConquestState(room) : null,
      winner: m.winner || null,
      winReason: m.winReason || '',
    };
  }

  function autoAssignTeam(room) {
    if (room.rules.mode === 'FFA') return 'FFA';
    let b = 0;
    let r = 0;
    for (const p of room.players.values()) {
      if (p.team === 'BLUE') b++;
      else if (p.team === 'RED') r++;
    }
    return b <= r ? 'BLUE' : 'RED';
  }

  function reassignTeamsForMode(room) {
    if (room.rules.mode === 'FFA') {
      for (const p of room.players.values()) p.team = 'FFA';
    } else {
      let i = 0;
      for (const p of room.players.values()) {
        if (p.team !== 'BLUE' && p.team !== 'RED') {
          p.team = i % 2 === 0 ? 'BLUE' : 'RED';
        }
        i++;
      }
    }
  }

  function releaseEmergencySlotsForPeer(room, peerId) {
    if (!room || !room.match || !room.match.conquest || !peerId) return;
    const slots = room.match.conquest.slots;
    for (const side of ['BLUE', 'RED']) {
      if (slots[side].bomberPeerId === peerId) slots[side].bomberPeerId = null;
      if (slots[side].lindwurmPeerId === peerId) slots[side].lindwurmPeerId = null;
    }
  }

  function awardAirToAirKillStreak(room, killer) {
    if (!room || !room.match || room.rules.mode !== 'CAPITAL_CONQUEST' || !killer) return;
    killer.a2aStreak = (killer.a2aStreak || 0) + 1;
    if (killer.a2aStreak >= NUKE_STREAK_REQ && !killer.nukeReady) {
      killer.nukeReady = true;
      broadcastRoom(room, {
        type: 'conquest:alert',
        kind: 'NUKE_READY',
        team: killer.team,
        peerId: killer.id,
        callsign: killer.callsign,
        text: `☢ ${killer.callsign} 공대공 ${NUKE_STREAK_REQ}연속 킬 달성! F-35C NUKE 출격 인가 (사용 전까지 유지)`,
      });
    }
  }

  function startMatchNow(room) {
    room.status = 'PLAYING';
    room.countdownT = 0;
    const isDom = room.rules.mode === 'DOMINATION';
    const isConquest = room.rules.mode === 'CAPITAL_CONQUEST';
    const startTkt = clamp(room.rules.startTickets || 16, 4, 200);
    const conquestMapId = isConquest ? rollConquestMapId(room) : null;
    room.match = {
      elapsedSec: 0,
      scores: { BLUE: 0, RED: 0 },
      tickets: { BLUE: startTkt, RED: startTkt },
      bleedTeam: null,
      bleedRate: 0,
      zones: isDom ? createDominationZones() : [],
      conquest: isConquest ? createCapitalConquestState(room.rules.baseMaxHp || 12000, conquestMapId, escortReinforceSec) : null,
      winner: null,
      winReason: '',
      firstNukeTeam: null,
      retaliationNukeDone: false,
      aiRoster: new Map(),
      aiAwacs: {},
      seenEventIds: new Set(),
      eventOrder: [],
      seed: crypto.randomInt(1000, 999999),
    };
    // 컨퀘스트 모드: 팀에 인간 AWACS 지휘관이 없으면 AI AWACS 자동 착임 (플레이어 동등 판정)
    if (isConquest) {
      if (!room.awacsCommander) room.awacsCommander = { BLUE: null, RED: null };
      if (!room.awacsType) room.awacsType = { BLUE: 'e737', RED: 'a100' };
      for (const tm of ['BLUE', 'RED']) {
        const cmdId = room.awacsCommander[tm];
        const hasHumanCmd = !!(cmdId && room.players.has(cmdId));
        if (!hasHumanCmd) {
          const awT = room.awacsType[tm] || (tm === 'RED' ? 'a100' : 'e737');
          room.match.aiAwacs[tm] = {
            id: `AI_AWACS_${tm}`,
            callsign: tm === 'BLUE' ? 'AWACS SKYEYE' : 'AWACS LONGBOW',
            titleTag: 'AI 지휘관',
            team: tm,
            aircraft: awT,
            role: 'SPECIAL',
            isBot: true,
            isAwacs: true,
            kills: 0,
            deaths: 0,
            assists: 0,
            score: 0,
            capPts: 0,
            baseDmg: 0,
            telemetry: { awacsResupplied: 0, awacsEsmSec: 0, isAwacs: true },
            badges: {},
          };
        }
      }
    }

    const teamCounters = { BLUE: 0, RED: 0, FFA: 0 };
    for (const p of room.players.values()) {
      const idx = teamCounters[p.team] || 0;
      teamCounters[p.team] = idx + 1;
      // In Capital Conquest, disallow launching directly in emergency bombers/nuke at t=0
      if (isConquest && getSpecialConquestAssetKind(p.aircraft)) {
        p.aircraft = 'f16';
        p.gen = resolveAircraftGen('f16', 4.0);
        p.hpMax = 160;
      }
      const sp = computeSpawnPoint(room, p, idx);
      p.pos = sp.pos.slice();
      p.fwd = sp.fwd.slice();
      p.up = [0, 1, 0];
      p.vel = sp.vel.slice();
      p.spd = 240;
      p.hpMax = clamp(p.hpMax || 160, 80, 900);
      p.hp = p.hpMax;
      p.alive = true;
      p.ravenCoreDetached = false;
      p.respawnT = 0;
      p.kills = 0;
      p.deaths = 0;
      p.assists = 0;
      p.score = 0;
      p.capPts = 0;
      p.baseDmg = 0;
      p.a2aStreak = 0;
      p.nukeReady = false;
      p.nukeDropped = false;
      p.lindwurmSortieBaseDmg = 0;
      p.badges = {};
      p.telemetry = null;
      p.pendingAircraft = null;
      p.pendingHpMax = null;
      p.pendingPresetIdx = null;
      p.pendingCustomLoadout = undefined;
      p.bypassGenBalance = false;
      p.baseAircraft = p.aircraft;
      p.baseHpMax = p.hpMax;
      p.basePresetIdx = p.presetIdx || 0;
      p.baseCustomLoadout = p.customLoadout || null;
      p.damageBy = new Map();
      p.rg = null;
      p.lockTargetId = null;
      p.spawnSlot = idx;
    }

    broadcastRoom(room, {
      type: 'match:start',
      roomId: room.id,
      seed: room.match.seed,
      rules: room.rules,
      match: serializeMatchMeta(room),
      spawns: Array.from(room.players.values()).map((p) => ({
        id: p.id,
        callsign: p.callsign,
        skinId: p.skinId || 'default',
        flameId: p.flameId || 'default',
        titleTag: p.titleTag || '',
        team: p.team,
        aircraft: p.aircraft,
        baseAircraft: p.baseAircraft || p.aircraft,
        role: resolveAircraftRole(p.aircraft),
        gen: resolveAircraftGen(p.aircraft, p.gen),
        presetIdx: p.presetIdx || 0,
        customLoadout: p.customLoadout || null,
        pos: p.pos,
        fwd: p.fwd,
        vel: p.vel,
        hp: p.hp,
        hpMax: p.hpMax,
      })),
    });
    broadcastRoom(room, serializeRoomState(room));
  }

  function finishMatch(room, winner, winReason) {
    if (!room.match || room.status === 'FINISHED') return;
    room.status = 'FINISHED';
    room.match.winner = winner;
    room.match.winReason = winReason;
    for (const p of room.players.values()) {
      p.ready = false;
      p.bypassGenBalance = false;
      p.pendingAircraft = null;
      if (room.rules.mode === 'CAPITAL_CONQUEST' && getSpecialConquestAssetKind(p.aircraft) && p.baseAircraft) {
        p.aircraft = p.baseAircraft;
        p.gen = resolveAircraftGen(p.aircraft, 4.0);
        p.hpMax = p.baseHpMax || 160;
      }
    }
    const humanPlayers = Array.from(room.players.values()).filter((p) => !p.isBot && p.connected !== false);
    const humanCount = Math.max(1, humanPlayers.length);
    const humanRows = Array.from(room.players.values()).map((p) => ({
      id: p.id,
      callsign: p.callsign,
      titleTag: p.titleTag || '',
      team: p.team,
      aircraft: p.aircraft,
      role: resolveAircraftRole(p.aircraft),
      isBot: false,
      isAwacs: !!p.isAwacs,
      kills: p.kills,
      deaths: p.deaths,
      assists: p.assists,
      score: Math.round(p.score),
      capPts: Math.round(p.capPts),
      baseDmg: Math.round(p.baseDmg || 0),
      telemetry: p.telemetry || null,
      badges: p.badges || {},
    }));
    const aiRows = [];
    const seenIds = new Set(humanRows.map((r) => r.id));
    if (room.match.aiRoster && room.match.aiRoster.size) {
      for (const bot of room.match.aiRoster.values()) {
        if (!bot || !bot.id || seenIds.has(bot.id)) continue;
        seenIds.add(bot.id);
        aiRows.push(bot);
      }
    }
    if (room.match.aiAwacs) {
      for (const tm of ['BLUE', 'RED']) {
        const aw = room.match.aiAwacs[tm];
        if (aw && !seenIds.has(aw.id)) {
          seenIds.add(aw.id);
          aiRows.push(aw);
        }
      }
    }
    const combinedBoard = humanRows.concat(aiRows).sort((a, b) => b.score - a.score || b.kills - a.kills);
    broadcastRoom(room, {
      type: 'match:over',
      roomId: room.id,
      winner,
      winReason,
      humanCount,
      match: serializeMatchMeta(room),
      scoreboard: combinedBoard,
    });
    broadcastRoom(room, serializeRoomState(room));
  }

  function recordEventId(room, eventId) {
    if (!room.match || !eventId) return true;
    const key = String(eventId).slice(0, 80);
    if (room.match.seenEventIds.has(key)) return false;
    room.match.seenEventIds.add(key);
    room.match.eventOrder.push(key);
    if (room.match.eventOrder.length > 600) {
      const old = room.match.eventOrder.shift();
      if (old) room.match.seenEventIds.delete(old);
    }
    return true;
  }

  function checkVictoryConditions(room) {
    if (!room.match || room.status !== 'PLAYING') return;
    const m = room.match;
    const mode = room.rules.mode;
    const allPlayers = Array.from(room.players.values());

    if (mode === 'TDM') {
      const goal = clamp(room.rules.targetKills || 15, 1, 200);
      if (m.scores.BLUE >= goal) return finishMatch(room, 'BLUE', `BLUE 팀 목표 ${goal}킬 달성`);
      if (m.scores.RED >= goal) return finishMatch(room, 'RED', `RED 팀 목표 ${goal}킬 달성`);
    } else if (mode === 'FFA') {
      const goalScore = clamp(room.rules.targetKills || 10, 1, 200) * 100;
      const leader = allPlayers.slice().sort((a, b) => b.score - a.score || b.kills - a.kills)[0];
      if (leader && leader.score >= goalScore) {
        return finishMatch(room, leader.id, `${leader.callsign} 목표 점수(${goalScore}pt) 달성`);
      }
    } else if (mode === 'TDM_TICKET' || mode === 'DOMINATION') {
      const blueAlive = allPlayers.filter((p) => p.team === 'BLUE' && p.alive).length;
      const redAlive = allPlayers.filter((p) => p.team === 'RED' && p.alive).length;
      if (mode === 'DOMINATION') {
        if (m.tickets.BLUE <= 0 && m.tickets.RED <= 0) return finishMatch(room, 'DRAW', '양 팀 티켓 동시 소진');
        if (m.tickets.BLUE <= 0) return finishMatch(room, 'RED', 'BLUE 팀 티켓 소진 (거점/리스폰)');
        if (m.tickets.RED <= 0) return finishMatch(room, 'BLUE', 'RED 팀 티켓 소진 (거점/리스폰)');
      } else {
        // TDM_TICKET: tickets <= 0 blocks respawns; when remaining alive aircraft also fall, team loses
        const blueHasPlayers = allPlayers.some((p) => p.team === 'BLUE');
        const redHasPlayers = allPlayers.some((p) => p.team === 'RED');
        if (m.tickets.BLUE <= 0 && ((blueHasPlayers && blueAlive === 0) || (!blueHasPlayers && room.rules.botFill))) {
          return finishMatch(room, 'RED', 'BLUE 팀 리스폰 티켓 소진 및 전멸');
        }
        if (m.tickets.RED <= 0 && ((redHasPlayers && redAlive === 0) || (!redHasPlayers && room.rules.botFill))) {
          return finishMatch(room, 'BLUE', 'RED 팀 리스폰 티켓 소진 및 전멸');
        }
      }
    } else if (mode === 'CAPITAL_CONQUEST' && m.conquest) {
      const bHp = m.conquest.bases.BLUE.hp;
      const rHp = m.conquest.bases.RED.hp;
      const naval = !!m.conquest.isNaval;
      if (bHp <= 0 && rHp <= 0) return finishMatch(room, 'DRAW', naval ? '양 진영 기함 항공모함 동시 격침' : '양 진영 본진 동시 파괴');
      if (rHp <= 0) return finishMatch(room, 'BLUE', naval ? 'RED 기함 항공모함(CVN) 격침 — BLUE 승리!' : 'RED 수도 사령부 본진 완전 파괴 — BLUE 승리!');
      if (bHp <= 0) return finishMatch(room, 'RED', naval ? 'BLUE 기함 항공모함(CVN) 격침 — RED 승리!' : 'BLUE 수도 사령부 본진 완전 파괴 — RED 승리!');
    }

    if (m.elapsedSec >= (room.rules.timeLimitSec || 600)) {
      if (mode === 'CAPITAL_CONQUEST' && m.conquest) {
        const bPct = m.conquest.bases.BLUE.hp / Math.max(1, m.conquest.bases.BLUE.hpMax);
        const rPct = m.conquest.bases.RED.hp / Math.max(1, m.conquest.bases.RED.hpMax);
        if (bPct > rPct + 0.0001) return finishMatch(room, 'BLUE', `시간 종료 — BLUE 본진 잔여 내구도 우세 (${(bPct * 100).toFixed(1)}% vs ${(rPct * 100).toFixed(1)}%)`);
        if (rPct > bPct + 0.0001) return finishMatch(room, 'RED', `시간 종료 — RED 본진 잔여 내구도 우세 (${(rPct * 100).toFixed(1)}% vs ${(bPct * 100).toFixed(1)}%)`);
        return finishMatch(room, 'DRAW', '시간 종료 — 본진 내구도 동률 무승부');
      }
      if (mode === 'FFA') {
        const sorted = allPlayers.slice().sort((a, b) => b.score - a.score || b.kills - a.kills);
        const top = sorted[0];
        if (!top || (sorted[1] && sorted[1].score === top.score)) {
          return finishMatch(room, 'DRAW', '시간 종료 — 동점 무승부');
        }
        return finishMatch(room, top.id, `시간 종료 — ${top.callsign} 최다 득점 승리`);
      }
      if (mode === 'TDM') {
        if (m.scores.BLUE > m.scores.RED) return finishMatch(room, 'BLUE', '시간 종료 — BLUE 팀 우세');
        if (m.scores.RED > m.scores.BLUE) return finishMatch(room, 'RED', '시간 종료 — RED 팀 우세');
        return finishMatch(room, 'DRAW', '시간 종료 — 무승부');
      }
      if (m.tickets.BLUE > m.tickets.RED) return finishMatch(room, 'BLUE', '시간 종료 — BLUE 팀 잔여 티켓 우세');
      if (m.tickets.RED > m.tickets.BLUE) return finishMatch(room, 'RED', '시간 종료 — RED 팀 잔여 티켓 우세');
      return finishMatch(room, 'DRAW', '시간 종료 — 무승부');
    }
  }

  function tryServerRavenDetach(room, victim, reason) {
    if (!room || !room.match || !victim || !victim.alive) return false;
    if (String(victim.aircraft || '').toLowerCase() !== 'adf11f' || victim.ravenCoreDetached) return false;
    victim.ravenCoreDetached = true;
    const coreHp = Math.max(1, Math.round((victim.hpMax || 230) * 0.45));
    victim.hp = coreHp;
    broadcastRoom(room, {
      type: 'raven:detached',
      peerId: victim.id,
      callsign: victim.callsign,
      team: victim.team,
      hp: coreHp,
      hpMax: victim.hpMax || 230,
      reason: cleanStr(reason, 60, 'CRITICAL DAMAGE'),
      pos: victim.pos ? victim.pos.slice() : null,
    });
    return true;
  }

  function handlePeerDowned(room, victim, killer, weaponLabel) {
    if (!room.match || !victim || !victim.alive) return;
    const m = room.match;
    victim.alive = false;
    victim.hp = 0;
    victim.deaths = (victim.deaths || 0) + 1;
    victim.rg = null;

    // Reset current unbroken A2A streak on death, but preserve nukeReady until actually deployed!
    victim.a2aStreak = 0;
    victim.lindwurmSortieBaseDmg = 0;
    if (room.rules.mode === 'CAPITAL_CONQUEST') {
      releaseEmergencySlotsForPeer(room, victim.id);
      // Revert back to locked base aircraft & loadout if shot down in an emergency bomber, Lindwurm, or nuke jet
      if (getSpecialConquestAssetKind(victim.aircraft) && victim.baseAircraft) {
        victim.aircraft = victim.baseAircraft;
        victim.gen = resolveAircraftGen(victim.aircraft, 4.0);
        victim.hpMax = victim.baseHpMax || 160;
        victim.presetIdx = victim.basePresetIdx != null ? victim.basePresetIdx : (victim.presetIdx || 0);
        victim.customLoadout = victim.baseCustomLoadout !== undefined ? victim.baseCustomLoadout : null;
        victim.bypassGenBalance = false;
      }
    }

    const mode = room.rules.mode;
    const isTicketMode = mode === 'TDM_TICKET' || mode === 'DOMINATION';

    const victimWasAsm = !!victim.asmActive;
    victim.asmActive = false;
    victim.asmGates = 0;
    victim.ewJamming = false;
    victim.ravenCoreDetached = false;
    victim.dfmTargetId = null;

    if (killer && killer.isAi) {
      if (mode !== 'FFA' && (killer.team === 'BLUE' || killer.team === 'RED') && killer.team !== victim.team) {
        m.scores[killer.team] = (m.scores[killer.team] || 0) + 1;
      }
    } else if (killer && killer.id !== victim.id) {
      killer.kills = (killer.kills || 0) + 1;
      killer.score = (killer.score || 0) + 100;
      if (mode !== 'FFA' && (killer.team === 'BLUE' || killer.team === 'RED')) {
        m.scores[killer.team] = (m.scores[killer.team] || 0) + 1;
      }
      awardAirToAirKillStreak(room, killer);
      if (!m.firstBloodId) {
        m.firstBloodId = killer.id;
        killer.badges = killer.badges || {};
        killer.badges.firstBlood = true;
      }
      if (victim && victim.aircraft === NUKE_KEY && !victim.nukeDropped && killer.team !== victim.team) {
        killer.badges = killer.badges || {};
        killer.badges.denuke = true;
        if (m.firstNukeTeam === killer.team && !m.retaliationNukeDone) {
          killer.badges.uad = true;
        }
      }
      // 정찰기 관련 킬 훈장: 암전(Blackout) / 깜짝 선물(정찰기 vs 정찰기) / 반격(정찰기 vs 요격기)
      if (victim && killer.team !== victim.team) {
        const vAc = String(victim.aircraft || '').toLowerCase();
        const kAc = String(killer.aircraft || '').toLowerCase();
        const vRecon = RECON_AIRCRAFT.has(vAc);
        const kRecon = RECON_AIRCRAFT.has(kAc);
        if (vRecon) {
          killer.badges = killer.badges || {};
          killer.badges.blackout = true;
          if (kRecon) killer.badges.reconVsRecon = true;
        }
        if (kRecon && INTERCEPTOR_AIRCRAFT.has(vAc)) {
          killer.badges = killer.badges || {};
          killer.badges.reconCounter = true;
        }
      }
      if (victim && victim.aircraft === LINDWURM_KEY && killer.team !== victim.team) {
        killer.badges = killer.badges || {};
        killer.badges.giantSlayer = true;
      }
      if (mode === 'CAPITAL_CONQUEST' && victimWasAsm && killer.team !== victim.team) {
        killer.score = (killer.score || 0) + 150;
        broadcastRoom(room, {
          type: 'conquest:alert',
          kind: 'ASM_INTERCEPTED',
          team: killer.team,
          peerId: killer.id,
          callsign: killer.callsign,
          text: `🛡 ${killer.callsign} — ASM 침투 적기(${victim.callsign}) 요격 성공! (+150 PT 방어 보너스)`,
        });
      }
      // Award assists to other recent attackers
      if (victim.damageBy) {
        for (const [attId, dmg] of victim.damageBy.entries()) {
          if (attId === killer.id || dmg < 15) continue;
          const helper = room.players.get(attId);
          if (helper && (mode === 'FFA' || helper.team !== victim.team)) {
            helper.assists = (helper.assists || 0) + 1;
            helper.score = (helper.score || 0) + 35;
          }
        }
      }
    }
    if (victim.damageBy) victim.damageBy.clear();

    // Determine whether victim can respawn (ticket modes require >= 1 ticket to respawn)
    let canRespawn = true;
    if (isTicketMode && (victim.team === 'BLUE' || victim.team === 'RED')) {
      canRespawn = m.tickets[victim.team] >= 1;
    }
    victim.holdRespawn = false;
    let baseRespawn = clamp(room.rules.respawnSec || (mode === 'CAPITAL_CONQUEST' ? CONQUEST_RESPAWN_SEC : 5.0), 2.0, 30.0);
    // 아군 진영 활주로 마비 시 고정익 긴급 출격 +5초 지연 (헬리콥터는 독립 헬리패드 운용으로 면제)
    if (mode === 'CAPITAL_CONQUEST' && m.conquest && m.conquest.runways && m.conquest.runways[victim.team]) {
      const myRw = m.conquest.runways[victim.team];
      const isHeliVictim = HELI_AIRCRAFT.has(String(victim.aircraft || '').toLowerCase());
      if (myRw.enabled && myRw.disabledT > 0 && !isHeliVictim) {
        baseRespawn = clamp(baseRespawn + 5.0, 2.0, 35.0);
      }
    }
    victim.respawnT = canRespawn ? baseRespawn : -1;

    broadcastRoom(room, {
      type: 'player:killed',
      roomId: room.id,
      victimId: victim.id,
      victimCallsign: victim.callsign,
      victimTeam: victim.team,
      victimBaseAircraft: victim.baseAircraft || victim.aircraft,
      killerId: killer ? killer.id : null,
      killerCallsign: killer ? killer.callsign : 'TERRAIN',
      killerTeam: killer ? killer.team : null,
      killerIsAi: !!(killer && killer.isAi),
      weapon: cleanStr(weaponLabel, 40, 'MISSILE'),
      respawnT: victim.respawnT,
      match: serializeMatchMeta(room),
    });

    checkVictoryConditions(room);
  }

  function stepDominationAndTickets(room, dt) {
    const m = room.match;
    if (!m || room.rules.mode !== 'DOMINATION') return;
    let blueZones = 0;
    let redZones = 0;

    for (const z of m.zones) {
      let bIn = 0;
      let rIn = 0;
      const bPilots = [];
      const rPilots = [];
      for (const p of room.players.values()) {
        if (!p.alive || !p.pos) continue;
        const dx = p.pos[0] - z.pos[0];
        const dz = p.pos[2] - z.pos[2];
        const alt = p.pos[1];
        if (dx * dx + dz * dz <= z.radius * z.radius && alt >= z.minAlt && alt <= z.maxAlt) {
          if (p.team === 'BLUE') { bIn++; bPilots.push(p); }
          else if (p.team === 'RED') { rIn++; rPilots.push(p); }
        }
      }
      z.blueIn = bIn;
      z.redIn = rIn;
      z.contested = bIn > 0 && rIn > 0;
      const diff = bIn - rIn;
      if (diff !== 0) {
        const prevOwner = z.owner;
        const rate = (7.5 + 3.5 * Math.min(3, Math.abs(diff) - 1)) * dt;
        const dir = diff > 0 ? 1 : -1;
        const prevProg = z.progress;
        z.progress = clamp(z.progress + dir * rate, -100, 100);
        const contributors = dir > 0 ? bPilots : rPilots;

        // Continuous capture points while actively progressing toward team ownership
        if ((dir > 0 && prevProg < 100) || (dir < 0 && prevProg > -100)) {
          for (const cp of contributors) {
            cp.capPts = (cp.capPts || 0) + 10 * dt;
            cp.score = (cp.score || 0) + 10 * dt;
          }
        }

        // Neutralize check
        if (prevOwner === 'RED' && z.progress >= 0) {
          z.owner = 'NEUTRAL';
          for (const cp of bPilots) { cp.capPts += 50; cp.score += 50; }
          broadcastRoom(room, { type: 'zone:event', zoneId: z.id, label: z.label, owner: 'NEUTRAL', text: `거점 ${z.id}(${z.label}) 중립화!` });
        } else if (prevOwner === 'BLUE' && z.progress <= 0) {
          z.owner = 'NEUTRAL';
          for (const cp of rPilots) { cp.capPts += 50; cp.score += 50; }
          broadcastRoom(room, { type: 'zone:event', zoneId: z.id, label: z.label, owner: 'NEUTRAL', text: `거점 ${z.id}(${z.label}) 중립화!` });
        }

        // Capture completion check
        if (z.progress >= 100 && z.owner !== 'BLUE') {
          z.owner = 'BLUE';
          for (const cp of bPilots) { cp.capPts += 150; cp.score += 150; }
          broadcastRoom(room, { type: 'zone:event', zoneId: z.id, label: z.label, owner: 'BLUE', text: `BLUE 팀 거점 ${z.id}(${z.label}) 점령 완료 (+150pt)` });
        } else if (z.progress <= -100 && z.owner !== 'RED') {
          z.owner = 'RED';
          for (const cp of rPilots) { cp.capPts += 150; cp.score += 150; }
          broadcastRoom(room, { type: 'zone:event', zoneId: z.id, label: z.label, owner: 'RED', text: `RED 팀 거점 ${z.id}(${z.label}) 점령 완료 (+150pt)` });
        }
      }

      if (z.owner === 'BLUE') blueZones++;
      else if (z.owner === 'RED') redZones++;
    }

    const adv = blueZones - redZones;
    if (adv > 0) {
      const rate = adv * 1.5;
      m.tickets.RED = Math.max(0, m.tickets.RED - rate * dt);
      m.bleedTeam = 'RED';
      m.bleedRate = rate;
    } else if (adv < 0) {
      const rate = (-adv) * 1.5;
      m.tickets.BLUE = Math.max(0, m.tickets.BLUE - rate * dt);
      m.bleedTeam = 'BLUE';
      m.bleedRate = rate;
    } else {
      m.bleedTeam = null;
      m.bleedRate = 0;
    }
  }

  function stepCapitalConquest(room, dt) {
    const m = room.match;
    if (!m || room.rules.mode !== 'CAPITAL_CONQUEST' || !m.conquest) return;
    const c = m.conquest;

    // Naval Fleet Strike: tick 60-second reinforcement timers on sunk escort destroyers
    if (c.isNaval) {
      for (const side of ['BLUE', 'RED']) {
        const list = (c.escorts && c.escorts[side]) || [];
        for (const esc of list) {
          if (!esc.alive && esc.reinforceT > 0) {
            esc.reinforceT = Math.max(0, esc.reinforceT - dt);
            if (esc.reinforceT <= 0) {
              esc.alive = true;
              esc.hp = esc.hpMax;
              esc.reinforceT = 0;
              broadcastRoom(room, {
                type: 'conquest:alert',
                kind: 'ESCORT_REINFORCED',
                team: side,
                escortId: esc.id,
                text: `⚓ ${esc.label} 증원 도착! ${side} 기함 항모 이지스 방공 우산 재가동!`,
              });
            }
          }
        }
      }
      return;
    }

    // 진영 활주로 4분(240초) 복구 타이머 및 수송헬기 FARP/EW 비콘/공격헬기 버디 레이징 만료 처리
    const nowMs = Date.now();
    if (c.runways) {
      for (const side of ['BLUE', 'RED']) {
        const rw = c.runways[side];
        if (!rw || !rw.enabled) continue;
        if (rw.disabledT > 0) {
          const boostActive = nowMs < (rw.repairActiveUntil || 0);
          rw.repairBoostMul = boostActive ? 2.5 : 1.0;
          if (!boostActive) rw.repairPilot = '';
          rw.disabledT = Math.max(0, rw.disabledT - dt * rw.repairBoostMul);
          if (rw.disabledT <= 0) {
            rw.disabledT = 0;
            rw.hp = rw.hpMax;
            rw.craters = [];
            rw.repairBoostMul = 1.0;
            rw.repairActiveUntil = 0;
            rw.repairPilot = '';
            broadcastRoom(room, {
              type: 'conquest:runway_updated',
              team: side,
              runway: serializeConquestState(room).runways[side],
              match: serializeMatchMeta(room),
            });
            broadcastRoom(room, {
              type: 'conquest:alert',
              kind: 'RUNWAY_RESTORED',
              team: side,
              text: `🛠 ${side} 진영 활주로 긴급 복구 완료! 고정익 착륙·재보급 정상화!`,
            });
          }
        } else {
          rw.repairBoostMul = 1.0;
          rw.repairPilot = '';
        }
      }
    }
    if (Array.isArray(c.fieldSupplies) && c.fieldSupplies.length) {
      const before = c.fieldSupplies.length;
      c.fieldSupplies = c.fieldSupplies.filter((z) => z.expiresAt > nowMs);
      if (c.fieldSupplies.length !== before) {
        broadcastRoom(room, { type: 'conquest:support_updated', match: serializeMatchMeta(room) });
      }
    }
    if (Array.isArray(c.ewBeacons) && c.ewBeacons.length) {
      const before = c.ewBeacons.length;
      c.ewBeacons = c.ewBeacons.filter((z) => z.expiresAt > nowMs);
      if (c.ewBeacons.length !== before) {
        broadcastRoom(room, { type: 'conquest:support_updated', match: serializeMatchMeta(room) });
      }
    }
    if (Array.isArray(c.laserMarks) && c.laserMarks.length) {
      const before = c.laserMarks.length;
      c.laserMarks = c.laserMarks.filter((lm) => lm.expiresAt > nowMs);
      if (c.laserMarks.length !== before) {
        broadcastRoom(room, { type: 'conquest:laser_updated', match: serializeMatchMeta(room) });
      }
    }

    const rs = c.radarSite;

    // Climax Strike Window countdown (75s window after radar capture before auto-neutralization)
    if (rs.owner !== 'NEUTRAL' && c.strikeWindowT > 0) {
      c.strikeWindowT = Math.max(0, c.strikeWindowT - dt);
      if (c.strikeWindowT <= 0) {
        const prevTeam = rs.owner;
        rs.owner = 'NEUTRAL';
        rs.progress = 0;
        rs.rebuildT = 0;
        c.strikeWindowTeam = null;
        broadcastRoom(room, {
          type: 'conquest:alert',
          kind: 'STRIKE_WINDOW_END',
          team: prevTeam,
          text: `⏱ ${prevTeam} 본진 타격 윈도우 종료! 중앙 레이더 사이트 재쟁탈전 개시!`,
        });
      }
    }

    // Rebuild radar site defenses for the current owner after ownership flip
    if (rs.owner !== 'NEUTRAL' && rs.rebuildT > 0) {
      rs.rebuildT = Math.max(0, rs.rebuildT - dt);
      if (rs.rebuildT <= 0) {
        rs.defenses = createRadarDefenses(rs.owner);
        broadcastRoom(room, {
          type: 'zone:event',
          zoneId: rs.id,
          label: rs.label,
          owner: rs.owner,
          text: `${rs.owner} 팀 중앙 레이더 사이트 방공망(SAM/AAA) 재배치 완료!`,
        });
      }
    }

    let bIn = 0;
    let rIn = 0;
    const bPilots = [];
    const rPilots = [];
    for (const p of room.players.values()) {
      if (!p.alive || !p.pos) continue;
      const dx = p.pos[0] - rs.pos[0];
      const dz = p.pos[2] - rs.pos[2];
      const alt = p.pos[1];
      if (dx * dx + dz * dz <= rs.radius * rs.radius && alt >= rs.minAlt && alt <= rs.maxAlt) {
        if (p.team === 'BLUE') { bIn++; bPilots.push(p); }
        else if (p.team === 'RED') { rIn++; rPilots.push(p); }
      }
    }
    rs.blueIn = bIn;
    rs.redIn = rIn;
    rs.contested = bIn > 0 && rIn > 0;

    const diff = bIn - rIn;
    if (diff !== 0) {
      const dir = diff > 0 ? 1 : -1;
      const pushingTeam = dir > 0 ? 'BLUE' : 'RED';
      // Alive defenses belonging to neutral or opposing team slow airspace capture; destroying them doubles speed
      const hostileDefAlive = rs.defenses.filter((d) => d.alive && d.owner !== pushingTeam).length;
      const defFactor = hostileDefAlive === 0 ? 1.85 : Math.max(0.55, 1.35 - hostileDefAlive * 0.2);
      // 수송헬기 전방 보급기지(FARP)가 중앙 레이더 사이트 3.8km 이내에 전개되어 있으면 점령 속도 +80%
      const farpActive = (c.fieldSupplies || []).some((z) => z.team === pushingTeam && Math.hypot(z.pos[0] - rs.groundPos[0], z.pos[2] - rs.groundPos[2]) <= 3800);
      const farpMul = farpActive ? 1.80 : 1.0;
      const baseRate = (8.0 + 3.2 * Math.min(4, Math.abs(diff) - 1)) * defFactor * farpMul;
      const prevOwner = rs.owner;
      const prevProg = rs.progress;
      rs.progress = clamp(rs.progress + dir * baseRate * dt, -100, 100);
      const contributors = dir > 0 ? bPilots : rPilots;

      if ((dir > 0 && prevProg < 100) || (dir < 0 && prevProg > -100)) {
        for (const cp of contributors) {
          cp.capPts = (cp.capPts || 0) + 12 * dt;
          cp.score = (cp.score || 0) + 12 * dt;
        }
      }

      if (prevOwner === 'RED' && rs.progress >= 0) {
        rs.owner = 'NEUTRAL';
        rs.rebuildT = 0;
        for (const cp of bPilots) { cp.capPts += 60; cp.score += 60; }
        broadcastRoom(room, { type: 'zone:event', zoneId: rs.id, label: rs.label, owner: 'NEUTRAL', text: '중앙 레이더 사이트 중립화! 양 팀 본진 타격 일시 차단' });
      } else if (prevOwner === 'BLUE' && rs.progress <= 0) {
        rs.owner = 'NEUTRAL';
        rs.rebuildT = 0;
        for (const cp of rPilots) { cp.capPts += 60; cp.score += 60; }
        broadcastRoom(room, { type: 'zone:event', zoneId: rs.id, label: rs.label, owner: 'NEUTRAL', text: '중앙 레이더 사이트 중립화! 양 팀 본진 타격 일시 차단' });
      }

      if (rs.progress >= 100 && rs.owner !== 'BLUE') {
        rs.owner = 'BLUE';
        const armMulB = rs.armParalysisMul || 1.0;
        rs.rebuildT = 18.0 * armMulB;
        rs.armParalysisMul = 1.0;
        c.strikeWindowT = c.strikeWindowMax || 150;
        c.strikeWindowTeam = 'BLUE';
        for (const cp of bPilots) { cp.capPts += 200; cp.score += 200; }
        broadcastRoom(room, { type: 'zone:event', zoneId: rs.id, label: rs.label, owner: 'BLUE', text: 'BLUE 팀 중앙 레이더 사이트 점령! RED 본진 타격 권한 해금! (150초 스트라이크 윈도우)' });
        broadcastRoom(room, { type: 'conquest:alert', kind: 'STRIKE_WINDOW_OPEN', team: 'BLUE', text: '⚡ BLUE 팀 스트라이크 윈도우 개방 (150초) — RED 본진 고속 ASM 총공격!' });
      } else if (rs.progress <= -100 && rs.owner !== 'RED') {
        rs.owner = 'RED';
        const armMulR = rs.armParalysisMul || 1.0;
        rs.rebuildT = 18.0 * armMulR;
        rs.armParalysisMul = 1.0;
        c.strikeWindowT = c.strikeWindowMax || 150;
        c.strikeWindowTeam = 'RED';
        for (const cp of rPilots) { cp.capPts += 200; cp.score += 200; }
        broadcastRoom(room, { type: 'zone:event', zoneId: rs.id, label: rs.label, owner: 'RED', text: 'RED 팀 중앙 레이더 사이트 점령! BLUE 본진 타격 권한 해금! (150초 스트라이크 윈도우)' });
        broadcastRoom(room, { type: 'conquest:alert', kind: 'STRIKE_WINDOW_OPEN', team: 'RED', text: '⚡ RED 팀 스트라이크 윈도우 개방 (150초) — BLUE 본진 고속 ASM 총공격!' });
      }
    }
  }

  function respawnPeerNow(room, p) {
    const m = room.match;
    if (!m || !p || p.alive || !p.connected || p.respawnT < 0) return false;
    const isTicketMode = room.rules.mode === 'TDM_TICKET' || room.rules.mode === 'DOMINATION';

    if (isTicketMode && (p.team === 'BLUE' || p.team === 'RED')) {
      if (m.tickets[p.team] < 1) {
        p.respawnT = -1;
        p.holdRespawn = false;
        return false;
      }
      m.tickets[p.team] = Math.max(0, m.tickets[p.team] - 1);
    }

    // Apply pending aircraft switch across ALL modes (Capital Conquest locks standard aircraft to baseAircraft, allowing only 3 special assets)
    const isConquestMode = room.rules.mode === 'CAPITAL_CONQUEST';
    let respawnedAsSpecial = false;
    let pendingSpecialAlert = null;
    if (p.pendingAircraft) {
      const nextAc = p.pendingAircraft;
      const kind = isConquestMode ? getSpecialConquestAssetKind(nextAc) : null;
      if (kind === 'NUKE') {
        if (p.nukeReady) {
          p.aircraft = NUKE_KEY;
          p.gen = resolveAircraftGen(NUKE_KEY, 5.0);
          p.hpMax = clamp(p.pendingHpMax || 180, 120, 450);
          p.nukeReady = false;
      p.nukeDropped = false;
      p.lindwurmSortieBaseDmg = 0;
      p.badges = {};
      p.telemetry = null;
          p.a2aStreak = 0;
          p.bypassGenBalance = true;
          respawnedAsSpecial = true;
          pendingSpecialAlert = {
            type: 'conquest:alert',
            kind: 'NUKE_LAUNCHED',
            team: p.team,
            peerId: p.id,
            callsign: p.callsign,
            aircraft: p.aircraft,
            focusCloseup: true,
            text: `☢ 경보! ${p.team} 팀 ${p.callsign} F-35C NUKE 전술핵 타격 출격!`,
          };
        }
      } else if (kind === 'LINDWURM') {
        const c = m.conquest;
        if (c && c.slots[p.team].lindwurmPeerId === p.id) {
          p.aircraft = LINDWURM_KEY;
          p.gen = resolveAircraftGen(LINDWURM_KEY, 4.0);
          p.hpMax = clamp(p.pendingHpMax || 520, 260, 900);
          p.bypassGenBalance = true;
          respawnedAsSpecial = true;
          pendingSpecialAlert = {
            type: 'conquest:alert',
            kind: 'LINDWURM_LAUNCHED',
            team: p.team,
            peerId: p.id,
            callsign: p.callsign,
            aircraft: p.aircraft,
            focusCloseup: true,
            text: `⚠ 긴급 결전! ${p.team} 팀 ${p.callsign} BM-335 린드부름 출격!`,
          };
        }
      } else if (kind === 'BOMBER') {
        const c = m.conquest;
        if (c && c.slots[p.team].bomberPeerId === p.id) {
          p.aircraft = nextAc;
          p.gen = resolveAircraftGen(nextAc, 4.5);
          p.hpMax = clamp(p.pendingHpMax || 380, 200, 800);
          p.bypassGenBalance = true;
          respawnedAsSpecial = true;
          pendingSpecialAlert = {
            type: 'conquest:alert',
            kind: 'BOMBER_LAUNCHED',
            team: p.team,
            peerId: p.id,
            callsign: p.callsign,
            aircraft: p.aircraft,
            focusCloseup: true,
            text: `⚡ 긴급 반격! ${p.team} 팀 ${p.callsign} 전략폭격기(${nextAc.toUpperCase()}) 출격!`,
          };
        }
      } else if (isConquestMode) {
        // Capital Conquest: strictly keep locked baseAircraft; only update preset/customLoadout below
        p.aircraft = p.baseAircraft || p.aircraft;
        p.gen = resolveAircraftGen(p.aircraft, 4.0);
        p.hpMax = clamp(p.baseHpMax || p.hpMax || 160, 80, 450);
        p.bypassGenBalance = false;
      } else {
        p.aircraft = nextAc;
        p.gen = resolveAircraftGen(nextAc, 4.0);
        p.hpMax = clamp(p.pendingHpMax || p.hpMax || 160, 80, 450);
        p.baseAircraft = p.aircraft;
        p.baseHpMax = p.hpMax;
        p.bypassGenBalance = false;
      }
    }
    if (p.pendingPresetIdx != null) p.presetIdx = p.pendingPresetIdx;
    if (p.pendingCustomLoadout !== undefined) p.customLoadout = p.pendingCustomLoadout;
    if (isConquestMode && !respawnedAsSpecial) {
      p.basePresetIdx = p.presetIdx || 0;
      p.baseCustomLoadout = p.customLoadout || null;
    }
    p.pendingAircraft = null;
    p.pendingHpMax = null;
    p.pendingPresetIdx = null;
    p.pendingCustomLoadout = undefined;
    p.holdRespawn = false;

    const sp = computeSpawnPoint(room, p, p.spawnSlot || 0);
    p.pos = sp.pos.slice();
    p.fwd = sp.fwd.slice();
    p.up = [0, 1, 0];
    if (pendingSpecialAlert) {
      pendingSpecialAlert.pos = p.pos.slice();
      pendingSpecialAlert.fwd = p.fwd.slice();
      // 아군 팀에는 항상 출격 알림, 상대 팀에는 해당 팀에 정찰기(RECON)가 공중에 떠 있을 때만 조기경보 발신!
      const oppTeam = p.team === 'BLUE' ? 'RED' : 'BLUE';
      const oppHasRecon = hasTeamReconAirborne(room, oppTeam);
      for (const pl of room.players.values()) {
        if (!pl || !pl.ws) continue;
        if (pl.team === p.team) {
          sendJson(pl.ws, pendingSpecialAlert);
        } else if (oppHasRecon) {
          sendJson(pl.ws, Object.assign({}, pendingSpecialAlert, {
            text: `🛰 [RECON 조기경보] ${pendingSpecialAlert.text || '적 특수기 출격 감지!'}`,
          }));
        }
      }
    }
    p.vel = sp.vel.slice();
    p.spd = 240;
    p.hp = p.hpMax;
    p.alive = true;
    p.ravenCoreDetached = false;
    p.respawnT = 0;
    p.rg = null;
    if (p.damageBy) p.damageBy.clear();
    broadcastRoom(room, {
      type: 'player:respawn',
      roomId: room.id,
      peerId: p.id,
      team: p.team,
      aircraft: p.aircraft,
      baseAircraft: p.baseAircraft || p.aircraft,
      role: resolveAircraftRole(p.aircraft),
      presetIdx: p.presetIdx || 0,
      customLoadout: p.customLoadout || null,
      pos: p.pos,
      fwd: p.fwd,
      vel: p.vel,
      hp: p.hp,
      hpMax: p.hpMax,
      match: serializeMatchMeta(room),
    });
    return true;
  }

  function stepRespawns(room, dt) {
    const m = room.match;
    if (!m) return;

    for (const p of room.players.values()) {
      if (p.alive || !p.connected || p.respawnT < 0) continue;
      p.respawnT = Math.max(0, p.respawnT - dt);
      if (p.respawnT <= 0 && !p.holdRespawn) {
        respawnPeerNow(room, p);
      }
    }
  }

  // 20Hz authoritative match tick (50ms) with lightweight quantized snapshots (15Hz for >10 players)
  let tickAcc = 0;
  let tickCount = 0;
  const tickInterval = setInterval(() => {
    const dt = 0.05;
    tickAcc += dt;
    tickCount++;
    const doQuarterSec = tickAcc >= 0.249;
    if (doQuarterSec) tickAcc = 0;

    for (const [roomId, room] of rooms.entries()) {
      if (room.players.size === 0) {
        rooms.delete(roomId);
        continue;
      }
      if (room.status === 'COUNTDOWN') {
        room.countdownT = Math.max(0, room.countdownT - dt);
        if (room.countdownT <= 0) {
          startMatchNow(room);
        } else if (doQuarterSec) {
          broadcastRoom(room, { type: 'room:countdown', countdownT: +room.countdownT.toFixed(1) });
        }
        continue;
      }
      if (room.status !== 'PLAYING' || !room.match) continue;

      room.match.elapsedSec += dt;
      if (doQuarterSec) {
        stepDominationAndTickets(room, 0.25);
        stepCapitalConquest(room, 0.25);
        stepRespawns(room, 0.25);
        checkVictoryConditions(room);
      }

      if (room.status !== 'PLAYING') continue;

      // For large 10v10 rooms (>10 players), throttle broadcast slightly (~13.3Hz) to keep Render Free CPU & bandwidth light
      if (room.players.size > 10 && tickCount % 3 === 1) continue;

      // Broadcast quantized world kinematic snapshot
      const peersSnap = [];
      for (const p of room.players.values()) {
        peersSnap.push({
          id: p.id,
          callsign: p.callsign,
          team: p.team,
          aircraft: p.aircraft,
          role: resolveAircraftRole(p.aircraft),
          pos: p.pos ? [Math.round(p.pos[0]), Math.round(p.pos[1]), Math.round(p.pos[2])] : [0, 3000, 0],
          vel: p.vel ? [+p.vel[0].toFixed(1), +p.vel[1].toFixed(1), +p.vel[2].toFixed(1)] : [0, 0, -240],
          fwd: p.fwd ? [+p.fwd[0].toFixed(3), +p.fwd[1].toFixed(3), +p.fwd[2].toFixed(3)] : [0, 0, -1],
          up: p.up ? [+p.up[0].toFixed(3), +p.up[1].toFixed(3), +p.up[2].toFixed(3)] : [0, 1, 0],
          spd: Math.round(p.spd || 240),
          ab: !!p.ab,
          hp: Math.round(p.hp),
          hpMax: Math.round(p.hpMax),
          alive: !!p.alive,
          connected: !!p.connected,
          respawnT: +(p.respawnT || 0).toFixed(1),
          holdRespawn: !!p.holdRespawn,
          lockTargetId: p.lockTargetId || null,
          asmActive: !!p.asmActive,
          asmGates: p.asmGates || 0,
          ewJamming: !!p.ewJamming,
          ewMode: p.ewMode || 'ESM',
          ravenCoreDetached: !!p.ravenCoreDetached,
          chaffSeq: p.chaffSeq || 0,
          dfmCounter: p.dfmCounter || null,
          dfmTargetId: p.dfmTargetId || null,
          rg: p.rg || null,
          kills: p.kills || 0,
          deaths: p.deaths || 0,
          score: Math.round(p.score || 0),
          capPts: Math.round(p.capPts || 0),
          baseDmg: Math.round(p.baseDmg || 0),
          a2aStreak: p.a2aStreak || 0,
          nukeReady: !!p.nukeReady,
          presetIdx: p.presetIdx || 0,
          pendingAircraft: p.pendingAircraft || null,
          pendingPresetIdx: p.pendingPresetIdx != null ? p.pendingPresetIdx : null,
          pingMs: p.pingMs || 0,
        });
      }
      broadcastRoom(room, {
        type: 'world:snapshot',
        t: +room.match.elapsedSec.toFixed(2),
        match: serializeMatchMeta(room),
        peers: peersSnap,
      });
    }
  }, 50);

  function leaveCurrentRoom(peer, keepForReconnect = false) {
    if (!peer || !peer.roomId) return;
    const room = rooms.get(peer.roomId);
    if (!room) {
      peer.roomId = null;
      return;
    }
    if (keepForReconnect && room.status === 'PLAYING') {
      peer.connected = false;
      peer.ws = null;
      releaseEmergencySlotsForPeer(room, peer.id);
      broadcastRoom(room, serializeRoomState(room));
      return;
    }
    releaseEmergencySlotsForPeer(room, peer.id);
    room.players.delete(peer.id);
    peer.roomId = null;
    if (room.players.size === 0) {
      rooms.delete(room.id);
      return;
    }
    if (room.hostId === peer.id) {
      const nextHost = Array.from(room.players.values()).find((p) => p.connected) || Array.from(room.players.values())[0];
      if (nextHost) room.hostId = nextHost.id;
    }
    broadcastRoom(room, serializeRoomState(room));
    if (room.status === 'PLAYING') checkVictoryConditions(room);
  }

  function handleConnection(ws) {
    const peer = {
      id: 'P' + crypto.randomBytes(4).toString('hex').toUpperCase(),
      token: crypto.randomBytes(12).toString('hex'),
      ws,
      connected: true,
      callsign: 'VIPER',
      roomId: null,
      team: 'BLUE',
      aircraft: 'f16',
      gen: 4.0,
      presetIdx: 0,
      customLoadout: null,
      hpMax: 160,
      hp: 160,
      alive: false,
      ready: false,
      pingMs: 0,
      pos: [0, 3000, 0],
      vel: [0, 0, -240],
      fwd: [0, 0, -1],
      up: [0, 1, 0],
      spd: 240,
      ab: false,
      rg: null,
      lockTargetId: null,
      kills: 0,
      deaths: 0,
      assists: 0,
      score: 0,
      capPts: 0,
      respawnT: 0,
      damageBy: new Map(),
    };
    socketsByPeer.set(peer.id, peer);

    sendJson(ws, {
      type: 'hello:ack',
      peerId: peer.id,
      sessionToken: peer.token,
      modes: MP_MODES,
      localIps: listLocalNetworkAddresses(),
    });

    ws.on('message', (raw) => {
      let msg;
      try {
        msg = JSON.parse(typeof raw === 'string' ? raw : raw.toString('utf8'));
      } catch {
        return;
      }
      if (!msg || typeof msg !== 'object') return;

      switch (msg.type) {
        case 'ping': {
          sendJson(ws, { type: 'pong', clientT: msg.clientT, serverT: Date.now() });
          if (typeof msg.rttMs === 'number' && Number.isFinite(msg.rttMs)) {
            peer.pingMs = Math.round(clamp(msg.rttMs, 0, 999));
          }
          break;
        }

        case 'session:resume': {
          const oldRoom = rooms.get(cleanStr(msg.roomId, 12, '').toUpperCase());
          const oldPeer = oldRoom && oldRoom.players.get(cleanStr(msg.peerId, 24, ''));
          if (oldPeer && oldPeer.token === msg.sessionToken) {
            socketsByPeer.delete(peer.id);
            oldPeer.ws = ws;
            oldPeer.connected = true;
            Object.assign(peer, oldPeer);
            socketsByPeer.set(peer.id, peer);
            oldRoom.players.set(peer.id, peer);
            sendJson(ws, { type: 'session:resumed', peerId: peer.id, roomId: oldRoom.id });
            sendJson(ws, serializeRoomState(oldRoom));
            if (oldRoom.status === 'PLAYING' && oldRoom.match) {
              sendJson(ws, {
                type: 'match:start',
                roomId: oldRoom.id,
                seed: oldRoom.match.seed,
                rules: oldRoom.rules,
                match: serializeMatchMeta(oldRoom),
                resumed: true,
                spawns: Array.from(oldRoom.players.values()).map((p) => ({
                  id: p.id,
                  callsign: p.callsign,
                  team: p.team,
                  aircraft: p.aircraft,
                  gen: resolveAircraftGen(p.aircraft, p.gen),
                  presetIdx: p.presetIdx || 0,
                  customLoadout: p.customLoadout || null,
                  pos: p.pos,
                  fwd: p.fwd,
                  vel: p.vel,
                  hp: p.hp,
                  hpMax: p.hpMax,
                })),
              });
            }
            broadcastRoom(oldRoom, serializeRoomState(oldRoom));
          } else {
            sendJson(ws, { type: 'error', code: 'RESUME_FAILED', message: '세션 복구에 실패했습니다.' });
          }
          break;
        }

        case 'room:list': {
          const list = Array.from(rooms.values())
            .filter((r) =>
              r.status === 'LOBBY' ||
              (r.rules.mode === 'CAPITAL_CONQUEST' && r.status === 'PLAYING' && r.players.size < r.rules.maxPlayers)
            )
            .map(serializeRoomSummary);
          sendJson(ws, { type: 'room:list', rooms: list });
          break;
        }

        case 'room:create': {
          leaveCurrentRoom(peer, false);
          const reqMode = MP_MODES.includes(msg.mode) ? msg.mode : DEFAULT_RULES.mode;
          const isConquest = reqMode === 'CAPITAL_CONQUEST';
          const cap = getModeMaxPlayersCap(reqMode);
          let reqAc = cleanStr(msg.aircraft, 24, 'f16');
          if (isConquest && getSpecialConquestAssetKind(reqAc)) reqAc = 'f16';

          peer.callsign = cleanStr(msg.callsign, 18, peer.callsign || 'VIPER');
          peer.aircraft = reqAc;
          peer.gen = resolveAircraftGen(peer.aircraft, msg.gen);
          peer.hpMax = clamp(msg.hpMax || 160, 80, 450);
          peer.presetIdx = clamp(msg.presetIdx || 0, 0, 20);
          peer.customLoadout = msg.customLoadout || null;
          peer.ready = false;

          const roomId = makeRoomCode(rooms);
          const room = {
            id: roomId,
            name: cleanStr(msg.roomName, 28, `${peer.callsign}의 ${isConquest ? '공방전' : '편대실'}`),
            hostId: peer.id,
            status: 'LOBBY',
            countdownT: 0,
            rules: {
              mode: reqMode,
              maxPlayers: clamp(msg.maxPlayers || (isConquest ? 20 : DEFAULT_RULES.maxPlayers), 2, cap),
              targetKills: clamp(msg.targetKills || DEFAULT_RULES.targetKills, 3, 100),
              startTickets: clamp(msg.startTickets || DEFAULT_RULES.startTickets, 4, 100),
              timeLimitSec: clamp(msg.timeLimitSec || (isConquest ? 900 : DEFAULT_RULES.timeLimitSec), 120, 1800),
              respawnSec: clamp(msg.respawnSec || (isConquest ? CONQUEST_RESPAWN_SEC : DEFAULT_RULES.respawnSec), 2, 30),
              startDistKm: clamp(msg.startDistKm || (isConquest ? 56 : DEFAULT_RULES.startDistKm), 8, 60),
              terrain: ['FLAT', 'MOUNTAIN', 'CANYON'].includes(msg.terrain) ? msg.terrain : 'FLAT',
              botFill: msg.botFill != null ? !!msg.botFill : isConquest,
              testNoEnemyFire: msg.testNoEnemyFire != null ? !!msg.testNoEnemyFire : DEFAULT_RULES.testNoEnemyFire,
              genLimit: ['ALL', '3G', '4G', '4.5G', '5G'].includes(msg.genLimit) ? msg.genLimit : 'ALL',
              presetLimit: ['ALL', 'WVR', 'BVR', 'CONQUEST'].includes(msg.presetLimit) ? msg.presetLimit : 'ALL',
              baseMaxHp: clamp(msg.baseMaxHp || DEFAULT_RULES.baseMaxHp, 4000, 40000),
            },
            players: new Map(),
            match: null,
          };
          peer.skinId = cleanStr(msg.skinId, 24, peer.skinId || 'default');
          peer.flameId = cleanStr(msg.flameId, 24, peer.flameId || 'default');
          peer.titleTag = cleanStr(msg.titleTag, 24, peer.titleTag || '');
          peer.team = reqMode === 'FFA' ? 'FFA' : 'BLUE';
          peer.roomId = roomId;
          room.players.set(peer.id, peer);
          rooms.set(roomId, room);
          sendJson(ws, serializeRoomState(room));
          break;
        }

        case 'room:join': {
          const code = cleanStr(msg.roomId, 12, '').toUpperCase();
          const room = rooms.get(code);
          if (!room) {
            sendJson(ws, { type: 'error', code: 'ROOM_NOT_FOUND', message: `방 코드(${code})를 찾을 수 없습니다.` });
            return;
          }
          const allowLateJoin = room.rules.mode === 'CAPITAL_CONQUEST' && room.status === 'PLAYING';
          if (room.status !== 'LOBBY' && !allowLateJoin) {
            sendJson(ws, { type: 'error', code: 'MATCH_IN_PROGRESS', message: '이미 교전이 진행 중인 방입니다.' });
            return;
          }
          if (room.players.size >= room.rules.maxPlayers) {
            sendJson(ws, { type: 'error', code: 'ROOM_FULL', message: '방 인원이 가득 찼습니다.' });
            return;
          }

          let joinAc = cleanStr(msg.aircraft, 24, 'f16');
          if (room.rules.mode === 'CAPITAL_CONQUEST' && getSpecialConquestAssetKind(joinAc)) joinAc = 'f16';
          let assignedTeam = autoAssignTeam(room);

          // In Capital Conquest late-join, enforce team 50.0 PT cost budget before admitting player
          if (allowLateJoin && room.match) {
            const curBal = validateGenerationBalance(Array.from(room.players.values()), 'CAPITAL_CONQUEST', room.rules);
            const maxPerTeam = Math.max(1, Math.ceil(room.rules.maxPlayers / 2));
            const canJoinSide = (side) => {
              const t = curBal.teams[side];
              return t && t.humanCount < maxPerTeam && t.remainingForHumans >= 3.0 - 0.001;
            };
            if (!canJoinSide(assignedTeam)) {
              const alt = assignedTeam === 'BLUE' ? 'RED' : 'BLUE';
              if (canJoinSide(alt)) {
                assignedTeam = alt;
              } else {
                sendJson(ws, {
                  type: 'error',
                  code: 'TEAM_BUDGET_FULL',
                  message: '양 팀의 공방전 50점 코스트 예산(또는 정원)이 가득 차 중도 난입할 수 없습니다.',
                });
                return;
              }
            }
            const remBudget = curBal.teams[assignedTeam].remainingForHumans;
            const reqCost = resolveAircraftGen(joinAc, msg.gen);
            if (reqCost > remBudget + 0.001) {
              const fitted = getAffordableStandardAircraftForBudget(remBudget);
              if (!fitted) {
                sendJson(ws, {
                  type: 'error',
                  code: 'TEAM_BUDGET_FULL',
                  message: `${assignedTeam} 팀 잔여 코스트(${remBudget.toFixed(1)} PT)가 부족해 입장할 수 없습니다.`,
                });
                return;
              }
              joinAc = fitted;
            }
          }

          leaveCurrentRoom(peer, false);
          peer.callsign = cleanStr(msg.callsign, 18, peer.callsign || 'PILOT');
          peer.skinId = cleanStr(msg.skinId, 24, peer.skinId || 'default');
          peer.flameId = cleanStr(msg.flameId, 24, peer.flameId || 'default');
          peer.titleTag = cleanStr(msg.titleTag, 24, peer.titleTag || '');
          peer.aircraft = joinAc;
          peer.gen = resolveAircraftGen(peer.aircraft, msg.gen);
          peer.hpMax = clamp(msg.hpMax || 160, 80, 450);
          peer.presetIdx = clamp(msg.presetIdx || 0, 0, 20);
          peer.customLoadout = msg.customLoadout || null;
          peer.ready = false;
          peer.team = assignedTeam;
          peer.roomId = room.id;
          room.players.set(peer.id, peer);

          if (allowLateJoin && room.match) {
            const teamIdx = Array.from(room.players.values()).filter((p) => p.team === peer.team).length - 1;
            const sp = computeSpawnPoint(room, peer, Math.max(0, teamIdx));
            peer.pos = sp.pos.slice();
            peer.fwd = sp.fwd.slice();
            peer.up = [0, 1, 0];
            peer.vel = sp.vel.slice();
            peer.spd = 240;
            peer.hp = peer.hpMax;
            peer.alive = true;
            peer.respawnT = 0;
            peer.kills = 0;
            peer.deaths = 0;
            peer.assists = 0;
            peer.score = 0;
            peer.capPts = 0;
            peer.baseDmg = 0;
            peer.a2aStreak = 0;
            peer.nukeReady = false;
            peer.baseAircraft = peer.aircraft;
            peer.baseHpMax = peer.hpMax;
            peer.basePresetIdx = peer.presetIdx || 0;
            peer.baseCustomLoadout = peer.customLoadout || null;
            peer.spawnSlot = Math.max(0, teamIdx);
            sendJson(ws, {
              type: 'match:start',
              roomId: room.id,
              seed: room.match.seed,
              rules: room.rules,
              match: serializeMatchMeta(room),
              lateJoin: true,
              spawns: Array.from(room.players.values()).map((p) => ({
                id: p.id,
                callsign: p.callsign,
                skinId: p.skinId || 'default',
                flameId: p.flameId || 'default',
                titleTag: p.titleTag || '',
                team: p.team,
                aircraft: p.aircraft,
                baseAircraft: p.baseAircraft || p.aircraft,
                role: resolveAircraftRole(p.aircraft),
                gen: resolveAircraftGen(p.aircraft, p.gen),
                presetIdx: p.presetIdx || 0,
                customLoadout: p.customLoadout || null,
                pos: p.pos,
                fwd: p.fwd,
                vel: p.vel,
                hp: p.hp,
                hpMax: p.hpMax,
              })),
            });
          }
          broadcastRoom(room, serializeRoomState(room));
          break;
        }

        case 'room:leave': {
          leaveCurrentRoom(peer, false);
          sendJson(ws, { type: 'room:left' });
          break;
        }

        case 'room:update_rules': {
          const room = peer.roomId && rooms.get(peer.roomId);
          if (!room || room.hostId !== peer.id || room.status !== 'LOBBY') return;
          const prevMode = room.rules.mode;
          if (MP_MODES.includes(msg.mode)) room.rules.mode = msg.mode;
          const cap = getModeMaxPlayersCap(room.rules.mode);
          if (msg.maxPlayers != null) {
            room.rules.maxPlayers = clamp(msg.maxPlayers, 2, cap);
          } else if (prevMode !== room.rules.mode) {
            room.rules.maxPlayers = room.rules.mode === 'CAPITAL_CONQUEST' ? 20 : Math.min(room.rules.maxPlayers, 8);
          } else {
            room.rules.maxPlayers = clamp(room.rules.maxPlayers, 2, cap);
          }
          if (msg.targetKills != null) room.rules.targetKills = clamp(msg.targetKills, 3, 100);
          if (msg.startTickets != null) room.rules.startTickets = clamp(msg.startTickets, 4, 100);
          if (msg.timeLimitSec != null) room.rules.timeLimitSec = clamp(msg.timeLimitSec, 120, 1800);
          else if (prevMode !== room.rules.mode && room.rules.mode === 'CAPITAL_CONQUEST') room.rules.timeLimitSec = 900;
          if (msg.respawnSec != null) {
            room.rules.respawnSec = clamp(msg.respawnSec, 2, 30);
          } else if (prevMode !== room.rules.mode) {
            room.rules.respawnSec = room.rules.mode === 'CAPITAL_CONQUEST' ? CONQUEST_RESPAWN_SEC : DEFAULT_RULES.respawnSec;
          }
          if (msg.startDistKm != null) room.rules.startDistKm = clamp(msg.startDistKm, 8, 60);
          if (msg.baseMaxHp != null) room.rules.baseMaxHp = clamp(msg.baseMaxHp, 4000, 40000);
          if (['FLAT', 'MOUNTAIN', 'CANYON'].includes(msg.terrain)) room.rules.terrain = msg.terrain;
          if (msg.botFill != null) room.rules.botFill = !!msg.botFill;
          if (msg.testNoEnemyFire != null) room.rules.testNoEnemyFire = !!msg.testNoEnemyFire;
          if (['ALL', '3G', '4G', '4.5G', '5G'].includes(msg.genLimit)) room.rules.genLimit = msg.genLimit;
          if (['ALL', 'WVR', 'BVR', 'CONQUEST'].includes(msg.presetLimit)) room.rules.presetLimit = msg.presetLimit;
          reassignTeamsForMode(room);
          for (const p of room.players.values()) {
            p.ready = false;
            if (room.rules.mode === 'CAPITAL_CONQUEST' && getSpecialConquestAssetKind(p.aircraft)) {
              p.aircraft = 'f16';
              p.gen = resolveAircraftGen('f16', 4.0);
              p.hpMax = 160;
            }
          }
          broadcastRoom(room, serializeRoomState(room));
          break;
        }

        case 'room:set_team': {
          const room = peer.roomId && rooms.get(peer.roomId);
          if (!room || room.status !== 'LOBBY' || room.rules.mode === 'FFA') return;
          const want = msg.team === 'RED' ? 'RED' : 'BLUE';
          const cap = Math.max(1, Math.ceil(room.rules.maxPlayers / 2));
          const teamCount = Array.from(room.players.values()).filter((p) => p.team === want && p.id !== peer.id).length;
          if (teamCount >= cap) {
            sendJson(ws, { type: 'error', code: 'TEAM_FULL', message: `${want} 팀 정원(${cap}명)이 가득 찼습니다.` });
            return;
          }
          peer.team = want;
          peer.ready = false;
          const balAfterTeam = validateGenerationBalance(Array.from(room.players.values()), room.rules.mode, room.rules);
          const badAfterTeam = new Set(balAfterTeam.violations.map((v) => v.peerId));
          for (const p of room.players.values()) {
            if (badAfterTeam.has(p.id)) p.ready = false;
          }
          broadcastRoom(room, serializeRoomState(room));
          break;
        }

        case 'room:set_loadout': {
          const room = peer.roomId && rooms.get(peer.roomId);
          if (!room) return;
          if (msg.callsign) peer.callsign = cleanStr(msg.callsign, 18, peer.callsign);
          if (msg.skinId != null) peer.skinId = cleanStr(msg.skinId, 24, peer.skinId || 'default');
          if (msg.flameId != null) peer.flameId = cleanStr(msg.flameId, 24, peer.flameId || 'default');
          if (msg.titleTag != null) peer.titleTag = cleanStr(msg.titleTag, 24, '');
          if (msg.aircraft) {
            const reqAc = cleanStr(msg.aircraft, 24, peer.aircraft);
            const spKind = getSpecialConquestAssetKind(reqAc);
            if (room.status === 'LOBBY' && spKind) {
              if (room.rules.mode === 'CAPITAL_CONQUEST') {
                const reason = spKind === 'NUKE'
                  ? 'F-35C NUKE는 공방전 교전 중 무사망 공대공 8연속 킬 달성 시에만 출격 가능합니다.'
                  : spKind === 'LINDWURM'
                    ? '린드부름은 아군 본진 체력 5% 이하 긴급 상황에서만 팀당 1대 출격 가능합니다.'
                    : '전략폭격기는 아군 본진 체력 20% 이하 긴급 상황에서만 팀당 1대 출격 가능합니다.';
                sendJson(ws, { type: 'error', code: 'CONQUEST_ASSET_LOCKED', message: reason });
                return;
              } else if (spKind === 'NUKE' || spKind === 'LINDWURM') {
                sendJson(ws, { type: 'error', code: 'SPECIAL_AIRCRAFT_RESTRICTED', message: '해당 특수 기체는 공방전 전용 조건부 출격 자산입니다.' });
                return;
              }
            }
            if (room.status !== 'LOBBY' && room.rules.mode === 'CAPITAL_CONQUEST') {
              sendJson(ws, { type: 'error', code: 'AIRCRAFT_LOCKED_CONQUEST', message: '공방전 교전 중에는 최초 출격 기체를 변경할 수 없습니다.' });
              return;
            }
            peer.aircraft = reqAc;
            peer.gen = resolveAircraftGen(peer.aircraft, msg.gen);
          }
          if (msg.hpMax != null) peer.hpMax = clamp(msg.hpMax, 80, 450);
          if (msg.presetIdx != null) peer.presetIdx = clamp(msg.presetIdx, 0, 20);
          if (msg.customLoadout !== undefined) peer.customLoadout = msg.customLoadout;
          if (room.status === 'LOBBY') {
            // Re-validate balance (50 PT budget in Conquest / ±0.5G in other modes); unready violating peers
            const bal = validateGenerationBalance(Array.from(room.players.values()), room.rules.mode, room.rules);
            const badIds = new Set(bal.violations.map((v) => v.peerId));
            for (const p of room.players.values()) {
              if (badIds.has(p.id)) p.ready = false;
            }
          }
          broadcastRoom(room, serializeRoomState(room));
          break;
        }

        case 'room:ready': {
          const room = peer.roomId && rooms.get(peer.roomId);
          if (!room || room.status !== 'LOBBY') return;
          const wantReady = !!msg.ready;
          if (wantReady) {
            const bal = validateGenerationBalance(Array.from(room.players.values()), room.rules.mode, room.rules);
            const myViol = bal.violations.find((v) => v.peerId === peer.id);
            if (myViol) {
              if (bal.ruleType === 'COST_BUDGET') {
                sendJson(ws, {
                  type: 'error',
                  code: 'COST_BUDGET_EXCEEDED',
                  message: `${myViol.team} 팀 코스트 초과 (${myViol.teamCost.toFixed(1)} / ${myViol.budgetCap.toFixed(1)} PT) — 팀 합산을 50점 이하로 맞춰 주세요.`,
                });
              } else {
                sendJson(ws, {
                  type: 'error',
                  code: 'GEN_BALANCE_VIOLATION',
                  message: `세대 밸런스 위반: 상대 최대 ${myViol.oppMaxGen.toFixed(1)}G 기준 허용 범위는 ${myViol.allowedMin.toFixed(1)}G ~ ${myViol.allowedMax.toFixed(1)}G 입니다.`,
                });
              }
              return;
            }
          }
          peer.ready = wantReady;
          broadcastRoom(room, serializeRoomState(room));
          break;
        }

        case 'room:launch': {
          const room = peer.roomId && rooms.get(peer.roomId);
          if (!room || room.hostId !== peer.id || room.status !== 'LOBBY') return;
          const players = Array.from(room.players.values()).filter((p) => p.connected);
          if (players.length < 2 && !room.rules.botFill) {
            sendJson(ws, { type: 'error', code: 'NOT_ENOUGH_PLAYERS', message: '최소 2명 이상의 플레이어가 필요합니다 (또는 AI 봇 보충 활성화).' });
            return;
          }
          if (room.rules.mode !== 'FFA' && !room.rules.botFill) {
            const bCnt = players.filter((p) => p.team === 'BLUE').length;
            const rCnt = players.filter((p) => p.team === 'RED').length;
            if (bCnt === 0 || rCnt === 0) {
              sendJson(ws, { type: 'error', code: 'NEED_BOTH_TEAMS', message: 'BLUE 팀과 RED 팀에 각각 최소 1명 이상 편성되어야 합니다.' });
              return;
            }
          }
          const bal = validateGenerationBalance(players, room.rules.mode, room.rules);
          if (!bal.ok) {
            const v = bal.violations[0];
            if (bal.ruleType === 'COST_BUDGET') {
              const overSides = ['BLUE', 'RED']
                .filter((s) => bal.teams[s] && bal.teams[s].overBudget)
                .map((s) => `${s} ${bal.teams[s].humanCost.toFixed(1)}/${bal.budgetCap.toFixed(1)}PT (+${bal.teams[s].overBy.toFixed(1)})`);
              sendJson(ws, {
                type: 'error',
                code: 'COST_BUDGET_EXCEEDED',
                message: `공방전 팀 코스트 50점 초과: ${overSides.join(', ')}`,
                violations: bal.violations,
              });
            } else {
              sendJson(ws, {
                type: 'error',
                code: 'GEN_BALANCE_VIOLATION',
                message: `세대 밸런스(±0.5세대) 불일치: ${v.callsign}(${v.gen.toFixed(1)}G) — 허용 ${v.allowedMin.toFixed(1)}~${v.allowedMax.toFixed(1)}G`,
                violations: bal.violations,
              });
            }
            return;
          }
          const notReady = players.filter((p) => p.id !== room.hostId && !p.ready);
          if (notReady.length > 0 && !msg.forceStart) {
            sendJson(ws, { type: 'error', code: 'PLAYERS_NOT_READY', message: `아직 준비되지 않은 파일럿이 있습니다 (${notReady.map((p) => p.callsign).join(', ')}).` });
            return;
          }
          if (msg.instant) {
            startMatchNow(room);
          } else {
            room.status = 'COUNTDOWN';
            const stratSec = room.rules.mode === 'CAPITAL_CONQUEST' ? 20.0 : 3.0;
            room.countdownT = stratSec;
            broadcastRoom(room, serializeRoomState(room));
            broadcastRoom(room, { type: 'room:countdown', countdownT: stratSec });
          }
          break;
        }

        case 'room:skip_strategy': {
          const room = peer.roomId && rooms.get(peer.roomId);
          if (!room || room.hostId !== peer.id || room.status !== 'COUNTDOWN') return;
          room.countdownT = Math.min(room.countdownT, 1.5);
          broadcastRoom(room, serializeRoomState(room));
          break;
        }

        case 'room:return_lobby': {
          const room = peer.roomId && rooms.get(peer.roomId);
          if (!room || room.hostId !== peer.id) return;
          room.status = 'LOBBY';
          room.match = null;
          room.countdownT = 0;
          for (const p of room.players.values()) {
            p.ready = false;
            p.baseAircraft = null;
            p.basePresetIdx = null;
            p.baseCustomLoadout = undefined;
          }
          broadcastRoom(room, serializeRoomState(room));
          break;
        }

        case 'state:update': {
          const room = peer.roomId && rooms.get(peer.roomId);
          if (!room || room.status !== 'PLAYING' || !peer.alive) return;
          if (Array.isArray(msg.pos) && msg.pos.length === 3) {
            peer.pos = msg.pos.map((n) => clamp(n, -250000, 250000));
          }
          if (Array.isArray(msg.vel) && msg.vel.length === 3) {
            peer.vel = msg.vel.map((n) => clamp(n, -2500, 2500));
          }
          if (Array.isArray(msg.fwd) && msg.fwd.length === 3) {
            peer.fwd = msg.fwd.map((n) => clamp(n, -1.1, 1.1));
          }
          if (Array.isArray(msg.up) && msg.up.length === 3) {
            peer.up = msg.up.map((n) => clamp(n, -1.1, 1.1));
          }
          if (msg.spd != null) peer.spd = clamp(msg.spd, 0, 2500);
          peer.ab = !!msg.ab;
          peer.lockTargetId = msg.lockTargetId ? cleanStr(msg.lockTargetId, 24, '') : null;
          const prevAsmActive = !!peer.asmActive;
          peer.asmActive = !!msg.asmActive;
          peer.asmGates = clamp(msg.asmGates || 0, 0, 5);
          peer.ewJamming = !!msg.ewJamming;
          peer.ewMode = (msg.ewMode === 'SPOT' || msg.ewMode === 'BARRAGE') ? msg.ewMode : 'ESM';
          if (typeof msg.chaffSeq === 'number') peer.chaffSeq = clamp(Math.floor(msg.chaffSeq), 0, 1e9);
          if (msg.dfmCounter && typeof msg.dfmCounter === 'object') {
            peer.dfmCounter = {
              seq: clamp(Math.floor(msg.dfmCounter.seq || 0), 0, 1e9),
              kind: cleanStr(msg.dfmCounter.kind, 20, 'BARREL'),
              isPsm: !!msg.dfmCounter.isPsm,
            };
          }
          peer.dfmTargetId = msg.dfmTargetId ? cleanStr(msg.dfmTargetId, 24, '') : null;
          if (!prevAsmActive && peer.asmActive && room.rules.mode === 'CAPITAL_CONQUEST' && room.match && room.match.conquest) {
            const c = room.match.conquest;
            const nowMs = Date.now();
            if (!c._lastAsmAlertMs) c._lastAsmAlertMs = { BLUE: 0, RED: 0 };
            const peerAcLower = String(peer.aircraft || '').toLowerCase();
            const peerRole = resolveAircraftRole(peerAcLower);
            const isStealthMultiEligible = (peerRole === 'MULTIROLE' && STEALTH_MULTIROLE_AIRCRAFT.has(peerAcLower));
            const isReconMarked = isPeerReconMarkedByOpponents(room, peer);
            const isSilentAsm = !!(msg.asmSilent && isStealthMultiEligible && !isReconMarked);
            if (isSilentAsm) {
              // Silent ASM: 적 팀 경보 및 클로즈업 생략 — 아군 팀에게만 silent: true 통보
              broadcastRoom(room, {
                type: 'conquest:alert',
                kind: 'ASM_STRIKE_ALERT',
                silent: true,
                team: peer.team,
                peerId: peer.id,
                callsign: peer.callsign,
                aircraft: peer.aircraft,
                pos: peer.pos.slice(),
                fwd: peer.fwd.slice(),
                focusCloseup: false,
                text: `🕶 SILENT ASM — ${peer.callsign}(${String(peer.aircraft || '').toUpperCase()}) 스텔스 은밀 본진 침투 돌입 (적 경보 미발령)`,
              });
            } else if (nowMs - (c._lastAsmAlertMs[peer.team] || 0) >= 18000) {
              c._lastAsmAlertMs[peer.team] = nowMs;
              broadcastRoom(room, {
                type: 'conquest:alert',
                kind: 'ASM_STRIKE_ALERT',
                silent: false,
                team: peer.team,
                peerId: peer.id,
                callsign: peer.callsign,
                aircraft: peer.aircraft,
                pos: peer.pos.slice(),
                fwd: peer.fwd.slice(),
                focusCloseup: true,
                text: isStealthMultiEligible && isReconMarked
                  ? `⚠ 정찰 마킹 감지! ${peer.team} 팀 스텔스기 ${peer.callsign}(${String(peer.aircraft || '').toUpperCase()}) ASM 본진 침투 발각!`
                  : `⚡ 경보! ${peer.team} 팀 ${peer.callsign}(${String(peer.aircraft || '').toUpperCase()}) 고속 ASM 본진 침투 돌입!`,
              });
            }
          }
          if (msg.rg && typeof msg.rg === 'object') {
            peer.rg = {
              state: cleanStr(msg.rg.state, 16, 'IDLE'),
              stage: clamp(msg.rg.stage || 1, 1, 4),
              finisherWait: !!msg.rg.finisherWait,
              aimDir: Array.isArray(msg.rg.aimDir) && msg.rg.aimDir.length === 3
                ? msg.rg.aimDir.map((n) => clamp(n, -1.1, 1.1))
                : peer.fwd.slice(),
            };
          } else {
            peer.rg = null;
          }
          break;
        }

        case 'weapon:fire': {
          const room = peer.roomId && rooms.get(peer.roomId);
          if (!room || room.status !== 'PLAYING' || !peer.alive) return;
          if (!recordEventId(room, msg.eventId)) return;
          broadcastRoom(room, {
            type: 'weapon:fire',
            eventId: cleanStr(msg.eventId, 80, ''),
            shooterId: peer.id,
            shooterTeam: peer.team,
            kind: cleanStr(msg.kind, 20, 'missile'),
            wpnKey: cleanStr(msg.wpnKey, 32, 'aim120'),
            origin: Array.isArray(msg.origin) ? msg.origin.slice(0, 3) : peer.pos.slice(),
            vel: Array.isArray(msg.vel) ? msg.vel.slice(0, 3) : peer.vel.slice(),
            dir: Array.isArray(msg.dir) ? msg.dir.slice(0, 3) : peer.fwd.slice(),
            p1: Array.isArray(msg.p1) ? msg.p1.slice(0, 3) : null,
            targetPeerId: msg.targetPeerId ? cleanStr(msg.targetPeerId, 24, '') : null,
            target: Array.isArray(msg.target) ? msg.target.slice(0, 3) : null,
            bombId: msg.bombId ? cleanStr(msg.bombId, 80, '') : null,
            isNuke: !!msg.isNuke,
            isFinisher: !!msg.isFinisher,
            cordiumTrail: !!msg.cordiumTrail,
          }, peer.id);
          break;
        }

        case 'weapon:intercepted': {
          const room = peer.roomId && rooms.get(peer.roomId);
          if (!room || room.status !== 'PLAYING') return;
          const bombId = cleanStr(msg.bombId, 80, '');
          if (msg.isNuke) {
            peer.badges = peer.badges || {};
            peer.badges.sdi = true;
          }
          if (bombId) {
            broadcastRoom(room, {
              type: 'weapon:intercepted',
              interceptorId: peer.id,
              interceptorCallsign: peer.callsign,
              bombId,
              isNuke: !!msg.isNuke,
              weaponName: cleanStr(msg.weaponName, 48, '유도폭탄'),
            }, peer.id);
          }
          break;
        }

        case 'hit:claim': {
          const room = peer.roomId && rooms.get(peer.roomId);
          if (!room || room.status !== 'PLAYING' || !peer.alive) return;
          if (!recordEventId(room, msg.eventId)) return;
          const victim = room.players.get(cleanStr(msg.victimId, 24, ''));
          if (!victim || !victim.alive || victim.id === peer.id) return;
          if (room.rules.mode !== 'FFA' && victim.team === peer.team) return; // no friendly fire
          const rawDmg = clamp(msg.dmg || 0, 1, 600);
          const shooterProf = getCapitalRoleDamageProfile(peer.aircraft, msg.weapon, false);
          let ewCoverMul = 1.0;
          if (room.rules.mode === 'CAPITAL_CONQUEST' && victim.asmActive && victim.pos) {
            for (const ally of room.players.values()) {
              if (!ally.alive || ally.team !== victim.team || !ally.ewJamming || !ally.pos) continue;
              if (!EW_JAM_AIRCRAFT.has(String(ally.aircraft || '').toLowerCase())) continue;
              const dx = ally.pos[0] - victim.pos[0];
              const dy = ally.pos[1] - victim.pos[1];
              const dz = ally.pos[2] - victim.pos[2];
              if (dx * dx + dy * dy + dz * dz <= 25000 * 25000) {
                ewCoverMul = 0.75;
                break;
              }
            }
          }
          const reconMul = getActiveReconMarkMul(room, peer.team, victim.id);
          const victimAcLower = String(victim.aircraft || '').toLowerCase();
          const victimRole = resolveAircraftRole(victimAcLower);
          const isSpecialAirTarget = !!(
            victim.isAwacs
            || victimRole === 'RECON'
            || victimRole === 'BOMBER'
            || victimAcLower === NUKE_KEY
            || victimAcLower === LINDWURM_KEY
          );
          const specialAirBonus = (shooterProf.role === 'INTERCEPTOR' && isSpecialAirTarget) ? (shooterProf.specialAirMul || 1.25) : 1.0;
          const dmg = Math.max(1, Math.round(rawDmg * shooterProf.airMul * specialAirBonus * ewCoverMul * reconMul));
          victim.hp = Math.max(0, victim.hp - dmg);
          const prevDmg = victim.damageBy.get(peer.id) || 0;
          victim.damageBy.set(peer.id, prevDmg + dmg);

          let ravenDetached = false;
          if (victim.hp <= 0) {
            ravenDetached = tryServerRavenDetach(room, victim, msg.weapon || 'MISSILE');
          }

          broadcastRoom(room, {
            type: 'hit:confirmed',
            eventId: cleanStr(msg.eventId, 80, ''),
            shooterId: peer.id,
            victimId: victim.id,
            dmg: Math.round(dmg),
            hpLeft: Math.round(victim.hp),
            ravenDetached,
            weapon: cleanStr(msg.weapon, 40, 'MISSILE'),
          });

          if (!ravenDetached && victim.hp <= 0) {
            handlePeerDowned(room, victim, peer, msg.weapon || 'MISSILE');
          }
          break;
        }

        case 'dfm:counter': {
          const room = peer.roomId && rooms.get(peer.roomId);
          if (!room || room.status !== 'PLAYING' || !peer.alive) return;
          const pursuerId = cleanStr(msg.pursuerId, 24, '');
          const maneuverName = cleanStr(msg.maneuverName, 48, 'COUNTER MANEUVER');
          const pursuer = pursuerId ? room.players.get(pursuerId) : null;
          if (pursuer) {
            pursuer.dfmTargetId = null;
          }
          peer.dfmTargetId = pursuerId || null;
          broadcastRoom(room, {
            type: 'dfm:countered',
            defenderId: peer.id,
            defenderCallsign: peer.callsign,
            defenderAircraft: peer.aircraft,
            pursuerId: pursuerId || null,
            maneuverName,
          }, peer.id);
          break;
        }

        case 'dfm:engage': {
          const room = peer.roomId && rooms.get(peer.roomId);
          if (!room || room.status !== 'PLAYING' || !peer.alive) return;
          const targetId = cleanStr(msg.targetId, 24, '');
          const target = targetId ? room.players.get(targetId) : null;
          if (!target || !target.alive || target.team === peer.team) return;
          peer.dfmTargetId = target.id;
          // If target is currently in ASM corridor during Capital Conquest, wipe all ASM stacks and lock out ASM for this turn!
          const cq = room.match && room.match.conquest;
          if (cq && target.pos) {
            const targetEnemyTeam = target.team === 'BLUE' ? 'RED' : 'BLUE';
            const inAsm = isPointInAsmCorridor(cq, targetEnemyTeam, target.pos);
            if (inAsm) {
              const turnKey = `${cq.strikeWindowUntil || 0}_${(cq.radarSite && cq.radarSite.owner) || ''}`;
              target.asmLockedOutTurn = turnKey;
              broadcastRoom(room, {
                type: 'dfm:asm_broken',
                attackerId: peer.id,
                attackerCallsign: peer.callsign,
                targetId: target.id,
                targetCallsign: target.callsign,
                turnKey,
              });
            }
          }
          break;
        }

        case 'player:crash': {
          const room = peer.roomId && rooms.get(peer.roomId);
          if (!room || room.status !== 'PLAYING' || !peer.alive) return;
          handlePeerDowned(room, peer, null, cleanStr(msg.cause, 40, 'TERRAIN IMPACT'));
          break;
        }

        case 'player:ai_damage': {
          const room = peer.roomId && rooms.get(peer.roomId);
          if (!room || room.status !== 'PLAYING' || !peer.alive) return;
          if (!recordEventId(room, msg.eventId)) return;
          const dmg = clamp(msg.dmg || 0, 1, 450);
          const weapon = cleanStr(msg.weapon, 40, 'AI MISSILE');
          const attackerCallsign = cleanStr(msg.attackerCallsign, 28, 'AI BANDIT');
          const attackerTeam = (msg.attackerTeam === 'BLUE' || msg.attackerTeam === 'RED')
            ? msg.attackerTeam
            : (room.rules.mode !== 'FFA' && (peer.team === 'BLUE' || peer.team === 'RED')
              ? (peer.team === 'BLUE' ? 'RED' : 'BLUE')
              : 'AI');

          peer.hp = Math.max(0, peer.hp - dmg);
          let ravenDetached = false;
          if (peer.hp <= 0) {
            ravenDetached = tryServerRavenDetach(room, peer, weapon);
          }
          broadcastRoom(room, {
            type: 'hit:confirmed',
            eventId: cleanStr(msg.eventId, 80, ''),
            shooterId: 'AI_BOT',
            shooterCallsign: attackerCallsign,
            shooterIsAi: true,
            victimId: peer.id,
            dmg: Math.round(dmg),
            hpLeft: Math.round(peer.hp),
            ravenDetached,
            weapon,
          });

          if (!ravenDetached && peer.hp <= 0) {
            handlePeerDowned(room, peer, {
              id: 'AI_BOT',
              isAi: true,
              callsign: attackerCallsign,
              team: attackerTeam,
            }, weapon);
          }
          break;
        }

        case 'raven:detach_req': {
          const room = peer.roomId && rooms.get(peer.roomId);
          if (!room || room.status !== 'PLAYING' || !peer.alive) return;
          tryServerRavenDetach(room, peer, msg.reason || 'SUBSYS CRITICAL');
          break;
        }

        case 'raven:redock_req': {
          const room = peer.roomId && rooms.get(peer.roomId);
          if (!room || room.status !== 'PLAYING' || !peer.alive) return;
          if (String(peer.aircraft || '').toLowerCase() !== 'adf11f' || !peer.ravenCoreDetached) return;
          peer.ravenCoreDetached = false;
          peer.hp = peer.hpMax || 230;
          broadcastRoom(room, {
            type: 'raven:redocked',
            peerId: peer.id,
            callsign: peer.callsign,
            hp: peer.hp,
            hpMax: peer.hpMax || 230,
          });
          break;
        }

        case 'recon:mark': {
          const room = peer.roomId && rooms.get(peer.roomId);
          if (!room || room.status !== 'PLAYING' || !room.match) return;
          const isHostAiRecon = !!(msg.fromAiRecon && peer.id === room.hostId);
          if (!isHostAiRecon && (!peer.alive || !RECON_AIRCRAFT.has(String(peer.aircraft || '').toLowerCase()))) return;
          const targetId = cleanStr(msg.targetId, 48, '');
          if (!targetId) return;
          const isBase = msg.targetKind === 'base';
          const dmgMul = isBase ? 1.5 : 2.0;
          const durSec = isHostAiRecon ? clamp(msg.durationSec || 15, 8, 18) : clamp(msg.durationSec || 25, 10, 30);
          const markTeam = (isHostAiRecon && (msg.byTeam === 'BLUE' || msg.byTeam === 'RED')) ? msg.byTeam : peer.team;
          if (!room.match.reconMarks) room.match.reconMarks = new Map();
          room.match.reconMarks.set(targetId, {
            untilMs: Date.now() + durSec * 1000,
            dmgMul,
            byTeam: markTeam,
            byId: isHostAiRecon ? 'AI_RECON' : peer.id,
          });
          if (!isHostAiRecon) {
            peer.score = (peer.score || 0) + 35;
            const nowMs = Date.now();
            if (!peer._reconBatch || nowMs - peer._reconBatch.tMs > 4000) {
              peer._reconBatch = { tMs: nowMs, ids: new Set() };
            }
            peer._reconBatch.ids.add(targetId);
            if (peer._reconBatch.ids.size >= 5) {
              peer.badges = peer.badges || {};
              peer.badges.reconMultiSpot = true;
            }
          }
          broadcastRoom(room, {
            type: 'recon:marked',
            targetKind: cleanStr(msg.targetKind, 16, 'air'),
            targetId,
            targetName: cleanStr(msg.targetName, 36, 'TARGET'),
            dmgMul,
            durationSec: durSec,
            byTeam: markTeam,
            byCallsign: isHostAiRecon ? cleanStr(msg.byCallsign, 28, 'AI RECON') : peer.callsign,
          });
          break;
        }

        case 'conquest:defense_hit': {
          const room = peer.roomId && rooms.get(peer.roomId);
          if (!room || room.status !== 'PLAYING' || !peer.alive || room.rules.mode !== 'CAPITAL_CONQUEST' || !room.match || !room.match.conquest) return;
          if (!recordEventId(room, msg.eventId)) return;
          const rs = room.match.conquest.radarSite;
          const def = rs.defenses.find((d) => d.id === cleanStr(msg.defenseId, 32, ''));
          if (!def || !def.alive || def.owner === peer.team) return;
          const defProf = getCapitalRoleDamageProfile(peer.aircraft, msg.weapon, false);
          const defMul = defProf.adMul != null ? defProf.adMul : defProf.groundMul;
          const isArmWeapon = /kh-?31p|aargm|agm-?88|harm|agm-?45|shrike|kh-?25mp|martel|arm|대레이더/i.test(String(msg.weapon || ''));
          const dmg = Math.max(1, Math.round(clamp(msg.dmg || 0, 1, 800) * defMul));
          def.hp = Math.max(0, def.hp - dmg);
          if (defProf.role === 'SEAD_EW' && isArmWeapon) {
            // SEAD_EW ARM 명중 시 방공망 재구축/마비 시간 +50% 연장
            rs.armParalysisMul = 1.5;
            if (rs.rebuildT > 0) rs.rebuildT = Math.min(45.0, rs.rebuildT * 1.5);
          }
          const destroyed = def.hp <= 0;
          if (destroyed) {
            def.alive = false;
            const dir = peer.team === 'BLUE' ? 1 : -1;
            rs.progress = clamp(rs.progress + dir * 12, -100, 100);
            peer.capPts = (peer.capPts || 0) + 75;
            peer.score = (peer.score || 0) + 75;
            if (rs.owner === 'RED' && rs.progress >= 0) {
              rs.owner = 'NEUTRAL';
              rs.rebuildT = 0;
            } else if (rs.owner === 'BLUE' && rs.progress <= 0) {
              rs.owner = 'NEUTRAL';
              rs.rebuildT = 0;
            }
          }
          broadcastRoom(room, {
            type: 'conquest:defense_damaged',
            eventId: cleanStr(msg.eventId, 80, ''),
            shooterId: peer.id,
            shooterCallsign: peer.callsign,
            defenseId: def.id,
            hpLeft: Math.round(def.hp),
            destroyed,
            armParalysis: !!(defProf.role === 'SEAD_EW' && isArmWeapon),
            match: serializeMatchMeta(room),
          });
          break;
        }

        case 'conquest:runway_hit': {
          const room = peer.roomId && rooms.get(peer.roomId);
          if (!room || room.status !== 'PLAYING' || !peer.alive || room.rules.mode !== 'CAPITAL_CONQUEST' || !room.match || !room.match.conquest) return;
          const c = room.match.conquest;
          if (!c.runways) return;
          if (!recordEventId(room, msg.eventId)) return;
          const targetTeam = cleanStr(msg.team, 8, '').toUpperCase();
          if (targetTeam !== 'BLUE' && targetTeam !== 'RED') return;
          if (targetTeam === peer.team) return;
          const rw = c.runways[targetTeam];
          if (!rw || !rw.enabled || rw.disabledT > 0) return;

          const rwProf = getCapitalRoleDamageProfile(peer.aircraft, msg.weapon, false);
          const reconMul = getActiveReconMarkMul(room, peer.team, `RUNWAY_${targetTeam}`);
          const dmg = Math.max(1, Math.round(clamp(msg.dmg || 0, 1, 1800) * (rwProf.groundMul || 1.0) * reconMul));
          rw.hp = Math.max(0, rw.hp - dmg);
          peer.baseDmg = (peer.baseDmg || 0) + dmg;
          peer.score = (peer.score || 0) + Math.round(dmg * 0.35);

          let justDisabled = false;
          if (rw.hp <= 0) {
            rw.hp = 0;
            rw.disabledT = rw.disableDur || 240; // 4분(240초) 기능 정지
            rw.repairBoostMul = 1.0;
            rw.repairActiveUntil = 0;
            rw.repairPilot = '';
            rw.craters = [
              { dx: -12, dz: -680, r: 24 },
              { dx: 14, dz: -320, r: 28 },
              { dx: -6, dz: 30, r: 30 },
              { dx: 16, dz: 380, r: 26 },
              { dx: -10, dz: 710, r: 24 },
            ];
            justDisabled = true;
            peer.score = (peer.score || 0) + 250;
          }

          broadcastRoom(room, {
            type: 'conquest:runway_updated',
            eventId: cleanStr(msg.eventId, 80, ''),
            team: targetTeam,
            shooterId: peer.id,
            shooterCallsign: peer.callsign,
            dmg,
            justDisabled,
            runway: serializeConquestState(room).runways[targetTeam],
            match: serializeMatchMeta(room),
          });
          if (justDisabled) {
            broadcastRoom(room, {
              type: 'conquest:alert',
              kind: 'RUNWAY_DESTROYED',
              team: targetTeam,
              text: `💥 ${peer.callsign}의 정밀 타격으로 ${targetTeam} 진영 활주로 파괴! 4분(240초)간 기능 정지 — 수송헬기 공병 복구 필요!`,
            });
          }
          break;
        }

        case 'heli:runway_repair': {
          const room = peer.roomId && rooms.get(peer.roomId);
          if (!room || room.status !== 'PLAYING' || !peer.alive || room.rules.mode !== 'CAPITAL_CONQUEST' || !room.match || !room.match.conquest) return;
          if (resolveAircraftRole(peer.aircraft) !== 'TRANSPORT_HELI') return;
          const c = room.match.conquest;
          const rw = c.runways && c.runways[peer.team];
          if (!rw || !rw.enabled || rw.disabledT <= 0) return;
          const pPos = Array.isArray(msg.pos) && msg.pos.length === 3 ? msg.pos : peer.pos;
          if (!pPos) return;
          const dx = Math.abs(Number(pPos[0]) - rw.pos[0]);
          const dz = Math.abs(Number(pPos[2]) - rw.pos[2]);
          if (dx > 520 || dz > (rw.halfL + 420)) return;
          const now = Date.now();
          rw.repairActiveUntil = now + 3600;
          rw.repairBoostMul = 2.5;
          rw.repairPilot = peer.callsign;
          if (!peer._lastRepairScoreMs || (now - peer._lastRepairScoreMs) >= 1200) {
            peer._lastRepairScoreMs = now;
            peer.capPts = (peer.capPts || 0) + 18;
            peer.score = (peer.score || 0) + 18;
          }
          broadcastRoom(room, {
            type: 'conquest:runway_updated',
            team: peer.team,
            runway: serializeConquestState(room).runways[peer.team],
            match: serializeMatchMeta(room),
          });
          break;
        }

        case 'heli:deploy_support': {
          const room = peer.roomId && rooms.get(peer.roomId);
          if (!room || room.status !== 'PLAYING' || !peer.alive || room.rules.mode !== 'CAPITAL_CONQUEST' || !room.match || !room.match.conquest) return;
          if (resolveAircraftRole(peer.aircraft) !== 'TRANSPORT_HELI') return;
          const c = room.match.conquest;
          const kind = cleanStr(msg.kind, 16, '').toUpperCase();
          if (kind !== 'FARP' && kind !== 'EW_BEACON') return;
          const now = Date.now();
          if (peer._lastSupportDeployMs && (now - peer._lastSupportDeployMs) < 18000) return;
          peer._lastSupportDeployMs = now;
          const rawPos = Array.isArray(msg.pos) && msg.pos.length === 3 ? msg.pos : (peer.pos || [0, 0, 0]);
          const pos = [
            clamp(Number(rawPos[0]) || 0, -45000, 45000),
            0,
            clamp(Number(rawPos[2]) || 0, -45000, 45000),
          ];
          const zoneId = cleanStr(msg.zoneId, 48, `${kind}_${peer.team}_${now}`);
          if (kind === 'FARP') {
            c.fieldSupplies = (c.fieldSupplies || []).filter((z) => z.team !== peer.team);
            c.fieldSupplies.push({
              id: zoneId,
              team: peer.team,
              pos,
              radius: 1200,
              pilot: peer.callsign,
              expiresAt: now + 90000,
            });
          } else {
            c.ewBeacons = (c.ewBeacons || []).filter((z) => z.team !== peer.team);
            c.ewBeacons.push({
              id: zoneId,
              team: peer.team,
              pos,
              radius: 3500,
              pilot: peer.callsign,
              expiresAt: now + 60000,
            });
          }
          peer.capPts = (peer.capPts || 0) + 45;
          peer.score = (peer.score || 0) + 45;
          broadcastRoom(room, {
            type: 'conquest:support_updated',
            kind,
            team: peer.team,
            pilot: peer.callsign,
            match: serializeMatchMeta(room),
          });
          broadcastRoom(room, {
            type: 'conquest:alert',
            kind: kind === 'FARP' ? 'FARP_DEPLOYED' : 'EW_BEACON_DEPLOYED',
            team: peer.team,
            text: kind === 'FARP'
              ? `📦 ${peer.callsign}(수송헬기) 전방 보급기지(FARP) 투하 완료! (90초 · 반경 1.2km 재보급 · 점령 +80%)`
              : `📡 ${peer.callsign}(수송헬기) 이동식 EW 재밍 비콘 전개! (60초 · 반경 3.5km 적 방공 락온 +40% 지연)`,
          });
          break;
        }

        case 'heli:laser_mark': {
          const room = peer.roomId && rooms.get(peer.roomId);
          if (!room || room.status !== 'PLAYING' || !peer.alive || room.rules.mode !== 'CAPITAL_CONQUEST' || !room.match || !room.match.conquest) return;
          if (resolveAircraftRole(peer.aircraft) !== 'ATTACK_HELI') return;
          const c = room.match.conquest;
          const now = Date.now();
          c.laserMarks = (c.laserMarks || []).filter((lm) => lm.pilotId !== peer.id && lm.expiresAt > now);
          if (!msg.clear) {
            const rawPos = Array.isArray(msg.pos) && msg.pos.length === 3 ? msg.pos : null;
            if (!rawPos) return;
            c.laserMarks.push({
              id: `LASE_${peer.id}`,
              team: peer.team,
              pilotId: peer.id,
              pilot: peer.callsign,
              pos: [clamp(Number(rawPos[0]) || 0, -45000, 45000), clamp(Number(rawPos[1]) || 0, 0, 5000), clamp(Number(rawPos[2]) || 0, -45000, 45000)],
              targetId: cleanStr(msg.targetId, 48, ''),
              targetLabel: cleanStr(msg.targetLabel, 48, '지상 표적'),
              expiresAt: now + 25000,
            });
            peer.score = (peer.score || 0) + 15;
          }
          broadcastRoom(room, {
            type: 'conquest:laser_updated',
            team: peer.team,
            pilot: peer.callsign,
            clear: !!msg.clear,
            match: serializeMatchMeta(room),
          });
          break;
        }

        case 'conquest:escort_hit': {
          const room = peer.roomId && rooms.get(peer.roomId);
          if (!room || room.status !== 'PLAYING' || !peer.alive || room.rules.mode !== 'CAPITAL_CONQUEST' || !room.match || !room.match.conquest) return;
          const c = room.match.conquest;
          if (!c.isNaval || !c.escorts) return;
          if (!recordEventId(room, msg.eventId)) return;
          const escortId = cleanStr(msg.escortId, 32, '');
          let targetSide = null;
          let esc = null;
          for (const side of ['BLUE', 'RED']) {
            const found = (c.escorts[side] || []).find((e) => e.id === escortId);
            if (found) { targetSide = side; esc = found; break; }
          }
          if (!esc || !esc.alive || targetSide === peer.team) return;

          const escProf = getCapitalRoleDamageProfile(peer.aircraft, msg.weapon, false);
          const dmg = Math.max(1, Math.round(clamp(msg.dmg || 0, 1, 1400) * escProf.groundMul));
          esc.hp = Math.max(0, esc.hp - dmg);
          peer.baseDmg = (peer.baseDmg || 0) + Math.round(dmg);
          peer.score = (peer.score || 0) + Math.max(4, Math.round(dmg * 0.35));
          const destroyed = esc.hp <= 0;
          if (destroyed) {
            esc.alive = false;
            esc.hp = 0;
            esc.reinforceT = esc.reinforceMaxSec || escortReinforceSec;
            peer.score = (peer.score || 0) + 120;
            const aliveLeft = (c.escorts[targetSide] || []).filter((e) => e.alive).length;
            if (aliveLeft === 0) {
              broadcastRoom(room, {
                type: 'conquest:alert',
                kind: 'CARRIER_EXPOSED',
                team: targetSide,
                shooterCallsign: peer.callsign,
                text: `⚡ ${targetSide} 호위구축함 전멸! 적 기함 항공모함(CVN) 타격 개방! (구축함 ${Math.round(esc.reinforceT)}초 후 증원)`,
              });
            } else {
              broadcastRoom(room, {
                type: 'zone:event',
                zoneId: esc.id,
                label: esc.label,
                owner: peer.team,
                text: `${peer.callsign} — ${esc.label} 격침! 잔여 호위함 ${aliveLeft}/3 (${Math.round(esc.reinforceT)}초 후 증원)`,
              });
            }
          }
          broadcastRoom(room, {
            type: 'conquest:escort_damaged',
            eventId: cleanStr(msg.eventId, 80, ''),
            shooterId: peer.id,
            shooterCallsign: peer.callsign,
            targetTeam: targetSide,
            escortId: esc.id,
            dmg: Math.round(dmg),
            hpLeft: Math.round(esc.hp),
            destroyed,
            reinforceT: +(esc.reinforceT || 0).toFixed(1),
            match: serializeMatchMeta(room),
          });
          break;
        }

        case 'conquest:base_hit': {
          const room = peer.roomId && rooms.get(peer.roomId);
          if (!room || room.status !== 'PLAYING' || !peer.alive || room.rules.mode !== 'CAPITAL_CONQUEST' || !room.match || !room.match.conquest) return;
          if (!recordEventId(room, msg.eventId)) return;
          const targetTeam = msg.targetTeam === 'RED' ? 'RED' : msg.targetTeam === 'BLUE' ? 'BLUE' : null;
          if (!targetTeam || targetTeam === peer.team) return;
          const c = room.match.conquest;
          const base = c.bases[targetTeam];
          if (!base || base.hp <= 0) return;
          const weapon = cleanStr(msg.weapon, 48, 'ORDNANCE');
          const prof = getCapitalRoleDamageProfile(peer.aircraft, weapon, !!msg.isNuke);
          const distToBase = (peer.pos && base.pos)
            ? Math.hypot(peer.pos[0] - base.pos[0], peer.pos[1] - base.pos[1], peer.pos[2] - base.pos[2])
            : Infinity;
          let isPreCapturePenetratorStrike = false;
          if (c.isNaval) {
            const aliveEscorts = ((c.escorts && c.escorts[targetTeam]) || []).filter((e) => e.alive).length;
            if (aliveEscorts > 0) {
              if (prof.canPreStrikeBase && distToBase <= 8000) {
                isPreCapturePenetratorStrike = true;
              } else {
                sendJson(ws, {
                  type: 'conquest:base_blocked',
                  reason: 'ESCORTS_REQUIRED',
                  aliveEscorts,
                  message: prof.canPreStrikeBase
                    ? `침투공격기 선제 타격: 기함 항공모함 8km 이내로 직접 침투해야 타격할 수 있습니다! (현재 ${(distToBase / 1000).toFixed(1)}km)`
                    : `적 호위구축함(잔여 ${aliveEscorts}척)을 모두 격침해야 기함 항공모함을 타격할 수 있습니다!`,
                });
                return;
              }
            }
          } else if (c.radarSite.owner !== peer.team) {
            if (prof.canPreStrikeBase && distToBase <= 8000) {
              isPreCapturePenetratorStrike = true;
            } else {
              sendJson(ws, {
                type: 'conquest:base_blocked',
                reason: 'RADAR_REQUIRED',
                message: prof.canPreStrikeBase
                  ? `침투공격기 선제 타격: 적 본진 8km 이내로 직접 침투해야 타격할 수 있습니다! (현재 ${(distToBase / 1000).toFixed(1)}km)`
                  : '중앙 레이더 사이트를 점령해야 적 본진을 공격할 수 있습니다!',
              });
              return;
            }
          }

          const asmBonus = !!(msg.asmCorridor && !prof.isNukeStrike && prof.canAsm && isPointInAsmCorridor(peer.pos, base.pos, peer.team, peer.spd, prof.strictDfmAsm));
          const asmGates = asmBonus ? clamp(msg.asmGates || peer.asmGates || 1, 1, 5) : 0;
          const reconBaseMul = getActiveReconMarkMul(room, peer.team, targetTeam);
          let effectiveDmg;
          if (prof.isNukeStrike) {
            // 정찰기 본진 스캔 마킹(×1.5) 시 핵폭탄 1발 40%→60% (2발 전부 명중 시 본진 완파 — 8연킬 + 정찰 협동 보상)
            effectiveDmg = Math.round(base.hpMax * prof.nukeHpFrac * reconBaseMul);
            peer.nukeDropped = true;
            peer.badges = peer.badges || {};
            peer.badges.doomsday = true;
            if (!room.match.firstNukeTeam) {
              room.match.firstNukeTeam = peer.team;
              peer.badges.defcon1 = true;
            } else if (room.match.firstNukeTeam !== peer.team && !room.match.retaliationNukeDone) {
              room.match.retaliationNukeDone = true;
              peer.badges.mad = true;
            }
          } else {
            const raw = clamp(msg.dmg || 0, 1, 1800);
            const asmMul = asmBonus ? (1.15 + Math.max(0, asmGates - 1) * 0.10) : 1.0; // 1.15x ~ 1.55x
            effectiveDmg = Math.max(1, Math.round(raw * prof.groundMul * asmMul * reconBaseMul));
            if (String(peer.aircraft || '').toLowerCase() === 'f117a') {
              // F-117A 1회 출격(2발)당 적 본진 HP의 6~10% 피해 수준(1발당 3~5%)으로 균형 보정
              const minHit = Math.round(base.hpMax * 0.03);
              const maxHit = Math.round(base.hpMax * 0.05);
              effectiveDmg = clamp(Math.round(effectiveDmg * 0.34), minHit, maxHit);
            } else if (isPreCapturePenetratorStrike) {
              effectiveDmg = Math.max(1, Math.round(effectiveDmg * 0.60));
            }
          }

          const actualBaseDmg = Math.min(base.hp, effectiveDmg);
          base.hp = Math.max(0, base.hp - effectiveDmg);
          if (peer.aircraft === LINDWURM_KEY) {
            peer.lindwurmSortieBaseDmg = (peer.lindwurmSortieBaseDmg || 0) + actualBaseDmg;
          }
          if (base.hp <= 0 && !room.match.baseFinisherId) {
            room.match.baseFinisherId = peer.id;
            peer.badges = peer.badges || {};
            peer.badges.lastStrike = true;
            if (peer.aircraft === LINDWURM_KEY && (peer.lindwurmSortieBaseDmg || 0) >= base.hpMax * 0.60) {
              peer.badges.grandReversal = true;
            }
          }
          peer.baseDmg = (peer.baseDmg || 0) + effectiveDmg;
          peer.score = (peer.score || 0) + Math.max(2, Math.round(effectiveDmg * 0.25));

          const hpPct = (base.hp / Math.max(1, base.hpMax)) * 100;
          if (hpPct <= 20.0 && !base.bomberAlerted && base.hp > 0) {
            base.bomberAlerted = true;
            broadcastRoom(room, {
              type: 'conquest:alert',
              kind: 'BOMBER_UNLOCK',
              team: targetTeam,
              text: `⚡ ${targetTeam} ${c.isNaval ? '기함 항공모함' : '본진'} 내구도 20% 이하! 긴급 전략폭격기 출격 해금 (팀당 1대 선착순)`,
            });
          }
          if (hpPct <= 5.0 && !base.lindwurmAlerted && base.hp > 0) {
            base.lindwurmAlerted = true;
            broadcastRoom(room, {
              type: 'conquest:alert',
              kind: 'LINDWURM_UNLOCK',
              team: targetTeam,
              text: `⚠ ${targetTeam} ${c.isNaval ? '기함 항공모함' : '본진'} 내구도 5% 이하! 최후 결전병기 BM-335 린드부름 출격 해금 (팀당 1대 선착순)`,
            });
          }

          broadcastRoom(room, {
            type: 'conquest:base_damaged',
            eventId: cleanStr(msg.eventId, 80, ''),
            shooterId: peer.id,
            shooterCallsign: peer.callsign,
            shooterTeam: peer.team,
            shooterAircraft: peer.aircraft,
            role: prof.role,
            isNukeStrike: prof.isNukeStrike,
            asmBonus,
            asmGates,
            targetTeam,
            dmg: effectiveDmg,
            hpLeft: Math.round(base.hp),
            hpMax: Math.round(base.hpMax),
            weapon,
            match: serializeMatchMeta(room),
          });

          checkVictoryConditions(room);
          break;
        }

        case 'bot:kill':
        case 'conquest:bot_kill': {
          const room = peer.roomId && rooms.get(peer.roomId);
          if (!room || room.status !== 'PLAYING' || !peer.alive || !room.rules.botFill) return;
          if (!recordEventId(room, msg.eventId)) return;
          const nowMs = Date.now();
          if (peer._lastBotKillMs && nowMs - peer._lastBotKillMs < 600) return;
          peer._lastBotKillMs = nowMs;
          const mode = room.rules.mode;
          peer.kills = (peer.kills || 0) + 1;
          peer.score = (peer.score || 0) + (mode === 'CAPITAL_CONQUEST' ? 80 : 100);
          if (mode !== 'FFA' && (peer.team === 'BLUE' || peer.team === 'RED')) {
            room.match.scores[peer.team] = (room.match.scores[peer.team] || 0) + 1;
            if (mode === 'TDM_TICKET' || mode === 'DOMINATION') {
              const oppTeam = peer.team === 'BLUE' ? 'RED' : 'BLUE';
              room.match.tickets[oppTeam] = Math.max(0, (room.match.tickets[oppTeam] || 0) - 1);
            }
          }
          awardAirToAirKillStreak(room, peer);
          if (room.match && !room.match.firstBloodId) {
            room.match.firstBloodId = peer.id;
            peer.badges = peer.badges || {};
            peer.badges.firstBlood = true;
          }
          if (msg.victimAircraft === NUKE_KEY && !msg.nukeDropped) {
            peer.badges = peer.badges || {};
            peer.badges.denuke = true;
            if (room.match && room.match.firstNukeTeam === peer.team && !room.match.retaliationNukeDone) {
              peer.badges.uad = true;
            }
          }
          if (msg.victimAircraft === LINDWURM_KEY) {
            peer.badges = peer.badges || {};
            peer.badges.giantSlayer = true;
          }
          broadcastRoom(room, {
            type: 'player:killed',
            roomId: room.id,
            victimId: cleanStr(msg.botId, 32, 'BOT'),
            victimCallsign: cleanStr(msg.botCallsign, 24, 'AI BANDIT'),
            victimTeam: mode === 'FFA' ? 'AI' : (peer.team === 'BLUE' ? 'RED' : 'BLUE'),
            killerId: peer.id,
            killerCallsign: peer.callsign,
            killerTeam: peer.team,
            weapon: cleanStr(msg.weapon, 40, 'MISSILE'),
            isBotVictim: true,
            respawnT: -1,
            match: serializeMatchMeta(room),
          });
          checkVictoryConditions(room);
          break;
        }

        case 'player:select_respawn_aircraft': {
          const room = peer.roomId && rooms.get(peer.roomId);
          if (!room || room.status !== 'PLAYING' || !room.match) return;
          if (peer.alive) {
            sendJson(ws, { type: 'error', code: 'MUST_BE_RESPAWNING', message: '격추 후 리스폰/재출격 대기 중에만 기체 및 무장을 교체할 수 있습니다.' });
            return;
          }
          const wantAc = cleanStr(msg.aircraft, 24, peer.pendingAircraft || peer.aircraft || '');
          if (!wantAc) return;
          const isConquest = room.rules.mode === 'CAPITAL_CONQUEST' && !!room.match.conquest;
          const spKind = getSpecialConquestAssetKind(wantAc);

          if (isConquest && spKind) {
            const c = room.match.conquest;
            const myBase = c.bases[peer.team];
            const mySlots = c.slots[peer.team];
            const hpPct = myBase ? (myBase.hp / Math.max(1, myBase.hpMax)) * 100 : 100;
            if (spKind === 'NUKE') {
              if (!peer.nukeReady) {
                sendJson(ws, { type: 'error', code: 'NUKE_NOT_READY', message: `F-35C NUKE는 무사망 공대공 ${NUKE_STREAK_REQ}연속 킬 달성 후 출격 가능합니다. (현재 ${peer.a2aStreak || 0}/${NUKE_STREAK_REQ})` });
                return;
              }
              releaseEmergencySlotsForPeer(room, peer.id);
            } else if (spKind === 'LINDWURM') {
              if (hpPct > 5.0) {
                sendJson(ws, { type: 'error', code: 'LINDWURM_LOCKED', message: 'BM-335 린드부름은 아군 본진 내구도 5% 이하일 때만 출격할 수 있습니다.' });
                return;
              }
              if (mySlots.lindwurmPeerId && mySlots.lindwurmPeerId !== peer.id) {
                sendJson(ws, { type: 'error', code: 'LINDWURM_TAKEN', message: '이미 다른 아군이 BM-335 린드부름 슬롯(팀당 1대)을 점유했습니다.' });
                return;
              }
              if (mySlots.bomberPeerId === peer.id) mySlots.bomberPeerId = null;
              mySlots.lindwurmPeerId = peer.id;
            } else if (spKind === 'BOMBER') {
              if (hpPct > 20.0) {
                sendJson(ws, { type: 'error', code: 'BOMBER_LOCKED', message: '전략폭격기는 아군 본진 내구도 20% 이하일 때만 출격할 수 있습니다.' });
                return;
              }
              const teamAwType = (room.awacsType && room.awacsType[peer.team]) || (peer.team === 'RED' ? 'a100' : 'e737');
              const allowedBombers = AWACS_FACTION_BOMBERS[teamAwType] || AWACS_FACTION_BOMBERS.e737;
              if (!allowedBombers.includes(wantAc)) {
                sendJson(ws, { type: 'error', code: 'BOMBER_FACTION_MISMATCH', message: `현재 아군 AWACS(${teamAwType.toUpperCase()}) 진영에서는 ${allowedBombers.map((x) => x.toUpperCase()).join(', ')} 폭격기만 출격할 수 있습니다.` });
                return;
              }
              if (mySlots.bomberPeerId && mySlots.bomberPeerId !== peer.id) {
                sendJson(ws, { type: 'error', code: 'BOMBER_TAKEN', message: '이미 다른 아군이 긴급 전략폭격기 슬롯(팀당 1대)을 점유했습니다.' });
                return;
              }
              if (mySlots.lindwurmPeerId === peer.id) mySlots.lindwurmPeerId = null;
              mySlots.bomberPeerId = peer.id;
            }
          } else if (isConquest) {
            // Capital Conquest: lock standard aircraft to initial baseAircraft; allow preset/customLoadout edits on locked jet
            const lockedAc = peer.baseAircraft || peer.aircraft;
            if (wantAc !== lockedAc) {
              sendJson(ws, {
                type: 'error',
                code: 'AIRCRAFT_LOCKED_CONQUEST',
                message: `공방전에서는 최초 출격 기체(${lockedAc.toUpperCase()})로 고정되어 다른 기체로 변경할 수 없습니다. (파일런 무장 수정 및 폭격기·린드부름·F-35C NUKE 예외만 가능)`,
              });
              return;
            }
            releaseEmergencySlotsForPeer(room, peer.id);
          } else {
            if (spKind === 'NUKE' || spKind === 'LINDWURM') {
              sendJson(ws, { type: 'error', code: 'SPECIAL_AIRCRAFT_RESTRICTED', message: '해당 특수 기체는 공방전 전용 조건부 출격 자산입니다.' });
              return;
            }
            // Standard aircraft in non-Conquest modes: enforce ±0.5G balance against opposing team's standard aircraft
            const simulated = Array.from(room.players.values()).map((p) => (
              p.id === peer.id ? Object.assign({}, p, { aircraft: wantAc, gen: resolveAircraftGen(wantAc, msg.gen), bypassGenBalance: false }) : p
            ));
            const bal = validateGenerationBalance(simulated, room.rules.mode, room.rules);
            const myViol = bal.violations.find((v) => v.peerId === peer.id);
            if (myViol) {
              sendJson(ws, {
                type: 'error',
                code: 'GEN_BALANCE_VIOLATION',
                message: `세대 밸런스 초과: 허용 범위 ${myViol.allowedMin.toFixed(1)}G ~ ${myViol.allowedMax.toFixed(1)}G`,
              });
              return;
            }
          }

          peer.pendingAircraft = wantAc;
          peer.pendingHpMax = msg.hpMax != null ? clamp(msg.hpMax, 80, 900) : null;
          peer.pendingPresetIdx = msg.presetIdx != null ? clamp(msg.presetIdx, 0, 20) : (peer.pendingPresetIdx != null ? peer.pendingPresetIdx : 0);
          peer.pendingCustomLoadout = msg.customLoadout !== undefined ? msg.customLoadout : null;
          if (isConquest && !spKind) {
            peer.basePresetIdx = peer.pendingPresetIdx;
            peer.baseCustomLoadout = peer.pendingCustomLoadout;
          }

          sendJson(ws, {
            type: 'player:respawn_aircraft_confirmed',
            aircraft: wantAc,
            baseAircraft: peer.baseAircraft || peer.aircraft,
            presetIdx: peer.pendingPresetIdx,
            hasCustomLoadout: !!peer.pendingCustomLoadout,
            specialKind: isConquest ? spKind : null,
            match: serializeMatchMeta(room),
          });
          broadcastRoom(room, serializeRoomState(room));
          break;
        }

        case 'player:set_redeploy_hold': {
          const room = peer.roomId && rooms.get(peer.roomId);
          if (!room || room.status !== 'PLAYING' || !room.match) return;
          if (peer.alive || peer.respawnT < 0) return;
          peer.holdRespawn = !!msg.hold;
          if (!peer.holdRespawn && peer.respawnT <= 0.05) {
            respawnPeerNow(room, peer);
            return;
          }
          sendJson(ws, {
            type: 'player:redeploy_hold_ack',
            holdRespawn: !!peer.holdRespawn,
            respawnT: +peer.respawnT.toFixed(1),
          });
          break;
        }

        case 'player:redeploy_now': {
          const room = peer.roomId && rooms.get(peer.roomId);
          if (!room || room.status !== 'PLAYING' || !room.match) return;
          if (peer.alive || peer.respawnT < 0) return;
          if (peer.respawnT > 0.15) {
            sendJson(ws, {
              type: 'error',
              code: 'RESPAWN_COOLDOWN',
              message: `재출격 대기 중입니다 (${peer.respawnT.toFixed(1)}초 남음).`,
            });
            return;
          }
          respawnPeerNow(room, peer);
          break;
        }

        case 'awacs:nominate': {
          const room = peer.roomId && rooms.get(peer.roomId);
          if (!room || room.rules.mode !== 'CAPITAL_CONQUEST') return;
          const team = peer.team || 'BLUE';
          if (!room.awacsCandidates) room.awacsCandidates = { BLUE: [], RED: [] };
          if (!room.awacsVotes) room.awacsVotes = { BLUE: {}, RED: {} };
          if (!room.awacsCommander) room.awacsCommander = { BLUE: null, RED: null };
          if (!room.awacsType) room.awacsType = { BLUE: 'e737', RED: 'a100' };
          const cands = room.awacsCandidates[team];
          const idx = cands.indexOf(peer.id);
          if (idx >= 0) {
            cands.splice(idx, 1);
            if (room.awacsCommander[team] === peer.id) room.awacsCommander[team] = null;
          } else {
            if (cands.length >= 5) {
              sendJson(ws, { type: 'chat:msg', peerId: 'SYS', callsign: 'SYSTEM', team, text: 'AWACS 지휘관 후보는 선착순 5명까지만 등록 가능합니다.', t: Date.now() });
              return;
            }
            cands.push(peer.id);
            // 후보자가 되면 기존 투표권 회수 (후보자는 투표 불가)
            delete room.awacsVotes[team][peer.id];
          }
          // 후보자가 1명뿐이면 자동 선정!
          if (cands.length === 1) {
            room.awacsCommander[team] = cands[0];
          } else if (cands.length === 0) {
            room.awacsCommander[team] = null;
          }
          for (const pl of room.players.values()) {
            if (pl.team === team) pl.isAwacs = (pl.id === room.awacsCommander[team]);
          }
          broadcastRoom(room, serializeRoomState(room));
          break;
        }

        case 'awacs:vote': {
          const room = peer.roomId && rooms.get(peer.roomId);
          if (!room || room.rules.mode !== 'CAPITAL_CONQUEST') return;
          const team = peer.team || 'BLUE';
          if (!room.awacsCandidates) room.awacsCandidates = { BLUE: [], RED: [] };
          if (!room.awacsVotes) room.awacsVotes = { BLUE: {}, RED: {} };
          if (!room.awacsCommander) room.awacsCommander = { BLUE: null, RED: null };
          if (!room.awacsType) room.awacsType = { BLUE: 'e737', RED: 'a100' };
          const cands = room.awacsCandidates[team];
          // 후보자는 투표 불가!
          if (cands.includes(peer.id)) {
            sendJson(ws, { type: 'chat:msg', peerId: 'SYS', callsign: 'SYSTEM', team, text: '지휘관 후보자는 투표할 수 없습니다.', t: Date.now() });
            return;
          }
          const candId = msg.candidateId;
          if (!cands.includes(candId)) return;
          room.awacsVotes[team][peer.id] = candId;
          const tally = {};
          for (const cid of Object.values(room.awacsVotes[team])) tally[cid] = (tally[cid] || 0) + 1;
          let bestId = cands[0] || null, bestCnt = -1;
          for (const cid of cands) {
            const cnt = tally[cid] || 0;
            if (cnt > bestCnt) { bestCnt = cnt; bestId = cid; }
          }
          room.awacsCommander[team] = bestId;
          for (const pl of room.players.values()) {
            if (pl.team === team) pl.isAwacs = (pl.id === bestId);
          }
          broadcastRoom(room, {
            type: 'awacs:vote_state',
            team,
            commanderId: bestId,
            awacsType: room.awacsType[team],
            candidates: cands.slice(),
            tally,
          });
          broadcastRoom(room, serializeRoomState(room));
          break;
        }

        case 'host:world_sync': {
          // 호스트 권위 경량 동기화 (최대 10Hz 스로틀로 서버 렉 제로 유지 — AI 봇 · 공중급유기 · AWACS 위치/상태)
          const room = peer.roomId && rooms.get(peer.roomId);
          if (!room || room.status !== 'PLAYING' || room.hostId !== peer.id) return;
          const nowMs = Date.now();
          if (room._lastHostSyncMs && nowMs - room._lastHostSyncMs < 95) return;
          room._lastHostSyncMs = nowMs;
          const bots = Array.isArray(msg.bots) ? msg.bots.slice(0, 16) : [];
          const payload = {
            type: 'host:world_sync',
            t: nowMs,
            bots,
            tanker: msg.tanker || null,
            awacs: msg.awacs || null,
          };
          for (const pl of room.players.values()) {
            if (pl.id !== peer.id && pl.connected) {
              const s = socketsByPeer.get(pl.id);
              if (s) sendJson(s, payload);
            }
          }
          break;
        }

        case 'mp:ping': {
          // 전 유저 공용 병과별 빠른 무전 핑 & AWACS 맵 웨이포인트 핑 (아군 팀 전원에게 브로드캐스트)
          const room = peer.roomId && rooms.get(peer.roomId);
          if (!room || room.status !== 'PLAYING') return;
          const team = peer.team || 'BLUE';
          const payload = {
            type: 'mp:ping',
            peerId: peer.id,
            callsign: peer.callsign,
            team,
            role: resolveAircraftRole(peer.aircraft),
            kind: cleanStr(msg.kind, 24, 'PING'),
            text: cleanStr(msg.text, 90, '지원 요청!'),
            pos: Array.isArray(msg.pos) && msg.pos.length === 3 ? msg.pos.map((n) => Math.round(clamp(n, -250000, 250000))) : (peer.pos ? peer.pos.slice() : [0, 2000, 0]),
            t: Date.now(),
          };
          for (const pl of room.players.values()) {
            if (pl.connected && (room.rules.mode === 'FFA' ? pl.id === peer.id : pl.team === team)) {
              const s = socketsByPeer.get(pl.id);
              if (s) sendJson(s, payload);
            }
          }
          break;
        }

        case 'conquest:hvt_kill': {
          // 서버 권위 HVT(+300pt) / AWACS(+500pt) 격추 보너스 정산
          const room = peer.roomId && rooms.get(peer.roomId);
          if (!room || room.status !== 'PLAYING' || !room.match) return;
          const bonus = msg.isAwacs ? 500 : 300;
          peer.score = (peer.score || 0) + bonus;
          broadcastRoom(room, {
            type: 'conquest:alert',
            kind: 'HVT_DOWN',
            team: peer.team,
            text: `★ ${peer.callsign} — ${msg.isAwacs ? '적 AWACS [HVT]' : '고가치 목표(HVT)'} 격추! (+${bonus} PT)`,
          });
          break;
        }

        case 'awacs:squad_order': {
          const room = peer.roomId && rooms.get(peer.roomId);
          if (!room || !room.match || room.rules.mode !== 'CAPITAL_CONQUEST') return;
          broadcastRoom(room, {
            type: 'awacs:squad_order',
            peerId: peer.id,
            callsign: peer.callsign,
            team: peer.team,
            squadId: cleanStr(msg.squadId, 32, ''),
            squadName: cleanStr(msg.squadName, 32, ''),
            orderKey: cleanStr(msg.orderKey, 24, ''),
            customText: cleanStr(msg.customText, 80, ''),
            t: Date.now(),
          });
          break;
        }

        case 'awacs:select_type': {
          const room = peer.roomId && rooms.get(peer.roomId);
          if (!room || room.rules.mode !== 'CAPITAL_CONQUEST') return;
          const team = peer.team || 'BLUE';
          const allowed = ['e737', 'a100', 'kj2000'];
          const tKey = allowed.includes(msg.awacsType) ? msg.awacsType : 'e737';
          if (!room.awacsType) room.awacsType = { BLUE: 'e737', RED: 'a100' };
          room.awacsType[team] = tKey;
          broadcastRoom(room, {
            type: 'awacs:vote_state',
            team,
            commanderId: (room.awacsCommander && room.awacsCommander[team]) || peer.id,
            awacsType: tKey,
            tally: {},
          });
          break;
        }

        case 'awacs:role': {
          const room = peer.roomId && rooms.get(peer.roomId);
          if (!room || room.rules.mode !== 'CAPITAL_CONQUEST' || room.match) return;
          const wantAwacs = !!msg.enabled;
          if (wantAwacs) {
            // 팀당 AWACS 1인 제한
            for (const other of room.players.values()) {
              if (other.id !== peer.id && other.team === peer.team && other.isAwacs) {
                sendJson(ws, { type: 'chat:msg', peerId: 'SYS', callsign: 'SYSTEM', team: peer.team, text: '이미 아군에 AWACS 지휘관이 배정되어 있습니다 (팀당 1인).', t: Date.now() });
                return;
              }
            }
          }
          peer.isAwacs = wantAwacs;
          broadcastRoom(room, {
            type: 'awacs:role',
            peerId: peer.id,
            callsign: peer.callsign,
            team: peer.team,
            enabled: wantAwacs,
          });
          break;
        }

        case 'awacs:skill': {
          const room = peer.roomId && rooms.get(peer.roomId);
          if (!room || !room.match || room.rules.mode !== 'CAPITAL_CONQUEST') return;
          broadcastRoom(room, {
            type: 'awacs:skill',
            peerId: peer.id,
            callsign: peer.callsign,
            team: peer.team,
            skill: cleanStr(msg.skill, 24, ''),
            targetId: msg.targetId || null,
            targetName: cleanStr(msg.targetName, 40, ''),
            orderText: cleanStr(msg.orderText, 80, ''),
            pos: Array.isArray(msg.pos) ? msg.pos.slice(0, 3) : null,
            t: Date.now(),
          });
          break;
        }

        case 'player:telemetry': {
          const room = peer.roomId && rooms.get(peer.roomId);
          if (!room || !room.match) return;
          const n = (v, maxV) => {
            const x = Number(v);
            return Number.isFinite(x) ? Math.max(-maxV, Math.min(maxV, x)) : 0;
          };
          peer.telemetry = {
            flightSec: Math.max(0, n(msg.flightSec, 7200)),
            avgAltM: Math.max(0, n(msg.avgAltM, 30000)),
            stallSec: Math.max(0, n(msg.stallSec, 7200)),
            missilesEvaded: Math.max(0, Math.round(n(msg.missilesEvaded, 999))),
            radarCapSec: Math.max(0, n(msg.radarCapSec, 7200)),
            dmgTaken: Math.max(0, Math.round(n(msg.dmgTaken, 999999))),
            baseDmg: Math.max(0, Math.round(n(msg.baseDmg, 999999))),
            ewNetSec: n(msg.ewNetSec, 36000),
            ewEnemySec: Math.max(0, n(msg.ewEnemySec, 36000)),
            ewFriendlySec: Math.max(0, n(msg.ewFriendlySec, 36000)),
            seadKills: Math.max(0, Math.round(n(msg.seadKills, 999))),
            dfmCounters: Math.max(0, Math.round(n(msg.dfmCounters, 999))),
            gunDmg: Math.max(0, Math.round(n(msg.gunDmg, 999999))),
            baseAaIntercepts: Math.max(0, Math.round(n(msg.baseAaIntercepts, 999))),
            minMslKillDistM: Math.max(0, Math.round(n(msg.minMslKillDistM, 500000))),
            maxMslKillDistM: Math.max(0, Math.round(n(msg.maxMslKillDistM, 500000))),
            fcsBreaks: Math.max(0, Math.round(n(msg.fcsBreaks, 999))),
            wingBreaks: Math.max(0, Math.round(n(msg.wingBreaks, 999))),
            firesCaused: Math.max(0, Math.round(n(msg.firesCaused, 999))),
            engineBreaks: Math.max(0, Math.round(n(msg.engineBreaks, 999))),
            fuelLeakedLb: Math.max(0, Math.round(n(msg.fuelLeakedLb, 999999))),
            shotsFired: Math.max(0, Math.round(n(msg.shotsFired, 99999))),
            shotsHit: Math.max(0, Math.round(n(msg.shotsHit, 99999))),
            silentFlightSec: Math.max(0, n(msg.silentFlightSec, 7200)),
            awacsResupplied: Math.max(0, Math.round(n(msg.awacsResupplied, 9999))),
            awacsEsmSec: Math.max(0, n(msg.awacsEsmSec, 36000)),
            isAwacs: !!msg.isAwacs,
          };
          peer.badges = peer.badges || {};
          if (msg.clutch) peer.badges.clutch = true;
          if (msg.goalkeeper) peer.badges.goalkeeper = true;
          if (msg.directHit) peer.badges.directHit = true;
          if (msg.unsaturated) peer.badges.unsaturated = true;
          if (msg.sdi) peer.badges.sdi = true;
          break;
        }

        case 'bot:stats_sync': {
          const room = peer.roomId && rooms.get(peer.roomId);
          if (!room || !room.match || room.hostId !== peer.id) return;
          if (!room.match.aiRoster) room.match.aiRoster = new Map();
          const list = Array.isArray(msg.bots) ? msg.bots.slice(0, 32) : [];
          for (const b of list) {
            if (!b || !b.id) continue;
            const bid = cleanStr(b.id, 40, '');
            if (!bid) continue;
            const acKey = cleanStr(b.aircraft, 24, 'f16').toLowerCase();
            const row = {
              id: bid,
              callsign: cleanStr(b.callsign, 24, 'AI WINGMAN'),
              titleTag: b.isAwacs ? 'AI 지휘관' : 'AI',
              team: b.team === 'RED' ? 'RED' : (b.team === 'BLUE' ? 'BLUE' : 'FFA'),
              aircraft: acKey,
              role: resolveAircraftRole(acKey),
              isBot: true,
              isAwacs: !!b.isAwacs,
              kills: Math.max(0, Math.round(Number(b.kills) || 0)),
              deaths: Math.max(0, Math.round(Number(b.deaths) || 0)),
              assists: Math.max(0, Math.round(Number(b.assists) || 0)),
              score: Math.max(0, Math.round(Number(b.score) || 0)),
              capPts: Math.max(0, Math.round(Number(b.capPts) || 0)),
              baseDmg: Math.max(0, Math.round(Number(b.baseDmg) || 0)),
              telemetry: b.telemetry && typeof b.telemetry === 'object' ? b.telemetry : null,
              badges: {},
            };
            room.match.aiRoster.set(bid, row);
            if (row.isAwacs && room.match.aiAwacs && room.match.aiAwacs[row.team]) {
              room.match.aiAwacs[row.team] = row;
            }
          }
          break;
        }

        case 'awacs:base_aa_fire': {
          const room = peer.roomId && rooms.get(peer.roomId);
          if (!room || !room.match || room.rules.mode !== 'CAPITAL_CONQUEST') return;
          const nowT = Date.now();
          if (peer._lastBaseAaFireT && nowT - peer._lastBaseAaFireT < 350) return;
          peer._lastBaseAaFireT = nowT;
          broadcastRoom(room, {
            type: 'awacs:base_aa_fire',
            peerId: peer.id,
            callsign: peer.callsign,
            team: peer.team,
            kind: cleanStr(msg.kind, 16, 'SAM'),
            wpnName: cleanStr(msg.wpnName, 40, 'BASE SAM'),
            pos: Array.isArray(msg.pos) ? msg.pos.slice(0, 3) : null,
            targetId: msg.targetId || null,
            t: nowT,
          });
          break;
        }

        case 'chat:send': {
          const room = peer.roomId && rooms.get(peer.roomId);
          if (!room) return;
          const text = cleanStr(msg.text, 140, '');
          if (!text) return;
          broadcastRoom(room, {
            type: 'chat:msg',
            peerId: peer.id,
            callsign: peer.callsign,
            team: peer.team,
            text,
            t: Date.now(),
          });
          break;
        }
      }
    });

    ws.on('close', () => {
      const room = peer.roomId && rooms.get(peer.roomId);
      const keep = !!(room && room.status === 'PLAYING');
      leaveCurrentRoom(peer, keep);
      if (!keep) socketsByPeer.delete(peer.id);
    });
  }

  function shutdown() {
    clearInterval(tickInterval);
    for (const p of socketsByPeer.values()) {
      try { if (p.ws) p.ws.close(); } catch { /* noop */ }
    }
    rooms.clear();
    socketsByPeer.clear();
  }

  return {
    rooms,
    handleConnection,
    shutdown,
    listRooms: () => Array.from(rooms.values()).map(serializeRoomSummary),
  };
}

/**
 * Attaches the multiplayer WebSocket server to an existing HTTP server (Express / Vite / Node).
 */
function attachMultiplayerWsServer(httpServer, options = {}) {
  const wsPath = options.path || '/ws/mp';
  const engine = createMultiplayerEngine(options);
  const wss = new WebSocketServer({ noServer: true });

  const upgradeHandler = (req, socket, head) => {
    let pathname = '/';
    try {
      pathname = new URL(req.url || '/', 'http://127.0.0.1').pathname;
    } catch {
      return;
    }
    if (pathname !== wsPath) return;
    wss.handleUpgrade(req, socket, head, (ws) => {
      wss.emit('connection', ws, req);
    });
  };

  httpServer.on('upgrade', upgradeHandler);
  wss.on('connection', (ws) => {
    ws.isAlive = true;
    ws.on('pong', () => { ws.isAlive = true; });
    engine.handleConnection(ws);
  });

  // Cloud proxy keepalive (prevents Render / Nginx 60s idle WebSocket disconnect)
  const heartbeatInterval = setInterval(() => {
    for (const ws of wss.clients) {
      if (ws.isAlive === false) {
        try { ws.terminate(); } catch { /* noop */ }
        continue;
      }
      ws.isAlive = false;
      try { ws.ping(); } catch { /* noop */ }
    }
  }, 25000);
  if (typeof heartbeatInterval.unref === 'function') heartbeatInterval.unref();

  return {
    wss,
    engine,
    close: () => {
      clearInterval(heartbeatInterval);
      httpServer.off('upgrade', upgradeHandler);
      engine.shutdown();
      wss.close();
    },
  };
}

/**
 * Starts a standalone LAN/VPN WebSocket host server (used by Electron Desktop App).
 */
function startStandaloneLanHost(port = 41740, options = {}) {
  return new Promise((resolve, reject) => {
    const server = http.createServer((req, res) => {
      if (req.url === '/health') {
        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ ok: true, service: 'unsung-ace-mp-host' }));
        return;
      }
      res.writeHead(426, { 'Content-Type': 'text/plain' });
      res.end('WebSocket upgrade required at /ws/mp');
    });

    const attached = attachMultiplayerWsServer(server, Object.assign({ path: '/ws/mp' }, options));
    server.once('error', (err) => {
      attached.close();
      reject(err);
    });
    server.listen(port, '0.0.0.0', () => {
      const addr = server.address();
      const boundPort = typeof addr === 'object' && addr ? addr.port : port;
      resolve({
        port: boundPort,
        localIps: listLocalNetworkAddresses(),
        engine: attached.engine,
        close: () => new Promise((done) => {
          attached.close();
          server.close(() => done());
        }),
      });
    });
  });
}

module.exports = {
  MP_MODES,
  DEFAULT_RULES,
  CONQUEST_MAPS,
  CONQUEST_MAP_IDS,
  EMERGENCY_BOMBERS,
  LINDWURM_KEY,
  NUKE_KEY,
  NUKE_STREAK_REQ,
  CONQUEST_TEAM_COST_BUDGET,
  CONQUEST_RESPAWN_SEC,
  CONQUEST_BOT_POOLS,
  AIRCRAFT_GEN_MAP,
  AIRCRAFT_ROLE_MAP,
  getModeMaxPlayersCap,
  getSpecialConquestAssetKind,
  computeConquestTeamBotPlan,
  resolveAircraftGen,
  resolveAircraftRole,
  getCapitalBaseDamageProfile,
  createCapitalConquestState,
  isPointInAsmCorridor,
  validateGenerationBalance,
  listLocalNetworkAddresses,
  createMultiplayerEngine,
  attachMultiplayerWsServer,
  startStandaloneLanHost,
};
