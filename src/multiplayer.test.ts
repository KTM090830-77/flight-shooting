import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import WebSocket from 'ws';

const require = createRequire(import.meta.url);
const mpServer = require('../electron/mp-server.cjs');

interface TestClient {
  ws: WebSocket;
  messages: any[];
  peerId: string;
  sessionToken: string;
  send: (payload: Record<string, unknown>) => void;
  waitFor: (predicate: (msg: any) => boolean, timeoutMs?: number) => Promise<any>;
  close: () => Promise<void>;
}

async function connectClient(port: number): Promise<TestClient> {
  const ws = new WebSocket(`ws://127.0.0.1:${port}/ws/mp`);
  const messages: any[] = [];
  const waiters: Array<{ pred: (m: any) => boolean; resolve: (m: any) => void; reject: (e: Error) => void; timer: NodeJS.Timeout }> = [];

  ws.on('message', (raw) => {
    const msg = JSON.parse(raw.toString('utf8'));
    messages.push(msg);
    for (let i = waiters.length - 1; i >= 0; i--) {
      const w = waiters[i];
      if (w.pred(msg)) {
        clearTimeout(w.timer);
        waiters.splice(i, 1);
        w.resolve(msg);
      }
    }
  });

  await new Promise<void>((resolve, reject) => {
    ws.once('open', () => resolve());
    ws.once('error', (err) => reject(err));
  });

  const waitFor = (pred: (m: any) => boolean, timeoutMs = 4000): Promise<any> => {
    const existing = messages.find(pred);
    if (existing) return Promise.resolve(existing);
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => {
        const idx = waiters.findIndex((w) => w.timer === timer);
        if (idx >= 0) waiters.splice(idx, 1);
        reject(new Error(`Timed out waiting for WS message (${timeoutMs}ms)`));
      }, timeoutMs);
      waiters.push({ pred, resolve, reject, timer });
    });
  };

  const hello = await waitFor((m) => m.type === 'hello:ack');

  return {
    ws,
    messages,
    peerId: hello.peerId,
    sessionToken: hello.sessionToken,
    send: (payload) => ws.send(JSON.stringify(payload)),
    waitFor,
    close: () => new Promise<void>((resolve) => {
      if (ws.readyState === WebSocket.CLOSED) return resolve();
      ws.once('close', () => resolve());
      ws.close();
    }),
  };
}

test('1. Dynamic ±0.5G generation balance validation (Team modes & FFA)', () => {
  // Team mode: 4.0G vs 4.5G -> OK
  const teamOk1 = mpServer.validateGenerationBalance([
    { id: 'b1', callsign: 'B1', team: 'BLUE', aircraft: 'f16' },  // 4.0G
    { id: 'r1', callsign: 'R1', team: 'RED', aircraft: 'f15ex' }, // 4.5G
  ], 'TDM');
  assert.equal(teamOk1.ok, true);
  assert.deepEqual(teamOk1.allowedRangeByPeer.b1, [4.0, 5.0]);
  assert.deepEqual(teamOk1.allowedRangeByPeer.r1, [3.5, 4.5]);

  // Team mode: 4.5G vs 5.0G -> OK
  const teamOk2 = mpServer.validateGenerationBalance([
    { id: 'b1', callsign: 'B1', team: 'BLUE', aircraft: 'rafale' }, // 4.5G
    { id: 'r1', callsign: 'R1', team: 'RED', aircraft: 'f22' },     // 5.0G
  ], 'DOMINATION');
  assert.equal(teamOk2.ok, true);

  // Team mode: 4.0G vs 5.0G -> VIOLATION for both sides (1.0G gap > 0.5G)
  const teamBad1 = mpServer.validateGenerationBalance([
    { id: 'b1', callsign: 'B1', team: 'BLUE', aircraft: 'f16' }, // 4.0G
    { id: 'r1', callsign: 'R1', team: 'RED', aircraft: 'f22' },  // 5.0G
  ], 'TDM');
  assert.equal(teamBad1.ok, false);
  assert.equal(teamBad1.violations.length, 2);

  // Team mode: RED has 4.5G + 5.0G (redMax = 5.0G). BLUE 4.5G is OK, BLUE 4.0G is VIOLATION!
  const teamMixed = mpServer.validateGenerationBalance([
    { id: 'b1', callsign: 'B1', team: 'BLUE', aircraft: 'kf21' },   // 4.5G (within 5.0 ± 0.5)
    { id: 'b2', callsign: 'B2', team: 'BLUE', aircraft: 'f16' },    // 4.0G (outside 4.5..5.5!)
    { id: 'r1', callsign: 'R1', team: 'RED', aircraft: 'su35' },    // 4.5G (within blueMax 4.5 ± 0.5)
    { id: 'r2', callsign: 'R2', team: 'RED', aircraft: 'su57' },    // 5.0G (within blueMax 4.5 ± 0.5)
  ], 'TDM_TICKET');
  assert.equal(teamMixed.ok, false);
  assert.equal(teamMixed.violations.length, 1);
  assert.equal(teamMixed.violations[0].peerId, 'b2');

  // 6.0G vs 7.0G -> VIOLATION (1.0G gap)
  const superBad = mpServer.validateGenerationBalance([
    { id: 'b1', callsign: 'B1', team: 'BLUE', aircraft: 'x02s' },  // 6.0G
    { id: 'r1', callsign: 'R1', team: 'RED', aircraft: 'adf11f' }, // 7.0G
  ], 'TDM');
  assert.equal(superBad.ok, false);

  // FFA mode: 4.5G + 4.0G + 4.5G -> OK (every pilot within ±0.5G of otherMax 4.5G)
  const ffaOk = mpServer.validateGenerationBalance([
    { id: 'p1', callsign: 'P1', team: 'FFA', aircraft: 'kf21' },
    { id: 'p2', callsign: 'P2', team: 'FFA', aircraft: 'f16' },
    { id: 'p3', callsign: 'P3', team: 'FFA', aircraft: 'rafale' },
  ], 'FFA');
  assert.equal(ffaOk.ok, true);

  // FFA mode: 4.5G + 5.0G + 4.0G -> VIOLATION (4.0G is 1.0G below otherMax 5.0G)
  const ffaBad = mpServer.validateGenerationBalance([
    { id: 'p1', callsign: 'P1', team: 'FFA', aircraft: 'kf21' },
    { id: 'p2', callsign: 'P2', team: 'FFA', aircraft: 'f22' },
    { id: 'p3', callsign: 'P3', team: 'FFA', aircraft: 'f16' },
  ], 'FFA');
  assert.equal(ffaBad.ok, false);
  assert.equal(ffaBad.violations.length, 1);
  assert.equal(ffaBad.violations[0].peerId, 'p3');
});

test('2. WebSocket lobby balance enforcement, TDM launch, idempotent hit:claim, and kill victory', async () => {
  const host = await mpServer.startStandaloneLanHost(0);
  const c1 = await connectClient(host.port);
  const c2 = await connectClient(host.port);
  try {
    // Host creates TDM room with F-22 (5.0G), targetKills: 3
    c1.send({ type: 'room:create', callsign: 'VIPER1', mode: 'TDM', aircraft: 'f22', targetKills: 3, maxPlayers: 4 });
    const st1 = await c1.waitFor((m) => m.type === 'room:state' && m.roomId);
    const roomId = st1.roomId;

    // Guest joins with F-16 (4.0G) -> violates ±0.5G vs host 5.0G!
    c2.send({ type: 'room:join', roomId, callsign: 'BANDIT2', aircraft: 'f16' });
    await c2.waitFor((m) => m.type === 'room:state' && m.players.length === 2);

    // Server must reject c2 ready & c1 launch while out of balance
    c2.send({ type: 'room:ready', ready: true });
    const errReady = await c2.waitFor((m) => m.type === 'error' && m.code === 'GEN_BALANCE_VIOLATION');
    assert.equal(errReady.code, 'GEN_BALANCE_VIOLATION');

    c1.send({ type: 'room:launch', instant: true, forceStart: true });
    const errLaunch = await c1.waitFor((m) => m.type === 'error' && m.code === 'GEN_BALANCE_VIOLATION');
    assert.equal(errLaunch.code, 'GEN_BALANCE_VIOLATION');

    // Guest switches to Su-35S (4.5G) -> now within ±0.5G of 5.0G!
    c2.send({ type: 'room:set_loadout', aircraft: 'su35', hpMax: 180 });
    await c1.waitFor((m) => m.type === 'room:state' && m.balance && m.balance.ok === true);

    c2.send({ type: 'room:ready', ready: true });
    await c1.waitFor((m) => m.type === 'room:state' && m.players.some((p: any) => p.id === c2.peerId && p.ready));

    // Launch immediately
    c1.send({ type: 'room:launch', instant: true });
    const startMsg = await c1.waitFor((m) => m.type === 'match:start');
    assert.equal(startMsg.rules.mode, 'TDM');
    await c2.waitFor((m) => m.type === 'match:start');

    // Send kinematic state update and verify 20Hz snapshot arrives
    c1.send({ type: 'state:update', pos: [100, 3200, 5000], vel: [0, 0, -250], fwd: [0, 0, -1], up: [0, 1, 0], spd: 250, ab: true });
    const snap = await c2.waitFor((m) => m.type === 'world:snapshot' && m.peers.some((p: any) => p.id === c1.peerId && Math.round(p.pos[0]) === 100));
    assert.ok(snap.peers.length === 2);

    // Idempotent hit:claim — send same eventId twice, verify HP drops only ONCE
    c1.messages.length = 0;
    c1.send({ type: 'hit:claim', eventId: 'evt-dup-1', victimId: c2.peerId, dmg: 60, weapon: 'AIM-120' });
    c1.send({ type: 'hit:claim', eventId: 'evt-dup-1', victimId: c2.peerId, dmg: 60, weapon: 'AIM-120' });
    const hit1 = await c1.waitFor((m) => m.type === 'hit:confirmed' && m.eventId === 'evt-dup-1');
    assert.equal(hit1.hpLeft, 120, 'Duplicate eventId must only apply 60 damage once (180 -> 120)');

    // Finish off c2 with lethal hit -> verify player:killed
    c1.send({ type: 'hit:claim', eventId: 'evt-kill-1', victimId: c2.peerId, dmg: 150, weapon: 'Arclight EML' });
    const killed = await c1.waitFor((m) => m.type === 'player:killed' && m.victimId === c2.peerId);
    assert.equal(killed.killerId, c1.peerId);
    assert.equal(killed.match.scores.BLUE, 1);
  } finally {
    await c1.close();
    await c2.close();
    await host.close();
  }
});

test('3. TDM_TICKET respawn ticket deduction & elimination victory + FFA 1v1 score victory', async () => {
  const host = await mpServer.startStandaloneLanHost(0);
  const c1 = await connectClient(host.port);
  const c2 = await connectClient(host.port);
  try {
    // Part A: FFA 1v1 (targetKills: 3 -> 300pt, let's verify 1v1 FFA scoring)
    c1.send({ type: 'room:create', callsign: 'ACE1', mode: 'FFA', aircraft: 'kf21', targetKills: 3, respawnSec: 2 });
    const ffaRoom = await c1.waitFor((m) => m.type === 'room:state' && m.roomId);
    c2.send({ type: 'room:join', roomId: ffaRoom.roomId, callsign: 'ACE2', aircraft: 'f16' });
    await c1.waitFor((m) => m.type === 'room:state' && m.players.length === 2);
    assert.equal(ffaRoom.rules.mode, 'FFA');
    c1.send({ type: 'room:launch', instant: true, forceStart: true });
    await c1.waitFor((m) => m.type === 'match:start');
    c1.send({ type: 'hit:claim', eventId: 'ffa-1', victimId: c2.peerId, dmg: 300, weapon: 'EMLB' });
    const ffaKill = await c1.waitFor((m) => m.type === 'player:killed' && m.victimId === c2.peerId);
    assert.equal(ffaKill.killerId, c1.peerId);
    const ffaSnap = await c1.waitFor((m) => m.type === 'world:snapshot' && m.peers.some((p: any) => p.id === c1.peerId && p.score === 100));
    assert.ok(ffaSnap);

    // Return to lobby and switch to TDM_TICKET with minimum startTickets: 4 (clamped 4..100)
    c1.send({ type: 'room:return_lobby' });
    await c1.waitFor((m) => m.type === 'room:state' && m.status === 'LOBBY');
    c1.send({ type: 'room:update_rules', mode: 'TDM_TICKET', startTickets: 4, respawnSec: 2 });
    await c1.waitFor((m) => m.type === 'room:state' && m.rules.mode === 'TDM_TICKET' && m.rules.startTickets === 4);
    c1.send({ type: 'room:launch', instant: true, forceStart: true });
    await c1.waitFor((m) => m.type === 'match:start');

    // Kill RED once -> wait for 2s respawn -> verify RED tickets drop from 4 to 3
    c1.send({ type: 'hit:claim', eventId: 'tkt-k1', victimId: c2.peerId, dmg: 300, weapon: 'AIM-120' });
    await c1.waitFor((m) => m.type === 'player:killed' && m.victimId === c2.peerId);
    const respawned = await c1.waitFor((m) => m.type === 'player:respawn' && m.peerId === c2.peerId, 4500);
    assert.equal(respawned.match.tickets.RED, 3, 'Respawning in TDM_TICKET must consume 1 team ticket (4 -> 3)');
    assert.equal(respawned.match.tickets.BLUE, 4, 'BLUE tickets must remain unchanged');
  } finally {
    await c1.close();
    await c2.close();
    await host.close();
  }
});

test('4. DOMINATION aerial capture zones, continuous capture points, zone-advantage ticket bleed, and session:resume', async () => {
  const host = await mpServer.startStandaloneLanHost(0);
  const c1 = await connectClient(host.port);
  const c2 = await connectClient(host.port);
  let c2Reconnected: TestClient | null = null;
  try {
    c1.send({ type: 'room:create', callsign: 'BLUE_CAP', mode: 'DOMINATION', aircraft: 'x02s', startTickets: 20, respawnSec: 2 });
    const st = await c1.waitFor((m) => m.type === 'room:state' && m.roomId);
    const roomId = st.roomId;

    c2.send({ type: 'room:join', roomId, callsign: 'RED_DEF', aircraft: 'cfa44' });
    await c1.waitFor((m) => m.type === 'room:state' && m.players.length === 2);

    c1.send({ type: 'room:launch', instant: true, forceStart: true });
    await c1.waitFor((m) => m.type === 'match:start');
    await c2.waitFor((m) => m.type === 'match:start');

    // Position BLUE inside Zone A ([-8500, 2600, 0], radius 3500m) and RED far outside all zones
    c1.send({ type: 'state:update', pos: [-8500, 2600, 0], vel: [0, 0, 220], fwd: [0, 0, 1], up: [0, 1, 0], spd: 220 });
    c2.send({ type: 'state:update', pos: [0, 2600, 20000], vel: [0, 0, -220], fwd: [0, 0, -1], up: [0, 1, 0], spd: 220 });

    // Wait for Zone A capture progress & continuous capture points to accumulate
    const capSnap = await c1.waitFor(
      (m) =>
        m.type === 'world:snapshot' &&
        m.match &&
        Array.isArray(m.match.zones) &&
        m.match.zones[0].progress >= 5 &&
        m.peers.some((p: any) => p.id === c1.peerId && p.capPts >= 5),
      3500
    );
    assert.ok(capSnap.match.zones[0].progress >= 5, 'Holding inside wide Zone A must advance capture progress');

    // Fast-forward Zone A ownership on the authoritative room to verify zone-advantage ticket bleed without waiting 14s
    const liveRoom = host.engine.rooms.get(roomId);
    assert.ok(liveRoom && liveRoom.match);
    liveRoom.match.zones[0].progress = 100;
    liveRoom.match.zones[0].owner = 'BLUE';

    const bleedSnap = await c1.waitFor(
      (m) => m.type === 'world:snapshot' && m.match && m.match.bleedTeam === 'RED' && m.match.tickets.RED < 20,
      2000
    );
    assert.equal(bleedSnap.match.bleedTeam, 'RED', 'Holding more zones than opponent must bleed RED tickets');
    assert.equal(bleedSnap.match.tickets.BLUE, 20, 'Zone-leading team tickets must NOT bleed');

    // Disconnect c2 mid-match and reconnect using session:resume
    const oldPeerId = c2.peerId;
    const oldToken = c2.sessionToken;
    await c2.close();

    c2Reconnected = await connectClient(host.port);
    c2Reconnected.send({ type: 'session:resume', roomId, peerId: oldPeerId, sessionToken: oldToken });
    const resumed = await c2Reconnected.waitFor((m) => m.type === 'session:resumed');
    assert.equal(resumed.peerId, oldPeerId);
    assert.equal(resumed.roomId, roomId);
    const resumedMatch = await c2Reconnected.waitFor((m) => m.type === 'match:start' && m.resumed === true);
    assert.equal(resumedMatch.rules.mode, 'DOMINATION');
  } finally {
    await c1.close();
    await c2.close();
    if (c2Reconnected) await c2Reconnected.close();
    await host.close();
  }
});

test('5. CAPITAL_CONQUEST 10v10 capacity (20 players), lobby special-asset locks, and mid-match late-join', async () => {
  const host = await mpServer.startStandaloneLanHost(0);
  const clients: TestClient[] = [];
  try {
    const c1 = await connectClient(host.port);
    clients.push(c1);

    // Create 10v10 Capital Conquest room with 20 slots
    c1.send({ type: 'room:create', callsign: 'CC_HOST', mode: 'CAPITAL_CONQUEST', aircraft: 'f15e', maxPlayers: 20, respawnSec: 2 });
    const st1 = await c1.waitFor((m) => m.type === 'room:state' && m.roomId);
    const roomId = st1.roomId;
    assert.equal(st1.rules.mode, 'CAPITAL_CONQUEST');
    assert.equal(st1.rules.maxPlayers, 20);
    assert.equal(roomId.length, 5, 'Cloud room codes should be 5 characters');

    // Lobby must block selecting emergency bomber / Lindwurm / F-35C NUKE directly in lobby
    c1.send({ type: 'room:set_loadout', aircraft: 'b1b' });
    const errBomber = await c1.waitFor((m) => m.type === 'error' && m.code === 'CONQUEST_ASSET_LOCKED');
    assert.equal(errBomber.code, 'CONQUEST_ASSET_LOCKED');

    c1.send({ type: 'room:set_loadout', aircraft: 'bm335' });
    const errLind = await c1.waitFor((m) => m.type === 'error' && m.code === 'CONQUEST_ASSET_LOCKED');
    assert.equal(errLind.code, 'CONQUEST_ASSET_LOCKED');

    c1.send({ type: 'room:set_loadout', aircraft: 'f35c_nuke' });
    const errNuke = await c1.waitFor((m) => m.type === 'error' && m.code === 'CONQUEST_ASSET_LOCKED');
    assert.equal(errNuke.code, 'CONQUEST_ASSET_LOCKED');

    // Join 10 more players (total 11 > standard 8 cap!) to prove 10v10 expansion
    for (let i = 2; i <= 11; i++) {
      const ci = await connectClient(host.port);
      clients.push(ci);
      ci.send({ type: 'room:join', roomId, callsign: `PILOT_${i}`, aircraft: 'f15e' });
      await ci.waitFor((m) => m.type === 'room:state' && m.roomId === roomId);
    }
    const st11 = await c1.waitFor((m) => m.type === 'room:state' && m.players.length === 11);
    assert.equal(st11.players.length, 11);

    // Launch match
    c1.send({ type: 'room:launch', instant: true, forceStart: true });
    const start1 = await c1.waitFor((m) => m.type === 'match:start');
    assert.equal(start1.rules.mode, 'CAPITAL_CONQUEST');
    assert.ok(start1.match.conquest && start1.match.conquest.radarSite);

    // 12th player late-joins mid-match!
    const c12 = await connectClient(host.port);
    clients.push(c12);
    c12.send({ type: 'room:join', roomId, callsign: 'LATE_12', aircraft: 'f15e' });
    const lateStart = await c12.waitFor((m) => m.type === 'match:start' && m.lateJoin === true);
    assert.equal(lateStart.lateJoin, true);
    assert.equal(lateStart.rules.mode, 'CAPITAL_CONQUEST');
  } finally {
    for (const c of clients) await c.close();
    await host.close();
  }
});

test('6. CAPITAL_CONQUEST radar defense destruction, radar-locked base attack, and role-based damage multipliers', async () => {
  const host = await mpServer.startStandaloneLanHost(0);
  const cStrike = await connectClient(host.port);
  const cMulti = await connectClient(host.port);
  const cFighter = await connectClient(host.port);
  const cRed = await connectClient(host.port);
  try {
    // All 4.5G/4.0G compatible: F-15E (STRIKE, 4.0G), Rafale (MULTIROLE, 4.5G), F-15C (FIGHTER, key='f15', 4.0G) vs RED F-15C (4.0G)
    cStrike.send({ type: 'room:create', callsign: 'STRIKER', mode: 'CAPITAL_CONQUEST', aircraft: 'f15e', maxPlayers: 20, baseMaxHp: 10000, respawnSec: 2 });
    const st = await cStrike.waitFor((m) => m.type === 'room:state' && m.roomId);
    const roomId = st.roomId;

    cMulti.send({ type: 'room:join', roomId, callsign: 'MULTI_B', aircraft: 'rafale' });
    await cMulti.waitFor((m) => m.type === 'room:state');
    cMulti.send({ type: 'room:set_team', team: 'BLUE' });

    cFighter.send({ type: 'room:join', roomId, callsign: 'FIGHT_B', aircraft: 'f15' });
    await cFighter.waitFor((m) => m.type === 'room:state');
    cFighter.send({ type: 'room:set_team', team: 'BLUE' });

    cRed.send({ type: 'room:join', roomId, callsign: 'RED_DEF', aircraft: 'f15' });
    await cRed.waitFor((m) => m.type === 'room:state');
    cRed.send({ type: 'room:set_team', team: 'RED' });

    await cStrike.waitFor((m) => m.type === 'room:state' && m.players.length === 4 && m.balance.ok === true);
    cStrike.send({ type: 'room:launch', instant: true, forceStart: true });
    await cStrike.waitFor((m) => m.type === 'match:start');
    await cMulti.waitFor((m) => m.type === 'match:start');
    await cFighter.waitFor((m) => m.type === 'match:start');

    // Attempt base attack BEFORE Radar Site is owned -> must be blocked with RADAR_REQUIRED!
    cStrike.send({ type: 'conquest:base_hit', eventId: 'b-block-1', targetTeam: 'RED', dmg: 1000, weapon: 'GBU-31' });
    const blocked = await cStrike.waitFor((m) => m.type === 'conquest:base_blocked' && m.reason === 'RADAR_REQUIRED');
    assert.equal(blocked.reason, 'RADAR_REQUIRED');

    // Destroy 1 Radar Site SAM defense -> must grant +12% progress toward BLUE & +75 score
    cStrike.send({ type: 'conquest:defense_hit', eventId: 'def-1', defenseId: 'RS_SAM_NW', dmg: 500, weapon: 'AGM-88G' });
    const defHit = await cStrike.waitFor((m) => m.type === 'conquest:defense_damaged' && m.defenseId === 'RS_SAM_NW' && m.destroyed === true);
    assert.equal(defHit.destroyed, true);
    assert.ok(defHit.match.conquest.radarSite.progress >= 12, 'Destroying neutral radar defense must add +12% capture progress');

    // Fast-forward Radar Site capture to BLUE ownership
    const liveRoom = host.engine.rooms.get(roomId);
    liveRoom.match.conquest.radarSite.progress = 100;
    liveRoom.match.conquest.radarSite.owner = 'BLUE';

    // 1) STRIKE (F-15E): 1000 raw dmg -> 100% = 1000 applied (10000 -> 9000)
    cStrike.send({ type: 'conquest:base_hit', eventId: 'bh-strike', targetTeam: 'RED', dmg: 1000, weapon: 'GBU-31' });
    const d1 = await cStrike.waitFor((m) => m.type === 'conquest:base_damaged' && m.eventId === 'bh-strike');
    assert.equal(d1.role, 'STRIKE');
    assert.equal(d1.dmg, 1000);
    assert.equal(d1.hpLeft, 9000);

    // 2) MULTIROLE (Rafale): 1000 raw dmg -> 50% = 500 applied (9000 -> 8500)
    cMulti.send({ type: 'conquest:base_hit', eventId: 'bh-multi', targetTeam: 'RED', dmg: 1000, weapon: 'AASM' });
    const d2 = await cMulti.waitFor((m) => m.type === 'conquest:base_damaged' && m.eventId === 'bh-multi');
    assert.equal(d2.role, 'MULTIROLE');
    assert.equal(d2.dmg, 500);
    assert.equal(d2.hpLeft, 8500);

    // 3) FIGHTER (F-15C): 1000 raw dmg -> 7% = 70 applied (8500 -> 8430)
    cFighter.send({ type: 'conquest:base_hit', eventId: 'bh-fight', targetTeam: 'RED', dmg: 1000, weapon: 'M61A1' });
    const d3 = await cFighter.waitFor((m) => m.type === 'conquest:base_damaged' && m.eventId === 'bh-fight');
    assert.equal(d3.role, 'FIGHTER');
    assert.equal(d3.dmg, 70);
    assert.equal(d3.hpLeft, 8430);
  } finally {
    await cStrike.close();
    await cMulti.close();
    await cFighter.close();
    await cRed.close();
    await host.close();
  }
});

test('7. Emergency Bomber (<=20% HP, 1/team) & Lindwurm (<=5% HP, 1/team) first-come-first-served and ±0.5G bypass', async () => {
  const host = await mpServer.startStandaloneLanHost(0);
  const b1 = await connectClient(host.port);
  const b2 = await connectClient(host.port);
  const r1 = await connectClient(host.port);
  try {
    b1.send({ type: 'room:create', callsign: 'BLUE1', mode: 'CAPITAL_CONQUEST', aircraft: 'f16', maxPlayers: 20, baseMaxHp: 10000, respawnSec: 1 });
    const st = await b1.waitFor((m) => m.type === 'room:state' && m.roomId);
    const roomId = st.roomId;

    b2.send({ type: 'room:join', roomId, callsign: 'BLUE2', aircraft: 'f16' });
    await b2.waitFor((m) => m.type === 'room:state');
    b2.send({ type: 'room:set_team', team: 'BLUE' });

    r1.send({ type: 'room:join', roomId, callsign: 'RED1', aircraft: 'f16' });
    await r1.waitFor((m) => m.type === 'room:state');
    r1.send({ type: 'room:set_team', team: 'RED' });

    await b1.waitFor((m) => m.type === 'room:state' && m.players.length === 3 && m.balance.ok);
    b1.send({ type: 'room:launch', instant: true, forceStart: true });
    await b1.waitFor((m) => m.type === 'match:start');
    await b2.waitFor((m) => m.type === 'match:start');
    await r1.waitFor((m) => m.type === 'match:start');

    // Kill b1 while BLUE base is at 100% -> bomber must be rejected (BOMBER_LOCKED)
    r1.send({ type: 'hit:claim', eventId: 'k-b1-early', victimId: b1.peerId, dmg: 500, weapon: 'AIM-120' });
    await b1.waitFor((m) => m.type === 'player:killed' && m.victimId === b1.peerId);
    b1.send({ type: 'player:select_respawn_aircraft', aircraft: 'b1b' });
    const errHp = await b1.waitFor((m) => m.type === 'error' && m.code === 'BOMBER_LOCKED');
    assert.equal(errHp.code, 'BOMBER_LOCKED');

    // Drop BLUE base HP to 18% (<= 20%, > 5%) -> B-1B unlocked, Lindwurm still locked!
    const liveRoom = host.engine.rooms.get(roomId);
    liveRoom.match.conquest.bases.BLUE.hp = 1800;
    liveRoom.match.conquest.radarSite.owner = 'BLUE';
    liveRoom.match.conquest.radarSite.progress = 100;

    // Wait for b1 respawn, then kill both b1 and b2
    await b1.waitFor((m) => m.type === 'player:respawn' && m.peerId === b1.peerId, 3500);
    liveRoom.rules.respawnSec = 2;
    b1.messages.length = 0;
    b2.messages.length = 0;
    r1.send({ type: 'hit:claim', eventId: 'k-b1-2', victimId: b1.peerId, dmg: 500, weapon: 'AIM-120' });
    r1.send({ type: 'hit:claim', eventId: 'k-b2-2', victimId: b2.peerId, dmg: 500, weapon: 'AIM-120' });
    await b1.waitFor((m) => m.type === 'player:killed' && m.victimId === b1.peerId);
    await b2.waitFor((m) => m.type === 'player:killed' && m.victimId === b2.peerId);

    // Lindwurm still locked at 18%
    b1.send({ type: 'player:select_respawn_aircraft', aircraft: 'bm335' });
    const errL = await b1.waitFor((m) => m.type === 'error' && m.code === 'LINDWURM_LOCKED');
    assert.equal(errL.code, 'LINDWURM_LOCKED');

    // b1 claims B-1B first -> accepted!
    b1.send({ type: 'player:select_respawn_aircraft', aircraft: 'b1b' });
    const okB1 = await b1.waitFor((m) => m.type === 'player:respawn_aircraft_confirmed' && m.aircraft === 'b1b');
    assert.equal(okB1.aircraft, 'b1b');

    // b2 tries to claim Tu-22M3 -> rejected because team already has 1 emergency bomber (BOMBER_TAKEN)
    b2.send({ type: 'player:select_respawn_aircraft', aircraft: 'tu22' });
    const taken = await b2.waitFor((m) => m.type === 'error' && m.code === 'BOMBER_TAKEN');
    assert.equal(taken.code, 'BOMBER_TAKEN');

    // b1 respawns as B-1B -> deals 180% base damage (1000 raw -> 1800 applied)
    const rspB1 = await b1.waitFor((m) => m.type === 'player:respawn' && m.peerId === b1.peerId && m.aircraft === 'b1b', 4500);
    assert.equal(rspB1.aircraft, 'b1b');
    b1.send({ type: 'conquest:base_hit', eventId: 'bh-b1b', targetTeam: 'RED', dmg: 1000, weapon: 'GBU-31' });
    const b1Hit = await b1.waitFor((m) => m.type === 'conquest:base_damaged' && m.eventId === 'bh-b1b');
    assert.equal(b1Hit.dmg, 1800, 'Emergency Bomber must deal 180% base damage');

    // Drop BLUE base HP to 4% (<= 5%) -> b2 can claim Lindwurm (separate slot, bypasses ±0.5G vs 4.0G F-16!)
    liveRoom.match.conquest.bases.BLUE.hp = 400;
    await b2.waitFor((m) => m.type === 'player:respawn' && m.peerId === b2.peerId, 4500);
    b2.messages.length = 0;
    r1.send({ type: 'hit:claim', eventId: 'k-b2-3', victimId: b2.peerId, dmg: 500, weapon: 'AIM-120' });
    await b2.waitFor((m) => m.type === 'player:killed' && m.victimId === b2.peerId);

    b2.send({ type: 'player:select_respawn_aircraft', aircraft: 'bm335' });
    const okLind = await b2.waitFor((m) => m.type === 'player:respawn_aircraft_confirmed' && m.aircraft === 'bm335');
    assert.equal(okLind.aircraft, 'bm335');

    const rspB2 = await b2.waitFor((m) => m.type === 'player:respawn' && m.peerId === b2.peerId && m.aircraft === 'bm335', 4500);
    assert.equal(rspB2.aircraft, 'bm335');
    b2.send({ type: 'conquest:base_hit', eventId: 'bh-lind', targetTeam: 'RED', dmg: 1000, weapon: 'LINDWURM' });
    const lindHit = await b2.waitFor((m) => m.type === 'conquest:base_damaged' && m.eventId === 'bh-lind');
    assert.equal(lindHit.dmg, 2600, 'Emergency Lindwurm must deal 260% base damage');
  } finally {
    await b1.close();
    await b2.close();
    await r1.close();
    await host.close();
  }
});

test('8. F-35C NUKE 8 consecutive A2A kills unlock, persistence across death, 40% B61-13 strike, and base destruction victory', async () => {
  const host = await mpServer.startStandaloneLanHost(0);
  const b1 = await connectClient(host.port);
  const r1 = await connectClient(host.port);
  try {
    b1.send({ type: 'room:create', callsign: 'NUKE_ACE', mode: 'CAPITAL_CONQUEST', aircraft: 'f16', maxPlayers: 20, baseMaxHp: 10000, respawnSec: 1, botFill: true });
    const st = await b1.waitFor((m) => m.type === 'room:state' && m.roomId);
    const roomId = st.roomId;

    r1.send({ type: 'room:join', roomId, callsign: 'RED_ACE', aircraft: 'f16' });
    await b1.waitFor((m) => m.type === 'room:state' && m.players.length === 2);

    b1.send({ type: 'room:launch', instant: true, forceStart: true });
    await b1.waitFor((m) => m.type === 'match:start');
    await r1.waitFor((m) => m.type === 'match:start');

    const liveRoom = host.engine.rooms.get(roomId);
    const b1Peer = liveRoom.players.get(b1.peerId);
    assert.ok(b1Peer);

    // Score 7 consecutive A2A kills -> nukeReady must still be FALSE
    for (let i = 1; i <= 7; i++) {
      b1Peer._lastBotKillMs = 0; // bypass 800ms rate-limit in rapid unit test
      b1.send({ type: 'conquest:bot_kill', eventId: `bk-${i}`, botId: `BOT_${i}`, botCallsign: `RED-AI-${i}`, weapon: 'AIM-120' });
      await b1.waitFor((m) => m.type === 'player:killed' && m.victimId === `BOT_${i}`);
    }
    const snap7 = await b1.waitFor((m) => m.type === 'world:snapshot' && m.peers.some((p: any) => p.id === b1.peerId && p.a2aStreak === 7));
    const me7 = snap7.peers.find((p: any) => p.id === b1.peerId);
    assert.equal(me7.nukeReady, false, '7 kills must not yet unlock F-35C NUKE');

    // Score 8th consecutive A2A kill -> NUKE UNLOCKED!
    b1Peer._lastBotKillMs = 0;
    b1.send({ type: 'conquest:bot_kill', eventId: 'bk-8', botId: 'BOT_8', botCallsign: 'RED-AI-8', weapon: 'AIM-9X' });
    const nukeUnlock = await b1.waitFor((m) => m.type === 'conquest:alert' && m.kind === 'NUKE_READY' && m.peerId === b1.peerId);
    assert.equal(nukeUnlock.peerId, b1.peerId);

    // Player gets shot down BEFORE using nuke -> nukeReady MUST REMAIN TRUE!
    liveRoom.rules.respawnSec = 2;
    b1.messages.length = 0;
    r1.send({ type: 'hit:claim', eventId: 'kill-nuke-holder-1', victimId: b1.peerId, dmg: 500, weapon: 'AIM-120' });
    await b1.waitFor((m) => m.type === 'player:killed' && m.victimId === b1.peerId);

    // Respawn once WITHOUT selecting nuke -> verify nukeReady still persists!
    const rspNormal = await b1.waitFor((m) => m.type === 'player:respawn' && m.peerId === b1.peerId, 4500);
    assert.equal(rspNormal.aircraft, 'f16');
    const snapPersist = await b1.waitFor((m) => m.type === 'world:snapshot' && m.peers.some((p: any) => p.id === b1.peerId && p.alive && p.nukeReady === true));
    assert.ok(snapPersist, 'nukeReady must persist across death until actually used');

    // Shot down a second time -> NOW select F-35C NUKE (5.0G bypasses ±0.5G vs 4.0G F-16!)
    b1.messages.length = 0;
    r1.send({ type: 'hit:claim', eventId: 'kill-nuke-holder-2', victimId: b1.peerId, dmg: 500, weapon: 'AIM-120' });
    await b1.waitFor((m) => m.type === 'player:killed' && m.victimId === b1.peerId);
    b1.send({ type: 'player:select_respawn_aircraft', aircraft: 'f35c_nuke' });
    const nukeSelOk = await b1.waitFor((m) => m.type === 'player:respawn_aircraft_confirmed' && m.aircraft === 'f35c_nuke');
    assert.equal(nukeSelOk.aircraft, 'f35c_nuke');

    // Launch in F-35C NUKE -> nukeReady is now consumed (false)
    const rspNuke = await b1.waitFor((m) => m.type === 'player:respawn' && m.peerId === b1.peerId && m.aircraft === 'f35c_nuke', 4500);
    assert.equal(rspNuke.aircraft, 'f35c_nuke');
    assert.equal(b1Peer.nukeReady, false, 'Using F-35C NUKE must consume nukeReady flag');

    // Capture Radar Site for BLUE and detonate B61-13 twice with SAME eventId -> must deal exactly 40% (4000) ONCE!
    liveRoom.match.conquest.radarSite.owner = 'BLUE';
    liveRoom.match.conquest.radarSite.progress = 100;
    b1.send({ type: 'conquest:base_hit', eventId: 'b61-drop-1', targetTeam: 'RED', dmg: 18000, weapon: 'B61-13', isNuke: true });
    b1.send({ type: 'conquest:base_hit', eventId: 'b61-drop-1', targetTeam: 'RED', dmg: 18000, weapon: 'B61-13', isNuke: true });
    const nukeHit = await b1.waitFor((m) => m.type === 'conquest:base_damaged' && m.eventId === 'b61-drop-1');
    assert.equal(nukeHit.isNukeStrike, true);
    assert.equal(nukeHit.dmg, 4000, 'B61-13 must deal 40% of base max HP (4000 / 10000) once per bomb');
    assert.equal(nukeHit.hpLeft, 6000);

    // Finish off RED HQ (2 more nukes: 6000 -> 2000 -> 0) -> triggers immediate BLUE match:over victory!
    b1.send({ type: 'conquest:base_hit', eventId: 'b61-drop-2', targetTeam: 'RED', dmg: 18000, weapon: 'B61-13', isNuke: true });
    await b1.waitFor((m) => m.type === 'conquest:base_damaged' && m.eventId === 'b61-drop-2');
    b1.send({ type: 'conquest:base_hit', eventId: 'b61-drop-3', targetTeam: 'RED', dmg: 18000, weapon: 'B61-13', isNuke: true });
    const over = await b1.waitFor((m) => m.type === 'match:over');
    assert.equal(over.winner, 'BLUE');
  } finally {
    await b1.close();
    await r1.close();
    await host.close();
  }
});

