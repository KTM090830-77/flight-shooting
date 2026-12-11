'use strict';

const os = require('node:os');
const http = require('node:http');
const crypto = require('node:crypto');
const { WebSocketServer, WebSocket } = require('ws');

const MP_MODES = ['TDM', 'TDM_TICKET', 'FFA', 'DOMINATION'];
const DEFAULT_RULES = {
  mode: 'TDM',
  maxPlayers: 8,         // 2 (1v1) ~ 8 (4v4 / 8P FFA)
  targetKills: 15,       // TDM / FFA target kills (FFA score = targetKills * 100)
  startTickets: 16,      // TDM_TICKET / DOMINATION starting tickets per team
  timeLimitSec: 600,     // 10 min match timer
  respawnSec: 5.0,
  startDistKm: 24,       // 8 (WVR), 24 (BVR), 50 (Long)
  terrain: 'FLAT',       // FLAT, MOUNTAIN, CANYON
  botFill: false,
};

// Canonical aircraft generation numbers matching public/game/data.js (GEN_NUM_BY_IDX = [3, 4, 4.5, 5, 6, 7])
const AIRCRAFT_GEN_MAP = {
  // 3.0G
  f4e: 3.0, mig21: 3.0, mirage3: 3.0, j7e: 3.0, kf5e: 3.0, f8e: 3.0,
  a4m: 3.0, a6e: 3.0, a7d: 3.0, harrier_gr3: 3.0, harrier_na: 3.0,
  su17m4: 3.0, yak38m: 3.0, jaguar: 3.0, super_etendard: 3.0, q5e: 3.0, j35: 3.0,
  // 4.0G
  f16: 4.0, f15: 4.0, f18: 4.0, f14d: 4.0, f15e: 4.0, a10: 4.0, ac130: 4.0, b1b: 4.0,
  su24: 4.0, su27: 4.0, su33: 4.0, tu22: 4.0, mig29smt: 4.0, mig29kr: 4.0, mig31: 4.0,
  su25sm3: 4.0, m2000: 4.0, tornado_ids: 4.0, tornado_gr4: 4.0, harrier2p: 4.0,
  fa50: 4.0, kf16u: 4.0, jh7a: 4.0, j15: 4.0, yak141: 4.0, bm335: 4.0,
  // 4.5G
  f16v: 4.5, f15ex: 4.5, ea18g: 4.5, su34: 4.5, su35: 4.5, su30sm2: 4.5, su47: 4.5,
  mig31k: 4.5, rafale: 4.5, rafale_m: 4.5, rafale_f5: 4.5, ef2000: 4.5,
  kf21: 4.5, kf21_b2: 4.5, f15k: 4.5, f15k_upg: 4.5, j10c: 4.5, j16: 4.5, jh7a2: 4.5, j15t: 4.5,
  // 5.0G
  f22: 5.0, f35a: 5.0, f35b: 5.0, f35c: 5.0, f35a_eur: 5.0, f35b_eur: 5.0, f35c_nuke: 5.0,
  su57: 5.0, su75: 5.0, j20: 5.0, kf21_b3: 5.0,
  // 6.0G (Next-Gen & Superplanes)
  f47: 6.0, gcap: 6.0, j50: 6.0, pakdp: 6.0,
  x40: 6.0, cfa44: 6.0, pwmk1: 6.0, adfx02: 6.0, x02s: 6.0,
  // 7.0G
  adf11f: 7.0,
};

function resolveAircraftGen(acKey, fallbackGen) {
  const k = String(acKey || 'f16').trim().toLowerCase();
  if (Object.prototype.hasOwnProperty.call(AIRCRAFT_GEN_MAP, k)) {
    return AIRCRAFT_GEN_MAP[k];
  }
  const n = Number(fallbackGen);
  if (Number.isFinite(n) && n >= 3.0 && n <= 7.0) return Math.round(n * 2) / 2;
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

/**
 * Validates the ±0.5 generation balance rule relative to opposing side's maximum generation:
 * - Team modes (TDM, TDM_TICKET, DOMINATION): each player must satisfy |playerGen - oppMaxGen| <= 0.5
 * - FFA: each player must satisfy |playerGen - otherMaxGen| <= 0.5
 */
function validateGenerationBalance(playersList, mode) {
  const active = (playersList || []).filter((p) => p && !p.isSpectator);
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
    for (let i = 0; i < 4; i++) {
      code += chars[crypto.randomInt(0, chars.length)];
    }
    if (!existingRooms.has(code)) return code;
  }
  return String(Date.now()).slice(-4);
}

function createDominationZones() {
  return [
    { id: 'A', label: 'ALPHA',   pos: [-8500, 2600, 0], radius: 3500, minAlt: 300, maxAlt: 7500, progress: 0, owner: 'NEUTRAL', contested: false, blueIn: 0, redIn: 0 },
    { id: 'B', label: 'BRAVO',   pos: [0,     2800, 0], radius: 3500, minAlt: 300, maxAlt: 7500, progress: 0, owner: 'NEUTRAL', contested: false, blueIn: 0, redIn: 0 },
    { id: 'C', label: 'CHARLIE', pos: [8500,  2600, 0], radius: 3500, minAlt: 300, maxAlt: 7500, progress: 0, owner: 'NEUTRAL', contested: false, blueIn: 0, redIn: 0 },
  ];
}

function computeSpawnPoint(room, peer, slotIdx) {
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

function createMultiplayerEngine() {
  const rooms = new Map();
  const socketsByPeer = new Map();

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
      playerCount: Array.from(room.players.values()).filter((p) => p.connected).length,
      maxPlayers: room.rules.maxPlayers,
    };
  }

  function serializeRoomState(room) {
    const list = Array.from(room.players.values());
    const balance = validateGenerationBalance(list, room.rules.mode);
    return {
      type: 'room:state',
      roomId: room.id,
      name: room.name,
      hostId: room.hostId,
      status: room.status,
      countdownT: room.countdownT,
      rules: Object.assign({}, room.rules),
      balance,
      players: list.map((p) => ({
        id: p.id,
        callsign: p.callsign,
        team: p.team,
        aircraft: p.aircraft,
        gen: resolveAircraftGen(p.aircraft, p.gen),
        presetIdx: p.presetIdx || 0,
        customLoadout: p.customLoadout || null,
        ready: !!p.ready,
        connected: !!p.connected,
        pingMs: p.pingMs || 0,
        kills: p.kills || 0,
        deaths: p.deaths || 0,
        assists: p.assists || 0,
        score: p.score || 0,
        capPts: Math.round(p.capPts || 0),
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

  function startMatchNow(room) {
    room.status = 'PLAYING';
    room.countdownT = 0;
    const isDom = room.rules.mode === 'DOMINATION';
    const startTkt = clamp(room.rules.startTickets || 16, 4, 200);
    room.match = {
      elapsedSec: 0,
      scores: { BLUE: 0, RED: 0 },
      tickets: { BLUE: startTkt, RED: startTkt },
      bleedTeam: null,
      bleedRate: 0,
      zones: isDom ? createDominationZones() : [],
      winner: null,
      winReason: '',
      seenEventIds: new Set(),
      eventOrder: [],
      seed: crypto.randomInt(1000, 999999),
    };

    const teamCounters = { BLUE: 0, RED: 0, FFA: 0 };
    for (const p of room.players.values()) {
      const idx = teamCounters[p.team] || 0;
      teamCounters[p.team] = idx + 1;
      const sp = computeSpawnPoint(room, p, idx);
      p.pos = sp.pos.slice();
      p.fwd = sp.fwd.slice();
      p.up = [0, 1, 0];
      p.vel = sp.vel.slice();
      p.spd = 240;
      p.ab = false;
      p.hpMax = clamp(p.hpMax || 160, 80, 450);
      p.hp = p.hpMax;
      p.alive = true;
      p.respawnT = 0;
      p.kills = 0;
      p.deaths = 0;
      p.assists = 0;
      p.score = 0;
      p.capPts = 0;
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
    broadcastRoom(room, serializeRoomState(room));
  }

  function finishMatch(room, winner, winReason) {
    if (!room.match || room.status === 'FINISHED') return;
    room.status = 'FINISHED';
    room.match.winner = winner;
    room.match.winReason = winReason;
    for (const p of room.players.values()) p.ready = false;
    broadcastRoom(room, {
      type: 'match:over',
      roomId: room.id,
      winner,
      winReason,
      match: serializeMatchMeta(room),
      scoreboard: Array.from(room.players.values())
        .map((p) => ({
          id: p.id,
          callsign: p.callsign,
          team: p.team,
          aircraft: p.aircraft,
          kills: p.kills,
          deaths: p.deaths,
          assists: p.assists,
          score: Math.round(p.score),
          capPts: Math.round(p.capPts),
        }))
        .sort((a, b) => b.score - a.score || b.kills - a.kills),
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
        if (blueHasPlayers && m.tickets.BLUE <= 0 && blueAlive === 0) {
          return finishMatch(room, 'RED', 'BLUE 팀 리스폰 티켓 소진 및 전멸');
        }
        if (redHasPlayers && m.tickets.RED <= 0 && redAlive === 0) {
          return finishMatch(room, 'BLUE', 'RED 팀 리스폰 티켓 소진 및 전멸');
        }
      }
    }

    if (m.elapsedSec >= (room.rules.timeLimitSec || 600)) {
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

  function handlePeerDowned(room, victim, killer, weaponLabel) {
    if (!room.match || !victim || !victim.alive) return;
    const m = room.match;
    victim.alive = false;
    victim.hp = 0;
    victim.deaths = (victim.deaths || 0) + 1;
    victim.rg = null;

    const mode = room.rules.mode;
    const isTicketMode = mode === 'TDM_TICKET' || mode === 'DOMINATION';

    if (killer && killer.id !== victim.id) {
      killer.kills = (killer.kills || 0) + 1;
      killer.score = (killer.score || 0) + 100;
      if (mode !== 'FFA' && (killer.team === 'BLUE' || killer.team === 'RED')) {
        m.scores[killer.team] = (m.scores[killer.team] || 0) + 1;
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
    victim.respawnT = canRespawn ? clamp(room.rules.respawnSec || 5.0, 2.0, 15.0) : -1;

    broadcastRoom(room, {
      type: 'player:killed',
      roomId: room.id,
      victimId: victim.id,
      victimCallsign: victim.callsign,
      victimTeam: victim.team,
      killerId: killer ? killer.id : null,
      killerCallsign: killer ? killer.callsign : 'TERRAIN',
      killerTeam: killer ? killer.team : null,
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

  function stepRespawns(room, dt) {
    const m = room.match;
    if (!m) return;
    const isTicketMode = room.rules.mode === 'TDM_TICKET' || room.rules.mode === 'DOMINATION';

    for (const p of room.players.values()) {
      if (p.alive || !p.connected || p.respawnT < 0) continue;
      p.respawnT = Math.max(0, p.respawnT - dt);
      if (p.respawnT <= 0) {
        if (isTicketMode && (p.team === 'BLUE' || p.team === 'RED')) {
          if (m.tickets[p.team] < 1) {
            p.respawnT = -1;
            continue;
          }
          m.tickets[p.team] = Math.max(0, m.tickets[p.team] - 1);
        }
        const sp = computeSpawnPoint(room, p, p.spawnSlot || 0);
        p.pos = sp.pos.slice();
        p.fwd = sp.fwd.slice();
        p.up = [0, 1, 0];
        p.vel = sp.vel.slice();
        p.spd = 240;
        p.hp = p.hpMax;
        p.alive = true;
        p.respawnT = 0;
        p.rg = null;
        if (p.damageBy) p.damageBy.clear();
        broadcastRoom(room, {
          type: 'player:respawn',
          roomId: room.id,
          peerId: p.id,
          team: p.team,
          pos: p.pos,
          fwd: p.fwd,
          vel: p.vel,
          hp: p.hp,
          hpMax: p.hpMax,
          match: serializeMatchMeta(room),
        });
      }
    }
  }

  // 20Hz authoritative match tick (50ms)
  let tickAcc = 0;
  const tickInterval = setInterval(() => {
    const dt = 0.05;
    tickAcc += dt;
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
        stepRespawns(room, 0.25);
        checkVictoryConditions(room);
      }

      if (room.status !== 'PLAYING') continue;

      // Broadcast 20Hz world kinematic snapshot
      const peersSnap = [];
      for (const p of room.players.values()) {
        peersSnap.push({
          id: p.id,
          callsign: p.callsign,
          team: p.team,
          aircraft: p.aircraft,
          pos: p.pos,
          vel: p.vel,
          fwd: p.fwd,
          up: p.up,
          spd: p.spd,
          ab: !!p.ab,
          hp: Math.round(p.hp),
          hpMax: Math.round(p.hpMax),
          alive: !!p.alive,
          connected: !!p.connected,
          respawnT: +(p.respawnT || 0).toFixed(1),
          lockTargetId: p.lockTargetId || null,
          rg: p.rg || null,
          kills: p.kills || 0,
          deaths: p.deaths || 0,
          score: Math.round(p.score || 0),
          capPts: Math.round(p.capPts || 0),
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
      broadcastRoom(room, serializeRoomState(room));
      return;
    }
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
            .filter((r) => r.status === 'LOBBY')
            .map(serializeRoomSummary);
          sendJson(ws, { type: 'room:list', rooms: list });
          break;
        }

        case 'room:create': {
          leaveCurrentRoom(peer, false);
          peer.callsign = cleanStr(msg.callsign, 18, peer.callsign || 'VIPER');
          peer.aircraft = cleanStr(msg.aircraft, 24, 'f16');
          peer.gen = resolveAircraftGen(peer.aircraft, msg.gen);
          peer.hpMax = clamp(msg.hpMax || 160, 80, 450);
          peer.presetIdx = clamp(msg.presetIdx || 0, 0, 20);
          peer.customLoadout = msg.customLoadout || null;
          peer.ready = false;

          const reqMode = MP_MODES.includes(msg.mode) ? msg.mode : DEFAULT_RULES.mode;
          const roomId = makeRoomCode(rooms);
          const room = {
            id: roomId,
            name: cleanStr(msg.roomName, 28, `${peer.callsign}의 편대실`),
            hostId: peer.id,
            status: 'LOBBY',
            countdownT: 0,
            rules: {
              mode: reqMode,
              maxPlayers: clamp(msg.maxPlayers || DEFAULT_RULES.maxPlayers, 2, 8),
              targetKills: clamp(msg.targetKills || DEFAULT_RULES.targetKills, 3, 100),
              startTickets: clamp(msg.startTickets || DEFAULT_RULES.startTickets, 4, 100),
              timeLimitSec: clamp(msg.timeLimitSec || DEFAULT_RULES.timeLimitSec, 120, 1800),
              respawnSec: clamp(msg.respawnSec || DEFAULT_RULES.respawnSec, 2, 15),
              startDistKm: clamp(msg.startDistKm || DEFAULT_RULES.startDistKm, 8, 55),
              terrain: ['FLAT', 'MOUNTAIN', 'CANYON'].includes(msg.terrain) ? msg.terrain : 'FLAT',
              botFill: !!msg.botFill,
            },
            players: new Map(),
            match: null,
          };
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
          if (room.status !== 'LOBBY') {
            sendJson(ws, { type: 'error', code: 'MATCH_IN_PROGRESS', message: '이미 교전이 진행 중인 방입니다.' });
            return;
          }
          if (room.players.size >= room.rules.maxPlayers) {
            sendJson(ws, { type: 'error', code: 'ROOM_FULL', message: '방 인원이 가득 찼습니다.' });
            return;
          }
          leaveCurrentRoom(peer, false);
          peer.callsign = cleanStr(msg.callsign, 18, peer.callsign || 'PILOT');
          peer.aircraft = cleanStr(msg.aircraft, 24, 'f16');
          peer.gen = resolveAircraftGen(peer.aircraft, msg.gen);
          peer.hpMax = clamp(msg.hpMax || 160, 80, 450);
          peer.presetIdx = clamp(msg.presetIdx || 0, 0, 20);
          peer.customLoadout = msg.customLoadout || null;
          peer.ready = false;
          peer.team = autoAssignTeam(room);
          peer.roomId = room.id;
          room.players.set(peer.id, peer);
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
          if (MP_MODES.includes(msg.mode)) room.rules.mode = msg.mode;
          if (msg.maxPlayers != null) room.rules.maxPlayers = clamp(msg.maxPlayers, 2, 8);
          if (msg.targetKills != null) room.rules.targetKills = clamp(msg.targetKills, 3, 100);
          if (msg.startTickets != null) room.rules.startTickets = clamp(msg.startTickets, 4, 100);
          if (msg.timeLimitSec != null) room.rules.timeLimitSec = clamp(msg.timeLimitSec, 120, 1800);
          if (msg.startDistKm != null) room.rules.startDistKm = clamp(msg.startDistKm, 8, 55);
          if (['FLAT', 'MOUNTAIN', 'CANYON'].includes(msg.terrain)) room.rules.terrain = msg.terrain;
          if (msg.botFill != null) room.rules.botFill = !!msg.botFill;
          reassignTeamsForMode(room);
          for (const p of room.players.values()) p.ready = false;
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
          broadcastRoom(room, serializeRoomState(room));
          break;
        }

        case 'room:set_loadout': {
          const room = peer.roomId && rooms.get(peer.roomId);
          if (!room) return;
          if (msg.callsign) peer.callsign = cleanStr(msg.callsign, 18, peer.callsign);
          if (msg.aircraft) {
            peer.aircraft = cleanStr(msg.aircraft, 24, peer.aircraft);
            peer.gen = resolveAircraftGen(peer.aircraft, msg.gen);
          }
          if (msg.hpMax != null) peer.hpMax = clamp(msg.hpMax, 80, 450);
          if (msg.presetIdx != null) peer.presetIdx = clamp(msg.presetIdx, 0, 20);
          if (msg.customLoadout !== undefined) peer.customLoadout = msg.customLoadout;
          if (room.status === 'LOBBY') {
            // Re-validate ±0.5G balance across room; unready any player whose pick is now out of range
            const bal = validateGenerationBalance(Array.from(room.players.values()), room.rules.mode);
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
            const bal = validateGenerationBalance(Array.from(room.players.values()), room.rules.mode);
            const myViol = bal.violations.find((v) => v.peerId === peer.id);
            if (myViol) {
              sendJson(ws, {
                type: 'error',
                code: 'GEN_BALANCE_VIOLATION',
                message: `세대 밸런스 위반: 상대 최대 ${myViol.oppMaxGen.toFixed(1)}G 기준 허용 범위는 ${myViol.allowedMin.toFixed(1)}G ~ ${myViol.allowedMax.toFixed(1)}G 입니다.`,
              });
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
          const bal = validateGenerationBalance(players, room.rules.mode);
          if (!bal.ok) {
            const v = bal.violations[0];
            sendJson(ws, {
              type: 'error',
              code: 'GEN_BALANCE_VIOLATION',
              message: `세대 밸런스(±0.5세대) 불일치: ${v.callsign}(${v.gen.toFixed(1)}G) — 허용 ${v.allowedMin.toFixed(1)}~${v.allowedMax.toFixed(1)}G`,
              violations: bal.violations,
            });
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
            room.countdownT = 3.0;
            broadcastRoom(room, serializeRoomState(room));
            broadcastRoom(room, { type: 'room:countdown', countdownT: 3.0 });
          }
          break;
        }

        case 'room:return_lobby': {
          const room = peer.roomId && rooms.get(peer.roomId);
          if (!room || room.hostId !== peer.id) return;
          room.status = 'LOBBY';
          room.match = null;
          room.countdownT = 0;
          for (const p of room.players.values()) p.ready = false;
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
            isFinisher: !!msg.isFinisher,
            cordiumTrail: !!msg.cordiumTrail,
          }, peer.id);
          break;
        }

        case 'hit:claim': {
          const room = peer.roomId && rooms.get(peer.roomId);
          if (!room || room.status !== 'PLAYING' || !peer.alive) return;
          if (!recordEventId(room, msg.eventId)) return;
          const victim = room.players.get(cleanStr(msg.victimId, 24, ''));
          if (!victim || !victim.alive || victim.id === peer.id) return;
          if (room.rules.mode !== 'FFA' && victim.team === peer.team) return; // no friendly fire
          const dmg = clamp(msg.dmg || 0, 1, 600);
          victim.hp = Math.max(0, victim.hp - dmg);
          const prevDmg = victim.damageBy.get(peer.id) || 0;
          victim.damageBy.set(peer.id, prevDmg + dmg);

          broadcastRoom(room, {
            type: 'hit:confirmed',
            eventId: cleanStr(msg.eventId, 80, ''),
            shooterId: peer.id,
            victimId: victim.id,
            dmg: Math.round(dmg),
            hpLeft: Math.round(victim.hp),
            weapon: cleanStr(msg.weapon, 40, 'MISSILE'),
          });

          if (victim.hp <= 0) {
            handlePeerDowned(room, victim, peer, msg.weapon || 'MISSILE');
          }
          break;
        }

        case 'player:crash': {
          const room = peer.roomId && rooms.get(peer.roomId);
          if (!room || room.status !== 'PLAYING' || !peer.alive) return;
          handlePeerDowned(room, peer, null, cleanStr(msg.cause, 40, 'TERRAIN IMPACT'));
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
  const engine = createMultiplayerEngine();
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
  wss.on('connection', (ws) => engine.handleConnection(ws));

  return {
    wss,
    engine,
    close: () => {
      httpServer.off('upgrade', upgradeHandler);
      engine.shutdown();
      wss.close();
    },
  };
}

/**
 * Starts a standalone LAN/VPN WebSocket host server (used by Electron Desktop App).
 */
function startStandaloneLanHost(port = 41740) {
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

    const attached = attachMultiplayerWsServer(server, { path: '/ws/mp' });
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
  AIRCRAFT_GEN_MAP,
  resolveAircraftGen,
  validateGenerationBalance,
  listLocalNetworkAddresses,
  createMultiplayerEngine,
  attachMultiplayerWsServer,
  startStandaloneLanHost,
};
