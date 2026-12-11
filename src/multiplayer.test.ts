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
