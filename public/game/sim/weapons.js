// [sim/weapons.js] 무장 슬롯 해석 · 스텔스/DIRCM · 기총/폭탄/미사일/순항/재밍 · 레이더/데이터링크 · 월드 스텝

function getSlotWeaponEntries(P, slot) {
  if (!P || P.isAc130) return [];
  const st = P.st || {};
  const va = P.variantAmmo || null;
  const list = [];
  if (slot === 1) {
    const irKeys = (va && va.ir) ? Object.keys(va.ir) : [];
    if (irKeys.length > 1) {
      for (const sub of irKeys) {
        const nm = (typeof WPN !== 'undefined' && WPN[sub] && WPN[sub].name) ? WPN[sub].name : sub.toUpperCase();
        list.push({ id: 'IR:' + sub, name: nm, ammo: va.ir[sub] || 0 });
      }
    } else if ((st.aim9 || 0) > 0 || irKeys.length === 1) {
      const k1 = irKeys[0] || P.slot1 || 'aim9';
      list.push({ id: 'IR:' + k1, name: typeof wpnDisplayName === 'function' ? wpnDisplayName(P, k1) : k1.toUpperCase(), ammo: st.aim9 || 0 });
    }
  } else if (slot === 2) {
    const arhKeys = (va && va.arh) ? Object.keys(va.arh) : [];
    if (arhKeys.length > 1) {
      for (const sub of arhKeys) {
        const nm = (typeof WPN !== 'undefined' && WPN[sub] && WPN[sub].name) ? WPN[sub].name : sub.toUpperCase();
        list.push({ id: 'ARH:' + sub, name: nm, ammo: va.arh[sub] || 0 });
      }
    } else if ((st.aim120 || 0) > 0 || arhKeys.length === 1) {
      const k2 = arhKeys[0] || P.slot2 || 'aim120';
      list.push({ id: 'ARH:' + k2, name: typeof wpnDisplayName === 'function' ? wpnDisplayName(P, k2) : k2.toUpperCase(), ammo: st.aim120 || 0 });
    }
  } else if (slot === 3) {
    const bvrKeys = (va && va.bvr) ? Object.keys(va.bvr) : [];
    if (bvrKeys.length > 1) {
      for (const sub of bvrKeys) {
        const nm = (typeof WPN !== 'undefined' && WPN[sub] && WPN[sub].name) ? WPN[sub].name : sub.toUpperCase();
        list.push({ id: 'BVR:' + sub, name: nm, ammo: va.bvr[sub] || 0 });
      }
    } else if ((st.aim7 || 0) > 0 || bvrKeys.length === 1) {
      const k3 = bvrKeys[0] || P.slot3 || 'aim7';
      list.push({ id: 'BVR:' + k3, name: (typeof WPN !== 'undefined' && WPN[k3] && WPN[k3].name) ? WPN[k3].name : 'AIM-7M', ammo: st.aim7 || 0 });
    }
  } else if (slot === 5) {
    if (P.hasTorpedo) list.push({ id: 'TORPEDO', name: typeof torpedoName === 'function' ? torpedoName(P.ac) : '경어뢰', ammo: st.torpedo || 0 });
    if (P.hasSdb) {
      const gKeys = (va && va.glide) ? Object.keys(va.glide) : [];
      if (gKeys.length > 1) {
        const gNames = {
          sdb: (typeof SDB !== 'undefined' && SDB.name) || 'GBU-39 SDB',
          gbu31: (typeof GBU31 !== 'undefined' && GBU31.name) || 'GBU-31 JDAM',
          gbu32: (typeof GBU32 !== 'undefined' && GBU32.name) || 'GBU-32 JDAM',
          aasm: (typeof AASM !== 'undefined' && AASM.name) || 'AASM Hammer',
          umpk500: (typeof UMPK500 !== 'undefined' && UMPK500.name) || 'FAB-500 UMPK',
          umpk1500: (typeof UMPK1500 !== 'undefined' && UMPK1500.name) || 'FAB-1500 UMPK',
          ls6: (typeof LS6 !== 'undefined' && LS6.name) || 'LS-6 활공폭탄',
          kggb: (typeof KGGB !== 'undefined' && KGGB.name) || 'KGGB',
        };
        for (const sub of gKeys) {
          list.push({ id: 'SDB:' + sub, name: gNames[sub] || sub.toUpperCase(), ammo: va.glide[sub] || 0 });
        }
      } else {
        list.push({ id: 'SDB', name: typeof sdbSpec === 'function' ? sdbSpec(P).name : 'SDB', ammo: st.sdb || 0 });
      }
    }
    if (P.hasRocket) list.push({ id: 'ROCKET', name: typeof rocketSpec === 'function' ? rocketSpec(P).name : 'Hydra-70', ammo: st.rocket || 0 });
    if (P.bombType) {
      const bKeys = (va && va.bomb) ? Object.keys(va.bomb) : [];
      if (bKeys.length > 1) {
        for (const sub of bKeys) {
          list.push({ id: 'BOMB:' + sub, name: (typeof BOMB !== 'undefined' && BOMB[sub]) ? BOMB[sub].name : sub.toUpperCase(), ammo: va.bomb[sub] || 0 });
        }
      } else {
        list.push({ id: 'BOMB', name: (typeof BOMB !== 'undefined' && BOMB[P.bombType]) ? BOMB[P.bombType].name : '폭탄', ammo: st.bomb || 0 });
      }
    }
  } else if (slot === 6) {
    if (P.hasMpbm) list.push({ id: 'MPBM', name: 'MPBM 산탄', ammo: st.mpbm || 0, regen: true });
    if (P.hasAdmm) list.push({ id: 'ADMM', name: P.hasBmlu ? 'BML-U' : 'ADMM', ammo: st.admm || 0, regen: true });
    if (P.hasVikhr) list.push({ id: 'VIKHR', name: typeof VIKHR !== 'undefined' ? VIKHR.name : '9K121 Vikhr-1', ammo: st.vikhr || 0 });
    if (P.hasAgm) {
      const aKeys = (va && va.agm) ? Object.keys(va.agm) : [];
      if (aKeys.length > 1) {
        const aNames = {
          agm: 'AGM-65 Maverick', kab500: 'KAB-500Kr', kh23: 'Kh-23M Grom',
          agm12: 'AGM-12 Bullpup', walleye: 'AGM-62 Walleye', as30: 'AS-30L',
        };
        for (const sub of aKeys) {
          list.push({ id: 'AGM:' + sub, name: aNames[sub] || sub.toUpperCase(), ammo: va.agm[sub] || 0 });
        }
      } else {
        list.push({ id: 'AGM', name: typeof agmSpec === 'function' ? agmSpec(P).name : 'AGM-65', ammo: st.agm || 0 });
      }
    }
    if (P.hasKh29) list.push({ id: 'KH29', name: typeof kh29Spec === 'function' ? kh29Spec(P).name : 'Kh-29TE', ammo: st.kh29 || 0 });
    if (P.hasKh31p) {
      const rKeys = (va && va.arm) ? Object.keys(va.arm) : [];
      if (rKeys.length > 1) {
        const rNames = {
          kh31p: 'Kh-31P', kh25mp: 'Kh-25MP', aargm: 'AGM-88G AARGM-ER',
          agm45: 'AGM-45 Shrike', martel: 'AS-37 Martel',
        };
        for (const sub of rKeys) {
          list.push({ id: 'KH31P:' + sub, name: rNames[sub] || sub.toUpperCase(), ammo: va.arm[sub] || 0 });
        }
      } else {
        list.push({ id: 'KH31P', name: typeof armSpec === 'function' ? armSpec(P).name : 'Kh-31P', ammo: st.kh31p || 0 });
      }
    }
    if (P.hasAsroc) list.push({ id: 'ASROC', name: typeof ASROC_SPEC !== 'undefined' ? ASROC_SPEC.name : 'VL-ASROC', ammo: st.asroc || 0 });
  } else if (slot === 7) {
    if (P.hasUav45) {
      const uavLabel = (P.uavType === 'raven_plsl' || (P.ac && P.ac.key === 'adf11f'))
        ? 'PLSL UAV'
        : ((P.uavType === 'x40tls' || (P.ac && P.ac.key === 'x40')) ? 'X-40 TLS UAV' : 'UAV-45');
      list.push({ id: 'UAV45', name: uavLabel, ammo: st.uav45 || 0 });
    }
    if (P.hasKh69) {
      const cKeys = (va && va.cruise) ? Object.keys(va.cruise) : [];
      if (cKeys.length > 1) {
        const cNames = {
          kh69: (typeof KH69 !== 'undefined' && KH69.name) || 'Kh-69',
          scalp: (typeof SCALP !== 'undefined' && SCALP.name) || 'SCALP-EG',
          jassm: (typeof JASSM !== 'undefined' && JASSM.name) || 'JASSM-ER',
          lrasm: (typeof LRASM !== 'undefined' && LRASM.name) || 'LRASM',
          cheonryong: (typeof CHEONRYONG !== 'undefined' && CHEONRYONG.name) || '천룡 ALCM',
          taurus: (typeof TAURUS !== 'undefined' && TAURUS.name) || 'TAURUS KEPD 350',
        };
        for (const sub of cKeys) {
          list.push({ id: 'KH69:' + sub, name: cNames[sub] || sub.toUpperCase(), ammo: va.cruise[sub] || 0 });
        }
      } else {
        list.push({ id: 'KH69', name: typeof kh69Spec === 'function' ? kh69Spec(P).name : 'Kh-69', ammo: st.kh69 || 0 });
      }
    }
    if (P.hasKh59) list.push({ id: 'KH59', name: typeof KH59 !== 'undefined' ? KH59.name : 'Kh-59ME', ammo: st.kh59 || 0 });
  } else if (slot === 0) {
    if (P.hasTls || (P.ac && P.ac.hasTls)) list.push({ id: 'TLS', name: 'ZOI-TLS', ammo: 1, infinite: true });
    if (P.hasRailgun || (P.ac && P.ac.hasRailgun)) list.push({ id: 'RAILGUN', name: typeof getRailgunSpec === 'function' ? getRailgunSpec(P).name : 'EML', ammo: 1, infinite: true });
  }
  return list;
}

function getActiveSlotWeapon(P, slot) {
  const list = getSlotWeaponEntries(P, slot);
  if (!list.length) return null;
  P.slotMode = P.slotMode || {};
  let cur = P.slotMode[slot];
  if (slot === 6 && !cur && P.slot6Mode) cur = P.slot6Mode;
  if (cur && list.some((it) => it.id === cur)) {
    if (slot === 6) P.slot6Mode = cur;
    syncPlayerVariantFlags(P, slot, cur);
    return cur;
  }
  const withAmmo = list.find((it) => it.ammo > 0 || it.regen || it.infinite);
  const chosen = (withAmmo || list[0]).id;
  P.slotMode[slot] = chosen;
  if (slot === 6) P.slot6Mode = chosen;
  syncPlayerVariantFlags(P, slot, chosen);
  return chosen;
}

function setActiveSlotWeapon(P, slot, id) {
  if (!P) return null;
  const list = getSlotWeaponEntries(P, slot);
  if (!list.some((it) => it.id === id)) return getActiveSlotWeapon(P, slot);
  P.slotMode = P.slotMode || {};
  P.slotMode[slot] = id;
  if (slot === 6) P.slot6Mode = id;
  syncPlayerVariantFlags(P, slot, id);
  return id;
}

function isSlotWeaponActive(P, slot, id) {
  if (!P || P.wsel !== slot) return false;
  const act = getActiveSlotWeapon(P, slot);
  return !!(act && (act === id || act.startsWith(id + ':')));
}

function isAsrocActiveOnSlot6(P) {
  return !!(P && P.hasAsroc && getActiveSlotWeapon(P, 6) === 'ASROC');
}

function isAdmmActiveOnSlot6(P) {
  return !!(P && P.hasAdmm && getActiveSlotWeapon(P, 6) === 'ADMM');
}

function isAgmActiveOnSlot6(P) {
  return !!(P && P.hasAgm && getActiveSlotWeapon(P, 6) === 'AGM');
}

function isKh31pActiveOnSlot6(P) {
  return !!(P && P.hasKh31p && getActiveSlotWeapon(P, 6) === 'KH31P');
}

function isKh29ActiveOnSlot6(P) {
  return !!(P && P.hasKh29 && getActiveSlotWeapon(P, 6) === 'KH29');
}

function isMpbmActiveOnSlot6(P) {
  return !!(P && P.hasMpbm && getActiveSlotWeapon(P, 6) === 'MPBM');
}

function selectWeapon(W, n) {
  const P = W && W.player;
  if (!P || !P.alive) return;
  if (P.isAc130) {
    if (typeof initAc130Turret === 'function') initAc130Turret(P);
    if (n === 1) {
      P.wsel = 1;
      P.ac130AutoMode = '';
      call(W, 'PILOT FLIGHT CONTROL (SLOT 1)', '#7dff8a');
      msg(W, '1번 [직접 조종 모드] 전환 — 전방 조종 시점으로 복귀하며 직접 비행합니다 (2번:105mm / 3번:40mm / 5번:20mm 선택 시 좌현 포수 시점 & AI 자동 조종·회피 가동)', 3.2);
      return;
    }
    if (n === 2 || n === 3 || n === 5) {
      if (n === 2 && P.wsel === 2 && typeof toggleAc130ShellMode === 'function') {
        toggleAc130ShellMode(W, P);
        return;
      }
      P.wsel = n;
      const sMode = P.c105Mode || 'HE';
      const wName = n === 2 ? `105mm M102 곡사포 [${sMode}] (2번 재입력/U키: HE↔HEAT 전환)` : n === 3 ? '40mm L/60 보포스 (5발 클립·5s 장전)' : '20mm M61 고폭기관포 (풀연사)';
      call(W, `PORT GUNNER VIEW — ${wName}`, '#ffd24a');
      msg(W, `좌현 측면 포수 시점 [${wName}] 전환! (마우스/WASD/화살표: 포신 조준 · 좌클릭: 사격 · 2번 재입력 또는 U키: 105mm HE/HEAT 탄종 변경 · 1번: 직접 조종 복귀)`, 3.8);
      return;
    }
    msg(W, 'AC-130J 슬롯 안내 — [1] 직접 조종 모드  |  [2] 105mm 곡사포  |  [3] 40mm 보포스  |  [5] 20mm 고폭기관포', 2.0);
    return;
  }

  // 0번: 레일건/TLS 미탑재 시 대레이더 미사일(Kh-31P/AARGM-ER) 6번 모드 빠른 전환 지원
  if (n === 0) {
    const entries0 = getSlotWeaponEntries(P, 0);
    if (!entries0.length) {
      if (P.hasKh31p) {
        P.wsel = 6;
        setActiveSlotWeapon(P, 6, 'KH31P');
        const armNm = typeof armSpec === 'function' ? armSpec(P).name : 'Kh-31P';
        const hasOther6 = getSlotWeaponEntries(P, 6).length > 1;
        msg(W, `대레이더 무장 선택: ${armNm}${hasOther6 ? ' (6번 재입력 시 동일 슬롯 무장 순환 전환)' : ''}`, 2.0);
        return;
      }
      msg(W, '0번 특수무장(EML 레일건 / ZOI-TLS / 대레이더) 없음', 1.5);
      return;
    }
  }

  // 9번: 대함 미사일 미탑재 + ADMM/VL-ASROC 공존 시 VL-ASROC 빠른 선택
  if (n === 9 && !P.hasAshm) {
    if (P.hasAsroc && P.hasAdmm) {
      P.wsel = 6;
      setActiveSlotWeapon(P, 6, 'ASROC');
      msg(W, 'VL-ASROC 유도장비 선택 (6번 재입력으로 ADMM/BML-U 전환 가능)', 2.0);
      return;
    }
    msg(W, '9번 무장(대함 미사일) 없음', 1.5);
    return;
  }

  if (n === 8 && !P.hasKh47) {
    msg(W, '8번 무장(Kh-47M2 킨잘) 없음', 1.5);
    return;
  }

  // 슬롯 1 / 2 / 3 혼재 무장(예: AIM-9M + Magic 2, AIM-9X + QAAM, AIM-120C + Darkfire) 동일 슬롯 재입력 순환 토글!
  if (n === 1 || n === 2 || n === 3) {
    const entriesAam = getSlotWeaponEntries(P, n);
    if (entriesAam.length > 1) {
      const curId = getActiveSlotWeapon(P, n);
      if (P.wsel === n) {
        const idx = entriesAam.findIndex((it) => it.id === curId);
        const next = entriesAam[(idx + 1) % entriesAam.length];
        setActiveSlotWeapon(P, n, next.id);
        const afterNext = entriesAam[(idx + 2) % entriesAam.length];
        msg(W, `${n}번 무장 전환: ${next.name} (${next.ammo}발 · ${n}번 재입력 시 ${afterNext.name} 전환)`, 2.2);
      } else {
        P.wsel = n;
        const curEnt = entriesAam.find((it) => it.id === curId) || entriesAam[0];
        setActiveSlotWeapon(P, n, curEnt.id);
        const nextEnt = entriesAam[(entriesAam.indexOf(curEnt) + 1) % entriesAam.length];
        msg(W, `${n}번 무장 선택: ${curEnt.name} (${curEnt.ammo}발 · ${n}번 재입력 시 ${nextEnt.name} 전환)`, 2.2);
      }
      return;
    }
  }

  // 슬롯 5 / 6 / 7 / 0 통합 선택 & 동일 슬롯 재입력 순환 토글
  if (n === 5 || n === 6 || n === 7 || n === 0) {
    const entries = getSlotWeaponEntries(P, n);
    if (!entries.length) {
      const emptyMsg = n === 5
        ? '5번 무장(폭탄 / SDB / JDAM / 경어뢰) 없음'
        : n === 6
          ? '6번 무장(AGM-65/KAB-500/Kh-29TE/Kh-31P/AARGM-ER/ADMM/VL-ASROC) 없음'
          : n === 7
            ? '7번 무장(Kh-59ME / Kh-69 / SCALP-EG / UAV-45) 없음'
            : '0번 특수무장(EML 레일건 / ZOI-TLS) 없음';
      msg(W, emptyMsg, 1.5);
      return;
    }
    const curId = getActiveSlotWeapon(P, n);
    if (entries.length > 1) {
      if (P.wsel === n) {
        const idx = entries.findIndex((it) => it.id === curId);
        const next = entries[(idx + 1) % entries.length];
        setActiveSlotWeapon(P, n, next.id);
        const afterNext = entries[(idx + 2) % entries.length];
        msg(W, `${n}번 무장 전환: ${next.name} (${n}번 재입력 시 ${afterNext.name} 전환)`, 2.2);
      } else {
        P.wsel = n;
        const curEnt = entries.find((it) => it.id === curId) || entries[0];
        const nextEnt = entries[(entries.indexOf(curEnt) + 1) % entries.length];
        msg(W, `${n}번 무장 선택: ${curEnt.name} (${n}번 재입력 시 ${nextEnt.name} 전환)`, 2.2);
      }
      return;
    }
    setActiveSlotWeapon(P, n, entries[0].id);
    P.wsel = n;
    return;
  }

  P.wsel = n;
}

function liveTracks(P) {
  return Object.values(P.radar.tracks).filter((tr) => tr.e.alive && tr.age < 8).sort((a, b) => V.dist(a.pos, P.pos) - V.dist(b.pos, P.pos));
}

const maxStt = (P) => (P && P.hasIepws && typeof IEPWS_SPEC !== 'undefined') ? Math.min(P.ac.maxStt || 1, IEPWS_SPEC.equipMaxStt || 2) : (P.ac.maxStt || 1);

function isStt(P, id) {
  const R = P && (P.radar || P);
  if (!R) return false;
  return (R.sttSet && R.sttSet.includes(id)) || (R.mode === 'STT' && R.tgt === id && !(R.sttSet && R.sttSet.length));
}

function setStt(R, ids) { R.sttSet = ids; if (ids.length) R.mode = 'STT'; else if (R.mode === 'STT') R.mode = 'TWS'; }

function cycleTgpTarget(W, P) {
  const maxR = (typeof LANTIRN !== 'undefined' ? LANTIRN.range : 28000);
  const gimb = ((typeof LANTIRN !== 'undefined' ? LANTIRN.gimbalDeg : 135) * D2R);
  const cands = (W.ground || []).filter((g) => {
    if (!g.alive) return false;
    const rel = V.sub(g.pos, P.pos), d = V.len(rel);
    return d <= maxR && V.angle(rel, P.f) <= gimb && hasLOS(P.pos, [g.pos[0], g.pos[1] + 6, g.pos[2]]);
  }).sort((a, b) => V.angle(V.sub(a.pos, P.pos), P.f) - V.angle(V.sub(b.pos, P.pos), P.f));
  if (!cands.length) {
    P.tgpTgt = null; P.tgpPt = null; P.tgpMode = 'BORE';
    msg(W, 'LANTIRN TGP: 사거리(28km) 및 시야각 내 포착 가능한 지상 표적이 없습니다', 2);
    return;
  }
  const curIdx = cands.indexOf(P.tgpTgt);
  const next = cands[(curIdx + 1) % cands.length];
  P.tgpTgt = next;
  P.tgpPt = next.pos.slice();
  P.tgpMode = 'POINT';
  const tName = next.name || (next.kind === 'sam' ? 'SAM' : next.kind === 'aag' ? 'AAG' : next.kind.toUpperCase());
  call(W, `LANTIRN POINT TRACK [${tName}]`, '#7dff8a');
  msg(W, `LANTIRN 타게팅 포드 락온: ${tName} (${(V.dist(next.pos, P.pos) / 1000).toFixed(1)}km) — AGM-65 매버릭 자동 슬레이빙 완료`, 3);
}

function lockTgpArea(W) {
  const P = W.player;
  if (!P || !P.alive || !P.ac || !P.ac.hasTgp) return false;
  if (P.tgpMode === 'POINT' || P.tgpMode === 'AREA') {
    const pt = agmPoint(P.pos, V.norm(P.seekDir || P.f), 28000);
    if (pt) {
      let snap = null, bestD = 350;
      for (const g of (W.ground || [])) {
        if (!g.alive) continue;
        const d = Math.hypot(g.pos[0] - pt[0], g.pos[2] - pt[2]);
        if (d < bestD) { snap = g; bestD = d; }
      }
      if (snap) {
        P.tgpTgt = snap; P.tgpPt = snap.pos.slice(); P.tgpMode = 'POINT';
        msg(W, `LANTIRN POINT TRACK: ${snap.name || snap.kind.toUpperCase()} 표적 고정`, 2);
      } else {
        P.tgpTgt = null; P.tgpPt = pt.slice(); P.tgpMode = 'AREA';
        msg(W, `LANTIRN AREA TRACK: 지면 좌표 고정 (${(V.dist(pt, P.pos) / 1000).toFixed(1)}km)`, 2);
      }
      return true;
    }
  }
  cycleTgpTarget(W, P);
  return true;
}

function recordHitFeedback(W, opts) {
  if (!W) return;
  const o = opts || {};
  const prev = W.hitInfo;
  if (prev && prev.t === W.t) {
    if (prev.kill) return;
    if (prev.crit && !o.kill && !o.crit) return;
  }
  W.hitSeq++;
  W.hitInfo = { t: W.t, kill: !!o.kill, crit: !!o.crit, partTag: o.partTag || null };
}

function isAirTargetCrippled(e) {
  return !!(e && (e.crippledSpin || e.fcsStall || e.flameout));
}

function cycleTarget(W) {
  const P = W.player;
  if (P.ac.hasTgp && (P.ac.noRadar || P.wsel === 5 || P.wsel === 6)) { cycleTgpTarget(W, P); return; }
  if (P.ac.noRadar) return; // 레이더 없음: 추적 파일 자체가 없다
  const R = P.radar;
  const seen = new Set();
  const activeIds = [], crippledIds = [];
  const pushTrackEnt = (e) => {
    if (!e || seen.has(e.id)) return;
    seen.add(e.id);
    if (isAirTargetCrippled(e)) crippledIds.push(e.id);
    else activeIds.push(e.id);
  };
  for (const t of liveTracks(P)) pushTrackEnt(t.e);
  for (const l of linkOnly(W)) pushTrackEnt(l.e);   // 윙맨이 찾은 링크 표적도 순환에 포함
  // 정상 교전 가능 표적을 우선 순환하고, 이미 추락 중인 무력화 기체는 후순위 배치
  const ids = activeIds.concat(crippledIds);
  if (!ids.length) { R.tgt = null; if (P.twsSalvo) repinTwsToCurrentTarget(W, P); return; }
  const i = ids.indexOf(R.tgt);
  R.tgt = ids[(i + 1) % ids.length];
  if (maxStt(P) === 1 && R.mode === 'STT') setStt(R, []);   // 단일 STT 기체는 표적을 바꾸면 STT가 풀린다
  if (P.twsSalvo && R.sensor !== 'OFF' && R.sensor !== 'IRST') {
    repinTwsToCurrentTarget(W, P);
  }
}

function isStealthAc(a) {
  return !!(a && ((a.ac && a.ac.stealthLock) || a.stealthLock));
}

function triggerStealthBayOpen(a) {
  if (isStealthAc(a)) a.bayOpenT = (typeof STEALTH_BAY !== 'undefined' ? STEALTH_BAY.exposeDur : 2.0);
}

function irstDetectRange(sh, e) {
  const rel = V.sub(e.pos, sh.pos), d = V.len(rel) || 1;
  const aspect = clamp(0.5 * (1 - V.dot(e.f, V.mul(rel, -1 / d))), 0, 1); // 0=정면, 1=직후방
  const isAb = !!(e.ab || (e.heat && e.heat > 1.3));
  const minR = (typeof IRST_SPEC !== 'undefined' ? IRST_SPEC.minRange : 20000);
  const maxR = (typeof IRST_SPEC !== 'undefined' ? IRST_SPEC.maxRange : 80000);
  const span = Math.max(0, maxR - minR);
  // Dry: 정면 minR(20km) ~ 직후방 minR+0.38*span(43km) / AB: 정면 minR+0.30*span(38km) ~ 직후방 maxR(80km) 연속 보간
  const dryR = minR + 0.38 * span * aspect;
  const abR  = (minR + 0.30 * span) + 0.70 * span * aspect;
  const cloudCov = (typeof getCloudCoverAt === 'function' && typeof W !== 'undefined') ? getCloudCoverAt(W, e.pos) : 0;
  return (isAb ? abR : dryR) * (1 - 0.55 * cloudCov);
}

function getEffectiveRadarRanges(P, e) {
  const rProf = (typeof getRadarProfile === 'function' && P && P.ac)
    ? getRadarProfile(P.ac)
    : { gen: 'MECH', detRangeM: 100000, lockRangeM: 76000, fovDeg: 60, lookDownMul: 1.0, stealthDetMul: 1.0, lpi: false, noTws: false };
  const baseDet = rProf.detRangeM || ((e && e.kind === 'bomber') ? 120000 : 100000);
  const baseLock = rProf.lockRangeM || Math.round(baseDet * 0.78);
  const bomberMul = (e && e.kind === 'bomber') ? 1.25 : 1.0;
  let lookDown = 1.0;
  if ((rProf.lookDownMul || 1.0) < 1.0 && P && e && e.pos && P.pos) {
    const eAgl = e.pos[1] - (typeof terrainH === 'function' ? terrainH(e.pos[0], e.pos[2]) : 0);
    if (e.pos[1] < P.pos[1] - 400 && eAgl < 3500) lookDown = rProf.lookDownMul;
  }
  const rSev = (P && P.subsys && P.subsys.radome) ? P.subsys.radome.sev : 0;
  const radomeMul = 1 - 0.58 * rSev;
  const csMul = (P && P.ac && P.ac.counterStealth) ? P.ac.counterStealth.normalMul : 1.0;
  const iepwsMul = (P && P.hasIepws && typeof IEPWS_SPEC !== 'undefined' && IEPWS_SPEC.equipRcsMul != null) ? IEPWS_SPEC.equipRcsMul : 1.0;
  const g6RadarMul = (P && P.gen6Trait && P.gen6Trait.mods && P.gen6Trait.mods.radarRangeMul) || 1.0;
  const ewRadarMul = (P && P._ewRadarRangeMul != null) ? P._ewRadarRangeMul : 1.0;
  const totalMul = bomberMul * lookDown * radomeMul * csMul * iepwsMul * g6RadarMul * ewRadarMul;
  return {
    detR: baseDet * totalMul,
    lockR: baseLock * totalMul,
    fovRad: (rProf.fovDeg || 60) * D2R,
    rProf,
  };
}

// 실기 기반 RCS(m²) 데이터베이스 & 3단계 NCTR(비협조 표적 식별: 소/중/대형기 · 계열기 · 정밀 기종)
const AIRCRAFT_RCS_M2 = {
  // 5~6세대 스텔스기 (극소 RCS -> RCS 기반 크기 분류 시 소형기로 오판 가능)
  f22: 0.001, '22s': 0.001, f35a: 0.005, f35a_eur: 0.005, f35b: 0.006, f35c: 0.006, f35c_nuke: 0.006,
  '35': 0.005, '35c': 0.006, su57: 0.12, '57s': 0.12, su75: 0.10, '75': 0.10,
  j20: 0.05, j36: 0.02, j50: 0.02, f47: 0.001, fx: 0.002, faxx: 0.002, gc: 0.003, gcap: 0.003,
  fc: 0.003, fcas: 0.003, kx: 0.004, kfxx: 0.004, f3: 0.003, f3_jp: 0.003, pd: 0.08, pakdp: 0.08,
  pda: 0.02, pakda: 0.02, h20: 0.02, k21b3: 0.08, kf21_b3: 0.08, x02s: 0.02, adf11f: 0.04, cfa44: 0.05, pw_mk1: 0.05, x40: 0.03,
  // 소형 경전투기 (1.0 ~ 3.0 m²)
  f5: 1.0, kf5e: 1.0, '21': 1.8, mig21: 1.8, j7: 1.8, j7e: 1.8, '16': 1.2, f16: 1.2, '16v': 1.1, f16v: 1.1,
  grpe: 1.1, gripen_c: 1.2, gripen_e: 1.0, m3: 1.6, mirage3: 1.6, m2: 1.8, m2000: 1.8,
  fa50: 1.3, a4m: 1.5, f8e: 2.4, f1_jp: 2.0, q5e: 2.6, j35j: 2.2, yak38m: 2.5, jaguar: 2.8,
  harrier_gr3: 2.6, harrier_na: 2.6, harrier2p: 2.8, x2_jp: 0.6,
  // 중형 전투기 · 공격기 (3.5 ~ 8.5 m²)
  '18': 3.5, f18: 3.5, ea18g: 4.0, '29': 4.5, mig29smt: 4.5, mig29kr: 4.2, rf: 3.2, rafale: 3.2, rafale_m: 3.2, rafale_f5: 2.8,
  ef: 3.2, ef2000: 3.2, j10: 3.5, j10c: 3.2, k21: 2.2, kf21: 2.2, f2a: 2.5,
  f4: 6.5, f4e: 6.5, f4ej_kai: 6.5, a7d: 4.8, a6e: 6.2, a10: 8.5, su25sm3: 7.5, su17m4: 5.5,
  tornado_ids: 6.8, tornado_gr4: 6.8, tornado_ecr: 6.8, jh7a: 7.2, jh7a2: 7.2, super_etendard: 3.0, ja37: 4.2, yak141: 4.5,
  // 대형 중전투기 · 폭격기 (10 ~ 45 m²)
  '15': 12.0, f15: 12.0, f15j: 12.0, f15e: 12.5, '15x': 11.5, f15ex: 11.5, f15smtd: 12.0, f15jsi: 11.5, f14d: 14.0,
  '27': 14.0, su27: 14.0, '33': 15.0, su33: 15.0, '34': 12.0, su34: 12.0, su35: 10.5, su30sm2: 14.5, '47': 9.5, su47: 9.5,
  '31': 18.0, mig31: 18.0, mig31k: 18.0, j15: 15.0, j16: 13.0,
  su24: 11.0, b1b: 14.0, tu22: 28.0, h6k: 32.0, ac130: 42.0, bm335: 36.0,
};

function getAircraftRcsM2(ent) {
  if (!ent) return 5.0;
  if (ent.kind === 'bomber') return 30.0;
  const k = String((ent.ac && ent.ac.key) || ent.acKey || ent.model || ent.code || '').toLowerCase();
  if (Object.prototype.hasOwnProperty.call(AIRCRAFT_RCS_M2, k)) return AIRCRAFT_RCS_M2[k];
  if (ent.stealthLock || (ent.ac && ent.ac.stealthLock)) return 0.08;
  return 5.0;
}

function getAircraftFamilyName(ent) {
  if (!ent) return 'UNKNOWN';
  if (ent.kind === 'bomber') return 'Tu-95/B-1';
  const k = String((ent.ac && ent.ac.key) || ent.acKey || ent.model || ent.code || '').toLowerCase();
  if (/^(f15|15)/.test(k)) return 'F-15';
  if (/^(f16|16)/.test(k)) return 'F-16';
  if (/^(f18|18|ea18)/.test(k)) return 'F/A-18';
  if (/^(f35|35)/.test(k)) return 'F-35';
  if (/^(f22|22)/.test(k)) return 'F-22';
  if (/^(f4|f4e)/.test(k)) return 'F-4';
  if (/^(f5|kf5)/.test(k)) return 'F-5';
  if (/^(su27|27|su30|su33|33|su35|j15|j16)/.test(k)) return 'Su-27';
  if (/^(su34|34)/.test(k)) return 'Su-34';
  if (/^(su57|57)/.test(k)) return 'Su-57';
  if (/^(su75|75)/.test(k)) return 'Su-75';
  if (/^(mig29|29)/.test(k)) return 'MiG-29';
  if (/^(mig31|31|pakdp|pd)/.test(k)) return 'MiG-31';
  if (/^(mig21|21|j7)/.test(k)) return 'MiG-21';
  if (/^(j20|j36|j50)/.test(k)) return 'J-20';
  if (/^(j10)/.test(k)) return 'J-10';
  if (/^(ef|ef2000)/.test(k)) return 'EF2000';
  if (/^(rf|rafale)/.test(k)) return 'Rafale';
  if (/^(grpe|gripen)/.test(k)) return 'JAS 39';
  if (/^(k21|kf21|kx|kfxx)/.test(k)) return 'KF-21';
  if (/^(m3|mirage|m2)/.test(k)) return 'Mirage';
  if (/^(harrier)/.test(k)) return 'Harrier';
  if (/^(tornado)/.test(k)) return 'Tornado';
  if (/^(b1b|tu22|h6k|h20|pakda|pda|bm335)/.test(k)) return 'BOMBER';
  if (/^(f47|fx|faxx|gc|gcap|fc|fcas|f3)/.test(k)) return 'NGAD/6G';
  return 'FIGHTER';
}

// 4단계 NCTR 등급:
// - NONE: 3세대 이하 (기종명 미표시, 육안 거리에서만 식별)
// - SIZE: 4세대 초기/중기 (RCS 기반 소/중/대형기 분류)
// - FAMILY: 4.5세대 본격 NCTR 실용화 (대표 기체명 분류 / 원거리 크기 분류)
// - EXACT: 5~6세대 최신 AESA+HRRP (정밀 기종 / 원거리 대표 기체명 / 초원거리 크기 분류)
function getNctrTier(ac) {
  if (!ac || ac.noRadar) return 'NONE';
  const gen = (typeof getAircraftGen === 'function' && ac.key) ? getAircraftGen(ac.key) : (ac.gen || 4.0);
  if (gen < 3.8) return 'NONE';
  if (gen < 4.4) return 'SIZE';
  if (gen < 4.9) return 'FAMILY';
  return 'EXACT';
}

function getNctrDisplayLabel(P, ent, distM) {
  if (!ent) return 'UNKNOWN';
  const exactName = ent.callsign || (ent.kind === 'bomber'
    ? (ent.shortName || ent.name || 'BOMBER')
    : (typeof ENEMY_TYPES !== 'undefined' && ENEMY_TYPES[ent.code] ? ENEMY_TYPES[ent.code].name : ((ent.ac && ent.ac.name) || 'FIGHTER')));
  // 육안 식별 거리(4.5km 이내) 또는 EOTS 근거리 광학(12km 이내) 시 즉시 정밀 기종 식별
  if (distM <= 4500) return exactName;
  if (P && P.radar && P.radar.sensor === 'IRST' && P.ac && P.ac.eotsRange && distM <= 12000) return exactName;

  const tier = getNctrTier(P && P.ac);
  if (tier === 'NONE') return 'BOGEY';

  const rcs = getAircraftRcsM2(ent);
  const sizeLabel = rcs < 3.2 ? '소형기' : (rcs <= 9.5 ? '중형기' : '대형기');
  if (tier === 'SIZE') return `${sizeLabel} [RCS]`;

  if (tier === 'FAMILY') {
    if (distM <= 55000) return `${getAircraftFamilyName(ent)} [NCTR]`;
    return `${sizeLabel} [RCS]`;
  }
  // EXACT (5~6G)
  if (distM <= 65000) return exactName;
  if (distM <= 95000) return `${getAircraftFamilyName(ent)} [NCTR]`;
  return `${sizeLabel} [RCS]`;
}

function isStealthBlocked(sh, e, keepIfStt) {
  if (!e) return false;
  if (sh && sh.kind === 'player' && sh.radar && sh.radar.sensor === 'IRST') return false;
  if (e.bayOpenT && e.bayOpenT > 0) return false;
  if (e.radarImmune) return true;
  const baseLockDist = e.stealthLock || (e.ac && e.ac.stealthLock) || 0;
  const g6StealthMul = (e.gen6Trait && e.gen6Trait.mods && e.gen6Trait.mods.stealthMul) || 1.0;
  const lockDist = baseLockDist * g6StealthMul;
  if (lockDist > 0) {
    // 지상/함선 SAM은 스텔스 모드(무장창 닫힘) 상태의 스텔스기를 아예 락온할 수 없음
    if (sh && (sh.kind === 'sam' || sh.kind === 'ship')) return true;
    const csMul = (sh && sh.ac && sh.ac.counterStealth) ? sh.ac.counterStealth.stealthMul : 1;
    const rProf = (sh && sh.ac && typeof getRadarProfile === 'function') ? getRadarProfile(sh.ac) : null;
    const stMul = Math.max(csMul, (rProf && rProf.stealthDetMul) || 1.0);
    if (sh && V.dist(sh.pos, e.pos) > lockDist * stMul) return true;
  }
  return false;
}

function stealthLockMsg(W, e) {
  const lockDist = e && (e.stealthLock || (e.ac && e.ac.stealthLock));
  if (lockDist) msg(W, `LOCK 불가: 스텔스 표적 (${(lockDist / 1000).toFixed(0)}km 이내 또는 무장 발사 직후 2초간만 레이더 락온 가능)`, 2.5);
  else msg(W, 'LOCK 불가: 스텔스 표적 (레이더 TWS/STT 불가)', 2.5);
}

function toggleRadarSensor(W) {
  const P = W.player; if (!P || !P.alive) return;
  if (P.ac.noRadar) { msg(W, '레이더 및 IRST 미탑재 기체입니다', 1.5); return; }
  const R = P.radar;
  if (P.ac.hasIrst) {
    R.sensor = R.sensor === 'IRST' ? 'RADAR' : 'IRST';
    setStt(R, []);
    for (const id in R.tracks) R.tracks[id].tws = false;
    call(W, R.sensor === 'IRST' ? 'SENSOR: IRST' : 'SENSOR: RADAR', R.sensor === 'IRST' ? '#fa5' : '#5f5');
    msg(W, R.sensor === 'IRST'
      ? 'IRST 모드 전환 - 레이더 전파 차단 / 스텔스 무시 열원 추적 (20~80km, ±40°, 표적 거리 확인 불가)'
      : '레이더(RADAR) 모드 복귀 - 전파 방사 재개 및 정밀 거리 측정 활성화', 3.5);
  } else {
    R.sensor = R.sensor === 'OFF' ? 'RADAR' : 'OFF';
    setStt(R, []);
    if (R.sensor === 'OFF') {
      R.tracks = {}; R.tgt = null; R.mode = 'OFF';
      call(W, 'RADAR OFF (SILENT)', '#aaa');
      msg(W, '레이더 OFF - 자체 탐지 및 TGT 표시 비활성화 (아군 데이터링크 DL 부정확 유도만 가능)', 3.5);
    } else {
      R.mode = 'RWS';
      call(W, 'RADAR ON', '#5f5');
      msg(W, '레이더 ON - 자체 탐색 및 TGT 표시 재개', 2.5);
    }
  }
}

function stepStealthBay(W, a, dt) {
  if (!a || !a.alive) return;
  const wasOpen = a.bayOpenT > 0;
  if (a.bayOpenT > 0) a.bayOpenT = Math.max(0, a.bayOpenT - dt);

  // 스텔스 모드 유지 및 무장창 닫힘(2초 노출 종료) 순간 처리:
  // STT가 걸려 있었더라도 스텔스 모드에 들어가면 즉시 해제되며, SAM도 락온할 수 없다!
  // (단, 이미 PITBULL에 들어간 ARH 미사일 m.pit === true 는 자체 시커로 추적하므로 풀리지 않음)
  if (isStealthAc(a) && !(a.bayOpenT > 0)) {
    if (a.kind === 'player') {
      // 1) 적기 레이더: 스텔스 거리 밖이면 TWS뿐만 아니라 STT까지 즉시 해제
      for (const e of W.escorts) {
        if (e.alive && e.rad && e.rad.state !== 'NONE' && isStealthBlocked(e, a)) {
          e.rad.state = 'RWS'; e.rad.t = 0;
        }
      }
      // 2) 지상 SAM 및 함선 SAM: 스텔스 모드에서는 플레이어를 절대 락온 불가 (기존 락온 및 반능동 SAM 유도 즉시 해제)
      for (const g of W.ground) {
        if (!g.alive) continue;
        if (g.kind === 'sam' && isStealthBlocked(g, a)) {
          g.state = 'IDLE'; g.lockT = 0; g.salvoLeft = 0;
        } else if (g.kind === 'ship' && isStealthBlocked(g, a)) {
          if (g.samTgt === a) { g.state = 'IDLE'; g.lockT = 0; g.samTgt = null; }
          if (g.samBurstTgt === a) { g.samBurstLeft = 0; g.samBurstTgt = null; }
          if (g.essmTgt === a) { g.essmState = 'IDLE'; g.essmLockT = 0; g.essmTgt = null; }
          if (g.essmBurstTgt === a) { g.essmBurstLeft = 0; g.essmBurstTgt = null; }
        }
      }
      for (const s of (W.sams || [])) {
        if (s.alive && !s.lost && s.orig === a) {
          s.lost = true; s.radiating = false;
        }
      }
      // 3) 적기가 쏜 공대공 레이더 미사일: 아직 PITBULL에 들어가지 않은(!m.pit) SARH/ARH는 모기 STT/TWS가 풀렸으므로 유도 차단 (이미 m.pit 인 ARH는 유지!)
      if (wasOpen) {
        for (const m of W.missiles) {
          if (m.alive && !m.lost && m.orig === a && (m.w.seek === 'SARH' || m.w.seek === 'ARH') && !m.pit) {
            if (isStealthBlocked(m.owner, a)) {
              if (m.w.seek === 'SARH') m.lost = true;
              else m.fresh = false;
            }
          }
        }
      }
    } else {
      // 적 스텔스기(Su-57 / F-22A)의 무장창이 닫혔을 때: 플레이어가 IRST가 아닌 일반 RADAR 모드이고 스텔스 거리 밖이면 TWS와 STT 모두 즉시 해제!
      // (단, 플레이어가 쏜 ARH 미사일 중 이미 PITBULL에 들어간 미사일은 풀리지 않음)
      const P = W.player, R = P && P.radar;
      if (R && R.sensor !== 'IRST' && isStealthBlocked(P, a)) {
        const hadStt = isStt(P, a.id);
        const hadTws = !!(R.tracks[a.id] && R.tracks[a.id].tws);
        if (R.tracks[a.id]) R.tracks[a.id].tws = false;
        if (hadStt) {
          R.sttSet = (R.sttSet || []).filter((id) => id !== a.id);
          R.mode = R.sttSet.length ? 'STT' : Object.values(R.tracks).some((t) => t.tws && t.e.alive) ? 'TWS' : 'RWS';
        }
        if (wasOpen && (hadStt || hadTws)) {
          msg(W, (hadStt ? 'STT' : 'TWS') + ' LOST (적 스텔스 모드 진입)', 2);
        }
      }
    }
  }

  // 플레이어 스텔스기 무장 발사 0.1초 딜레이 타이머
  if (a.kind === 'player' && a.bayFireDelay > 0) {
    a.bayFireDelay -= dt;
    if (a.bayFireDelay <= 0) {
      a.bayFireDelay = 0;
      a._bayReadyFire = true;
      fire(W);
      a._bayReadyFire = false;
    }
  }
}

function hasDircm(a) {
  return !!(a && a.alive && ((a.ac && a.ac.dircm) || a.dircm));
}

function isValidDircmMissile(a, m) {
  if (!m || !m.alive || m.lost || !m.w || m.w.seek !== 'IR') return false;
  // 시커가 켜진 IR/IIR 미사일로서 현재 이 기체(a)를 추적 중이어야 함 (플레어에 이미 속았거나 LOAL 시커 미작동 구간은 제외)
  if (m.loal && !m.seekOn) return false;
  if (m.tgt !== a) return false;
  const rel = V.sub(m.pos, a.pos), d = V.len(rel);
  const maxR = (typeof DIRCM !== 'undefined' ? DIRCM.range : 7000);
  const dircmCfg = (a.ac && a.ac.dircmSpec) || (typeof DIRCM !== 'undefined' ? DIRCM : { range: 7000, fovDeg: 90, maxT: 1.5, cooldown: 30, charges: 3 });
  if (d > (dircmCfg.range || maxR) || d < 1) return false;
  // 기수 방향 180도(전방 반구, 반각 90도) 이내만 조사 가능 (단, AC-130·Su-25SM3 Vitebsk-25 등 dircm360 탑재기는 360도 전방위 조사!)
  if (!(a.ac && a.ac.dircm360) && V.dot(rel, a.f) < 0) return false;
  return hasLOS(a.pos, m.pos);
}

function stepDircm(W, a, dt) {
  if (!hasDircm(a)) { a.dircmTgt = null; a.dircmTime = 0; return; }
  const cfg = (a.ac && a.ac.dircmSpec) || (typeof DIRCM !== 'undefined' ? DIRCM : { range: 7000, fovDeg: 90, maxT: 1.5, cooldown: 30, charges: 3 });
  if (!a.dircmReady) a.dircmReady = Array(cfg.charges).fill(0);

  // 현재 레이저로 지지고 있는 대상이 여전히 유효한지 확인
  if (a.dircmTgt) {
    if (!isValidDircmMissile(a, a.dircmTgt)) {
      a.dircmTgt = null;
      a.dircmTime = 0;
    }
  }

  // 대응 중인 미사일이 없으면, 전방 180도 내 가장 가까운 위협 IR/IIR 미사일 1기를 찾아 새 슬롯 소모 후 레이저 조사 개시
  const isKulbitDircm = !!(a.sig && a.sig.active && a.sig.kind === 'KULBIT_DIRCM');
  if (!a.dircmTgt) {
    let slotIdx = a.dircmReady.findIndex((r) => W.t >= r);
    // Su-57 쿨비트 시그니처 기동 중에는 기동당 1회 전방 DIRCM 축전기를 긴급 방전하여 전방 IR 회피 연계 강화 (후방 사각지대는 여전히 미작동)
    if (slotIdx < 0 && isKulbitDircm && !a.sig.dircmBoosted) {
      slotIdx = 0;
      a.dircmReady[0] = W.t;
      a.sig.dircmBoosted = true;
    }
    if (slotIdx >= 0) {
      let best = null, bestD = Infinity;
      for (const m of W.missiles) {
        if (!isValidDircmMissile(a, m)) continue;
        const d = V.dist(m.pos, a.pos);
        if (d < bestD) { best = m; bestD = d; }
      }
      if (best) {
        a.dircmReady[slotIdx] = W.t + cfg.cooldown;
        a.dircmTgt = best;
        a.dircmTime = best.dircmT || 0;
        if (a.kind === 'player') {
          call(W, 'DIRCM LASER ACTIVE', '#ff3a3a');
          msg(W, `DIRCM 작동 - 전방 접근 ${wpnDisplayName(best.owner, best.type)} 시커에 레이저 조사 개시! (1.5초 유지 시 유도 완전 무력화)`, 2.5);
        }
      }
    }
  }

  // 레이저 조사 중: 시간에 비례해 m.dircmT 누적 -> 1.5초 도달 시 미사일 유도 완전 상실(m.lost = true)
  if (a.dircmTgt) {
    const m = a.dircmTgt;
    const sd = (typeof SIG_DIFF_SCALE !== 'undefined' && typeof DIFF !== 'undefined' && SIG_DIFF_SCALE[DIFF.key]) ? SIG_DIFF_SCALE[DIFF.key] : { powerMul: 1 };
    const kulbitRate = isKulbitDircm ? clamp(1.15 * sd.powerMul, 0.95, 1.45) : 1.0;
    m.dircmT = (m.dircmT || 0) + dt * kulbitRate;
    a.dircmTime = m.dircmT;
    if (m.dircmT >= cfg.maxT - 1e-6) {
      m.dircmT = cfg.maxT;
      m.lost = true;
      a.dircmTgt = null;
      a.dircmTime = 0;
      if (a.kind === 'player') {
        call(W, 'DIRCM JAMMED (IR LOST)', '#7dff8a');
        msg(W, 'DIRCM 레이저 1.5초 조사 완료 - 적 적외선 미사일의 시커가 완전히 무력화되었습니다!', 3);
      } else if (m.owner && m.owner.kind === 'player') {
        msg(W, `적 ${a.callsign || 'Su-57'}의 DIRCM 레이저에 의해 ${wpnDisplayName(m.owner, m.type)} 시커가 무력화되었습니다!`, 3);
      }
    }
  }
}

function toggleStt(W) {
  if (W.player.ac.noRadar) { msg(W, '레이더 없음 - 육안 교전만 가능', 2); return; }
  if (W.player.radar.sensor === 'OFF') { msg(W, '레이더 OFF 상태입니다 (I키로 켜기)', 1.5); return; }
  const P = W.player, R = P.radar;
  if (R.mode === 'STT') { setStt(R, []); msg(W, 'TWS', 1.5); return; }
  const tr = R.tgt && R.tracks[R.tgt];
  if (tr && isIepwsRearBlocked(P.pos, tr.e)) { msg(W, 'LOCK 불가: ADFX-02 후방 IEPWS(ECM+DIRCM) 재밍 방어막 작동 중! (정면 헤드온 각도에서만 락온 가능)', 2.5); return; }
  if (tr && isStealthBlocked(P, tr.e)) { stealthLockMsg(W, tr.e); return; }
  if (tr && tr.e.alive && R.sensor !== 'IRST') {
    const eff = getEffectiveRadarRanges(P, tr.e);
    if (V.dist(P.pos, tr.e.pos) > eff.lockR) {
      msg(W, `LOCK 불가: 레이더 락온 거리 초과 (최대 ${Math.round(eff.lockR / 1000)}km)`, 2.0);
      return;
    }
  }
  if (tr && tr.age < 2 && tr.e.alive) { tr.tws = true; setStt(R, [tr.e.id]); msg(W, 'STT LOCK', 1.5); } else msg(W, 'STT 불가: 표적 트랙 없음', 2);
}

function pressR(W) {
  if (W.player.ac.noRadar) { msg(W, '레이더 없음 - 육안 교전만 가능', 2); return; }
  if (W.player.radar.sensor === 'OFF') { msg(W, '레이더 OFF 상태입니다 - DL 표적은 T키로 선택 후 바로 발사 가능 (I키로 레이더 켜기)', 2); return; }
  const P = W.player, R = P.radar, now = W.t, mx = maxStt(P);
  if (mx === 1) {   // 단일 STT 기체: 기존 동작 (STT 중 R 한 번 = STT 해제)
    if (R.mode === 'STT') { setStt(R, []); msg(W, 'STT 해제 - TWS', 1.5); R.lastR = now; return; }
  } else if (R.tgt != null && isStt(P, R.tgt) && R.sttSet.length) {   // 다중 STT: 선택 표적이 STT 중이면 한 번 눌러 그 락만 해제
    setStt(R, R.sttSet.filter((id) => id !== R.tgt)); msg(W, 'STT 해제 (' + R.sttSet.length + '/' + mx + ')', 1.5); R.lastR = now; return;
  }
  const tr = R.tgt && R.tracks[R.tgt];
  if (!tr || !tr.e.alive || tr.age > 6) { msg(W, '선택된 표적 없음', 1.5); return; }
  const hasInFlightManualSarh = tr.tws && (W.missiles || []).some((m) => m.alive && !m.lost && m.owner === P && m.orig === tr.e && m.w && m.w.manualTerminalStt && !m.illum);
  if (isIepwsRearBlocked(P.pos, tr.e)) { msg(W, 'LOCK 불가: ADFX-02 후방 IEPWS(ECM+DIRCM) 재밍 방어막 작동 중! (정면 헤드온 각도에서만 락온 가능)', 2.5); return; }
  if (isIepwsActiveOn(tr.e) && !tr.tws) {
    tr.iepwsLockProg = (tr.iepwsLockProg || 0) + 1;
    if (tr.iepwsLockProg < 2) {
      msg(W, 'IEPWS 정면 재밍 간섭 중 — 락온에 시간이 더 걸립니다 (R키를 한 번 더 눌러 정면 락온 확정)', 2.0);
      return;
    }
  }
  if (isStealthBlocked(P, tr.e)) { stealthLockMsg(W, tr.e); return; }
  const eff = getEffectiveRadarRanges(P, tr.e);
  if (R.sensor !== 'IRST' && V.dist(P.pos, tr.e.pos) > eff.lockR) {
    msg(W, `LOCK 불가: 레이더 락온 거리 초과 (최대 ${Math.round(eff.lockR / 1000)}km)`, 2.0);
    return;
  }
  if (R.sensor !== 'IRST' && eff.rProf && eff.rProf.noTws) {
    if (tr.age < 2) {
      tr.tws = true;
      setStt(R, [tr.e.id]);
      msg(W, 'STT LOCK (TWS 미지원 3세대 레이더 — 단일 직접 락온)', 1.8);
    } else {
      msg(W, 'STT 불가: 트랙 갱신 대기', 2);
    }
    R.lastR = null;
    return;
  }
  if ((hasInFlightManualSarh || (R.lastR != null && now - R.lastR < 0.35)) && tr.tws) {
    R.lastR = null;
    if (mx > 1 && R.sttSet.length >= mx) { msg(W, 'STT 한도 (' + mx + '기 동시)', 2); return; }
    if (tr.age < 2) { setStt(R, mx > 1 ? R.sttSet.concat([tr.e.id]) : [tr.e.id]); msg(W, 'STT LOCK' + (mx > 1 ? ' (' + R.sttSet.length + '/' + mx + ')' : ''), 1.5); } else msg(W, 'STT 불가: 트랙 갱신 대기', 2);
    return;
  }
  if (!tr.tws) { tr.tws = true; if (R.mode !== 'STT') R.mode = 'TWS'; msg(W, 'TWS 추적 추가 (재탭: STT)', 1.5); }
  R.lastR = now;
}

function lockAllStt(W) {
  const P = W.player;
  if (!P || !P.alive || P.ac.noRadar || P.radar.sensor === 'OFF') return;
  const R = P.radar, mx = maxStt(P);
  const cands = liveTracks(P).filter((tr) => {
    if (tr.age >= 2.5 || isStealthBlocked(P, tr.e)) return false;
    if (R.sensor !== 'IRST') {
      const eff = getEffectiveRadarRanges(P, tr.e);
      if (V.dist(P.pos, tr.e.pos) > eff.lockR) return false;
    }
    return true;
  });
  if (!cands.length) { msg(W, '일괄 STT 실패: 락온 거리 내 유효한 트랙이 없습니다', 1.5); return; }
  const ids = cands.slice(0, mx).map((tr) => { tr.tws = true; return tr.e.id; });
  setStt(R, ids);
  if (!ids.includes(R.tgt)) R.tgt = ids[0];
  call(W, `MULTI-STT LOCK (${ids.length}/${mx})`, '#7dff8a');
  msg(W, `시야 내 표적 ${ids.length}기 일괄 STT 락온 완료!`, 2);
}

function dropTws(W) {
  if (W.player.ac.noRadar) { msg(W, '레이더 없음 - 육안 교전만 가능', 2); return; }
  const R = W.player.radar, tr = R.tgt != null && R.tracks[R.tgt];
  if (!tr || !tr.e.alive) { msg(W, '선택된 표적 없음', 1.5); return; }
  const wasStt = isStt(W.player, tr.e.id);
  if (!tr.tws && !wasStt) { msg(W, '선택 표적이 TWS 추적 중이 아님', 1.5); return; }
  if (wasStt) setStt(R, R.sttSet.filter((id) => id !== tr.e.id));
  tr.tws = false; R.lastR = null;
  R.mode = R.sttSet.length ? 'STT' : Object.values(R.tracks).some((t) => t.tws && t.e.alive) ? 'TWS' : 'RWS';
  msg(W, 'TWS 해제' + (wasStt ? ' (STT 포함)' : ''), 1.5);
}

function ensureSplitCm(a) {
  if (!a || !a.st) return;
  const st = a.st;
  if (st.flare == null || st.chaff == null) {
    const base = Math.max(0, st.cm || 0);
    if (st.flare == null) st.flare = base;
    if (st.chaff == null) st.chaff = base;
  }
  // 미션 스크립트 등에서 st.cm을 직접 보충한 경우 분리 탄창도 자동 동기화
  if (st.cm > Math.max(st.flare, st.chaff)) {
    st.flare = Math.max(st.flare, st.cm);
    st.chaff = Math.max(st.chaff, st.cm);
  }
  st.cm = Math.max(st.flare, st.chaff);
}

function cycleCmMode(W) {
  const P = W && W.player; if (!P || !P.alive) return;
  const modes = ['AUTO', 'FLARE', 'CHAFF', 'BOTH'];
  const cur = P.cmMode || 'AUTO';
  const next = modes[(modes.indexOf(cur) + 1) % modes.length];
  P.cmMode = next;
  const labels = {
    AUTO: 'AUTO (위협별 플레어/채프 자동 분배)',
    FLARE: 'FLARE ONLY (적외선 미사일 전용)',
    CHAFF: 'CHAFF ONLY (레이더·SAM 노칭 전용)',
    BOTH: 'BOTH (플레어+채프 동시 사출)',
  };
  msg(W, `기만체 모드: ${labels[next]}`, 2.2);
}

function toggleCmProg(W) {
  const P = W && W.player; if (!P || !P.alive) return;
  P.cmProg = (P.cmProg === 'BURST') ? 'STD' : 'BURST';
  if (P.cmProg === 'STD') { P.cmBurstLeft = 0; P.cmBurstT = 0; }
  msg(W, P.cmProg === 'BURST' ? '기만체 프로그램: BURST (F키 1회당 0.45초 간격 3연사)' : '기만체 프로그램: STD (단발 수동 사출)', 2.4);
}

function resolveAutoCmTypes(W, P) {
  const rwr = W.rwr || [];
  const hasRadarThreat = rwr.some((it) => (it.missile && !it.irMissile) || (!it.missile && it.mode === 'STT'))
    || (W.sams || []).some((s) => s.alive && s.radiating)
    || (W.altMissiles || []).some((m) => m.alive && !m.lost);
  const hasIrThreat = (W.missiles || []).some((m) => m.alive && m.tgt === P && !m.radiating && m.w && m.w.seek === 'IR' && V.dist(m.pos, P.pos) < 8500)
    || rwr.some((it) => it.irMissile);
  const closeEnemyNoStt = !hasRadarThreat && (W.escorts || []).some((e) => e.alive && V.dist(e.pos, P.pos) < 4200);
  if (hasRadarThreat && hasIrThreat) return ['flare', 'chaff'];
  if (hasIrThreat || closeEnemyNoStt) return ['flare'];
  if (hasRadarThreat) return ['chaff'];
  return ['flare', 'chaff'];
}

function triggerPlayerCM(W, P) {
  if (!P || !P.alive) return false;
  ensureSplitCm(P);
  if (P.cmProg === 'BURST') {
    const ok = dropCM(W, P, 3, null, true);
    if (ok) {
      P.cmBurstLeft = 2;
      P.cmBurstT = 0.45;
    }
    return ok;
  }
  return dropCM(W, P, 3);
}

function stepCmBurst(W, P, dt) {
  if (!P || !P.alive || !(P.cmBurstLeft > 0)) return;
  P.cmBurstT -= dt;
  if (P.cmBurstT <= 0) {
    const ok = dropCM(W, P, 2, null, true);
    if (ok) {
      P.cmBurstLeft--;
      P.cmBurstT = 0.45;
    } else {
      P.cmBurstLeft = 0;
    }
  }
}

function dropCM(W, a, pairs, forcedMode, bypassSlotLimit) { // pairs: 1회 사출당 발수. 플레이어는 플레어/채프 분리 운용
  const st = a.st;
  if (a.kind !== 'player') {
    if (st.cm <= 0) return false;
    const numCmSlots = CM_BUNDLE.slots;
    if (!a.cmReady || a.cmReady.length !== numCmSlots) a.cmReady = Array(numCmSlots).fill(0);
    const k = a.cmReady.findIndex((r) => W.t >= r);
    if (k < 0) return false;
    a.cmReady[k] = W.t + CM_BUNDLE.reload;
    st.cm--;
    for (let i = 0; i < (pairs || 3); i++) {
      for (const type of ['flare', 'chaff']) {
        const off = V.add(V.mul(a.r, rsym(10)), V.mul(a.u, rsym(8)));
        W.decoys.push({ type, pos: V.madd(V.madd(a.pos, a.f, -12 - i * 6), off, 0.3), vel: V.add(V.mul(a.vel, 0.9), off), t: 0, life: type === 'flare' ? 5 : 4, alive: true, heat: 3, ownerId: a.id });
      }
    }
    return true;
  }

  ensureSplitCm(a);
  const mode = forcedMode || a.cmMode || 'AUTO';
  let types = mode === 'FLARE' ? ['flare'] : mode === 'CHAFF' ? ['chaff'] : mode === 'BOTH' ? ['flare', 'chaff'] : resolveAutoCmTypes(W, a);
  // 선택한 탄창이 비었을 때 AUTO/BOTH는 잔여 탄창으로 안전 폴백, 수동 전용 모드는 경고 표시
  types = types.filter((tp) => (tp === 'flare' ? st.flare > 0 : st.chaff > 0));
  if (types.length === 0) {
    if (mode === 'AUTO') {
      if (st.flare > 0) types = ['flare'];
      else if (st.chaff > 0) types = ['chaff'];
    }
    if (types.length === 0) {
      msg(W, mode === 'FLARE' ? 'FLARE EMPTY (,키로 모드 전환)' : mode === 'CHAFF' ? 'CHAFF EMPTY (,키로 모드 전환)' : 'CM EMPTY', 1.5);
      return false;
    }
  }

  const numCmSlots = (a.ac && a.ac.cmSlots) || CM_BUNDLE.playerSlots;
  if (!a.cmReady || a.cmReady.length !== numCmSlots) a.cmReady = Array(numCmSlots).fill(0);
  if (!bypassSlotLimit) {
    const k = a.cmReady.findIndex((r) => W.t >= r);
    if (k < 0) { msg(W, 'CM 재장전 중 (' + (Math.min(...a.cmReady) - W.t).toFixed(1) + 's)', 1.2); return false; }
    const cmReloadSec = (a.ac && a.ac.cmReload) ? a.ac.cmReload : CM_BUNDLE.reload;
    a.cmReady[k] = W.t + cmReloadSec;
  } else {
    const k = a.cmReady.findIndex((r) => W.t >= r);
    if (k >= 0) {
      const cmReloadSec = (a.ac && a.ac.cmReload) ? a.ac.cmReload : CM_BUNDLE.reload;
      a.cmReady[k] = W.t + cmReloadSec * 0.75;
    }
  }

  for (const tp of types) {
    if (tp === 'flare') st.flare = Math.max(0, st.flare - 1);
    else st.chaff = Math.max(0, st.chaff - 1);
  }
  st.cm = Math.max(st.flare, st.chaff);
  if (typeof recordBlackboxCm === 'function') recordBlackboxCm(W, a);

  const count = pairs || 3;
  for (let i = 0; i < count; i++) {
    for (const type of types) {
      const off = V.add(V.mul(a.r, rsym(10)), V.mul(a.u, rsym(8)));
      W.decoys.push({ type, pos: V.madd(V.madd(a.pos, a.f, -12 - i * 6), off, 0.3), vel: V.add(V.mul(a.vel, 0.9), off), t: 0, life: type === 'flare' ? 5 : 4, alive: true, heat: 3, ownerId: a.id });
    }
  }
  return true;
}

function calcAamDlz(W, P) {
  if (!P || !P.alive || (P.wsel !== 1 && P.wsel !== 2 && P.wsel !== 3)) return null;
  let wpnKey = null;
  if (P.wsel === 1) {
    if (!(P.st && P.st.aim9 > 0)) return null;
    wpnKey = resolveIrWpnKey(P);
  } else if (P.wsel === 2) {
    if (!(P.st && P.st.aim120 > 0)) return null;
    wpnKey = P.slot2 || 'aim120';
  } else if (P.wsel === 3) {
    if (!(P.st && P.st.aim7 > 0)) return null;
    wpnKey = P.slot3 || 'aim7';
  }
  const w = WPN[wpnKey];
  if (!w) return null;

  // 표적 선정: IR 락 표적 또는 레이더/링크 선택 표적
  const R = P.radar;
  let tgt = null, trPos = null, trVel = null, noRange = false;
  if (w.seek === 'IR' && P.irTgt && P.irTgt.alive) {
    tgt = P.irTgt; trPos = tgt.pos; trVel = tgt.vel;
  } else if (R && R.tgt != null && R.tracks[R.tgt] && R.tracks[R.tgt].e.alive) {
    const tr = R.tracks[R.tgt];
    tgt = tr.e;
    trPos = V.madd(tr.pos, tr.vel, tr.age);
    trVel = tr.vel;
    noRange = (R.sensor === 'IRST' || tr.noRange) && !P.ac.eotsRange;
  } else if (R && R.tgt != null && W.link && W.link[R.tgt] && W.link[R.tgt].e.alive) {
    const l = W.link[R.tgt];
    tgt = l.e;
    trPos = V.madd(l.pos, l.vel, W.t - l.t);
    trVel = l.vel;
  }
  if (!tgt || !trPos) return null;

  const d = V.dist(trPos, P.pos);
  const rr = rangeRate(P.pos, P.vel, trPos, trVel || ZERO);
  const vc = -rr; // m/s (양수 = 접근 중)
  const vcKt = vc * 1.944;
  const alt = P.pos[1];

  let rMax, lockR = null;
  if (w.seek === 'IR' && w.irFrontRange && w.irRearRange) {
    // R-27ET 장거리 열추적 BVR: 70km급 로켓 비행 사거리(rMax) + 정면24/후면50km LOBL 락온 거리(lockR) 동시 산출
    const baseR = maxLaunchRange(wpnKey, alt, P);
    const vcMul = clamp(1 + vc / 950, 0.56, 1.32);
    rMax = baseR * vcMul;
    lockR = typeof irRange === 'function' ? irRange(P, tgt, wpnKey) : w.irFrontRange;
  } else if (w.seek === 'IR') {
    const irBase = typeof irRange === 'function' ? irRange(P, tgt, wpnKey) : 11000;
    rMax = irBase * clamp(1 + vc / 1100, 0.62, 1.35);
  } else {
    const baseR = maxLaunchRange(wpnKey, alt, P);
    // 헤드온 접근 시 사거리 증가, 테일 추격 시 사거리 축소
    const vcMul = clamp(1 + vc / 950, 0.52, 1.32);
    rMax = baseR * vcMul;
  }
  const altDiffMul = clamp(1 + (alt - trPos[1]) / 26000, 0.78, 1.24);
  const nezFrac = w.nezFrac != null ? w.nezFrac : ((w.seek === 'IR' && !w.irFrontRange) ? 0.52 : (w.seek === 'ARH' ? 0.45 : 0.42));
  const rTr = clamp(rMax * nezFrac * altDiffMul, 1800, rMax * 0.85);
  const rMin = (w.seek === 'IR' && !w.irFrontRange) ? 550 : 1800;

  return {
    wpnName: w.name || wpnKey.toUpperCase(),
    seek: w.seek,
    d, rMax, rTr, rMin, vcKt, lockR,
    irLocked: !!(w.seek === 'IR' && P.irTgt === tgt),
    noLoal: !!w.noLoal,
    inMax: d <= rMax && d >= rMin,
    inNez: d <= rTr && d >= rMin,
    tooClose: d < rMin,
    noRange,
    targetName: tgt.callsign || tgt.code || 'TGT',
  };
}

function getPlayerActiveAamTimers(W, P) {
  if (!P || !P.alive) return [];
  const list = [];
  for (const m of (W.missiles || [])) {
    if (!m.alive || m.lost || m.owner !== P || !m.orig || !m.orig.alive || !m.w) continue;
    const d = V.dist(m.pos, m.orig.pos);
    const closing = Math.max(130, -rangeRate(m.pos, m.vel, m.orig.pos, m.orig.vel || ZERO));
    const tti = clamp(d / closing, 0.5, 99);
    const seek = m.w.seek;
    const isArh = seek === 'ARH';
    const pitDist = m.w.pit || 7000;
    const isPit = !!(isArh && (m.pit || d <= pitDist));
    const actSec = (isArh && !isPit) ? clamp((d - pitDist) / closing, 0.5, 99) : 0;
    const manualSarh = !!(m.w.manualTerminalStt && !m.illum);
    const sttNow = manualSarh && tti <= 6.5;
    list.push({
      name: (m.w.name || m.type || 'MSL').replace('AIM-120', '120').replace('AIM-7', '7').replace('AIM-9', '9'),
      seek, d, tti, isArh, isPit, actSec, manualSarh, sttNow,
      reacq: !!m.reacq,
      ramState: m.ramState || null,
    });
  }
  list.sort((a, b) => a.tti - b.tti);
  return list.slice(0, 2);
}

function resolveIrWpnKey(u) {
  if (!u) return 'aim9';
  if (u.slot1 && WPN[u.slot1]) return u.slot1;
  const an = u.ac && u.ac.ammoNames && u.ac.ammoNames.aim9;
  if (an === 'AIM-9B') return 'aim9b';
  if (an === 'R-3S') return 'r3s';
  if (an === 'R-60M') return 'r60m';
  if (an === 'R-73') return 'r73';
  if (an === 'R-74' || an === 'R-74M') return 'r74';
  if (an === 'Magic 2') return 'magic2';
  if (an === 'PL-5E II') return 'pl5e';
  if (an === 'PL-10') return 'pl10';
  if (an === 'AIM-9M') return 'aim9m';
  if (an === 'IRIS-T') return 'iris_t';
  if (an === 'MICA IR') return 'mica_ir';
  return 'aim9';
}

function activeIrWpnKey(u) {
  if (!u) return null;
  if (u.wsel === 1) return resolveIrWpnKey(u);
  if (u.wsel === 2 && u.slot2 && WPN[u.slot2] && WPN[u.slot2].seek === 'IR') return u.slot2;
  return null;
}

function irRange(sh, e, wpnKey) {
  const rel = V.sub(e.pos, sh.pos), d = V.len(rel) || 1;
  const aspect = clamp(0.5 * (1 - V.dot(e.f, V.mul(rel, -1 / d))), 0, 1); // 0=헤드온, 1=테일(열원 직접 노출)
  const k = wpnKey || activeIrWpnKey(sh) || resolveIrWpnKey(sh);
  const w = WPN[k] || WPN.aim9;
  let envIrMul = 1.0;
  const W_ref = (typeof window !== 'undefined' && window.W) || null;
  if (W_ref && W_ref.env && typeof WEATHER_TYPES !== 'undefined') {
    const wt = WEATHER_TYPES[W_ref.env.weather] || WEATHER_TYPES.CLEAR;
    const cDens = typeof calcEntityCloudDensity === 'function' ? Math.max(calcEntityCloudDensity(W_ref, sh.pos), calcEntityCloudDensity(W_ref, e.pos)) : 0;
    envIrMul = (wt.irMul || 1.0) * (1 - 0.26 * cDens);
  }
  // 1~2세대 후방 전용 구형 IR(AIM-9B / R-3S): 적기 후방(배기구 노출, aspect >= 0.62)에서만 락온 가능!
  if (w && w.rearAspectOnly && aspect < 0.62) return 0;
  // R-27ET 등 장거리 열추적 시커: 명시된 정면(24km) ~ 후면(50km) 비대칭 락온 거리 보간
  if (w && w.irFrontRange && w.irRearRange) {
    const baseAspectR = w.irFrontRange + (w.irRearRange - w.irFrontRange) * aspect;
    const heatMul = clamp(e.heat || 1.0, 0.55, 1.35);
    return baseAspectR * envIrMul * heatMul;
  }
  const rear = 0.667 + 0.333 * aspect;
  const rangeMul = (w && w.lockRangeMul) || 1.0; // R-73은 0.78배(락온 거리 감소)
  return 12000 * rangeMul * envIrMul * (e.heat || 1.0) * rear;
}

function isPreFlared(W, sh, e, lookDir, wSpec) {
  if (!W || !W.decoys || !W.decoys.length) return false;
  const rel = V.sub(e.pos, sh.pos);
  const irccm = (wSpec && wSpec.irccm) || {};
  const pfCone = ((irccm.preFlareConeDeg || 2.4) * (sh && sh.kind === 'player' ? 1.0 : 1.35)) * D2R;
  const tgtHeat = e.heat || 1.0;

  for (const d of W.decoys) {
    if (!d.alive || d.type !== 'flare') continue;
    if (V.dist(d.pos, e.pos) > 1100) continue;
    const curFlareHeat = d.heat * (1 - d.t / d.life);
    if (curFlareHeat < tgtHeat * 0.85) continue;
    const dm = V.sub(d.pos, sh.pos);
    if (V.angle(dm, rel) <= pfCone || V.angle(dm, lookDir || sh.f) <= pfCone) {
      return true;
    }
  }
  return false;
}

function isIepwsActiveOn(u) {
  return !!(u && u.alive && ((u.isAdfx02 && u.adfxPhase === 3) || (u.hasIepws && u.iepwsT > 0)));
}

function isIepwsRearBlocked(shooterPos, target) {
  if (!isIepwsActiveOn(target)) return false;
  // 특전 기체(플레이어 ADFX-02 등 hasIepws 가동 시)는 예외적으로 전방위(360°) 모든 락온 자체와 미사일/SAM 유도를 즉시 끊는다 (HOJ 전환 없음!)
  if (target.hasIepws && target.iepwsT > 0) return true;
  const toShooter = V.sub(shooterPos, target.pos);
  const d = V.len(toShooter);
  if (d < 1e-3) return false;
  const frontCone = ((typeof IEPWS_SPEC !== 'undefined' && IEPWS_SPEC.frontConeDeg) || 32) * D2R;
  // 보스 ADFX-02 Phase 3는 기수 정면 ±frontCone 바깥(측면·후방)에서 오는 모든 락온 및 미사일 유도를 완벽 차단!
  return V.angle(toShooter, target.f) > frontCone;
}

function isIepwsRearGunArc(atkPos, atkVel, target) {
  if (!isIepwsActiveOn(target)) return false;
  let toShooter = null;
  if (atkPos && V.dist(atkPos, target.pos) > 30) {
    toShooter = V.sub(atkPos, target.pos);
  } else if (atkVel && V.len(atkVel) > 1e-3) {
    toShooter = V.mul(V.norm(atkVel), -1);
  } else if (atkPos) {
    toShooter = V.sub(atkPos, target.pos);
  }
  if (!toShooter || V.len(toShooter) < 1e-3) return false;
  const frontCone = ((typeof IEPWS_SPEC !== 'undefined' && IEPWS_SPEC.frontConeDeg) || 32) * D2R;
  return V.angle(toShooter, target.f) > frontCone;
}

function irLockOK(sh, e, dir, coneDeg, W_opt, wpnKeyOpt) {
  if (isIepwsRearBlocked(sh.pos, e)) return false;
  const W_ref = W_opt || (typeof window !== 'undefined' && window.W) || null;
  const wKey = wpnKeyOpt || activeIrWpnKey(sh) || resolveIrWpnKey(sh);
  const wSpec = WPN[wKey] || WPN.aim9;
  const rel = V.sub(e.pos, sh.pos), d = V.len(rel);
  const cd = coneDeg == null ? IR_CONE_DEG : coneDeg;
  if (V.angle(rel, dir || sh.f) >= cd * D2R || d >= irRange(sh, e, wKey) || !hasLOS(sh.pos, e.pos)) return false;
  if (W_ref && isPreFlared(W_ref, sh, e, dir || sh.f, wSpec)) return false;
  return true;
}

function wpnDisplayName(owner, type) {
  const an = owner && owner.ac && owner.ac.ammoNames, ov = an && (an[type] || (type === 'aim120d' && an.aim120 ? an.aim120 + ' 개량형' : null));
  return ov || (WPN[type] ? WPN[type].name : type);
}

function isIirAim9(m) {
  if (!m || !m.w || m.w.noIir) return false;
  if (!m.owner || m.owner.kind !== 'player') return false;
  return !!(m.w.irccm && m.w.irccm.type === 'IIR');
}

function iirFullLockT(pOrWpn) {
  const w = (pOrWpn && pOrWpn.w) ? pOrWpn.w : (pOrWpn && WPN[resolveIrWpnKey(pOrWpn)]) ? WPN[resolveIrWpnKey(pOrWpn)] : WPN.aim9;
  return (w && w.irccm && w.irccm.fullLockT) || (w && w.iirFullT) || 3.5;
}

function launch(W, owner, type, tgt) {
  if (owner && owner.side === 1 && isTestCeasefire(W)) {
    return { id: ++_id, type, w: WPN[type], owner, tgt, orig: tgt, pos: owner.pos.slice(), vel: owner.vel.slice(), t: 0, alive: false, pit: false, lost: true, trail: [] };
  }
  const w = WPN[type], side = (owner.side9 = -(owner.side9 || 1));
  const aamCat = (w && w.seek === 'IR' && type !== 'r27et') ? 'ir' : (type === 'aim7' || type === 'aim7p' || type === 'r37' || type === 'meteor' || type === 'r27er' || type === 'aim174' || type === 'r3r' || type === 'r530' || type === 'super530d') ? 'bvr' : 'arh';
  let rel = null;
  if (owner.kind === 'player') {
    rel = consumePylonStore(owner, aamCat, type, side);
  }
  const mnt = (typeof resolveWeaponLaunchMount === 'function')
    ? resolveWeaponLaunchMount(owner, aamCat, type, rel, side)
    : { pos: V.madd(V.madd(owner.pos, owner.r, side * 2.5), owner.u, -0.6), ejectVel: [0, 0, 0], mountType: 'underwing', stationId: null };
  const pos = mnt.pos;
  // 초음속 비행 중 무장 발사 운동에너지 보너스 (요격기 MiG-31BM/K는 2.4배 적용)
  const ke = (owner && owner.ac && typeof calcSupersonicLaunchBonus === 'function')
    ? calcSupersonicLaunchBonus(owner.ac, V.len(owner.vel || ZERO), owner.pos[1])
    : { active: false, bonusVel: 0, rangeMul: 1.0, dragCutT: 0 };
  const initVel = V.add(V.madd(owner.vel, owner.f, 15 + (ke.bonusVel || 0)), mnt.ejectVel || [0, 0, 0]);
  const initDir = V.norm(initVel);
  let initUp = (owner && owner.u) ? V.sub(owner.u, V.mul(initDir, V.dot(owner.u, initDir))) : [0, 1, 0];
  if (V.len(initUp) < 1e-4) initUp = Math.abs(initDir[1]) < 0.9 ? V.sub([0, 1, 0], V.mul(initDir, initDir[1])) : V.sub([1, 0, 0], V.mul(initDir, initDir[0]));
  initUp = V.norm(initUp);
  const m = {
    id: ++_id, type, w, owner, tgt, orig: tgt, pos,
    vel: initVel,
    up: initUp,
    mountType: mnt.mountType, stationId: mnt.stationId || null,
    keBonus: ke.active ? ke : null,
    keDragCutT: ke.dragCutT || 0,
    t: 0, alive: true, pit: false, lost: false,
    pulsePhase: (w && w.dualPulse) ? 'P1' : null, pulseT: 0, coastT: 0, propBurnedKg: 0, burning: true, p2Ignited: false,
    ramState: (w && w.ductedRocket) ? 'BOOST' : null,
    ramFuelKg: (w && w.ductedRocket) ? w.ductedRocket.ramPropKg : 0,
    ramThrottle: (w && w.ductedRocket) ? 1.0 : 0,
    flameoutT: 0, relightCount: 0, stallCount: 0, aoaDeg: 0, bttRollErrDeg: 0,
    trail: [], tick: 0.1, blockT: 0, zeroT: 0, lostT: 0, blind: 0, radiating: false, la: 0, lockT: 0,
    est: { pos: tgt.pos.slice(), vel: tgt.vel.slice() },
  };
  // 커스텀 파일런 무장 소모 및 중량급 외부 미사일(R-37M 등) 발사 시 비대칭 롤 모멘트 충격 반영
  if (owner.kind === 'player') {
    if (w && (w.lb >= 450 || (rel && rel.zone === 'external' && w.lb >= 300)) && typeof applyStoreReleaseRollImpulse === 'function') {
      const impSide = rel ? (rel.arm < 0 ? -1 : rel.arm > 0 ? 1 : side) : side;
      const impArm = rel ? Math.abs(rel.arm) : 0.5;
      applyStoreReleaseRollImpulse(owner, w.lb, impSide, impArm);
    }
  }
  triggerStealthBayOpen(owner);
  W.missiles.push(m); W.stats.launched++;
  if (owner.kind === 'player' && typeof window !== 'undefined' && window.SFX) {
    window.SFX.playMissileLaunch(!!(w && w.lb >= 450));
  }
  if (owner.kind === 'player' && W.stats && W.stats.shotsFired) W.stats.shotsFired.aam++;
  if (W && W.isMultiplayer && owner.kind === 'player' && W.mpDfmState && W.mpDfmState.active && W.mpDfmState.redLock) {
    // 레드 락 상태에서 미사일 발사 시 레드 락 해제 -> 어설트 서클 초기 락부터 다시 축적
    W.mpDfmState.holdT = 0;
    W.mpDfmState.circleProg = 0;
    W.mpDfmState.redLock = false;
  }
  if (W && W.isMultiplayer && owner.kind === 'player' && !m._fromRemote && typeof window !== 'undefined' && window.MP_NET && window.MP_NET.isActive()) {
    window.MP_NET.sendWeaponFire({
      kind: 'missile',
      wpnKey: type,
      origin: m.pos.slice(),
      vel: m.vel.slice(),
      dir: owner.f.slice(),
      targetPeerId: (tgt && tgt.peerId) || null,
    });
  }
  return m;
}

function fire(W) {
  const P = W.player; if (!P.alive) return;
  const R = P.radar, w = P.wsel;
  if (P.isAc130) {
    if (w === 1) { msg(W, '현재 1번 [직접 조종 모드]입니다 — 사격하려면 2번(105mm), 3번(40mm), 5번(20mm) 포수 모드로 전환하세요', 1.8); return; }
    if (w === 2) { fireAc130Cannon105(W, P); return; }
    if (w === 3) {
      if (P.c40ReloadT > 0) { msg(W, `40mm L/60 보포스 클립 장전 중 (${P.c40ReloadT.toFixed(1)}s 남음)`, 1.2); return; }
      if ((P.st.c40 || 0) <= 0) { msg(W, '40mm L/60 보포스 탄약 소진', 1.5); return; }
      fireAc130Bofors40Single(W, P);
      return;
    }
    if (w === 5) return; // 5번 20mm는 연속 입력(stepAc130WeaponsAndAutoDefense)으로 처리
    return;
  }
  if (w === 4) return; // 기총은 연속 입력
  // 스텔스기 무장 발사 0.1초 딜레이: 아직 무장창이 닫혀 있고 딜레이 전이면 0.1초 대기 후 자동 발사
  if (isStealthAc(P) && !(P.bayOpenT > 0) && !P._bayReadyFire) {
    if (!(P.bayFireDelay > 0)) {
      P.bayFireDelay = (typeof STEALTH_BAY !== 'undefined' ? STEALTH_BAY.openDelay : 0.1);
    }
    return;
  }
  if (w === 5 || w === 6 || w === 7 || w === 0) {
    const entries = getSlotWeaponEntries(P, w);
    let actId = getActiveSlotWeapon(P, w);
    if (entries.length > 1) {
      const curEnt = entries.find((it) => it.id === actId);
      if (curEnt && curEnt.ammo <= 0 && !curEnt.regen && !curEnt.infinite) {
        const alt = entries.find((it) => it.id !== actId && (it.ammo > 0 || it.regen || it.infinite));
        if (alt) {
          actId = setActiveSlotWeapon(P, w, alt.id);
          msg(W, `${w}번 무장 자동 전환: ${alt.name} (${curEnt.name} 소진)`, 2.2);
        }
      }
    }
    if (w === 5) {
      triggerStealthBayOpen(P);
      if (actId === 'TORPEDO') return dropTorpedo(W);
      if (actId === 'SDB' || (actId && actId.startsWith('SDB:'))) { syncPlayerVariantFlags(P, 5, actId); return fireSdb(W); }
      if (actId === 'ROCKET') return fireRocketSingle(W, P);
      if (actId && actId.startsWith('BOMB:')) syncPlayerVariantFlags(P, 5, actId);
      return dropBomb(W);
    }
    if (w === 6) {
      triggerStealthBayOpen(P);
      if (actId === 'MPBM') return fireMpbm(W);
      if (actId === 'ADMM') return fireAdmm(W);
      if (actId === 'VIKHR') return fireVikhr(W);
      if (actId === 'ASROC') return callVlAsroc(W);
      if (actId === 'KH31P' || (actId && actId.startsWith('KH31P:'))) { syncPlayerVariantFlags(P, 6, actId); return fireKh31p(W); }
      if (actId === 'KH29') return fireKh29(W);
      if (actId && actId.startsWith('AGM:')) syncPlayerVariantFlags(P, 6, actId);
      return fireAgm(W);
    }
    if (w === 7) {
      triggerStealthBayOpen(P);
      if (actId === 'UAV45') return deployUav45(W);
      if (actId === 'KH69' || (actId && actId.startsWith('KH69:'))) { syncPlayerVariantFlags(P, 7, actId); return fireKh69(W); }
      return fireKh59(W);
    }
    if (w === 0) {
      if (actId === 'TLS') { triggerStealthBayOpen(P); return startPlayerAdfxTls(W); }
      if (actId === 'RAILGUN') { triggerStealthBayOpen(P); return startPlayerRailgun(W); }
      if (P.hasKh31p) { triggerStealthBayOpen(P); return fireKh31p(W); }
      return;
    }
  }
  if (w === 8) { triggerStealthBayOpen(P); return fireKh47(W); }
  if (w === 9) { triggerStealthBayOpen(P); return fireAshm(W); }
  if (w === 1 || w === 2 || w === 3) {
    const aamEntries = getSlotWeaponEntries(P, w);
    if (aamEntries.length > 1) {
      let actAam = getActiveSlotWeapon(P, w);
      const curAamEnt = aamEntries.find((it) => it.id === actAam);
      if (curAamEnt && curAamEnt.ammo <= 0) {
        const altAam = aamEntries.find((it) => it.id !== actAam && it.ammo > 0);
        if (altAam) {
          actAam = setActiveSlotWeapon(P, w, altAam.id);
          msg(W, `${w}번 무장 자동 전환: ${altAam.name} (${curAamEnt.name} 소진)`, 2.0);
        }
      }
    }
  }
  const vaCatAam = w === 1 ? 'ir' : w === 2 ? 'arh' : 'bvr';
  const decAamVariant = (wpnKey) => {
    if (P.variantAmmo && P.variantAmmo[vaCatAam] && P.variantAmmo[vaCatAam][wpnKey] != null) {
      P.variantAmmo[vaCatAam][wpnKey] = Math.max(0, P.variantAmmo[vaCatAam][wpnKey] - 1);
    }
  };
  const sk = w === 1 ? 'aim9' : w === 2 ? 'aim120' : 'aim7', type = w === 3 && P.slot3 ? P.slot3 : w === 2 && P.slot2 ? P.slot2 : w === 1 ? resolveIrWpnKey(P) : sk;
  if (P.st[sk] <= 0 || (P.variantAmmo && P.variantAmmo[vaCatAam] && P.variantAmmo[vaCatAam][type] != null && P.variantAmmo[vaCatAam][type] <= 0)) { msg(W, wpnDisplayName(P, type) + ' 소진', 1.5); return; }
  const isIrWeapon = (w === 1) || (WPN[type] && WPN[type].seek === 'IR');
  if (isIrWeapon) { // IR 시커 무장 (1번 AIM-9X/R-73/R-74/MICA IR 또는 2번 R-27ET 장거리 열추적)
    const wSpec = WPN[type] || WPN.aim9;
    if (!P.irTgt) {
      if (wSpec.noLoal) {
        // R-27ET: 데이터링크 부재로 LOAL 불가 — 반드시 발사 전 LOBL 락온 필수!
        msg(W, `${wpnDisplayName(P, type)}: LOBL 전용 — 발사 전 IR 락온 필수 (데이터링크·LOAL 미지원)`, 2.2);
        return;
      }
      // IR 락 없음: STT(또는 IRST STT) 락이나 DL 표적이 있으면 LOAL(락온 후 발사)
      const lt = loalTarget(P, W);
      if (lt && lt.ok) {
        triggerStealthBayOpen(P);
        P.st[sk]--; decAamVariant(type); const ml = launch(W, P, type, lt.e); ml.loal = true; ml.seekOn = false; ml.lockT = 0; P.irLockT = 0; P.irLockPrev = null;
        if (lt.link) ml.linkLoal = true;
        call(W, lt.link ? 'FOX TWO (LOAL/LINK)' : 'FOX TWO (LOAL)', '#fff'); return;
      }
      const maxLoalR = (lt && lt.maxRange) || LOAL.range;
      msg(W, lt ? (lt.d > maxLoalR ? 'LOAL: 사거리 초과 (' + maxLoalR / 1000 + 'km)' : 'LOAL: 지형에 가려 데이터링크 불가') : 'IR NO LOCK', 1.5); return;
    }
    triggerStealthBayOpen(P);
    const fullT = iirFullLockT(P);
    P.st[sk]--; decAamVariant(type); const m9 = launch(W, P, type, P.irTgt);
    m9.lockT = wSpec.noIir ? 0 : clamp(P.irLockT, 0, fullT); P.irLockT = 0; P.irLockPrev = null;
    call(W, type === 'r27et' ? 'FOX TWO (R-27ET)' : 'FOX TWO', '#fff'); return;
  }

  // 레이더 유도 미사일 (ARH: AIM-120 / R-77M / R-37M, SARH: AIM-7M / AIM-7P)
  const arh = WPN[type].seek === 'ARH', tws = arh || !!WPN[type].twsLaunch;
  let tr = R.tgt ? R.tracks[R.tgt] : null;
  let e = (tr && tr.e && tr.e.alive) ? tr.e : null;
  if (!e && R.tgt && W.link && W.link[R.tgt] && W.link[R.tgt].e.alive) {
    e = W.link[R.tgt].e;
  }
  if (!e) {
    // 능동 HOJ(Home-on-Jam): 레이더 재밍으로 트랙이 끊겼어도, 전방(±55°)에 재밍을 방사 중인 적 전자전기/재머가 있고 미사일이 HOJ를 지원하면 즉시 수동 역추적 발사 가능!
    if (typeof missileSupportsHoj === 'function' && missileSupportsHoj(WPN[type])) {
      let bestJam = null, bestJamAng = 55 * D2R;
      for (const je of (W.escorts || [])) {
        if (!je || !je.alive || je.isFriendly || !(je.ewActive || je.jamTgt === P || (je.jamT || 0) > 0)) continue;
        const jRel = V.sub(je.pos, P.pos);
        const jD = V.len(jRel);
        if (jD > maxLaunchRange(type, P.pos[1], P) * 1.15) continue;
        const jAng = V.angle(jRel, P.f);
        if (jAng < bestJamAng) { bestJamAng = jAng; bestJam = je; }
      }
      if (bestJam) {
        triggerStealthBayOpen(P);
        P.st[sk]--; decAamVariant(type);
        const hm = launch(W, P, type, bestJam);
        hm.hojMode = true;
        hm.wasHojMode = true;
        hm.hojTgt = bestJam;
        hm.radiating = false; // 수동 HOJ 역추적: 적 RWR에 발사/락온 경고가 뜨지 않음! (확률 감지·MAWS로만 탐지)
        hm.passiveHoj = true;
        call(W, arh ? 'FOX THREE (HOJ PASSIVE)' : 'FOX ONE (HOJ PASSIVE)', '#ff9a55');
        msg(W, `⚡ HOJ 수동 역추적 발사! [${bestJam.callsign || bestJam.code || 'JAMMER'}] 재밍원 추적 중 (적 RWR 무경고)`, 2.6);
        return;
      }
    }
    const ts = liveTracks(P).filter((t) => t.age < 2.5);
    if (ts.length) { R.tgt = ts[0].e.id; tr = ts[0]; e = tr.e; }
    else {
      const lo = linkOnly(W).filter((l) => W.t - l.t <= LINK.holdT);
      if (lo.length) { R.tgt = lo[0].e.id; e = lo[0].e; tr = R.tracks[R.tgt] || null; }
      else { msg(W, 'NO TARGET', 1.5); return; }
    }
  }
  const d = V.dist(e.pos, P.pos);
  const isIrst = R.sensor === 'IRST';
  const isRadarOff = R.sensor === 'OFF';
  const hasOwnRadarTrack = !isRadarOff && !isIrst && tr && tr.tws && tr.age <= 2.5;
  const hasIrstTrack = isIrst && tr && (tr.tws || isStt(P, e.id)) && tr.age <= 2.5;
  const dlAvailable = arh && linkFresh(W, e); // 능동 레이더 미사일(ARH)은 아군 DL 정보로도 레이더 없이 발사/유도 가능!

  if (isIepwsRearBlocked(P.pos, e)) {
    call(W, 'REAR LOCK BLOCKED BY IEPWS!', '#55d8ff');
    msg(W, '사격 불가: 적 ADFX-02의 후방·측면 IEPWS 방어막이 락온을 차단 중입니다! 정면(헤드온) 각도에서 사격하십시오!', 2.8);
    return;
  }
  if (!isIrst && !dlAvailable && isStealthBlocked(P, e, isStt(P, e.id))) { stealthLockMsg(W, e); return; }

  const isPassiveHojJammer = !!(e && (e.ewActive || (e.jamT || 0) > 0) && typeof missileSupportsHoj === 'function' && missileSupportsHoj(WPN[type]));
  if (tws) {
    if (!arh && (isIrst || isRadarOff) && !isPassiveHojJammer) {
      msg(W, wpnDisplayName(P, type) + ': 반능동 미사일은 레이더 조명이 필수입니다 (레이더 ON 필요)', 2); return;
    }
    if (!hasOwnRadarTrack && !hasIrstTrack && !dlAvailable && !isPassiveHojJammer) {
      if (isRadarOff) {
        const canDl = (typeof playerCanUseDatalink === 'function') ? playerCanUseDatalink(P.ac) : true;
        msg(W, canDl ? '레이더 OFF: 호환 아군 데이터링크(DL) 표적이 있을 때만 발사 가능합니다' : '레이더 OFF: 현재 기체는 데이터링크(DL) 미탑재 기체입니다 (레이더 ON 필요)', 2.4);
        return;
      }
      msg(W, (isIrst ? 'IRST 추적 필요 (R 한 번)' : wpnDisplayName(P, type) + ': TWS 추적(R키) 또는 아군 DL 표적 필요'), 2);
      return;
    }
    // IRST 모드에서는 거리를 알 수 없으므로 사거리 제한 검사를 생략(너무 멀면 미사일 에너지가 다해 빗나감)
    if (!isIrst && d > maxLaunchRange(type, P.pos[1], P)) {
      msg(W, 'OUT OF RANGE (고도에 따라 사거리 증가)', 2); return;
    }
  } else {
    // AIM-7M (순수 SARH): 반드시 레이더 ON + STT 락 필요
    if (isIrst || isRadarOff || !isStt(P, e.id)) {
      msg(W, 'AIM-7M: 레이더 ON 및 STT 락 필수 (R키)', 2); return;
    }
    if (d > maxLaunchRange('aim7', P.pos[1], P)) { msg(W, 'OUT OF RANGE (고도에 따라 사거리 증가)', 2); return; }
  }

  // TWS 다표적 동시 교전 살보 (2~4표적, 0.22초 간격 자동 연속 발사)
  if (arh && P.twsSalvo && R.mode === 'TWS' && P.ac && getTwsSalvoMax(P.ac) >= 2 && !isIrst && !isRadarOff) {
    const salvoTargets = getTwsSalvoTargets(W, P, type);
    if (salvoTargets.length >= 2) {
      triggerStealthBayOpen(P);
      const firstTgt = salvoTargets[0];
      P.st[sk]--; decAamVariant(type);
      launch(W, P, type, firstTgt);
      P.twsSalvoQueue = P.twsSalvoQueue || [];
      const maxMore = Math.min(salvoTargets.length - 1, P.st[sk]);
      for (let i = 0; i < maxMore; i++) {
        P.twsSalvoQueue.push({ sk, type, tgt: salvoTargets[i + 1], delay: (i + 1) * 0.22 });
      }
      call(W, `FOX THREE ×${1 + maxMore} (TWS SALVO)`, '#5cf');
      msg(W, `TWS 다표적 동시 교전 살보 개시! ${1 + maxMore}개 표적에 ${wpnDisplayName(P, type)} 순차 발사`, 2.6);
      return;
    }
  }

  triggerStealthBayOpen(P);
  P.st[sk]--; decAamVariant(type);
  const m = launch(W, P, type, e);
  if (isPassiveHojJammer && !hasOwnRadarTrack && !dlAvailable) {
    m.hojMode = true;
    m.wasHojMode = true;
    m.hojTgt = e;
    m.radiating = false; // 수동 HOJ 역추적: 적 RWR 무경고
    m.passiveHoj = true;
    call(W, arh ? 'FOX THREE (HOJ PASSIVE)' : 'FOX ONE (HOJ PASSIVE)', '#ff9a55');
    return;
  }
  // 자체 레이더 정밀 트랙 없이 DL 또는 IRST로 쏜 미사일:
  // 양방향 DL 특화탄(AIM-120D/AIM-260/Meteor/PL-15/R-77M) 또는 아군 AWACS DL 강화(precise) 상태에서는 정밀 중간유도 적용!
  const lEntry = W.link && W.link[e.id];
  const dlPreciseMsl = (type === 'aim120d' || type === 'aim260' || type === 'meteor' || type === 'pl15' || type === 'r77m' || !!(lEntry && lEntry.precise));
  if (!hasOwnRadarTrack || isIrst) {
    m.impreciseDl = hasIrstTrack ? true : !dlPreciseMsl;
    m.dlMode = hasIrstTrack ? 'IRST' : (dlPreciseMsl ? 'DL-CEC' : 'DL');
  }
  // 국가 교리: 중국(bvrSpeedMul) 중장거리 미사일 추진/속도 보너스 적용
  const docFire = (typeof getNationDoctrine === 'function' && P.ac) ? getNationDoctrine(P.ac.key) : null;
  if (docFire && docFire.bvrSpeedMul > 1.0 && (arh || type === 'aim7' || type === 'r27er')) {
    m.spdMul = (m.spdMul || 1) * docFire.bvrSpeedMul;
  }
  call(W, arh ? (m.dlMode ? `FOX THREE (${m.dlMode})` : 'FOX THREE') : 'FOX ONE', m.dlMode === 'DL-CEC' ? '#54f0a0' : '#fff');
}

function calcPlayerGunAimAssist(W, P) {
  if (!W || !P || P.kind !== 'player' || !P.alive || P.wsel !== 4) return null;
  const s = gunLeadSolution(W, P);
  if (!s || !s.inRange) return null;
  const baseCfg = (typeof GUN_AIM_ASSIST !== 'undefined') ? GUN_AIM_ASSIST : { coneDeg: 4.2, maxDeflectDeg: 2.4, centerPull: 0.62 };
  const isClassic = !!(P.ac && P.ac.isClassicJet);
  const inDfm = !!(W.isMultiplayer && W.mpDfmState && W.mpDfmState.active);
  const inRedLock = !!(inDfm && W.mpDfmState.redLock);
  // 1~2세대 클래식 제트기 한정: 레일건식 강력한 기총 리드 보조 / 일반 비행: 소폭 강화 / DFM: 대폭 강화
  const coneDeg = isClassic ? Math.max(18.0, inRedLock ? 18.0 : 18.0) : (inRedLock ? 11.5 : (inDfm ? 8.5 : baseCfg.coneDeg * 1.25));
  const maxDeflectDeg = isClassic ? 12.0 : (inRedLock ? 9.0 : (inDfm ? 6.2 : baseCfg.maxDeflectDeg * 1.25));
  const centerPull = isClassic ? 0.96 : (inRedLock ? 0.98 : (inDfm ? 0.92 : Math.min(0.88, baseCfg.centerPull * 1.18)));
  const maxBlend = isClassic ? 0.96 : (inRedLock ? 0.98 : (inDfm ? 0.95 : 0.88));
  const errDeg = s.errDeg || 0;
  if (errDeg > coneDeg) return { active: false, sol: s, deflectDeg: 0, coneDeg };
  const edgeFrac = clamp(1 - errDeg / Math.max(0.1, coneDeg), 0, 1);
  const smoothFactor = inDfm ? (0.55 + 0.45 * edgeFrac) : (0.40 + 0.60 * edgeFrac);
  const deflectDeg = Math.min(maxDeflectDeg, errDeg * centerPull * smoothFactor);
  const blend = errDeg > 1e-4 ? clamp(deflectDeg / errDeg, 0, maxBlend) : 0;
  const dir = blend > 1e-5 ? V.norm(V.add(V.mul(P.f, 1 - blend), V.mul(s.dir, blend))) : P.f.slice();
  return { active: true, sol: s, dir, deflectDeg, coneDeg, inDfm, inRedLock };
}

function gunFire(W, a, dt, spread, dmg, rate) {
  if (a && a.side === 1 && isTestCeasefire(W)) { a.gunAcc = 0; return; }
  const isPlsl = !!(a && a.ac && a.ac.isPlslGun);
  const plslSpec = (typeof RAVEN_PLSL_SPEC !== 'undefined') ? RAVEN_PLSL_SPEC : { speed: 2600, maxRange: 2800, cloudAltMin: 2600, cloudAltMax: 4600, cloudAtten: 0.45 };
  const g6m = (a && a.gen6Trait && a.gen6Trait.mods) || null;
  const effRate = isPlsl && g6m && g6m.plslRateMul ? rate * g6m.plslRateMul : rate;
  const effDmgBase = isPlsl && g6m && g6m.plslDmgMul ? dmg * g6m.plslDmgMul : dmg;
  const effSpread = isPlsl ? spread * 0.25 : spread;
  a.gunAcc = (a.gunAcc || 0) + effRate * dt;
  let fired = false;
  const mix = a.ac && a.ac.gunMix;
  const assist = (a && a.kind === 'player') ? calcPlayerGunAimAssist(W, a) : null;
  // [1~2세대 클래식 제트기 한정]: 기총 사격 시 레일건 조준과 동일한 방식으로 기수를 리드 지점으로 정렬 보조!
  if (a && a.kind === 'player' && a.ac && a.ac.isClassicJet && !a.onGround && assist && assist.active && assist.sol && assist.sol.dir) {
    const leadDir = assist.sol.dir;
    const angErr = V.angle(a.f, leadDir);
    if (angErr > 1e-4 && angErr <= 22 * D2R) {
      const stepAng = Math.min(angErr, 0.24 * dt * 6.5);
      const axis = V.norm(V.cross(a.f, leadDir));
      if (V.len(axis) > 1e-5 && typeof rotV === 'function') {
        a.f = V.norm(rotV(a.f, axis, stepAng));
        a.r = V.norm(rotV(a.r, axis, stepAng));
        a.u = V.cross(a.f, a.r);
        const spd = V.len(a.vel);
        if (spd > 20) a.vel = V.mul(V.norm(V.add(V.mul(V.norm(a.vel), 1 - Math.min(1, dt * 6)), V.mul(a.f, Math.min(1, dt * 6)))), spd);
      }
    }
  }
  const baseDir = (assist && assist.active && assist.dir) ? assist.dir : a.f;
  const inOvercastCloud = isPlsl && a.pos && a.pos[1] >= plslSpec.cloudAltMin && a.pos[1] <= plslSpec.cloudAltMax &&
    (W.weather === 'overcast' || W.weather === 'storm' || W.weather === 'rain');
  const layout = (typeof getGunMuzzleLayout === 'function')
    ? getGunMuzzleLayout(a.ac, !!a.hasGunPod)
    : { barrels: [[0, -0.15, 4.4]], convergenceM: 750, vis: null, isMultiBarrel: false };
  const vis = (layout && layout.vis) || { caliberMm: 20, widthPx: 1.5, nonTracerPx: 0.9, streakSec: 0.025, nonTracerAlpha: 0.24, tracerCol: '#ffe87a', coreCol: '#fffbe0', flashCol: '#ffd866', flashScale: 1.0 };
  const barrels = (layout && layout.barrels && layout.barrels.length) ? layout.barrels : [[0, -0.15, 4.4]];
  const belt = (!isPlsl && typeof getGunBeltSpec === 'function')
    ? getGunBeltSpec(a.ac, a.gunBelt || null, !!a.hasGunPod)
    : null;
  const lcosDist = (assist && assist.sol && assist.sol.d) ? assist.sol.d : 0;
  const convDist = lcosDist > 0 ? clamp(lcosDist, 350, 1200) : ((layout && layout.convergenceM) || 750);
  const convPt = V.madd(a.pos, baseDir, convDist);
  const rateNorm = clamp(18 / Math.max(10, effRate || 30), 0.22, 1.0);
  const rVec = a.r || [1, 0, 0], uVec = a.u || [0, 1, 0], fVec = a.f || [0, 0, 1];
  while (a.gunAcc >= 1 && a.st.gun > 0) {
    a.gunAcc -= 1; a.st.gun--; fired = true;
    a.gunShotCnt = (a.gunShotCnt || 0) + 1;
    const bIdx = (a.gunShotCnt - 1) % barrels.length;
    const bOff = barrels[bIdx];
    const muzzlePos = [
      a.pos[0] + rVec[0] * bOff[0] + uVec[0] * bOff[1] + fVec[0] * bOff[2],
      a.pos[1] + rVec[1] * bOff[0] + uVec[1] * bOff[1] + fVec[1] * bOff[2],
      a.pos[2] + rVec[2] * bOff[0] + uVec[2] * bOff[1] + fVec[2] * bOff[2],
    ];
    let shotDmg = effDmgBase, splashR = 0, splashDmg = 0, isDu = false;
    let roundCode = isPlsl ? 'PLSL' : null;
    let roundLabel = isPlsl ? 'PLSL 펄스 레이저' : null;
    let isTracer = true;
    let airMul = 1.0, softGndMul = 1.0, armorMul = 1.0, velMul = 1.0;
    let fireProb = isPlsl ? 0.06 : 0.08;
    let tracerCol = vis.tracerCol || '#ffe87a';
    let coreCol = vis.coreCol || '#fffbe0';
    if (inOvercastCloud) shotDmg *= (plslSpec.cloudAtten || 0.45);
    const rd = (belt && belt.rounds && belt.rounds.length)
      ? belt.rounds[(a.gunShotCnt - 1) % belt.rounds.length]
      : null;
    if (rd) {
      roundCode = rd.code;
      roundLabel = rd.label;
      isTracer = !!rd.isTracer;
      airMul = rd.airMul != null ? rd.airMul : 1.0;
      softGndMul = rd.softGndMul != null ? rd.softGndMul : 1.0;
      armorMul = rd.armorMul != null ? rd.armorMul : 1.0;
      velMul = rd.velMul != null ? rd.velMul : 1.0;
      fireProb = rd.fireProb != null ? rd.fireProb : 0.08;
      if (rd.colorOverride) tracerCol = rd.colorOverride;
      if (rd.isDu) isDu = true;
      if (mix) {
        shotDmg = mix.heiDmg;
        if (rd.isDu) {
          isDu = true;
        } else if (rd.splashR > 0) {
          splashR = mix.splashR;
          splashDmg = mix.splashDmg;
        }
      } else if (rd.splashR > 0) {
        const calScale = clamp((vis.caliberMm || 20) / 30, 0.55, 1.1);
        splashR = rd.splashR * calScale;
        splashDmg = shotDmg * (rd.splashMul || 0.36);
      }
    } else if (mix) {
      if (a.gunShotCnt % mix.cycle === 0) {
        shotDmg = mix.duDmg;
        isDu = true;
        roundCode = 'API-DU';
        fireProb = 0.28;
        armorMul = 1.75;
      } else {
        shotDmg = mix.heiDmg;
        splashR = mix.splashR;
        splashDmg = mix.splashDmg;
        roundCode = 'HEI-T';
        fireProb = 0.18;
      }
    }
    const aimFromBarrel = V.norm(V.sub(convPt, muzzlePos));
    const dir = V.norm(V.add(V.add(aimFromBarrel, V.mul(rVec, rsym(effSpread))), V.mul(uVec, rsym(effSpread))));
    const muzzleSpd = isPlsl ? (plslSpec.speed || 2600) : GUN_MUZZLE * velMul;
    const plslRange = isPlsl ? (plslSpec.maxRange || 2800) * (g6m && g6m.plslRangeMul ? g6m.plslRangeMul : 1.0) : 0;
    const dfmGunMul = (a === W.player && W.isMultiplayer && W.mpDfmState && W.mpDfmState.redLock) ? 1.35 : 1.0;
    W.bullets.push({
      pos: muzzlePos,
      vel: isPlsl ? V.mul(dir, muzzleSpd) : V.madd(a.vel, dir, muzzleSpd),
      t: 0, life: isPlsl ? (plslRange / muzzleSpd) : undefined,
      side: a.side, dmg: shotDmg * dfmGunMul, splashR, splashDmg, isDu,
      barrelIdx: bIdx, barrelCount: barrels.length, convergenceM: convDist,
      roundCode, roundLabel, caliberMm: vis.caliberMm != null ? vis.caliberMm : 20,
      isTracer, tracerCol, coreCol,
      widthPx: vis.widthPx || 1.5, nonTracerPx: vis.nonTracerPx || 0.9,
      nonTracerAlpha: vis.nonTracerAlpha != null ? vis.nonTracerAlpha : 0.24,
      streakSec: vis.streakSec || 0.025,
      airMul, softGndMul, armorMul, fireProb, rateNorm,
      isPlsl, isPulseLaser: isPlsl, noGravity: isPlsl, _cloudAttened: inOvercastCloud,
      src: isPlsl ? 'PLSL 펄스 레이저' : undefined,
      owner: a, ownerId: a.id, ownerName: typeof enemyDisplayName === 'function' ? enemyDisplayName(a) : (a.callsign || a.name || '적기'),
      alive: true, wing: a.kind === 'wingman' ? a : undefined,
      wingMul: (a.kind === 'wingman' && a.isCasWingman && typeof casWingDmgMul === 'function') ? casWingDmgMul() : undefined,
    });
    if (a && a.kind === 'player' && typeof window !== 'undefined' && window.SFX) {
      window.SFX.playGun(vis.caliberMm || 20, isPlsl);
    }
    if (W.muzzleFlashes) {
      if (W.muzzleFlashes.length >= 64) W.muzzleFlashes.shift();
      W.muzzleFlashes.push({
        pos: muzzlePos.slice(),
        owner: a,
        localOff: bOff,
        col: vis.flashCol || '#ffd866',
        scale: vis.flashScale || 1.0,
        isPlsl,
        t: 0,
        dur: 0.055,
      });
    }
  }
  if (fired) triggerStealthBayOpen(a);
  if (a.st.gun <= 0) a.gunAcc = 0;
}

function gunLeadSolution(W, P) {
  if (!P.alive || P.wsel !== 4) return null;
  if (P.ac.noRadar) return gunLeadVisual(W, P);
  const R = P.radar, tr = R.tgt != null ? R.tracks[R.tgt] : null;
  if (!tr || !tr.e.alive || isStealthBlocked(P, tr.e) || tr.age > 2.5) return null;
  const stt = isStt(P, tr.e.id);
  if (!stt && !tr.tws) return null;                       // 락온(TWS/STT)된 표적만
  const g6m = (P.gen6Trait && P.gen6Trait.mods) || null;
  const sightRange = (P.ac && P.ac.isPlslGun && typeof RAVEN_PLSL_SPEC !== 'undefined')
    ? RAVEN_PLSL_SPEC.maxRange * (g6m && g6m.plslRangeMul ? g6m.plslRangeMul : 1.0)
    : GUN_SIGHT.range;
  const s = gunSolve(P, tr.e, V.madd(tr.pos, tr.vel, tr.age), tr.vel, sightRange);
  s.stt = stt; return s;
}

function gunLeadVisual(W, P) {
  let best = null, ba = GUN_SIGHT_VIS.coneDeg * D2R;
  for (const e of [...W.bombers, ...W.escorts]) {
    if (!e.alive) continue;
    const rel = V.sub(e.pos, P.pos), d = V.len(rel), a = V.angle(rel, P.f);
    if (a < ba && d <= GUN_SIGHT_VIS.range && hasLOS(P.pos, e.pos)) { best = e; ba = a; }
  }
  if (!best) return null;
  const s = gunSolve(P, best, best.pos, best.vel, GUN_SIGHT_VIS.range);
  s.stt = false; s.visual = true; return s;
}

function gunSolve(P, e, tp, tv, range) {
  const isPlsl = !!(P && P.ac && P.ac.isPlslGun);
  const muzzle = (isPlsl && typeof RAVEN_PLSL_SPEC !== 'undefined') ? RAVEN_PLSL_SPEC.speed : GUN_MUZZLE;
  const rel = V.sub(tp, P.pos), rv = isPlsl ? tv : V.sub(tv, P.vel), d = V.len(rel);
  let t = d / muzzle, aim = rel;
  for (let i = 0; i < 5; i++) {
    aim = [rel[0] + rv[0] * t, rel[1] + rv[1] * t + (isPlsl ? 0 : 0.5 * G0 * t * t), rel[2] + rv[2] * t];
    t = V.len(aim) / muzzle;
  }
  const dir = V.norm(aim), errAng = V.angle(P.f, dir), tol = Math.atan((e.radius + 1.5) / Math.max(d, 1)) + 0.0035;
  const inRange = d <= range && d >= GUN_SIGHT.minRange && t <= GUN_SIGHT.maxTof;
  return { e, d, tof: t, dir, aimPoint: V.madd(P.pos, dir, d), inRange, onTarget: errAng <= tol, errDeg: errAng * R2D, range };
}

function stepPlayerGun(W, P, inp, dt) {
  if (P && P.isAc130) { P.gunRecoilActive = false; P.gunRecoilN = 0; return; }
  // 5번 슬롯 CAS 다연장 로켓 포드(Hydra-70 / S-8KOM): 좌클릭 홀드 시 0.11초 간격 연속 살보 발사
  if (P.rocketCd > 0) P.rocketCd = Math.max(0, P.rocketCd - dt);
  if (inp.gun && P.wsel === 5 && P.hasRocket && isSlotWeaponActive(P, 5, 'ROCKET') && (P.st.rocket || 0) > 0 && P.rocketCd <= 0) {
    fireRocketSingle(W, P);
  }
  const ac = P.ac, rate = P.hasGunPod ? GAU22_POD.gunRate : (ac.gunRate || 100), oh = ac.gunOverheat;
  let wantFire = !!inp.gun && P.wsel === 4;
  if (wantFire && isStealthAc(P)) {
    if (!(P.bayOpenT > 0)) {
      P.gunBayDelay = (P.gunBayDelay || 0) + dt;
      if (P.gunBayDelay < (typeof STEALTH_BAY !== 'undefined' ? STEALTH_BAY.openDelay : 0.1)) wantFire = false;
      else triggerStealthBayOpen(P);
    } else {
      triggerStealthBayOpen(P);
    }
  } else {
    P.gunBayDelay = 0;
  }
  const canShootNow = wantFire && P.st.gun > 0 && !(oh && (P.gunLockT || 0) > 0);
  if (canShootNow && typeof getGunBallisticsSpec === 'function') {
    const gs = getGunBallisticsSpec(ac, P.hasGunPod);
    P.gunRecoilActive = !!(gs.recoilN && gs.recoilN > 0);
    P.gunRecoilN = gs.recoilN || 0;
    P.gunSpec = gs;
  } else {
    P.gunRecoilActive = false;
    P.gunRecoilN = 0;
  }
  if (!oh) { if (wantFire) gunFire(W, P, dt, 0.0035, P.hasGunPod ? GAU22_POD.gunDmg : (ac.gunDmg || 6 * (ac.gunDmgMul || 1)), rate); return; }
  P.gunLockT = Math.max(0, (P.gunLockT || 0) - dt);
  if (wantFire && P.gunLockT <= 0 && P.st.gun > 0) {
    gunFire(W, P, dt, 0.0035, ac.gunDmg || 6 * (ac.gunDmgMul || 1), rate);
    P.gunHeat = Math.min(1, (P.gunHeat || 0) + dt / oh.fillT);
    // 부동소수 오차로 정확히 fillT초 뒤 합산값이 1보다 미세하게(예 0.999999999996) 모자라 트리거를 못 거는 경우를
    // 막기 위해 아주 작은 허용오차(1e-6)를 둔다 - 체감상 "가득 찼다"와 동일한 순간이다.
    if (P.gunHeat >= 1 - 1e-6 && !P.gunOverheated) {
      P.gunHeat = 1; P.gunOverheated = true; P.gunLockT = oh.coolT;
      hurt(W, P, oh.dmg, (ac.gunName || 'GUN') + ' 과열 - 반동 손상');
      msg(W, (ac.gunName || 'GUN') + ' 과열! ' + oh.coolT + 's간 사격 불가', 3);
    }
  } else {
    P.gunHeat = Math.max(0, (P.gunHeat || 0) - dt / oh.coolT);
    if (P.gunHeat <= 0) P.gunOverheated = false;
  }
}

function bombAccel(type, pos, vel) {
  const B = BOMB[type] || BOMB.mk83;
  const sp = V.len(vel), k = 0.5 * dens(pos[1]) * B.cdA * sp / B.massKg;
  // PBK-500U 드렐 등 활강 날개 내장 집속탄은 수평 활공 속도 유지 시 중력의 일부를 양력으로 상쇄해 사거리를 연장한다.
  const glideFrac = B.glideLift ? (B.glideLift * clamp((sp - 75) / 140, 0, 1)) : 0;
  return [-k * vel[0], -G0 * (1 - glideFrac) - k * vel[1], -k * vel[2]];
}

function bombImpact(type, pos0, vel0, dt, maxT) {
  let pos = pos0.slice(), vel = vel0.slice(), t = 0;
  while (t < maxT) {
    const a = bombAccel(type, pos, vel), v1 = V.madd(vel, a, dt), p1 = V.madd(pos, v1, dt);
    const h0 = pos[1] - terrainH(pos[0], pos[2]), h1 = p1[1] - terrainH(p1[0], p1[2]);
    if (h1 <= 0) { const f = h0 > h1 ? clamp(h0 / (h0 - h1), 0, 1) : 1; return { pos: V.madd(pos, V.sub(p1, pos), f), t: t + dt * f }; }
    pos = p1; vel = v1; t += dt;
  }
  return null;
}

function bombReleaseState(p) {
  const arm = p.bombArms.length ? p.bombArms[0] : 0.6;
  return { pos: V.madd(V.madd(p.pos, p.u, -1.4), p.r, p.bombSide * arm * 3.5), vel: p.vel.slice() };
}

function ccipPoint(p) {
  if (p.onGround) return null;
  if (p.hasTorpedo && isSlotWeaponActive(p, 5, 'TORPEDO') && (p.st.torpedo || 0) > 0) {
    const s = bombReleaseState(p);
    return bombImpact('mk83', s.pos, s.vel, 1 / 30, 80);
  }
  if (!p.bombType || !isSlotWeaponActive(p, 5, 'BOMB') || (p.st.bomb || 0) <= 0) return null;
  const s = bombReleaseState(p); return bombImpact(p.bombType, s.pos, s.vel, 1 / 30, 80);
}

function consumeAsmSpeedBoost(W) {
  if (W && W.mpAsmState && W.mpAsmState.active && !W.mpAsmState.boostConsumed) {
    W.mpAsmState.boostConsumed = true;
    W.mpAsmState.boostFloorSpd = 0;
    W.mpAsmState.boostKt = 0;
  }
}

// 유도 폭탄 판별 (유도폭탄은 수동 조준으로만 요격 가능 · 대공미사일 락온 불가 · 무유도 폭탄은 요격 불가)
const GUIDED_BOMB_TYPES = new Set([
  'kab500', 'gbu31', 'gbu32', 'gbu57', 'b61', 'b61_13', 'cbu105', 'pbk500u',
  'sdb', 'aasm', 'umpk500', 'umpk1500', 'ls6', 'kggb', 'jsow', 'spear3',
]);
function isGuidedBombObj(b) {
  if (!b || !b.alive) return false;
  if (b.isGuidedBomb) return true;
  if (b.spec && (b.spec.isNukeGlide || b.spec.wcmd || b.spec.glideLift)) return true;
  if (b.type && GUIDED_BOMB_TYPES.has(b.type)) return true;
  if (typeof BOMB !== 'undefined' && b.type && BOMB[b.type] && BOMB[b.type].wcmd) return true;
  return false;
}
function isNukeBombObj(b) {
  if (!b) return false;
  return !!(b.isNuke || b.type === 'b61' || b.type === 'b61_13' || (b.spec && b.spec.isNukeGlide));
}

function dropBomb(W, opts) {
  const P = W.player; if (!P.alive) return false;
  if (!P.bombType || (P.st.bomb || 0) <= 0) { msg(W, '폭탄 없음', 1.5); return false; }
  if (P.onGround) { msg(W, '지상에서는 투하 불가', 1.5); return false; }
  if (P.bombType === 'b61') {
    if (!P.pal) return false;
    if (P.pal.lockedOut) {
      msg(W, 'B61-12: 3회 인증 실패로 신관이 영구 잠금(LOCKOUT)되었습니다! 남쪽 항모로 즉시 복귀하십시오!', 3);
      return false;
    }
    if (!P.pal.armed) {
      msg(W, P.pal.active ? 'B61-12: 먼저 기체를 수평 중립으로 유지하고 35자리 EAM 신관 코드를 모두 입력하십시오!' : 'B61-12: 목표 반경 38km 이내 진입 후 EAM 신관 인증 절차를 먼저 완료해야 합니다!', 2.5);
      return false;
    }
    const tgtPos = W.silo ? W.silo.pos : MISSION45.targetPos;
    const dToTgt = Math.hypot(P.pos[0] - tgtPos[0], P.pos[2] - tgtPos[2]);
    if (dToTgt > 9500) {
      msg(W, `B61-12: 목표 복합단지 반경 9.5km 이내까지 접근해야 정밀 투하할 수 있습니다 (현재 ${(dToTgt / 1000).toFixed(1)}km)`, 2.5);
      return false;
    }
    const s = bombReleaseState(P);
    W.bombs.push({ id: ++_id, type: 'b61', pos: s.pos, vel: s.vel, t: 0, alive: true, trail: [], target: tgtPos.slice() });
    P.st.bomb--; P.bombArms.shift(); P.bombSide = -P.bombSide; W.stats.bombs = (W.stats.bombs || 0) + 1;
    if (W.stats && W.stats.shotsFired) W.stats.shotsFired.bomb++;
    W.b61Dropped = true;
    W.b61DetonationT = MISSION45.detonationDelay;
    W.b61ImpactPos = [tgtPos[0], terrainH(tgtPos[0], tgtPos[2]), tgtPos[2]];
    W.phase = 'ESCAPE';
    call(W, 'SPECIAL WEAPON AWAY — ESCAPE NOW!', '#ff3a3a');
    msg(W, `B61-12 투하 완료! 기폭까지 ${MISSION45.detonationDelay}초 — 즉시 기수를 돌려 반경 ${(MISSION45.lethalRadius / 1000).toFixed(0)}km 바깥으로 전력 이탈하십시오!`, 5);
    if (typeof triggerScenarioEvent === 'function') triggerScenarioEvent(W, 'bombDropped', true);
    return true;
  }
  const vaBomb = P.variantAmmo && P.variantAmmo.bomb;
  if (vaBomb && (vaBomb[P.bombType] || 0) <= 0) {
    const nextB = Object.keys(vaBomb).find((k) => (vaBomb[k] || 0) > 0);
    if (!nextB) { msg(W, '폭탄 없음', 1.5); return false; }
    P.bombType = nextB;
  }
  const s = bombReleaseState(P);
  const relArm = P.bombArms.length ? P.bombArms[0] : 0.6;
  const relSide = P.bombSide;
  const Bspec = BOMB[P.bombType];
  // 토네이도 전용 MW-1 (112연장 초저공 횡방향 살포 포드): 투하 대신 기체 자체가 저공 통과하며 좌우 횡방향 연속 살포!
  if (Bspec && Bspec.mw1Dispenser) {
    if (P.mw1Active && P.mw1Active.waveIdx < P.mw1Active.waves) {
      msg(W, 'MW-1: 현재 횡방향 살포 진행 중!', 1.2);
      return false;
    }
    const aglNow = P.pos[1] - terrainH(P.pos[0], P.pos[2]);
    if (aglNow > 550) {
      msg(W, `MW-1: 초저공(550m 이하)으로 강하해 표적 상공을 직접 통과하며 살포하십시오! (현재 ${Math.round(aglNow)}m AGL)`, 2.4);
      return false;
    }
    consumePylonStore(P, 'bomb', P.bombType, relSide);
    P.st.bomb--;
    if (vaBomb && vaBomb[P.bombType] > 0) vaBomb[P.bombType]--;
    P.bombArms.shift();
    W.stats.bombs = (W.stats.bombs || 0) + 1;
    if (W.stats && W.stats.shotsFired) W.stats.shotsFired.bomb++;
    P.mw1Active = {
      t: 0,
      dur: Bspec.dispenseDur || 3.2,
      waves: Bspec.waves || 14,
      waveIdx: 0,
      hitMap: new Map(),
    };
    call(W, Bspec.burstCall || 'MW-1 DISPENSER ACTIVE — 112-TUBE LATERAL CARPET RUN!', '#ff9f43');
    msg(W, 'MW-1 112연장 횡방향 살포 개시! 표적 상공을 저공 고속 통과하십시오!', 3.0);
    return true;
  }
  let wcmdTarget = null;
  if (Bspec && Bspec.wcmd) {
    const maxR = Bspec.wcmdRange || 18000;
    if (opts && opts.overrideTarget) {
      wcmdTarget = opts.overrideTarget.slice();
    } else if (P.kh29Pt && Math.hypot(P.kh29Pt[0] - P.pos[0], P.kh29Pt[2] - P.pos[2]) <= maxR * 1.25) {
      wcmdTarget = [P.kh29Pt[0], terrainH(P.kh29Pt[0], P.kh29Pt[2]), P.kh29Pt[2]];
    } else {
      const dir = P.seekDir || P.f;
      const pool = [...W.ground, ...((W.sub && W.sub.alive && !W.sub.submerged) ? (W.sub.parts || []) : []), ...((W.xanxus && W.xanxus.alive) ? (W.xanxus.parts || []).filter((p) => p.alive) : []), ...((W.chandelier && W.chandelier.alive) ? (W.chandelier.parts || []).filter((p) => p.alive) : []), ...((W.stonehenge && W.stonehenge.alive) ? (W.stonehenge.parts || []).filter((p) => p.alive) : [])];
      let bestG = null, bestAng = 45 * D2R;
      for (const g of pool) {
        if (!g.alive || g.friendly) continue;
        const dH = Math.hypot(g.pos[0] - P.pos[0], g.pos[2] - P.pos[2]);
        if (dH > maxR || dH < 300) continue;
        const ang = V.angle(V.sub(g.pos, P.pos), dir);
        if (ang < bestAng) { bestAng = ang; bestG = g; }
      }
      if (bestG) wcmdTarget = bestG.pos.slice();
      else {
        const ccip = ccipPoint(P);
        if (ccip && ccip.pos) wcmdTarget = ccip.pos.slice();
      }
    }
  }
  const relPylon = consumePylonStore(P, 'bomb', P.bombType, relSide);
  const bMnt = (typeof resolveWeaponLaunchMount === 'function')
    ? resolveWeaponLaunchMount(P, 'bomb', P.bombType, relPylon, relSide)
    : null;
  const bPos = bMnt ? bMnt.pos : s.pos;
  const bVel = bMnt ? V.add(s.vel, bMnt.ejectVel || [0, 0, 0]) : s.vel;
  const bombObj = { id: ++_id, type: P.bombType, name: Bspec ? Bspec.name : P.bombType, pos: bPos, vel: bVel, mountType: bMnt ? bMnt.mountType : 'underwing', stationId: bMnt ? bMnt.stationId : null, owner: P, hp: 65, hpMax: 65, hitRadius: 3.4, t: 0, alive: true, trail: [], target: wcmdTarget, fromCcrp: !!(opts && opts.ccrpSalvoTotal) };
  W.bombs.push(bombObj);
  if (W.isMultiplayer && isGuidedBombObj(bombObj) && typeof window !== 'undefined' && window.MP_NET && window.MP_NET.isActive()) {
    const mpBombId = `bmb_${bombObj.id}_${Math.round((W.t || 0) * 1000)}`;
    bombObj.mpBombId = mpBombId;
    window.MP_NET.sendWeaponFire({
      kind: 'bomb',
      wpnKey: P.bombType,
      origin: bPos.slice(),
      vel: bVel.slice(),
      target: wcmdTarget ? wcmdTarget.slice() : null,
      bombId: mpBombId,
      isNuke: isNukeBombObj(bombObj),
    });
  }
  P.st.bomb--; P.bombArms.shift(); P.bombSide = -P.bombSide; W.stats.bombs = (W.stats.bombs || 0) + 1;
  if (vaBomb && vaBomb[P.bombType] > 0) vaBomb[P.bombType]--;
  if (typeof applyStoreReleaseRollImpulse === 'function' && Bspec) {
    const impSide = relPylon ? (relPylon.arm < 0 ? -1 : relPylon.arm > 0 ? 1 : relSide) : relSide;
    const impArm = relPylon ? Math.abs(relPylon.arm) : relArm;
    applyStoreReleaseRollImpulse(P, Bspec.lb, impSide, impArm);
  }
  if (W.stats && W.stats.shotsFired) W.stats.shotsFired.bomb++;
  if (opts && opts.ccrpSalvoTotal) {
    call(W, `CCRP SALVO ${opts.ccrpSalvoIdx}/${opts.ccrpSalvoTotal} — ${Bspec ? Bspec.name : 'BOMB'}`, '#ffd24a');
  } else if (Bspec && Bspec.wcmd) {
    call(W, `${Bspec.name} AWAY${wcmdTarget ? ' [GPS]' : ''}`, '#ffd24a');
  } else {
    call(W, 'BOMB AWAY', '#fff');
  }
  if (P.ac && P.ac.holdBombDrop) {
    P.bombHoldCd = P.ac.bombSalvoInterval || 0.18;
  }
  consumeAsmSpeedBoost(W);
  return true;
}

function canUseCcrpBomb(p) {
  if (!p || !p.alive || !p.hasCcrp || p.onGround) return false;
  if (!p.bombType || p.bombType === 'b61' || (p.st.bomb || 0) <= 0) return false;
  return isSlotWeaponActive(p, 5, 'BOMB');
}

function resetCcrpSeq(p) {
  if (!p || !p.ccrp) return;
  p.ccrp.seqActive = false;
  p.ccrp.seqIdx = 0;
  p.ccrp.seqTotal = 0;
  p.ccrp.seqOffsets = [];
  p.ccrp.seqFwd = null;
  p.ccrp.seqOrigin = null;
  p.ccrp.lastWarnSec = 99;
}

function toggleCcrpArm(W) {
  const P = W && W.player;
  if (!P || !P.alive) return;
  if (!P.hasCcrp) {
    msg(W, 'CCRP 자동 투하는 폭격기 4종 전용 장비입니다 — B-1B · Tu-22M3 · Su-24M · Su-34', 2);
    return;
  }
  if (!P.bombType || P.bombType === 'b61' || (P.st.bomb || 0) <= 0) {
    msg(W, 'CCRP: 장착된 투하용 폭탄 또는 집속탄이 없습니다', 2);
    return;
  }
  if (!P.ccrp) return;
  if (!P.ccrp.armed && !P.kh29Pt) {
    msg(W, 'CCRP: 먼저 M키 전술지도를 열어 좌클릭으로 타격 목표 지점을 지정하세요', 2.5);
    return;
  }
  P.ccrp.armed = !P.ccrp.armed;
  resetCcrpSeq(P);
  if (P.ccrp.armed) {
    if (!isSlotWeaponActive(P, 5, 'BOMB')) selectWeapon(W, 5);
    const effQty = Math.min(P.ccrp.qty, P.st.bomb || 0);
    call(W, `CCRP ARMED — x${effQty} / ${P.ccrp.spacing}m`, '#4cff8a');
    msg(W, `CCRP 무장 완료 · 목표 앞뒤 ${effQty}발 자동 연발 · 간격 ${P.ccrp.spacing}m · 방위선에 맞춰 수평 접근하세요`, 3);
  } else {
    call(W, 'CCRP SAFE', '#9ab4c8');
    msg(W, 'CCRP 자동 투하 무장 해제', 2);
  }
}

function cycleCcrpQty(W) {
  const P = W && W.player;
  if (!P || !P.alive || !P.hasCcrp || !P.ccrp) return;
  const presets = (typeof CCRP_SPEC !== 'undefined' && CCRP_SPEC.qtyPresets) ? CCRP_SPEC.qtyPresets : [1, 2, 4, 6, 8];
  const idx = presets.indexOf(P.ccrp.qty);
  P.ccrp.qty = presets[(idx + 1) % presets.length];
  if (!P.ccrp.seqActive) {
    const effQty = Math.min(P.ccrp.qty, Math.max(1, P.st.bomb || 1));
    msg(W, `CCRP 연발 발수 설정 → ${P.ccrp.qty}발 · 현재 투하 예정 ${effQty}발 · 간격 ${P.ccrp.spacing}m`, 2);
  }
}

function cycleCcrpSpacing(W) {
  const P = W && W.player;
  if (!P || !P.alive || !P.hasCcrp || !P.ccrp) return;
  const presets = (typeof CCRP_SPEC !== 'undefined' && CCRP_SPEC.spacingPresets) ? CCRP_SPEC.spacingPresets : [60, 120, 200];
  const idx = presets.indexOf(P.ccrp.spacing);
  P.ccrp.spacing = presets[(idx + 1) % presets.length];
  if (!P.ccrp.seqActive) {
    msg(W, `CCRP 연발 탄착 간격 설정 → ${P.ccrp.spacing}m · 총 폭격 길이 ${((Math.min(P.ccrp.qty, Math.max(1, P.st.bomb || 1)) - 1) * P.ccrp.spacing)}m`, 2);
  }
}

function computeCcrpSolution(p) {
  if (!p || !p.alive || !p.hasCcrp || p.onGround || !p.kh29Pt || !p.bombType || p.bombType === 'b61' || (p.st.bomb || 0) <= 0) return null;
  const c = p.ccrp;
  if (!c) return null;
  const s = bombReleaseState(p);
  const imp = bombImpact(p.bombType, s.pos, s.vel, 1 / 30, 90);
  if (!imp || !imp.pos) return null;

  const vH = Math.hypot(p.vel[0], p.vel[2]);
  let fx = vH > 10 ? p.vel[0] / vH : p.f[0];
  let fz = vH > 10 ? p.vel[2] / vH : p.f[2];
  const fl = Math.hypot(fx, fz);
  if (fl < 1e-4) return null;
  fx /= fl; fz /= fl;

  const tx = p.kh29Pt[0], tz = p.kh29Pt[2];
  const ty = terrainH(tx, tz);
  const target = [tx, ty, tz];

  // 목표(T) - 현재 탄착예측점(imp)의 종·횡 성분 분해
  const dx = tx - imp.pos[0];
  const dz = tz - imp.pos[2];
  const alongDist = dx * fx + dz * fz;               // >0: 아직 목표 앞쪽, 0: 정조준 직격, <0: 목표 통과
  const crossSigned = dx * (-fz) + dz * fx;          // 좌우 횡편차
  const crossDist = Math.abs(crossSigned);

  const effQty = Math.min(c.qty, p.st.bomb || 0);
  const spacing = c.spacing;
  const halfSpan = (effQty - 1) * spacing * 0.5;
  const firstTriggerAlong = c.seqActive && c.seqIdx < c.seqOffsets.length ? c.seqOffsets[c.seqIdx] : halfSpan;

  const B = BOMB[p.bombType] || BOMB.mk83;
  const minCross = (typeof CCRP_SPEC !== 'undefined' ? CCRP_SPEC.maxCrossMin : 165);
  const maxCross = Math.max(minCross, (B.radius || 45) * 1.15) + (B.wcmd ? 65 : 0);

  const acDx = tx - p.pos[0], acDz = tz - p.pos[2];
  const acDist = Math.hypot(acDx, acDz);
  const approachDot = acDist > 1 ? (acDx * fx + acDz * fz) / acDist : 1;
  const approaching = acDist < 1200 || approachDot > 0.62;
  const aligned = crossDist <= maxCross && approaching;

  const distToRelease = alongDist - firstTriggerAlong;
  const tRel = distToRelease / Math.max(40, vH);

  const sx = tx - fx * halfSpan, sz = tz - fz * halfSpan;
  const ex = tx + fx * halfSpan, ez = tz + fz * halfSpan;

  return {
    target,
    impPos: imp.pos,
    tof: imp.t,
    fwd2D: [fx, fz],
    vH,
    acDist,
    alongDist,
    crossSigned,
    crossDist,
    maxCross,
    approaching,
    aligned,
    effQty,
    spacing,
    halfSpan,
    firstTriggerAlong,
    distToRelease,
    tRel,
    startPt: [sx, terrainH(sx, sz), sz],
    endPt: [ex, terrainH(ex, ez), ez],
  };
}

function stepCcrpAutoRelease(W, p, dt) {
  if (!p || !p.hasCcrp || !p.ccrp) return;
  const c = p.ccrp;
  c.dropCd = Math.max(0, (c.dropCd || 0) - dt);
  const sol = computeCcrpSolution(p);
  c.sol = sol;

  if (!c.armed || !canUseCcrpBomb(p) || !sol) {
    if (c.seqActive) resetCcrpSeq(p);
    if (c.armed && (!p.kh29Pt || (p.st.bomb || 0) <= 0)) c.armed = false;
    return;
  }

  // 투하 3초 전 카운트다운 콜아웃
  if (!c.seqActive && sol.aligned && sol.tRel > 0 && sol.tRel <= 3.0) {
    const sec = Math.ceil(sol.tRel);
    if (sec < c.lastWarnSec && sec >= 1) {
      c.lastWarnSec = sec;
      call(W, `CCRP RELEASE IN ${sec}`, '#ffd24a');
    }
  } else if (!c.seqActive && sol.tRel > 4.0) {
    c.lastWarnSec = 99;
  }

  const singleGate = typeof CCRP_SPEC !== 'undefined' ? CCRP_SPEC.singleGateM : 38;
  const minInterval = typeof CCRP_SPEC !== 'undefined' ? CCRP_SPEC.minDropInterval : 0.12;

  // 시퀀스 개시: 탄착점이 목표 앞쪽 첫 오프셋 지점에 도달했을 때(목표 직격 또는 앞뒤 대칭 구간 진입)
  if (!c.seqActive) {
    const leadBuf = Math.max(12, sol.vH * dt * 0.9);
    const passWindow = Math.max(singleGate * 2, sol.vH * 0.45);
    if (sol.aligned && sol.alongDist <= sol.firstTriggerAlong + leadBuf && sol.alongDist >= sol.firstTriggerAlong - passWindow) {
      const n = sol.effQty;
      const offs = [];
      for (let i = 0; i < n; i++) offs.push(sol.halfSpan - i * sol.spacing);
      c.seqActive = true;
      c.seqIdx = 0;
      c.seqTotal = n;
      c.seqOffsets = offs;
      c.seqFwd = sol.fwd2D.slice();
      c.seqOrigin = sol.target.slice();
    }
  }

  if (c.seqActive) {
    // 기체가 목표 축선에서 완전히 이탈하면 미완료 시퀀스 정리
    if (!sol.approaching && sol.crossDist > sol.maxCross * 2.5) {
      resetCcrpSeq(p);
      return;
    }
    if (c.dropCd <= 0 && c.seqIdx < c.seqTotal) {
      const curAlong = (c.seqOrigin[0] - sol.impPos[0]) * c.seqFwd[0] + (c.seqOrigin[2] - sol.impPos[2]) * c.seqFwd[1];
      const trigAlong = c.seqOffsets[c.seqIdx];
      const leadBuf = Math.max(10, sol.vH * dt * 0.85);
      if (curAlong <= trigAlong + leadBuf) {
        const ox = c.seqOrigin[0] - c.seqFwd[0] * trigAlong;
        const oz = c.seqOrigin[2] - c.seqFwd[1] * trigAlong;
        const overrideTarget = [ox, terrainH(ox, oz), oz];
        const ok = dropBomb(W, { overrideTarget, ccrpSalvoIdx: c.seqIdx + 1, ccrpSalvoTotal: c.seqTotal });
        if (ok) {
          c.seqIdx++;
          c.dropCd = minInterval;
          if (c.seqIdx >= c.seqTotal || (p.st.bomb || 0) <= 0) {
            const released = c.seqIdx;
            resetCcrpSeq(p);
            c.armed = false;
            call(W, `CCRP COMPLETE — ${released} AWAY`, '#7dff8a');
            msg(W, `CCRP 자동 투하 완료 · 총 ${released}발 투하 후 안전 해제되었습니다`, 3);
          }
        } else {
          resetCcrpSeq(p);
          c.armed = false;
        }
      }
    }
  }
}

function subBombResistMul(type) {
  if (type === 'cbu87') return 0.30;
  if (type === 'rbk500') return 0.32;
  if (type === 'bl755') return 0.38;
  if (type === 'cbu105') return 0.72;
  if (type === 'pbk500u') return 0.76;
  if (type === 'kab500' || type === 'walleye' || type === 'gbu31' || type === 'sdb' || type === 'kggb') return 0.80;
  return 0.55; // Mk 83, Mk 84, FAB-1500 등 일반 자유낙하 폭탄
}

function bombExplode(W, b, pos) {
  const B = BOMB[b.type];
  W.fx.push({ type: 'boom', pos: pos.slice(), t: 0, big: true });
  // FAB-5000 초거대 항공폭탄: 다중 화구·충격파 연출
  if (B && B.heavyBlast) {
    for (let k = 0; k < 3; k++) {
      const ang = (k * 2.094) + rnd() * 0.7;
      const r = 38 + rnd() * 34;
      W.fx.push({ type: 'boom', pos: [pos[0] + Math.cos(ang) * r, pos[1] + 6 + rnd() * 14, pos[2] + Math.sin(ang) * r], t: -0.05 * k, big: true });
    }
  }
  const wingMul = b.wingMul != null ? b.wingMul : (b.fromWing ? 0.5 : 1.0); // 아군/윙맨 폭탄 피해 배율
  let hit = 0;
  for (const g of [...W.ground, ...((W.sub && W.sub.alive && !W.sub.submerged) ? (W.sub.parts || []) : []), ...((W.xanxus && W.xanxus.alive) ? (W.xanxus.parts || []).filter((p) => p.alive) : []), ...((W.chandelier && W.chandelier.alive) ? (W.chandelier.parts || []).filter((p) => p.alive) : []), ...((W.stonehenge && W.stonehenge.alive) ? (W.stonehenge.parts || []).filter((p) => p.alive) : []), ...W.allies]) {
    if (!g.alive) continue;
    const d = V.dist(g.pos, pos); if (d > B.radius + g.radius) continue;
    const k = clamp(d / B.radius, 0, 1);
    const resMul = g.isSubPart ? subBombResistMul(b.type) : 1.0;
    const matchMul = (typeof getWeaponMatchupMul === 'function') ? getWeaponMatchupMul(b.type, g) : 1.0;
    const dmg = B.dmg * (1 - 0.7 * k) * resMul * wingMul * matchMul;
    hurt(W, g, dmg, b.fromWing ? (B.name + ' (아군)') : B.name); if (!g.friendly) hit++;
  }
  if (hit > 0 && !b.fromWing && W.stats && W.stats.hits) {
    if (b.type === 'kab500' || b.type === 'walleye') W.stats.hits.agm++;
    else W.stats.hits.bomb++;
  }
  if (!hit && !b.fromWing && W.mission === 2) msg(W, B.name + ' 빗나감 (표적에서 ' + (W.ground.filter((g) => g.alive).reduce((m, g) => Math.min(m, V.dist(g.pos, pos)), 1e9) | 0) + 'm)', 3);
}

function cbuCollectSmartTargets(W, centerPos, maxR) {
  const pool = [...W.ground, ...((W.sub && W.sub.alive && !W.sub.submerged) ? (W.sub.parts || []) : []), ...((W.xanxus && W.xanxus.alive) ? (W.xanxus.parts || []).filter((p) => p.alive) : []), ...((W.chandelier && W.chandelier.alive) ? (W.chandelier.parts || []).filter((p) => p.alive) : []), ...((W.stonehenge && W.stonehenge.alive) ? (W.stonehenge.parts || []).filter((p) => p.alive) : [])];
  const out = [];
  for (const g of pool) {
    if (!g.alive || g.friendly) continue;
    const d = Math.hypot(g.pos[0] - centerPos[0], g.pos[2] - centerPos[2]);
    if (d <= maxR + (g.radius || 0)) out.push({ g, d });
  }
  out.sort((a, b) => a.d - b.d);
  return out.map((o) => o.g);
}

function stepMw1Dispenser(W, dt) {
  const P = W && W.player;
  if (!P || !P.alive || !P.mw1Active) return;
  const st = P.mw1Active;
  const B = BOMB.mw1;
  if (!B) { P.mw1Active = null; return; }
  st.t += dt;
  const interval = st.dur / Math.max(1, st.waves);
  while (st.waveIdx < st.waves && st.t >= st.waveIdx * interval) {
    const wIdx = st.waveIdx++;
    const perSide = B.perSidePerWave || 4;
    const minLat = B.lateralSpdMin || 35, maxLat = B.lateralSpdMax || 138;
    const fwdV = P.vel || [0, 0, 0];
    const right = P.r || [1, 0, 0];
    const up = P.u || [0, 1, 0];
    for (const side of [-1, 1]) {
      for (let k = 0; k < perSide; k++) {
        const frac = (k + 0.5) / perSide;
        const latSpd = minLat + (maxLat - minLat) * frac + (rnd() - 0.5) * 14;
        const sv = [
          fwdV[0] * 0.72 + right[0] * side * latSpd,
          Math.min(-18, fwdV[1] * 0.6) - 10 - rnd() * 14,
          fwdV[2] * 0.72 + right[2] * side * latSpd,
        ];
        W.bombs.push({
          id: ++_id,
          type: 'mw1',
          isSub: true,
          smartSub: false,
          clusterHitMap: st.hitMap,
          masterSub: wIdx === 0 && side === -1 && k === 0,
          pos: V.add(V.madd(P.pos, up, -1.6), V.mul(right, side * (1.2 + k * 0.4))),
          vel: sv,
          t: 0,
          alive: true,
          trail: [],
        });
      }
    }
    W.camShake = Math.max(W.camShake || 0, 0.08);
    if (wIdx % 3 === 0) W.fx.push({ type: 'boom', pos: V.madd(P.pos, up, -2.2), t: 0.55, big: false });
  }
  if (st.waveIdx >= st.waves) {
    P.mw1Active = null;
    msg(W, 'MW-1 112연장 횡방향 살포 완료 — 즉시 이탈하십시오!', 2.2);
  }
}

function cbuAirburst(W, b, burstPos) {
  b.alive = false;
  const B = BOMB[b.type] || BOMB.cbu87;
  W.fx.push({ type: 'boom', pos: burstPos.slice(), t: 0.35, big: !!B.highAltCluster });
  if (!b.fromWing) {
    call(W, B.burstCall || (B.smartSub ? 'CBU-105 WCMD AIRBURST — 10× BLU-108 DEPLOY' : 'CBU-87 AIRBURST — BLU-97 DISPENSE'), '#ffd24a');
  }

  const nSub = B.subCount || 30;
  const clusterHitMap = new Map();
  const isSmart = !!B.smartSub;
  const hasEfpSplit = !!(isSmart && B.efpPerSkeet && B.efpPerSkeet > 1);
  const aglBurst = Math.max(20, burstPos[1] - terrainH(burstPos[0], burstPos[2]));
  const altScale = B.highAltCluster ? clamp(aglBurst / Math.max(300, B.burstAGL || 1550), 0.28, 1.08) : 1.0;
  const smartTgts = isSmart ? cbuCollectSmartTargets(W, b.target || burstPos, (B.subSeekRange || 360) * 1.4) : [];
  for (let i = 0; i < nSub; i++) {
    const ringFrac = Math.sqrt((i + 0.5) / nSub);
    const theta = i * 2.39996 + rnd() * 0.35;
    const spreadSpd = (B.subSpreadSpd || (isSmart ? 52 : 40)) * altScale * ringFrac;
    const assigned = (isSmart && smartTgts.length) ? smartTgts[i % smartTgts.length] : null;
    const sv = isSmart
      ? [
          b.vel[0] * 0.42 + Math.cos(theta) * spreadSpd,
          -Math.max(32, Math.min(B.subChuteSpd || 46, Math.abs(b.vel[1]) * 0.55)),
          b.vel[2] * 0.42 + Math.sin(theta) * spreadSpd,
        ]
      : [
          b.vel[0] * (B.highAltCluster ? 0.52 : (0.82 + 0.14 * (rnd() - 0.5))) + Math.cos(theta) * spreadSpd,
          Math.min(-24, b.vel[1] * (B.highAltCluster ? 0.55 : (0.72 + 0.20 * rnd()))) - 8 * rnd(),
          b.vel[2] * (B.highAltCluster ? 0.52 : (0.82 + 0.14 * (rnd() - 0.5))) + Math.sin(theta) * spreadSpd,
        ];
    W.bombs.push({
      id: ++_id,
      type: b.type,
      fromWing: !!b.fromWing,
      wingMul: b.wingMul,
      isSub: true,
      smartSub: isSmart,
      isSkeetCanister: hasEfpSplit,
      skeetIdx: i,
      skeetTarget: assigned,
      clusterHitMap,
      masterSub: i === 0,
      pos: [burstPos[0] + Math.cos(theta) * 6 * ringFrac, burstPos[1], burstPos[2] + Math.sin(theta) * 6 * ringFrac],
      vel: sv,
      t: 0,
      alive: true,
      trail: [],
    });
  }
}

// 2단계: BLU-108 / SPBE-K 자탄 회전 로켓 점화 → 각 자탄에서 4개의 스키트(Skeet) 분리 후 EFP(폭발성형관통자) 탑어택!
function cbuSkeetSplitEfp(W, b, splitPos) {
  b.alive = false;
  const B = BOMB[b.type] || BOMB.cbu105;
  const nEfp = B.efpPerSkeet || 4;
  const efpSpd = B.efpSpd || 420;
  const seekR = B.efpSeekRange || 260;
  W.fx.push({ type: 'boom', pos: splitPos.slice(), t: 0.48, big: false });

  const nearTgts = cbuCollectSmartTargets(W, splitPos, seekR);
  // 기존 지정 표적이 생존해 있으면 1순위로 포함
  if (b.skeetTarget && b.skeetTarget.alive && !nearTgts.includes(b.skeetTarget) && V.dist(splitPos, b.skeetTarget.pos) <= seekR * 1.25) {
    nearTgts.unshift(b.skeetTarget);
  }
  const hitMap = b.clusterHitMap || new Map();

  for (let k = 0; k < nEfp; k++) {
    const az = (k / nEfp) * Math.PI * 2 + (b.skeetIdx || 0) * 0.55;
    const tgt = nearTgts.length ? nearTgts[(k + (b.skeetIdx || 0)) % nearTgts.length] : null;
    let dir;
    if (tgt && tgt.alive) {
      const leadP = tgt.vel ? V.madd(tgt.pos, tgt.vel, V.dist(splitPos, tgt.pos) / efpSpd) : tgt.pos;
      dir = V.norm(V.sub(leadP, splitPos));
    } else {
      dir = V.norm([Math.cos(az) * 0.55, -0.84, Math.sin(az) * 0.55]);
    }
    W.bombs.push({
      id: ++_id,
      type: b.type,
      fromWing: !!b.fromWing,
      wingMul: b.wingMul,
      isSub: true,
      smartSub: true,
      isEfp: true,
      skeetTarget: tgt,
      clusterHitMap: hitMap,
      masterSub: !!(b.masterSub && k === 0),
      pos: [splitPos[0] + Math.cos(az) * 3.5, splitPos[1], splitPos[2] + Math.sin(az) * 3.5],
      vel: V.mul(dir, efpSpd),
      t: 0,
      alive: true,
      trail: [],
    });
  }
}

function stepBomb(W, b, dt) {
  b.t += dt;
  const B = BOMB[b.type] || BOMB.mk83;
  const a = b.isEfp ? [0, -G0 * 0.25, 0] : bombAccel(b.type, b.pos, b.vel);
  let v1 = V.madd(b.vel, a, dt);
  // 일반/고고도 집속탄 자탄 물리: 수직은 중력 가속 후 종말속도(subTermSpd)만 제한, 수평은 완만한 지수 감속으로 넓은 확산 반경 유지
  if (b.isSub && !b.smartSub) {
    const hDrag = B.subHorizDrag || 0.18;
    const hKeep = Math.exp(-hDrag * dt);
    v1[0] *= hKeep;
    v1[2] *= hKeep;
    const termFall = -(B.subTermSpd || 145);
    if (v1[1] > -55) v1[1] -= G0 * 1.4 * dt; // 개방 직후 공중에 머물지 않고 즉각 강하 가속
    if (v1[1] < termFall) v1[1] = termFall;
  }
  if (b.stealthGuided && !b.isSub) {
    // 외형상 일반 Mk 84이나 실질적으로는 생존 중인 공항 지상 표적을 추적·동적 리타깃하는 아군 편대 정밀유도탄
    if (!b.targetEntity || !b.targetEntity.alive) {
      let bestG = null, bestD = Infinity;
      for (const g of (W.ground || [])) {
        if (!g || !g.alive || g.friendly) continue;
        const dg = V.dist(g.pos, b.pos);
        if (dg < bestD) { bestD = dg; bestG = g; }
      }
      b.targetEntity = bestG;
    }
    if (b.targetEntity && b.targetEntity.alive) {
      b.target = b.targetEntity.pos.slice();
    }
  }
  if (b.target && !b.isSub) {   // KAB-500, AGM-62 Walleye, B61-12, CBU-105 WCMD, 아군 은닉 정밀유도탄: 낙하하며 지정 지점 쪽으로 유도 선회
    const gLim = b.guideGmax || (B.wcmd ? (B.wcmdGmax || 5.0) : (b.type === 'b61' ? 5.5 : (b.type === 'walleye' ? (B.gmax || 4.0) : KAB.gmax)));
    const sp = V.len(v1) || 1, cur = V.mul(v1, 1 / sp), want = V.norm(V.sub(b.target, b.pos)), ang = V.angle(cur, want), mx = (gLim * G0 / sp) * dt;
    v1 = V.mul(ang <= mx || ang < 1e-6 ? want : rotV(cur, V.norm(V.cross(cur, want)), mx), sp);
  } else if (b.isSub && b.isSkeetCanister) {
    // 1단계 BLU-108 / SPBE-K 스키트 캐니스터: 낙하산 감속 하강하며 표적 상공으로 수평 활강·분산 이동
    const chuteSpd = B.subChuteSpd || 46;
    if (v1[1] < -chuteSpd) v1[1] += ( -chuteSpd - v1[1] ) * Math.min(1, dt * 3.8);
    if (!b.skeetTarget || !b.skeetTarget.alive) {
      const near = cbuCollectSmartTargets(W, b.pos, B.subSeekRange || 360);
      b.skeetTarget = near.length ? near[(b.skeetIdx || 0) % near.length] : null;
    }
    if (b.skeetTarget && b.skeetTarget.alive) {
      const dx = b.skeetTarget.pos[0] - b.pos[0];
      const dz = b.skeetTarget.pos[2] - b.pos[2];
      const hd = Math.hypot(dx, dz);
      if (hd > 12) {
        const desHoriz = Math.min(95, hd * 1.15);
        const wantVx = (dx / hd) * desHoriz, wantVz = (dz / hd) * desHoriz;
        const steerK = Math.min(1, dt * 3.2);
        v1[0] += (wantVx - v1[0]) * steerK;
        v1[2] += (wantVz - v1[2]) * steerK;
      }
    }
  } else if (b.isSub && b.smartSub) {
    // 2단계 고속 EFP(또는 지능형 자탄): 28G 정밀 탑어택 능동 유도!
    const seekR = b.isEfp ? (B.efpSeekRange || 260) : (B.subSeekRange || 165);
    if (!b.skeetTarget || !b.skeetTarget.alive) {
      const near = cbuCollectSmartTargets(W, b.pos, seekR);
      b.skeetTarget = near.length ? near[0] : null;
    }
    if (b.skeetTarget && b.skeetTarget.alive) {
      const gLim = b.isEfp ? (B.efpGmax || 28.0) : (B.subGmax || 14.0);
      const sp = b.isEfp ? (B.efpSpd || 420) : Math.max(85, V.len(v1));
      const tPos = (b.skeetTarget.vel && b.isEfp)
        ? V.madd(b.skeetTarget.pos, b.skeetTarget.vel, V.dist(b.pos, b.skeetTarget.pos) / sp)
        : b.skeetTarget.pos;
      const cur = V.norm(v1), want = V.norm(V.sub(tPos, b.pos));
      const ang = V.angle(cur, want), mx = (gLim * G0 / sp) * dt;
      v1 = V.mul(ang <= mx || ang < 1e-6 ? want : rotV(cur, V.norm(V.cross(cur, want)), mx), sp);
    }
  }
  const p1 = V.madd(b.pos, v1, dt);
  const h0 = b.pos[1] - terrainH(b.pos[0], b.pos[2]), h1 = p1[1] - terrainH(p1[0], p1[2]);
  if (!b.isSub && ((b.t * 12) | 0) !== (((b.t - dt) * 12) | 0)) { b.trail.push(b.pos.slice()); if (b.trail.length > 40) b.trail.shift(); }
  else if (b.isSub && ((b.t * 25) | 0) !== (((b.t - dt) * 25) | 0)) { b.trail.push(b.pos.slice()); if (b.trail.length > (b.isEfp ? 14 : 10)) b.trail.shift(); }

  // 1단계: CBU-87 / RBK-500 / BL755 / CBU-105 / PBK-500U 디스펜서 공중 개방 (고증 개방고도 420~700m AGL)
  if (B.cluster && !b.isSub) {
    const burstH = B.burstAGL || 520;
    if ((b.t >= 0.35 && v1[1] < 0 && h1 <= burstH) || h1 <= 0) {
      const bp = h1 <= 0 ? [p1[0], terrainH(p1[0], p1[2]) + Math.min(90, Math.max(40, h0)), p1[2]] : p1;
      cbuAirburst(W, b, bp);
      return;
    }
  }

  // 2단계: BLU-108 / SPBE-K 스키트 캐니스터 → 95m AGL 도달 시(또는 표적 직상공 포착 시) 4발 EFP 분리 사출!
  if (b.isSub && b.isSkeetCanister) {
    const splitH = B.efpSplitAGL || 95;
    const overTgt = !!(b.skeetTarget && b.skeetTarget.alive && Math.hypot(b.skeetTarget.pos[0] - p1[0], b.skeetTarget.pos[2] - p1[2]) <= 85 && h1 <= splitH + 45);
    if ((b.t >= 0.35 && (h1 <= splitH || overTgt)) || h1 <= 15) {
      const sp = [p1[0], Math.max(terrainH(p1[0], p1[2]) + 28, p1[1]), p1[2]];
      cbuSkeetSplitEfp(W, b, sp);
      return;
    }
  }

  // EFP / Skeet 자탄 / 아군 은닉 정밀유도탄: 표적 직격 근접신관 체크
  let skeetDirectHit = false;
  let guidedDirectHit = false;
  if (b.isSub && b.smartSub && !b.isSkeetCanister && b.skeetTarget && b.skeetTarget.alive) {
    const dT = V.dist(p1, b.skeetTarget.pos);
    if (dT <= Math.max(b.isEfp ? 16 : 12, (b.skeetTarget.radius || 0) + (b.isEfp ? 10 : 8))) skeetDirectHit = true;
  } else if (b.stealthGuided && b.targetEntity && b.targetEntity.alive) {
    const dT = V.dist(p1, b.targetEntity.pos);
    if (dT <= Math.max(28, (b.targetEntity.radius || 0) + 14)) guidedDirectHit = true;
  }

  if (h1 <= 0 || skeetDirectHit || guidedDirectHit) {
    b.alive = false;
    const f = (!skeetDirectHit && !guidedDirectHit && h0 > h1) ? clamp(h0 / (h0 - h1), 0, 1) : 1;
    const hitPt = skeetDirectHit
      ? b.skeetTarget.pos.slice()
      : (guidedDirectHit ? b.targetEntity.pos.slice() : V.madd(b.pos, V.sub(p1, b.pos), f));
    if (b.type === 'b61') { W.b61ImpactPos = hitPt; return; } // B61-12는 지연 신관 타이머(W.b61DetonationT) 만료 시 기폭
    if (b.isSub) {
      W.fx.push({ type: 'boom', pos: hitPt.slice(), t: b.isEfp ? 0.32 : 0.25, big: false });
      const subR = b.isEfp ? (B.efpRadius || 15) : (B.subRadius || 38);
      const subD = b.isEfp ? (B.efpDmg || 115) : (B.subDmg || 145);
      const hitCap = b.isEfp ? (B.maxEfpHitsPerTgt || 6) : (B.maxHitsPerTgt || 5);
      const subWingMul = b.wingMul != null ? b.wingMul : (b.fromWing ? 0.5 : 1.0);
      const subLabel = B.subLabel || (B.smartSub ? ' BLU-108 EFP' : ' BLU-97/B 자탄');
      let hit = 0;
      for (const g of [...W.ground, ...((W.sub && W.sub.alive && !W.sub.submerged) ? (W.sub.parts || []) : []), ...((W.xanxus && W.xanxus.alive) ? (W.xanxus.parts || []).filter((p) => p.alive) : []), ...((W.chandelier && W.chandelier.alive) ? (W.chandelier.parts || []).filter((p) => p.alive) : []), ...((W.stonehenge && W.stonehenge.alive) ? (W.stonehenge.parts || []).filter((p) => p.alive) : []), ...W.allies]) {
        if (!g.alive) continue;
        const d = V.dist(g.pos, hitPt);
        if (d > subR + (g.radius || 0)) continue;
        const resMul = g.isSubPart ? subBombResistMul(b.type) : 1.0;
        const matchMul = (typeof getWeaponMatchupMul === 'function') ? getWeaponMatchupMul(b.type, g) : 1.0;
        // 동일 집속탄 투하에서 한 표적에 과도한 자탄/EFP가 중첩될 경우 감쇠 적용 (벨붕 방지, 광역 제압 본연 유지)
        const prevHits = b.clusterHitMap ? (b.clusterHitMap.get(g) || 0) : 0;
        const stackMul = prevHits < hitCap ? 1.0 : (B.highAltCluster ? 0.15 : 0.25);
        if (b.clusterHitMap) b.clusterHitMap.set(g, prevHits + 1);
        hurt(W, g, subD * (1 - 0.35 * clamp(d / subR, 0, 1)) * resMul * subWingMul * matchMul * stackMul, B.name + (b.fromWing ? `${subLabel} (아군)` : subLabel));
        if (!g.friendly) hit++;
      }
      if (!b.fromWing && b.masterSub && hit > 0 && W.stats && W.stats.hits) W.stats.hits.bomb++;
      return;
    }
    bombExplode(W, b, hitPt);
    if (W.mission === 5.6 && typeof onM56BombImpact === 'function') onM56BombImpact(W, hitPt, b);
    return;
  }
  b.pos = p1; b.vel = v1;
}

function calcSdbMaxRange(P, tgtY) {
  const S = sdbSpec(P);
  const spd = V.len(P.vel);
  const hDiff = Math.max(80, P.pos[1] - (tgtY != null ? tgtY : terrainH(P.pos[0], P.pos[2])));
  if (P.hasAasm || P.hasSpear3 || (S && S.rocketBoostRange)) {
    // AASM Hammer / MBDA SPEAR 3: 추진 부스터·소형 터보젯으로 초저공·저속에서도 높은 기본 스탠드오프 사거리 보장
    const rocketBase = S.rocketBoostRange || 25500;
    const altBonus = hDiff * (P.hasSpear3 ? 4.2 : 3.0);
    const spdBonus = Math.max(0, spd - 110) * (P.hasSpear3 ? 42 : 32);
    return clamp(rocketBase + altBonus + spdBonus, rocketBase, S.maxCapRange || 42000);
  }
  const glideFromAlt = hDiff * S.glideLD * 0.78;
  const speedBoost = Math.max(0, (spd * spd - 160 * 160) / (2 * G0)) * (P.hasB61_13 ? 2.6 : P.hasGbu31 ? 1.8 : 3.2);
  const minCap = P.hasB61_13 ? 3800 : P.hasGbu31 ? 2500 : 3500;
  return clamp(glideFromAlt + speedBoost, minCap, S.maxCapRange);
}

function resolveSdbPoint(W, P, rawPt, idx) {
  const S = sdbSpec(P);
  let pt = rawPt.slice(), entity = null, label = `TGT #${(idx || 0) + 1}`;
  let bestG = null, bestD = 1500;
  const sdbPool = [...W.ground, ...((W.sub && W.sub.alive && !W.sub.submerged) ? (W.sub.parts || []) : []), ...((W.xanxus && W.xanxus.alive) ? (W.xanxus.parts || []).filter((p) => p.alive) : []), ...((W.chandelier && W.chandelier.alive) ? (W.chandelier.parts || []).filter((p) => p.alive) : []), ...((W.stonehenge && W.stonehenge.alive) ? (W.stonehenge.parts || []).filter((p) => p.alive) : [])];
  for (const g of sdbPool) {
    if (!g.alive || g.friendly) continue;
    const d = Math.hypot(g.pos[0] - pt[0], g.pos[2] - pt[2]);
    if (d < bestD) { bestG = g; bestD = d; }
  }
  if (bestG) {
    entity = bestG;
    pt = bestG.pos.slice();
    label = bestG.name || (bestG.kind === 'silo' ? 'SILO' : bestG.kind.toUpperCase());
  }
  const maxR = calcSdbMaxRange(P, pt[1]);
  const d = Math.hypot(pt[0] - P.pos[0], pt[2] - P.pos[2]);
  const asmNoMin = !!(W && W.mpAsmState && W.mpAsmState.active);
  const ok = d <= maxR && (asmNoMin || d >= S.minRange) && !P.onGround;
  return { pt, entity, label, d, maxRange: maxR, ok, rawPt };
}

function getSdbSolution(W, P) {
  if (!P || !P.alive || !P.hasSdb) return null;
  const S = sdbSpec(P);
  if (P.sdbPts && P.sdbPts.length > 0) {
    const targets = P.sdbPts.map((rp, idx) => resolveSdbPoint(W, P, rp, idx));
    const inRangeList = targets.filter((t) => t.ok);
    const maxD = Math.max(...targets.map((t) => t.d));
    const maxR = calcSdbMaxRange(P, targets[0].pt[1]);
    return {
      multi: true,
      targets,
      inRangeCount: inRangeList.length,
      totalCount: targets.length,
      ok: inRangeList.length > 0,
      pt: targets[0].pt,
      entity: targets[0].entity,
      d: maxD,
      maxRange: maxR,
      mode: `MULTI-GPS (${inRangeList.length}/${targets.length})`,
      label: `${targets.length}개 타겟 지정됨`
    };
  }

  let pt = null, label = '', entity = null, mode = 'NONE';
  const dir = P.seekDir || P.f;
  let best = null, bestScore = Infinity;
  const sdbPool = [...W.ground, ...((W.sub && W.sub.alive && !W.sub.submerged) ? (W.sub.parts || []) : []), ...((W.xanxus && W.xanxus.alive) ? (W.xanxus.parts || []).filter((p) => p.alive) : []), ...((W.chandelier && W.chandelier.alive) ? (W.chandelier.parts || []).filter((p) => p.alive) : []), ...((W.stonehenge && W.stonehenge.alive) ? (W.stonehenge.parts || []).filter((p) => p.alive) : [])];
  for (const g of sdbPool) {
    if (!g.alive || g.friendly) continue;
    const rel = V.sub(g.pos, P.pos), d = V.len(rel);
    const ang = V.angle(rel, dir);
    if (ang > S.autoSnapConeDeg * D2R) continue;
    const inFlight = (W.sdbs || []).filter((m) => m.alive && m.targetEntity === g).length;
    const score = ang * 18000 + d * 0.35 + inFlight * 12000;
    if (score < bestScore) { best = g; bestScore = score; }
  }
  if (best) {
    entity = best;
    pt = best.pos.slice();
    mode = P.hasB61_13 ? 'NUKE-GPS' : P.hasSpear3 ? 'TRI-AUTO' : P.hasJsow ? 'JSOW-AUTO' : P.hasAasm ? 'IIR-AUTO' : P.hasGbu31 ? 'EOTS-AUTO' : 'AUTO-TGT';
    label = best.name || (best.kind === 'silo' ? 'SILO' : best.kind.toUpperCase());
  }

  const maxR = calcSdbMaxRange(P, pt ? pt[1] : 0);
  const maxPinCnt = getSdbPinCap(P);
  if (!pt) return { ok: false, maxRange: maxR, mode: 'NO TGT', label: `맵(M) 좌표 지정(최대 ${maxPinCnt}개) 또는 전방 표적 조준 필요` };
  const d = Math.hypot(pt[0] - P.pos[0], pt[2] - P.pos[2]);
  const asmNoMin = !!(W && W.mpAsmState && W.mpAsmState.active);
  const inRange = d <= maxR && (asmNoMin || d >= S.minRange) && !P.onGround;
  return { multi: false, ok: inRange, pt, entity, d, maxRange: maxR, mode, label };
}

function launchSingleSdb(W, P, tgtPt, tgtEntity, idxOffset) {
  const S = sdbSpec(P);
  const side = (P.bombSide = -(P.bombSide || 1));
  const bayIdx = idxOffset || 0;
  const glideKey = P.hasB61_13 ? 'b61_13' : P.hasSpear3 ? 'spear3' : P.hasJsow ? 'jsow' : P.hasKggb ? 'kggb' : P.hasLs6 ? 'ls6' : P.hasUmpk1500 ? 'umpk1500' : P.hasUmpk500 ? 'umpk500' : P.hasAasm ? 'aasm' : P.hasGbu32 ? 'gbu32' : P.hasGbu31 ? 'gbu31' : 'sdb';
  const bombType = P.hasB61_13 ? 'b61_13' : P.hasSpear3 ? 'spear3' : P.hasJsow ? 'jsow' : P.hasAasm ? 'aasm' : P.hasGbu31 ? 'gbu31' : glideKey;
  const relGlide = consumePylonStore(P, 'glide', glideKey, side);
  const sMnt = (typeof resolveWeaponLaunchMount === 'function')
    ? resolveWeaponLaunchMount(P, 'sdb', glideKey, relGlide, side)
    : null;
  const pos = sMnt ? V.madd(sMnt.pos, P.u, -(bayIdx % 3) * 0.14) : V.madd(V.madd(V.madd(P.pos, P.r, side * (1.0 + (bayIdx % 2) * 0.5)), P.u, -1.1 - (bayIdx * 0.12)), P.f, (1.5 - (bayIdx % 4)) * 0.8);
  const isPowered = !!(P.hasAasm || P.hasSpear3 || (S && S.boostAccel));
  const initBoost = isPowered ? V.mul(P.f, 35) : [0, 0, 0];
  const vel = V.add(V.add(V.add(P.vel.slice(), initBoost), sMnt ? (sMnt.ejectVel || [0, 0, 0]) : [0, 0, 0]), [side * (1.0 + (bayIdx % 3) * 0.4), isPowered ? -0.8 : (-2.0 - (bayIdx % 3) * 0.5), 0]);
  if (!W.sdbs) W.sdbs = [];
  const sdbObj = {
    id: ++_id, type: bombType, name: S.name, spec: S, owner: P,
    hp: S.hp, hpMax: S.hp, radius: P.hasB61_13 ? 5.2 : P.hasGbu31 ? 4.5 : 3, hitRadius: S.hitRadius,
    pos, vel, mountType: sMnt ? sMnt.mountType : 'underwing', stationId: sMnt ? sMnt.stationId : null,
    target: tgtPt.slice(), targetEntity: tgtEntity || null,
    wingsOpen: false, rocketBoosting: isPowered, phase: 'DEPLOY', t: 0, alive: true, trail: []
  };
  W.sdbs.push(sdbObj);
  if (W.isMultiplayer && typeof window !== 'undefined' && window.MP_NET && window.MP_NET.isActive()) {
    const mpBombId = `sdb_${sdbObj.id}_${Math.round((W.t || 0) * 1000)}`;
    sdbObj.mpBombId = mpBombId;
    window.MP_NET.sendWeaponFire({
      kind: 'sdb',
      wpnKey: bombType,
      origin: pos.slice(),
      vel: vel.slice(),
      target: tgtPt.slice(),
      bombId: mpBombId,
      isNuke: isNukeBombObj(sdbObj),
    });
  }
  P.st.sdb--;
  if (P.variantAmmo && P.variantAmmo.glide && P.variantAmmo.glide[glideKey] > 0) P.variantAmmo.glide[glideKey]--;
  if (relGlide && relGlide.zone === 'external' && S && S.lb >= 400 && typeof applyStoreReleaseRollImpulse === 'function') {
    applyStoreReleaseRollImpulse(P, S.lb, relGlide.arm < 0 ? -1 : relGlide.arm > 0 ? 1 : side, Math.abs(relGlide.arm));
  }
  W.stats.launched++;
  if (W.stats && W.stats.shotsFired) {
    if ((P.hasGbu31 && !P.hasAasm) || P.hasB61_13) W.stats.shotsFired.bomb++;
    else W.stats.shotsFired.agm++;
  }
  consumeAsmSpeedBoost(W);
}

function fireSdb(W) {
  const P = W.player; if (!P.alive) return;
  const S = sdbSpec(P);
  if ((P.st.sdb || 0) <= 0) { msg(W, `${S.name} 소진`, 1.5); return; }
  if (P.onGround) { msg(W, '지상에서는 투하 불가', 1.5); return; }
  const sol = getSdbSolution(W, P);
  if (!sol || (!sol.pt && !sol.multi)) {
    msg(W, `${S.name}: 맵(M)에서 표적을 찍거나 전방 ±${S.autoSnapConeDeg}° 내 지상 표적을 바라보세요`, 2);
    return;
  }

  const wTag = P.hasB61_13 ? 'B61-13 NUKE' : P.hasSpear3 ? 'SPEAR 3' : P.hasJsow ? 'JSOW' : P.hasKggb ? 'KGGB' : P.hasAasm ? 'AASM HAMMER' : P.hasGbu31 ? 'JDAM' : 'SDB';
  const guideTxt = P.hasB61_13
    ? 'INS/GPS 전술핵 활공 유도 (치명 9.0km · 충격파 14.5km — 안전 이탈 권고)'
    : P.hasSpear3
      ? '소형 터보젯 추진 및 삼중모드 INS/GPS'
      : P.hasAasm
        ? '로켓 부스터 점화 및 INS/GPS+IIR'
        : 'INS/GPS';

  // [다중 표적 동시 일제 투하 모드 (MULTI-GPS SALVO)]
  if (sol.multi) {
    const readyList = sol.targets.filter((t) => t.ok);
    const outList = sol.targets.filter((t) => !t.ok);
    if (readyList.length === 0) {
      const minD = (Math.min(...sol.targets.map((t) => t.d)) / 1000).toFixed(1);
      msg(W, `${S.name}: 지정된 ${sol.totalCount}개 타겟 모두 투하 가능 사거리(${(sol.maxRange / 1000).toFixed(1)}km) 밖입니다! (최단 표적 ${minD}km — 고도·속도를 높이거나 더 접근하세요)`, 2.8);
      return;
    }
    const fireCount = Math.min(P.st.sdb, readyList.length);
    for (let i = 0; i < fireCount; i++) {
      const t = readyList[i];
      launchSingleSdb(W, P, t.pt, t.entity, i);
    }
    const remainingTargets = readyList.slice(fireCount).concat(outList);
    P.sdbPts = remainingTargets.map((t) => t.rawPt);
    P.kh29Pt = P.sdbPts.length ? P.sdbPts[P.sdbPts.length - 1].slice() : null;

    call(W, `${wTag} SALVO AWAY x${fireCount}`, P.hasB61_13 ? '#ff9e44' : '#7dff8a');
    msg(W, `${S.name} ${fireCount}발 동시 일제 발사! ${guideTxt}로 정밀 유도됩니다${P.sdbPts.length ? ' (사거리 밖 잔여 핀 ' + P.sdbPts.length + '개 유지)' : ''}`, 3.8);
    return;
  }

  // [단일 전방 자동 포착 모드 (AUTO-TGT / EOTS-AUTO / IIR-AUTO / NUKE-GPS)]
  if (!sol.ok) {
    if (sol.d > sol.maxRange) {
      msg(W, `${S.name}: 사거리 부족! (거리 ${(sol.d / 1000).toFixed(1)}km > 현재 사거리 ${(sol.maxRange / 1000).toFixed(1)}km — 더 접근하세요)`, 2.5);
    } else {
      msg(W, `${S.name}: 최소 사거리(${S.minRange}m) 이내입니다`, 1.5);
    }
    return;
  }

  launchSingleSdb(W, P, sol.pt, sol.entity, 0);
  call(W, `${wTag} AWAY [${sol.mode}]`, P.hasB61_13 ? '#ff9e44' : '#7dff8a');
  msg(W, `${S.name} 발사 [${sol.label}] — ${guideTxt}로 목표까지 정밀 타격합니다`, 3.5);
}

function stepTacticalNukeWave(W, dt) {
  if (!W || !W.nukeWave || !W.nukeWave.isTacticalB6113) return;
  const nw = W.nukeWave;
  const P = W.player;
  nw.t += dt;
  nw.r += nw.spd * dt;
  if (P && P.alive && !nw.hitPlayer) {
    const dPlayer = V.dist(P.pos, nw.pos);
    if (nw.r >= dPlayer) {
      nw.hitPlayer = true;
      if (dPlayer <= nw.lethalR) {
        if (!W.god && !W.arenaGod) {
          call(W, 'CAUGHT IN B61-13 NUCLEAR BLAST', '#f44');
          killAc(W, P, `B61-13 전술핵 치명 반경(${(nw.lethalR / 1000).toFixed(1)}km) 내 피폭`);
        }
      } else if (dPlayer <= nw.maxR) {
        const shk = clamp(1 - (dPlayer - nw.lethalR) / Math.max(1, nw.maxR - nw.lethalR), 0.12, 1);
        if (P.w) { P.w[0] += rsym(1.5) * shk; P.w[2] += rsym(2.2) * shk; }
        if (!W.god && !W.arenaGod) hurt(W, P, Math.round(30 * shk), 'B61-13 전술핵 외곽 충격파');
        call(W, 'B61-13 SHOCKWAVE IMPACT', '#fa4');
      } else {
        call(W, 'B61-13 SAFE SEPARATION', '#7dff8a');
      }
    }
  }
  if (nw.r > nw.maxR * 1.35) W.nukeWave = null;
}

function sdbExplode(W, a, pos) {
  pos = pos || (a && a.pos) || [0, 0, 0];
  const S = a.spec || SDB;
  a.alive = false;
  const pool = [...W.bombers, ...W.escorts, ...W.ground, ...((W.sub && W.sub.alive && !W.sub.submerged) ? (W.sub.parts || []) : []), ...((W.xanxus && W.xanxus.alive) ? (W.xanxus.parts || []).filter((p) => p.alive) : []), ...((W.chandelier && W.chandelier.alive) ? (W.chandelier.parts || []).filter((p) => p.alive) : []), ...((W.stonehenge && W.stonehenge.alive) ? (W.stonehenge.parts || []).filter((p) => p.alive) : []), ...W.allies];

  // B61-13 전술핵 활공폭탄: 실제 3차원 거리 기반 정직한 광역 핵폭발 (치명 9.0km / 충격파 14.5km — 맵 전체 강제 즉사 없음)
  if (a.type === 'b61_13' || S.isNukeGlide) {
    const lethalR = S.lethalRadius || 9000;
    const shockR = S.shockwaveRadius || 14500;
    W.flash = Math.max(W.flash || 0, 1.45);
    W.fx.push({ type: 'boom', pos: pos.slice(), t: 0, big: true, dur: 4.5 });
    W.nukeWave = {
      pos: pos.slice(),
      r: 120,
      maxR: shockR,
      lethalR,
      spd: 1200,
      t: 0,
      hitPlayer: false,
      isTacticalB6113: true,
      name: S.name,
    };
    let hit = 0;
    const nukeEventId = `b61_${Math.round((W.t || 0) * 1000)}_${Math.round(pos[0])}_${Math.round(pos[2])}`;
    const hitBaseTeams = new Set();
    for (const A of pool) {
      if (!A || !A.alive) continue;
      if (A.mpBaseTeam) {
        if (hitBaseTeams.has(A.mpBaseTeam)) continue;
      }
      const d = V.dist(A.pos, pos);
      const effR = A.radius || 0;
      if (d > shockR + effR) continue;
      if (A.mpBaseTeam) hitBaseTeams.add(A.mpBaseTeam);
      let dmg = 0;
      let cause = 'B61-13 전술핵 열폭풍';
      if (d <= lethalR + effR) {
        const frac = clamp(d / Math.max(1, lethalR), 0, 1);
        dmg = Math.round(18000 - 13800 * frac);
      } else {
        const frac = clamp((d - lethalR) / Math.max(1, shockR - lethalR), 0, 1);
        dmg = Math.round(1400 * (1 - 0.90 * frac));
        cause = 'B61-13 전술핵 외곽 충격파';
      }
      hurt(W, A, dmg, cause, { by: 'player', type: 'b61_13', isNuke: true, nukeEventId });
      if (!A.friendly) hit++;
    }
    // 치명 핵반경 내 비행 중인 적 미사일·SAM만 정직하게 소멸
    for (const s of (W.sams || [])) {
      if (s.alive && V.dist(s.pos, pos) <= lethalR) s.alive = false;
    }
    for (const m of (W.missiles || [])) {
      if (m.alive && m.owner !== W.player && V.dist(m.pos, pos) <= lethalR) m.alive = false;
    }
    if (hit > 0 && W.stats && W.stats.hits) W.stats.hits.bomb++;
    call(W, `B61-13 DETONATION (${hit} TARGETS IN BLAST)`, '#ff9e44');
    msg(W, `☢ ${S.name} 착탄 기폭! 치명 ${(lethalR / 1000).toFixed(1)}km · 충격파 ${(shockR / 1000).toFixed(1)}km 내 ${hit}개 표적 피폭`, 4.2);
    return;
  }

  W.fx.push({ type: 'boom', pos: pos.slice(), t: 0, big: true });
  let hit = 0;
  const hitBaseTeams = new Set();
  for (const A of pool) {
    if (!A.alive) continue;
    if (A.mpBaseTeam && hitBaseTeams.has(A.mpBaseTeam)) continue;
    const d = V.dist(A.pos, pos);
    if (d > S.radius + (A.radius || 0)) continue;
    if (A.mpBaseTeam) hitBaseTeams.add(A.mpBaseTeam);
    const k = clamp(d / S.radius, 0, 1);
    const resMul = A.isSubPart ? subBombResistMul(a.type) : 1.0;
    const matchMul = (typeof getWeaponMatchupMul === 'function') ? getWeaponMatchupMul(a.type || 'sdb', A) : 1.0;
    const dmg = (A.kind === 'ship' ? S.dmg : S.dmg * (1 - 0.35 * k)) * resMul * matchMul;
    hurt(W, A, dmg, S.name, { by: 'player', type: a.type || 'sdb' });
    if (!A.friendly) hit++;
  }
  if (hit > 0 && W.stats && W.stats.hits) {
    if (a.type === 'gbu31') W.stats.hits.bomb++;
    else W.stats.hits.agm++;
  }
  if (!hit) msg(W, `${S.name} 착탄 폭발`, 2);
}

function stepSdbBomb(W, a, dt) {
  const S = a.spec || SDB;
  a.t += dt;
  const prevPos = a.pos.slice();

  if (a.targetEntity && a.targetEntity.alive) {
    a.target = a.targetEntity.pos.slice();
  }
  const tgtPos = [a.target[0], Math.max(0, terrainH(a.target[0], a.target[2])), a.target[2]];
  if (a.targetEntity && a.targetEntity.alive) tgtPos[1] = a.targetEntity.pos[1];

  let spd = V.len(a.vel) || 1;
  let dir = V.mul(a.vel, 1 / spd);
  const dx = tgtPos[0] - a.pos[0], dz = tgtPos[2] - a.pos[2];
  const horizDist = Math.hypot(dx, dz);
  const hDir = horizDist > 1 ? [dx / horizDist, 0, dz / horizDist] : [dir[0], 0, dir[2]];

  const isAasm = a.type === 'aasm' || !!S.boostAccel;
  const boosting = isAasm && a.t >= S.deployT && a.t < (S.boostDur || 16.0);
  a.rocketBoosting = boosting;

  if (a.t < S.deployT) {
    a.phase = 'DEPLOY';
    a.vel[1] -= G0 * (isAasm ? 0.35 : 0.75) * dt;
  } else {
    if (!a.wingsOpen) a.wingsOpen = true;
    const altAboveTgt = a.pos[1] - tgtPos[1];

    if (horizDist <= S.diveDist || (!boosting && altAboveTgt > horizDist * 0.85)) {
      a.phase = 'DIVE';
      const wantDir = V.norm(V.sub([tgtPos[0], tgtPos[1] + 1.5, tgtPos[2]], a.pos));
      const ang = Math.acos(clamp(V.dot(dir, wantDir), -1, 1));
      const maxTurn = S.turn * 1.45 * D2R * dt;
      dir = ang <= maxTurn ? wantDir : rotV(dir, V.norm(V.cross(dir, wantDir)), maxTurn);
      const diveSin = -dir[1];
      const boostAcc = boosting ? (S.boostAccel || 135) : 0;
      const maxDiveSpd = isAasm ? (S.maxBoostSpd || 540) : 420;
      spd = clamp(spd + (boostAcc + G0 * diveSin - 0.00014 * spd * spd) * dt, S.minGlideSpd, maxDiveSpd);
      a.vel = V.mul(dir, spd);
    } else {
      a.phase = boosting ? 'BOOST' : 'GLIDE';
      let maxTerr = Math.max(0, terrainH(a.pos[0], a.pos[2]));
      for (const lookD of [400, 900, 1600, 2400]) {
        if (lookD > horizDist) break;
        const lx = a.pos[0] + hDir[0] * lookD, lz = a.pos[2] + hDir[2] * lookD;
        maxTerr = Math.max(maxTerr, terrainH(lx, lz));
      }
      // AASM 로켓 부스트 중에는 저공에서 발사해도 순항 고도(표적+320m 또는 지형+140m)로 상승·유지하며 미사일처럼 고속 비행!
      let reqSlope;
      if (boosting) {
        const cruiseY = Math.max(tgtPos[1] + 280, maxTerr + S.terrainMargin + 60);
        reqSlope = clamp((cruiseY - a.pos[1]) / Math.max(horizDist * 0.35, 600), -0.15, 0.28);
      } else {
        reqSlope = clamp((tgtPos[1] + 35 - a.pos[1]) / Math.max(horizDist, 1), -0.22, -0.045);
      }
      let wantVy = spd * reqSlope;
      if (a.pos[1] < maxTerr + S.terrainMargin) {
        wantVy = Math.max(wantVy, boosting ? 65 : 25);
      }
      const wantDir = V.norm([hDir[0], wantVy / Math.max(spd, 1), hDir[2]]);
      const ang = Math.acos(clamp(V.dot(dir, wantDir), -1, 1));
      const maxTurn = S.turn * (boosting ? 1.25 : 1.0) * D2R * dt;
      dir = ang <= maxTurn ? wantDir : rotV(dir, V.norm(V.cross(dir, wantDir)), maxTurn);

      if (boosting) {
        spd = Math.min(S.maxBoostSpd || 520, spd + (S.boostAccel || 135) * dt);
      } else {
        const sinGamma = -dir[1];
        const dragDecel = (G0 / S.glideLD) * (spd / 230);
        spd = Math.max(S.minGlideSpd, spd + (G0 * sinGamma - dragDecel) * dt);
      }
      a.vel = V.mul(dir, spd);
    }
  }

  a.pos = V.madd(a.pos, a.vel, dt);
  if (((a.t * 15) | 0) !== (((a.t - dt) * 15) | 0)) {
    a.trail.push(a.pos.slice());
    if (a.trail.length > 40) a.trail.shift();
  }

  const scTgt = segClosest(V.sub(tgtPos, prevPos), V.mul(a.vel, -1), dt);
  if (scTgt.dist <= 16) {
    sdbExplode(W, a, tgtPos);
    return;
  }
  const sdbPool = [...W.ground, ...((W.sub && W.sub.alive && !W.sub.submerged) ? (W.sub.parts || []) : []), ...((W.xanxus && W.xanxus.alive) ? (W.xanxus.parts || []).filter((p) => p.alive) : []), ...((W.chandelier && W.chandelier.alive) ? (W.chandelier.parts || []).filter((p) => p.alive) : []), ...((W.stonehenge && W.stonehenge.alive) ? (W.stonehenge.parts || []).filter((p) => p.alive) : [])];
  for (const g of sdbPool) {
    if (!g.alive) continue;
    const d0 = V.sub(g.pos, prevPos), sc = segClosest(d0, V.sub(g.vel || ZERO, a.vel), dt);
    if (sc.dist <= (g.radius || 12) + 8) {
      sdbExplode(W, a, g.pos);
      return;
    }
  }
  const gh = terrainH(a.pos[0], a.pos[2]);
  if (a.pos[1] <= gh) {
    sdbExplode(W, a, a.pos.slice());
    return;
  }
  if (a.t > S.life) a.alive = false;
}

function agmPoint(pos, dir, maxD) {
  maxD = maxD || 26000;
  const step = 60;
  const W = (typeof window !== 'undefined' && window.W) ? window.W : null;
  let prevH = pos[1] - terrainH(pos[0], pos[2]), prevP = pos;
  for (let d = step; d <= maxD; d += step) {
    const p = V.madd(pos, dir, d);
    if (W && W.mission === 10 && W.chandelier && W.chandelier.alive && typeof hitChandelierStructure === 'function' && hitChandelierStructure(W, p, 0)) {
      return p;
    }
    const h = p[1] - terrainH(p[0], p[2]);
    if (h <= 0) { const f = prevH > h ? clamp(prevH / (prevH - h), 0, 1) : 1; return V.madd(prevP, V.sub(p, prevP), f); }
    prevH = h; prevP = p;
  }
  return null;
}

function launchAgm(W, owner, point, specOpt, relOpt, fallbackSide) {
  const S = specOpt || (owner && typeof agmSpec === 'function' ? agmSpec(owner) : AGM);
  let targetEntity = null, bestD = (S && S.trackSnapRange) || AGM.trackSnapRange || 450;
  const candPool = [
    ...(W.ground || []),
    ...((W.sub && W.sub.alive && !W.sub.submerged) ? (W.sub.parts || []) : []),
    ...((W.xanxus && W.xanxus.alive) ? (W.xanxus.parts || []) : []),
    ...((W.chandelier && W.chandelier.alive) ? (W.chandelier.parts || []) : []),
    ...((W.stonehenge && W.stonehenge.alive) ? (W.stonehenge.parts || []) : []),
  ];
  for (const p of candPool) {
    if (!p || !p.alive || p.friendly) continue;
    const d = V.dist(p.pos, point);
    if (d < bestD) { bestD = d; targetEntity = p; }
  }
  const fromWing = !!(owner && owner.kind !== 'player');
  const side = fallbackSide || (owner.bombSide = -(owner.bombSide || 1));
  const mnt = (typeof resolveWeaponLaunchMount === 'function')
    ? resolveWeaponLaunchMount(owner, 'agm', (S && S.key) || 'agm', relOpt || null, side)
    : null;
  const pos = mnt ? mnt.pos : V.madd(owner.pos, owner.u, -0.6);
  const vel = V.add(V.madd(owner.vel, owner.f, 10), mnt ? (mnt.ejectVel || [0, 0, 0]) : [0, 0, 0]);
  const a = { id: ++_id, fromWing, spec: S, pos, vel, mountType: mnt ? mnt.mountType : 'underwing', stationId: mnt ? mnt.stationId : null, t: 0, alive: true, burning: true, target: targetEntity ? targetEntity.pos.slice() : point.slice(), targetEntity, trail: [] };
  W.agms.push(a); if (!fromWing) W.stats.launched++;
  return a;
}

function fireAgm(W) {
  const P = W.player; if (!P.alive) return;
  const S = agmSpec(P);
  const agmVaKey = P.agmKind || 'agm';
  if ((P.st.agm || 0) <= 0 || (P.variantAmmo && P.variantAmmo.agm && P.variantAmmo.agm[agmVaKey] != null && P.variantAmmo.agm[agmVaKey] <= 0)) { msg(W, S.name + ' 소진', 1.5); return; }
  if (!P.agmPt) { msg(W, S.name + ': 조준 지점 없음', 1.5); return; }
  const dist = P.agmDist != null ? P.agmDist : V.dist(P.agmPt, P.pos);
  if (dist > S.range) { msg(W, S.name + ': 사거리 초과 (' + (S.range / 1000) + 'km)', 1.5); return; }
  if (P.agmKind === 'kab500' || P.agmKind === 'walleye') {   // KAB-500 / AGM-62 Walleye: 추진기관 없이 낙하·활공하는 광학유도 폭탄
    const bType = P.agmKind === 'walleye' ? 'walleye' : 'kab500';
    const side = (P.bombSide = -(P.bombSide || 1));
    P.st.agm--;
    if (P.variantAmmo && P.variantAmmo.agm && P.variantAmmo.agm[bType] != null) P.variantAmmo.agm[bType] = Math.max(0, P.variantAmmo.agm[bType] - 1);
    const relK = consumePylonStore(P, bType, bType, side);
    const kMnt = (typeof resolveWeaponLaunchMount === 'function') ? resolveWeaponLaunchMount(P, 'bomb', bType, relK, side) : null;
    W.bombs.push({ id: ++_id, type: bType, pos: kMnt ? kMnt.pos : V.madd(P.pos, P.u, -0.8), vel: kMnt ? V.add(P.vel.slice(), kMnt.ejectVel || [0, 0, 0]) : P.vel.slice(), mountType: kMnt ? kMnt.mountType : 'underwing', t: 0, alive: true, trail: [], target: P.agmPt.slice() });
    W.stats.bombs = (W.stats.bombs || 0) + 1; if (W.stats && W.stats.shotsFired) W.stats.shotsFired.agm++;
    consumeAsmSpeedBoost(W);
    call(W, bType === 'walleye' ? 'WALLEYE AWAY' : 'KAB AWAY', '#fff'); return;
  }
  P.st.agm--;
  if (P.variantAmmo && P.variantAmmo.agm && P.variantAmmo.agm[agmVaKey] != null) P.variantAmmo.agm[agmVaKey] = Math.max(0, P.variantAmmo.agm[agmVaKey] - 1);
  if (W.stats && W.stats.shotsFired) W.stats.shotsFired.agm++;
  const side = (P.bombSide = -(P.bombSide || 1));
  const relAgm = consumePylonStore(P, 'agm', S.key || 'agm', side);
  if (typeof applyStoreReleaseRollImpulse === 'function') {
    applyStoreReleaseRollImpulse(P, S.lb, relAgm ? (relAgm.arm < 0 ? -1 : relAgm.arm > 0 ? 1 : side) : side, relAgm ? Math.abs(relAgm.arm) : 0.55);
  }
  launchAgm(W, P, P.agmPt, S, relAgm, side); consumeAsmSpeedBoost(W); call(W, 'RIFLE (' + S.name + ' AWAY)', '#fff');
  // LANTIRN 타게팅 포드 POINT TRACK 중 발사 시, 다음 생존 표적으로 자동 인계(Auto-Handoff)하여 연속 사격 지원
  if (P.ac && P.ac.hasTgp && P.tgpTgt) {
    const prevTgt = P.tgpTgt;
    const nextCands = (W.ground || []).filter((g) => g.alive && g !== prevTgt && V.dist(g.pos, prevTgt.pos) < 3500);
    if (nextCands.length > 0) {
      nextCands.sort((a, b) => V.dist(a.pos, prevTgt.pos) - V.dist(b.pos, prevTgt.pos));
      P.tgpTgt = nextCands[0];
      P.tgpPt = P.tgpTgt.pos.slice();
    }
  }
}

function agmExplode(W, a, pos) {
  const S = a.spec || AGM;
  W.fx.push({ type: 'boom', pos: pos.slice(), t: 0, big: true });
  const wingMul = a.wingMul != null ? a.wingMul : (a.fromWing ? 0.5 : 1.0); // 증원 아군/윙맨 AGM 피해 배율
  let hit = 0;
  for (const g of [...W.ground, ...((W.sub && W.sub.alive && !W.sub.submerged) ? (W.sub.parts || []) : []), ...((W.xanxus && W.xanxus.alive) ? (W.xanxus.parts || []).filter((p) => p.alive) : []), ...((W.chandelier && W.chandelier.alive) ? (W.chandelier.parts || []).filter((p) => p.alive) : []), ...((W.stonehenge && W.stonehenge.alive) ? (W.stonehenge.parts || []).filter((p) => p.alive) : []), ...W.allies]) {
    if (!g.alive) continue;
    if (V.dist(g.pos, pos) > S.radius + g.radius) continue;
    const matchMul = (typeof getWeaponMatchupMul === 'function') ? getWeaponMatchupMul(S.key || 'agm', g) : 1.0;
    hurt(W, g, S.dmg * wingMul * matchMul, S.name); if (!g.friendly) hit++;
  }
  if (hit > 0 && !a.fromWing && W.stats && W.stats.hits) W.stats.hits.agm++;
  if (!hit && !a.fromWing && W.mission === 2) msg(W, S.name + ' 빗나감 (표적에서 ' + (W.ground.filter((g) => g.alive).reduce((m, g) => Math.min(m, V.dist(g.pos, pos)), 1e9) | 0) + 'm)', 3);
}

function stepAgmMissile(W, a, dt) {
  const S = a.spec || AGM;
  if (a.targetEntity && a.targetEntity.alive) a.target = a.targetEntity.pos.slice();
  const prevPos = a.pos.slice();
  let spd = V.len(a.vel) || 1;
  const dir = V.mul(a.vel, 1 / spd), wantDir = V.norm(V.sub(a.target, a.pos));
  const ang = Math.acos(clamp(V.dot(dir, wantDir), -1, 1)), maxTurn = S.turn * D2R * dt;
  const newDir = ang <= maxTurn ? wantDir : rotV(dir, V.norm(V.cross(dir, wantDir)), maxTurn);
  const boostDur = S.boostDur || 4.5;
  if (a.t < boostDur) {
    a.burning = true;
    spd = Math.min(S.speed, spd + S.accel * dt);
  } else {
    a.burning = false;
    spd = Math.max(S.minGlideSpd || 215, spd - (S.glideDecel || 4.2) * dt);
  }
  a.vel = V.mul(newDir, spd);
  a.pos = V.madd(a.pos, a.vel, dt);
  a.t += dt;
  if (((a.t * 20) | 0) !== (((a.t - dt) * 20) | 0)) { a.trail.push(a.pos.slice()); if (a.trail.length > 50) a.trail.shift(); }
  const d0 = V.sub(a.target, prevPos), sc = segClosest(d0, V.mul(a.vel, -1), dt); // 표적-미사일 상대운동 선분 최근접점
  if (sc.dist <= S.radius || a.pos[1] <= terrainH(a.pos[0], a.pos[2])) { a.alive = false; agmExplode(W, a, V.madd(prevPos, a.vel, sc.t)); return; }
  if (a.t > S.life) { a.alive = false; agmExplode(W, a, a.pos); }
}

function fireKh59(W) {
  const P = W.player; if (!P.alive) return;
  if ((P.st.kh59 || 0) <= 0) { msg(W, 'Kh-59ME 소진', 1.5); return; }
  if (W.guidedMissile && W.guidedMissile.alive) { msg(W, '이미 유도 중인 Kh-59ME가 있음', 1.5); return; }
  const yaw = Math.atan2(P.f[0], P.f[2]), pitch = Math.asin(clamp(P.f[1], -1, 1));
  // 발사 시점 모기 속도를 그대로 물려받는다(고정 80m/s로 시작하면 빠르게 날던 중 쏴도 미사일이 느려 보여 손해였다).
  // 상한(capMach)도 그 순간의 마하수 + KH59.machBonus로 미사일마다 고정 - 빠르게 날다 쏘면 그만큼 더 빨리 날 수 있는 미사일이 된다.
  const launchSpd = Math.max(V.len(P.vel), 60), launchMach = launchSpd / soundSpd(P.pos[1]);
  const side59 = (P.bombSide = -(P.bombSide || 1));
  const rel59 = consumePylonStore(P, 'kh59', 'kh59', side59);
  const mnt59 = (typeof resolveWeaponLaunchMount === 'function') ? resolveWeaponLaunchMount(P, 'kh59', 'kh59', rel59, side59) : null;
  const m = {
    id: ++_id, type: 'kh59', owner: P, pos: mnt59 ? mnt59.pos : V.madd(V.madd(P.pos, P.f, 6), P.u, -0.6), vel: V.mul(P.f, launchSpd),
    mountType: mnt59 ? mnt59.mountType : 'underwing', stationId: mnt59 ? mnt59.stationId : null,
    capMach: launchMach + KH59.machBonus, yaw, pitch, pr: 0, yr: 0, t: 0, alive: true, trail: [],
  };
  W.kh59s.push(m); W.guidedMissile = m; P.st.kh59--; P.wsel = 7;
  consumeAsmSpeedBoost(W);
  W.stats.launched++; if (W.stats && W.stats.shotsFired) W.stats.shotsFired.agm++; call(W, 'Kh-59 MANUAL GUIDANCE', '#fa5');
  msg(W, 'Kh-59ME 발사 - 화살표키로 조종 (↑하강 ↓상승 ←좌선회 →우선회)', 4);
}

function kh59Explode(W, a, pos) {
  a.alive = false; if (W.guidedMissile === a) W.guidedMissile = null;
  W.fx.push({ type: 'boom', pos: pos.slice(), t: 0, big: true });
  const pool = [...W.bombers, ...W.escorts, ...(W.ground || []), ...((W.sub && W.sub.alive && !W.sub.submerged) ? (W.sub.parts || []).filter((p) => p.alive) : []), ...((W.xanxus && W.xanxus.alive) ? (W.xanxus.parts || []).filter((p) => p.alive) : []), ...((W.chandelier && W.chandelier.alive) ? (W.chandelier.parts || []).filter((p) => p.alive) : []), ...((W.stonehenge && W.stonehenge.alive) ? (W.stonehenge.parts || []).filter((p) => p.alive) : []), ...W.allies];
  let hit = 0;
  for (const A of pool) {
    if (!A.alive) continue;
    if (V.dist(A.pos, pos) > KH59.radius + (A.radius || 0)) continue;
    const matchMul = (typeof getWeaponMatchupMul === 'function') ? getWeaponMatchupMul('kh59', A) : 1.0;
    hurt(W, A, KH59.dmg * matchMul, KH59.name); if (!A.friendly) hit++;
  }
  if (hit > 0 && W.stats && W.stats.hits) W.stats.hits.agm++;
  if (!hit) msg(W, KH59.name + ' 빗나감', 3);
}

function stepKh59Missile(W, a, dt) {
  const want = W.missileArrow || { pitch: 0, yaw: 0 };
  const maxRate = KH59.turn * D2R;
  a.pr += (want.pitch * maxRate - a.pr) * Math.min(1, 6 * dt);
  a.yr += (want.yaw * maxRate - a.yr) * Math.min(1, 6 * dt);
  a.yaw += a.yr * dt;
  a.pitch = clamp(a.pitch + a.pr * dt, -75 * D2R, 75 * D2R);
  const dir = [Math.sin(a.yaw) * Math.cos(a.pitch), Math.sin(a.pitch), Math.cos(a.yaw) * Math.cos(a.pitch)];
  let spd = V.len(a.vel) || 1;
  const vmax = (a.capMach || KH59.maxMach) * soundSpd(a.pos[1]); // capMach: 발사 순간 마하수 + machBonus로 미사일마다 고정된 상한
  spd = a.t < KH59.burn ? Math.min(vmax, spd + KH59.accel * dt) : Math.max(vmax * 0.4, spd - 12 * dt); // 연료 소진 후 서서히 감속(활공)
  a.vel = V.mul(dir, spd);
  const prevPos = a.pos.slice();
  a.pos = V.madd(a.pos, a.vel, dt);
  a.t += dt;
  if (((a.t * 20) | 0) !== (((a.t - dt) * 20) | 0)) { a.trail.push(a.pos.slice()); if (a.trail.length > 50) a.trail.shift(); }
  // 근접신관/직격: 공대공(폭격기·호위기)·공대지(미션2/4 지상표적) 모두 대상 - 수동유도라 "어디를 겨누느냐"가 전부다.
  const pool = [...W.bombers, ...W.escorts, ...(W.ground || []), ...((W.sub && W.sub.alive && !W.sub.submerged) ? (W.sub.parts || []).filter((p) => p.alive) : []), ...((W.xanxus && W.xanxus.alive) ? (W.xanxus.parts || []).filter((p) => p.alive) : []), ...((W.chandelier && W.chandelier.alive) ? (W.chandelier.parts || []).filter((p) => p.alive) : []), ...((W.stonehenge && W.stonehenge.alive) ? (W.stonehenge.parts || []).filter((p) => p.alive) : []), ...W.allies].filter((x) => x.alive);
  for (const A of pool) {
    const d0 = V.sub(A.pos, prevPos), sc = segClosest(d0, V.sub(A.vel || ZERO, a.vel), dt);
    if (sc.dist < KH59.radius + (A.radius || 0)) { kh59Explode(W, a, V.madd(prevPos, a.vel, sc.t)); return; }
  }
  if (a.pos[1] < terrainH(a.pos[0], a.pos[2])) { kh59Explode(W, a, a.pos.slice()); return; }
  if (a.t > KH59.life) { a.alive = false; if (W.guidedMissile === a) W.guidedMissile = null; msg(W, KH59.name + ' 연료 소진', 2); }
}

function kh29TargetPool(W) {
  return [
    ...(W.ground || []),
    ...((W.sub && W.sub.alive && !W.sub.submerged) ? (W.sub.parts || []).filter((p) => p.alive) : []),
    ...((W.xanxus && W.xanxus.alive) ? (W.xanxus.parts || []).filter((p) => p.alive) : []),
    ...((W.chandelier && W.chandelier.alive) ? (W.chandelier.parts || []).filter((p) => p.alive) : []),
    ...((W.stonehenge && W.stonehenge.alive) ? (W.stonehenge.parts || []).filter((p) => p.alive) : []),
  ];
}

function fireKh29(W) {
  const P = W.player; if (!P.alive) return;
  const S = kh29Spec(P);
  const isSlamEr = !!P.hasSlamEr;
  if ((P.st.kh29 || 0) <= 0) { msg(W, S.name + ' 소진', 1.5); return; }
  let wp = P.kh29Pt ? P.kh29Pt.slice() : null;
  if (!wp) {
    // 맵 핀 미지정 시 전방 ±55° 내 최우선 지상/함선/보스 표적 또는 전방 지면 교차점을 LOAL 초기 경유점으로 자동 지정
    const dir = P.seekDir || P.f;
    const scanMax = isSlamEr ? 65000 : 48000;
    let bestG = null, bestAng = 55 * D2R;
    const asmNoMin = !!(W && W.mpAsmState && W.mpAsmState.active);
    for (const g of kh29TargetPool(W)) {
      if (!g.alive || g.friendly) continue;
      const d = V.dist(g.pos, P.pos);
      if ((!asmNoMin && d < 1500) || d > scanMax) continue;
      const ang = V.angle(V.sub(g.pos, P.pos), dir);
      if (ang < bestAng) { bestAng = ang; bestG = g; }
    }
    if (bestG) {
      wp = bestG.pos.slice();
    } else {
      const groundHit = typeof agmPoint === 'function' ? agmPoint(P.pos, dir, 22000) : null;
      if (groundHit) wp = groundHit.slice();
      else {
        const fx = dir[0], fz = dir[2], fl = Math.hypot(fx, fz) || 1;
        const tx = P.pos[0] + (fx / fl) * 16000, tz = P.pos[2] + (fz / fl) * 16000;
        wp = [tx, terrainH(tx, tz), tz];
      }
    }
  }
  const pylonKey = isSlamEr ? 'slamer' : 'kh29';
  const side29 = (P.bombSide = -(P.bombSide || 1));
  const rel29 = consumePylonStore(P, pylonKey, pylonKey, side29);
  const mnt29 = (typeof resolveWeaponLaunchMount === 'function') ? resolveWeaponLaunchMount(P, 'kh29', pylonKey, rel29, side29) : null;
  const m = {
    id: ++_id, type: isSlamEr ? 'slamer' : 'kh29', wpnKey: isSlamEr ? 'slamer' : 'kh29', name: S.name, spec: S,
    isSlamEr, owner: P, pos: mnt29 ? mnt29.pos : V.madd(V.madd(P.pos, P.f, 6), P.u, -0.6), vel: V.add(V.madd(P.vel, P.f, 20), mnt29 ? (mnt29.ejectVel || [0, 0, 0]) : [0, 0, 0]),
    mountType: mnt29 ? mnt29.mountType : 'underwing', stationId: mnt29 ? mnt29.stationId : null,
    waypoint: wp, t: 0, alive: true, locked: false, pip: false, passedWp: false,
    retargetMax: isSlamEr ? (S.retargetMax != null ? S.retargetMax : 2) : 0, retargetUsed: 0,
    noAutoLock: !!(isSlamEr && S.noAutoLock),
    target: null, targetEntity: null, snapEntity: null,
    aimPt: wp.slice(), loalDir: null, desYaw: 0, desPitch: 0, trail: [],
  };
  W.kh29s.push(m); P.st.kh29--; P.wsel = 6;
  consumeAsmSpeedBoost(W);
  W.stats.launched++; if (W.stats && W.stats.shotsFired) W.stats.shotsFired.agm++;
  call(W, isSlamEr ? 'SLAM-ER MITL AWAY' : 'Kh-29TE LOAL AWAY', '#fa5');
  msg(W, isSlamEr
    ? `${S.name} MITL 발사 — 비행 중 맵(M) 핑으로 최대 ${m.retargetMax}회 목표 재지정 가능 · 12km 광학 PIP 수동 락온 필수(자동 돌입 불가)`
    : `${S.name} LOAL 발사 — 목표 12km 진입 시 광학 PIP 시커 활성 · 화살표 조준 / 우측Shift·Enter·L 고정`, 4.2);
}

function retargetInFlightSlamEr(W, pt) {
  if (!W || !pt || !W.kh29s || !W.kh29s.length) return false;
  const active = W.kh29s.filter((a) => a.alive && a.isSlamEr && !a.locked);
  if (!active.length) return false;
  let updated = 0, exhausted = 0, minLeft = 99;
  for (const a of active) {
    const maxR = a.retargetMax != null ? a.retargetMax : 2;
    if ((a.retargetUsed || 0) < maxR) {
      a.waypoint = pt.slice();
      a.aimPt = pt.slice();
      a.retargetUsed = (a.retargetUsed || 0) + 1;
      a.desYaw = 0; a.desPitch = 0;
      a.passedWp = false;
      updated++;
      minLeft = Math.min(minLeft, maxR - a.retargetUsed);
    } else {
      exhausted++;
    }
  }
  if (updated > 0) {
    call(W, `SLAM-ER RETARGET OK (LEFT ${minLeft}/2)`, '#ffd24a');
    msg(W, `SLAM-ER 비행 중 목표 좌표 재지정 완료 (${updated}기 갱신 · 잔여 재지정 ${minLeft}/2회)`, 3.2);
    return true;
  }
  if (exhausted > 0) {
    msg(W, 'SLAM-ER 목표 재지정 한도(2회) 소진 — 기존 경유 좌표를 유지합니다', 2.6);
    return true;
  }
  return false;
}

function kh29Explode(W, a, pos) {
  const S = a.spec || KH29;
  a.alive = false; if (W.kh29Guide === a) W.kh29Guide = null;
  W.fx.push({ type: 'boom', pos: pos.slice(), t: 0, big: true });
  const pool = [...W.bombers, ...W.escorts, ...kh29TargetPool(W), ...W.allies];
  let hit = 0;
  for (const A of pool) {
    if (!A.alive) continue;
    if (V.dist(A.pos, pos) > S.radius + (A.radius || 0)) continue;
    const matchMul = (typeof getWeaponMatchupMul === 'function') ? getWeaponMatchupMul(a.wpnKey || 'kh29', A) : 1.0;
    hurt(W, A, S.dmg * matchMul, S.name); if (!A.friendly) hit++;
  }
  if (hit > 0 && W.stats && W.stats.hits) W.stats.hits.agm++;
  if (!hit) msg(W, S.name + ' 빗나감', 3);
}

function lockKh29(W, optMissile) {
  const m = optMissile || W.kh29Guide;
  if (!m || !m.alive || m.locked) return;
  const S = m.spec || KH29;
  if (!m.pip || !m.aimPt) {
    if (!optMissile) msg(W, `${S.name}: 목표 ${Math.round((S.lockRange || 12000) / 1000)}km 이내 광학 PIP 진입 후 락온 가능합니다`, 1.5);
    return;
  }
  m.locked = true;
  if (m.snapEntity && m.snapEntity.alive) {
    m.targetEntity = m.snapEntity;
    m.target = m.snapEntity.pos.slice();
  } else {
    m.targetEntity = null;
    m.target = m.aimPt.slice();
  }
  m.lockedAt = m.t;
  if (W.kh29Guide === m) W.kh29Guide = null;
  call(W, m.targetEntity ? `${S.name} EO LOCK` : `${S.name} POINT LOCK`, '#fa5');
  msg(W, m.targetEntity ? `${S.name} 종말 광학 락온 [${m.targetEntity.name || m.targetEntity.kind}]` : `${S.name} 조준점 고정 — 종말 급강하 개시`, 2.5);
}

function stepKh29Missile(W, a, dt) {
  const S = a.spec || KH29;
  a.t += dt;
  const prevPos = a.pos.slice();
  let spd = V.len(a.vel) || 1, dir = V.mul(a.vel, 1 / spd);
  const boostDur = S.boostDur || 7.0;
  const boosting = a.t <= boostDur;
  a.burning = boosting;
  if (a.locked) {   // 종말: EO/TV 락온 확정 후 고속 급강하 (이동 표적 실시간 추적 지원)
    if (a.targetEntity && a.targetEntity.alive) {
      a.target = a.targetEntity.pos.slice();
    }
    const wantDir = V.norm(V.sub(a.target, a.pos));
    const ang = Math.acos(clamp(V.dot(dir, wantDir), -1, 1)), maxTurn = S.turn * D2R * dt;
    dir = ang <= maxTurn ? wantDir : rotV(dir, V.norm(V.cross(dir, wantDir)), maxTurn);
    if (boosting) {
      spd = Math.min(S.speed, spd + (S.boostAccel || S.accel || 95) * dt);
    } else {
      const diveAssist = Math.max(0, -dir[1]) * G0 * 1.4;
      spd = clamp(spd + (diveAssist - (S.glideDecel || 5.5)) * dt, S.minGlideSpd || 260, S.speed * 1.15);
    }
  } else if (a.passedWp) {
    // SLAM-ER 개량 전 버전: 수동 락온 없이 목표 상공을 통과하면 자동 돌입하지 않고 수평 직진 비행 (재지정 시 복구 가능)
    const curHz = V.norm([dir[0], 0.0001, dir[2]]);
    const lookPt = V.madd(a.pos, curHz, 2000);
    const wantAlt = Math.max(terrainH(lookPt[0], lookPt[2]) + S.terrainMargin, Math.min(a.pos[1], S.cruiseAlt));
    const vRate = clamp((wantAlt - a.pos[1]) * 0.5, -S.climbRate, S.climbRate);
    dir = V.norm([curHz[0], vRate / Math.max(spd, 1), curHz[2]]);
    spd = boosting ? Math.min(S.speed, spd + (S.boostAccel || S.accel || 95) * dt) : Math.max(S.minGlideSpd || 240, spd - (S.glideDecel || 5.5) * dt);
  } else {
    const toWp = V.sub(a.waypoint, a.pos), hz = [toWp[0], 0, toWp[2]], hzLen = Math.hypot(hz[0], hz[2]) || 1;
    const wantHz = V.norm(hz), curHz = V.norm([dir[0], 0.0001, dir[2]]);
    const hAng = Math.acos(clamp(V.dot(curHz, wantHz), -1, 1)), hMax = S.turn * D2R * dt;
    const newHz = hAng <= hMax ? wantHz : rotV(curHz, V.norm(V.cross(curHz, wantHz)), hMax);
    const lookPt = V.madd(a.pos, newHz, 2000);
    const wantAlt = Math.max(terrainH(lookPt[0], lookPt[2]) + S.terrainMargin, Math.min(a.pos[1], S.cruiseAlt));
    const vRate = clamp((wantAlt - a.pos[1]) * 0.6, -S.climbRate, S.climbRate);
    dir = V.norm([newHz[0], vRate / Math.max(spd, 1), newHz[2]]);
    if (boosting) {
      spd = Math.min(S.speed, spd + (S.boostAccel || S.accel || 95) * dt);
    } else {
      spd = Math.max(S.minGlideSpd || 260, spd - (S.glideDecel || 5.5) * dt);
    }
    if (hzLen <= S.lockRange) {
      if (!a.pip) {
        a.pip = true;
        if (!W.kh29Guide || !W.kh29Guide.alive) W.kh29Guide = a;
        msg(W, a.noAutoLock
          ? `${S.name} 광학 PIP 활성 — 화살표 조준 후 우측Shift·Enter·L 수동 락온 필수! (자동 돌입 불가)`
          : `${S.name} LOAL PIP 활성 — 화살표 조준 / 우측Shift·Enter·L 락온`, 3.2);
      }
      if (W.kh29Guide === a) {
        const ma = W.missileArrow || { pitch: 0, yaw: 0 };
        a.desYaw = clamp(a.desYaw + ma.yaw * S.seekTurn * dt, -S.seekFov, S.seekFov);
        a.desPitch = clamp(a.desPitch + -ma.pitch * S.seekTurn * dt, -S.seekFov, S.seekFov);
      }
      // SLAM-ER식 LOAL 시커 기준선: 수평 비행축이 아니라 목표 지면(waypoint)을 직접 내려다보는 시선(baseDir)을 기준으로 오프셋 조준!
      const wpGnd = [a.waypoint[0], Math.max(terrainH(a.waypoint[0], a.waypoint[2]), a.waypoint[1] || 0), a.waypoint[2]];
      const baseDir = V.norm(V.sub(wpGnd, a.pos));
      const rr = V.norm(V.cross([0, 1, 0], baseDir)), uu = V.cross(baseDir, rr);
      let cdir = V.norm(V.add(V.mul(baseDir, Math.cos(a.desYaw * D2R)), V.mul(rr, Math.sin(a.desYaw * D2R))));
      cdir = V.norm(V.add(V.mul(cdir, Math.cos(a.desPitch * D2R)), V.mul(uu, Math.sin(a.desPitch * D2R))));
      a.loalDir = cdir;
      let aimPt = (typeof agmPoint === 'function' ? agmPoint(a.pos, cdir, 16000) : null) || wpGnd.slice();
      // 광학 자동 스냅: 조준점 반경 snapRange(650m) 내 가장 가까운 생존 표적 포착
      let bestSnap = null, bestSnapD = S.snapRange || 650;
      for (const g of kh29TargetPool(W)) {
        if (!g.alive || g.friendly) continue;
        const dg = V.dist(g.pos, aimPt);
        if (dg < bestSnapD) { bestSnapD = dg; bestSnap = g; }
      }
      a.snapEntity = bestSnap;
      a.aimPt = bestSnap ? bestSnap.pos.slice() : aimPt;
      if (a.noAutoLock) {
        if (hzLen <= 650) {
          a.passedWp = true;
          a.pip = false;
          if (W.kh29Guide === a) W.kh29Guide = null;
          msg(W, `${S.name} 수동 락온 미입력 — 목표 상공 통과 (자동 돌입 불가 · 재지정 잔여 ${(a.retargetMax || 2) - (a.retargetUsed || 0)}회)`, 3.5);
        }
      } else if (hzLen <= (S.autoLockDist || 2200)) {
        lockKh29(W, a);
      }
    } else if (a.pip) { a.pip = false; if (W.kh29Guide === a) W.kh29Guide = null; }
  }
  a.vel = V.mul(dir, spd);
  a.pos = V.madd(a.pos, a.vel, dt);
  if (((a.t * 20) | 0) !== (((a.t - dt) * 20) | 0)) { a.trail.push(a.pos.slice()); if (a.trail.length > 50) a.trail.shift(); }
  const pool = [...W.bombers, ...W.escorts, ...kh29TargetPool(W), ...W.allies];
  for (const A of pool) {
    if (!A.alive) continue;
    const d0 = V.sub(A.pos, prevPos), sc = segClosest(d0, V.sub(A.vel || [0, 0, 0], a.vel), dt);
    if (sc.dist < S.radius + (A.radius || 0)) { kh29Explode(W, a, V.madd(prevPos, a.vel, sc.t)); return; }
  }
  if (a.pos[1] < terrainH(a.pos[0], a.pos[2])) { kh29Explode(W, a, a.pos.slice()); return; }
  if (a.t > S.life) { a.alive = false; if (W.kh29Guide === a) W.kh29Guide = null; msg(W, S.name + ' 연료 소진', 2); }
}

function fireKh69(W) {
  const P = W.player; if (!P.alive) return;
  const S = kh69Spec(P);
  if ((P.st.kh69 || 0) <= 0) { msg(W, `${S.name} 소진`, 1.5); return; }
  let tgtPt = P.kh29Pt ? P.kh29Pt.slice() : null;
  if (!tgtPt && (P.hasScalp || P.hasJassm || P.hasLrasm || P.hasCheonryong || P.hasTaurus || S === KH101)) {
    // SCALP-EG / 천룡 ALCM / TAURUS / JASSM-ER / LRASM 편의 기능: 맵 좌표가 없으면 전방 시야 내 가장 가까운 지상/함선/보스 부위를 자동 타겟팅 (LRASM은 함선·해상 보스 최우선)
    const dir = P.seekDir || P.f;
    let bestG = null, bestScore = Infinity;
    const pool = [...W.ground, ...((W.sub && W.sub.alive && !W.sub.submerged) ? (W.sub.parts || []) : []), ...((W.xanxus && W.xanxus.alive) ? (W.xanxus.parts || []).filter((p) => p.alive) : []), ...((W.chandelier && W.chandelier.alive) ? (W.chandelier.parts || []).filter((p) => p.alive) : []), ...((W.stonehenge && W.stonehenge.alive) ? (W.stonehenge.parts || []).filter((p) => p.alive) : [])];
    for (const g of pool) {
      if (!g.alive) continue;
      const a = V.angle(V.sub(g.pos, P.pos), dir);
      if (a >= 55 * D2R) continue;
      const navalBonus = (P.hasLrasm && (g.kind === 'ship' || g.isSubPart)) ? -0.45 : 0;
      const score = a + navalBonus;
      if (score < bestScore) { bestScore = score; bestG = g; }
    }
    if (bestG) tgtPt = bestG.pos.slice();
  }
  if (!tgtPt) { msg(W, `${S.name}: 맵(M)에서 타격 목표 지점을 먼저 지정하세요`, 2); return; }
  const mType = P.hasTaurus ? 'taurus' : P.hasLrasm ? 'lrasm' : P.hasJassm ? 'jassm' : P.hasCheonryong ? 'cheonryong' : P.hasScalp ? 'scalp' : 'kh69';
  const sideCr = (P.bombSide = -(P.bombSide || 1));
  const relCr = consumePylonStore(P, 'cruise', mType, sideCr);
  const mntCr = (typeof resolveWeaponLaunchMount === 'function') ? resolveWeaponLaunchMount(P, 'cruise', mType, relCr, sideCr) : null;
  const m = {
    id: ++_id, type: mType, name: S.name, spec: S, owner: P,
    hp: S.hp, hpMax: S.hp, radius: 5, hitRadius: S.hitRadius,
    weavePhase: rnd() * Math.PI * 2,
    weavePhase2: rnd() * Math.PI * 2,
    jinkT: 0, jinkYaw: 0, jinkPitch: 0, jinkAltOff: 0,
    pos: mntCr ? mntCr.pos : V.madd(V.madd(P.pos, P.f, 8), P.u, -1.0),
    vel: V.add(V.madd(P.vel, P.f, 35), mntCr ? (mntCr.ejectVel || [0, 0, 0]) : [0, 0, 0]),
    mountType: mntCr ? mntCr.mountType : 'underwing', stationId: mntCr ? mntCr.stationId : null,
    target: tgtPt,
    t: 0, alive: true, trail: []
  };
  if (!W.kh69s) W.kh69s = [];
  W.kh69s.push(m); P.st.kh69--; P.wsel = 7;
  if (P.variantAmmo && P.variantAmmo.cruise && P.variantAmmo.cruise[mType] > 0) P.variantAmmo.cruise[mType]--;
  if (relCr && relCr.zone === 'external' && S && S.lb >= 500 && typeof applyStoreReleaseRollImpulse === 'function') {
    applyStoreReleaseRollImpulse(P, S.lb, relCr.arm < 0 ? -1 : relCr.arm > 0 ? 1 : sideCr, Math.abs(relCr.arm));
  }
  W.stats.launched++; if (W.stats && W.stats.shotsFired) W.stats.shotsFired.agm++;
  consumeAsmSpeedBoost(W);
  call(W, `${S.name} CRUISE AWAY`, '#5cf');
  msg(W, `${S.name} 저피탐 순항미사일 발사 - ${P.hasLrasm ? '해상 18m 초저공 시스키밍 및 스텔스 종말 회피기동!' : P.hasTaurus ? '초장거리 TERCOM 비행 후 MEPHISTO 이중 관통탄두로 강화·대형 표적을 정밀 관통 타격합니다!' : '자동 지형회피(TERCOM) 및 종말 3차원 회피기동 후 타격합니다'}`, 3.5);
}

function kh69Explode(W, a, pos) {
  const S = a.spec || KH69;
  a.alive = false;
  W.fx.push({ type: 'boom', pos: pos.slice(), t: 0, big: true });
  const pool = [...W.bombers, ...W.escorts, ...W.ground, ...((W.sub && W.sub.alive && !W.sub.submerged) ? (W.sub.parts || []) : []), ...((W.xanxus && W.xanxus.alive) ? (W.xanxus.parts || []).filter((p) => p.alive) : []), ...((W.chandelier && W.chandelier.alive) ? (W.chandelier.parts || []).filter((p) => p.alive) : []), ...((W.stonehenge && W.stonehenge.alive) ? (W.stonehenge.parts || []).filter((p) => p.alive) : []), ...W.allies];
  let hit = 0;
  const hitBaseTeams = new Set();
  for (const A of pool) {
    if (!A.alive) continue;
    if (A.mpBaseTeam && hitBaseTeams.has(A.mpBaseTeam)) continue;
    const d = V.dist(A.pos, pos);
    if (d > S.radius + (A.radius || 0)) continue;
    if (A.mpBaseTeam) hitBaseTeams.add(A.mpBaseTeam);
    const k = clamp(d / S.radius, 0, 1);
    const matchMul = (typeof getWeaponMatchupMul === 'function') ? getWeaponMatchupMul(a.type || 'kh69', A) : 1.0;
    const dmg = (A.kind === 'ship' ? S.dmg : S.dmg * (1 - 0.35 * k)) * matchMul;
    hurt(W, A, dmg, S.name, { by: 'player', type: a.type || 'kh69' });
    if (!A.friendly) hit++;
  }
  if (hit > 0 && W.stats && W.stats.hits) W.stats.hits.agm++;
  if (!hit) msg(W, `${S.name} 지정 좌표 착탄 폭발`, 2.5);
}

function stepKh69Missile(W, a, dt) {
  const S = a.spec || KH69;
  a.t += dt;
  const prevPos = a.pos.slice();
  let spd = V.len(a.vel) || 1, dir = V.mul(a.vel, 1 / spd);
  spd = Math.min(S.speed, spd + S.accel * dt);

  // 지정 좌표 근처(2.5km 이내)에 생존 중인 적 함선이 있으면 이동/위치 보정을 위해 그 함선 좌표를 최종 탄착점으로 삼고,
  // 그 외에는 맵에 찍은 좌표(a.target) 그대로 날아간다.
  let tgtPos = [a.target[0], terrainH(a.target[0], a.target[2]), a.target[2]];
  for (const g of W.ground) {
    if (g.alive && g.kind === 'ship' && Math.hypot(g.pos[0] - a.target[0], g.pos[2] - a.target[2]) <= 2500) {
      tgtPos = [g.pos[0], g.pos[1] + 4, g.pos[2]];
      break;
    }
  }

  const dx = tgtPos[0] - a.pos[0], dz = tgtPos[2] - a.pos[2];
  const horizDist = Math.hypot(dx, dz);
  const hDir = horizDist > 1 ? [dx / horizDist, 0, dz / horizDist] : [dir[0], 0, dir[2]];

  let wantDir;
  if (horizDist <= (S.weaveRange || 4200)) {
    // 종말 단계(4.2km 이내): 신형 미사일 특유의 3차원 불규칙 회피기동(고도 + 좌우 방향 동시 랜덤 변조)
    a.jinkT = (a.jinkT || 0) - dt;
    if (a.jinkT <= 0) {
      const iv = S.jinkInterval || [0.22, 0.48];
      a.jinkT = iv[0] + rnd() * (iv[1] - iv[0]);
      a.jinkYaw = rsym(S.weaveYawDeg || 26);
      a.jinkPitch = rsym(S.weavePitchDeg || 18);
      a.jinkAltOff = rsym(55);
    }

    const env = clamp((horizDist - 420) / 1800, 0, 1);
    const localGround = Math.max(0, terrainH(a.pos[0], a.pos[2]));

    let aimPt = [tgtPos[0], tgtPos[1] + 2, tgtPos[2]];
    if (horizDist > 450) {
      // 종말 진입 구간에서도 전방 능선/협곡 벽면이 있으면 충돌하지 않도록 전방 최고 지형 높이를 감안해 부드럽게 강하
      let maxTermTerr = localGround;
      for (const lookD of [250, 550, 900]) {
        if (lookD >= horizDist) break;
        const lx = a.pos[0] + hDir[0] * lookD, lz = a.pos[2] + hDir[2] * lookD;
        maxTermTerr = Math.max(maxTermTerr, terrainH(lx, lz));
      }
      if (maxTermTerr > tgtPos[1] + 20 && horizDist > 850) {
        aimPt = [a.pos[0] + hDir[0] * 600, maxTermTerr + 65, a.pos[2] + hDir[2] * 600];
      } else {
        const chaosAlt = (a.jinkAltOff || 0) + 28 * Math.sin(a.t * 5.3 + (a.weavePhase || 0)) + 18 * Math.cos(a.t * 8.7 + (a.weavePhase2 || 0));
        aimPt[1] = Math.max(localGround + 18, aimPt[1] + chaosAlt * env);
      }
    }

    wantDir = V.norm(V.sub(aimPt, a.pos));
    if (env > 0.01) {
      const p1 = a.weavePhase || 0, p2 = a.weavePhase2 || 0;
      const yawDeg = ((a.jinkYaw || 0) * 0.65 + 14 * Math.sin(a.t * 4.1 + p1) + 9 * Math.cos(a.t * 9.3 + p2)) * env;
      let pitchDeg = ((a.jinkPitch || 0) * 0.65 + 11 * Math.cos(a.t * 5.7 + p2) + 7 * Math.sin(a.t * 11.1 + p1)) * env;
      if (a.pos[1] - localGround < 38 && pitchDeg < 0) pitchDeg = -pitchDeg * 0.8 + 6;

      wantDir = rotV(wantDir, [0, 1, 0], yawDeg * D2R);
      const rt = V.norm(V.cross([0, 1, 0], wantDir));
      wantDir = V.norm(rotV(wantDir, rt, pitchDeg * D2R));
    }
  } else {
    // 순항 단계: 전방 200m ~ 4,500m 구간의 지형을 촘촘하게 스캔 + 고도 홀드(Altitude Hold Envelope) 적용!
    // 구불구불한 협곡에서 협곡 고원(760m) 위로 올라간 뒤 잠시 협곡 바닥(60m) 상공을 가로지를 때
    // 수직으로 급강하했다가 다음 협곡 벽에서 대각선으로 급상승하는 톱니바퀴(Sawtooth) 궤적을 방지하기 위해,
    // 전방 4.5km 내에 고지대/협곡 벽이 계속 존재하면 고도를 떨어뜨리지 않고 수평 직선 순항을 유지한다!
    let maxTerr = Math.max(0, terrainH(a.pos[0], a.pos[2]));
    for (let lookD = 200; lookD <= 4500; lookD += 250) {
      if (lookD > horizDist) break;
      const lx = a.pos[0] + hDir[0] * lookD, lz = a.pos[2] + hDir[2] * lookD;
      maxTerr = Math.max(maxTerr, terrainH(lx, lz));
    }
    const margin = maxTerr <= 2 ? (S.seaSkimAlt || 30) : (S.terrainMargin || 110);
    // 미션 5 협곡 지형에서도 억지로 협곡 고도(760m) 아래인 720m로 눌러 벽에 충돌·급강하하지 않도록 제한 캡을 제거하고,
    // 고원 위(760m + margin)에서 일직선 수평 비행하도록 홀드 필터(tercomFloor) 적용
    const rawFloor = maxTerr + margin;
    if (a.tercomFloor == null || rawFloor >= a.tercomFloor) {
      a.tercomFloor = rawFloor;
    } else {
      // 전방 4.5km 전체가 완전히 평지로 낮아졌을 때만 초당 18m의 완만한 비율로 순항 고도를 낮춤 (급강하 금지)
      a.tercomFloor = Math.max(rawFloor, a.tercomFloor - 18 * dt);
    }
    const wantAlt = a.tercomFloor;
    const altErr = wantAlt - a.pos[1];
    // 상승은 신속하게(climbRate), 하강은 아주 완만하게(최대 -22m/s) 제한하여 수평 직선 순항 궤적 유지
    const vRate = altErr >= 0
      ? Math.min(S.climbRate || 160, altErr * 1.4)
      : Math.max(-22, altErr * 0.45);
    wantDir = V.norm([hDir[0], vRate / Math.max(spd, 1), hDir[2]]);
  }

  const ang = Math.acos(clamp(V.dot(dir, wantDir), -1, 1));
  const maxTurn = (horizDist <= (S.weaveRange || 4200) ? S.turn * 1.65 : S.turn) * D2R * dt;
  dir = ang <= maxTurn ? wantDir : rotV(dir, V.norm(V.cross(dir, wantDir)), maxTurn);

  a.vel = V.mul(dir, spd);
  a.pos = V.madd(a.pos, a.vel, dt);

  if (((a.t * 20) | 0) !== (((a.t - dt) * 20) | 0)) {
    a.trail.push(a.pos.slice());
    if (a.trail.length > 50) a.trail.shift();
  }

  // 1) 지정 목표 좌표 도달 판정 (스윕 판정)
  const scTgt = segClosest(V.sub(tgtPos, prevPos), V.mul(a.vel, -1), dt);
  if (scTgt.dist <= 24) {
    kh69Explode(W, a, tgtPos);
    return;
  }

  // 2) 경로상 지상/해상 표적 직격 판정
  const hitPool = [...W.ground, ...((W.sub && W.sub.alive && !W.sub.submerged) ? (W.sub.parts || []) : []), ...((W.xanxus && W.xanxus.alive) ? (W.xanxus.parts || []).filter((p) => p.alive) : []), ...((W.chandelier && W.chandelier.alive) ? (W.chandelier.parts || []).filter((p) => p.alive) : []), ...((W.stonehenge && W.stonehenge.alive) ? (W.stonehenge.parts || []).filter((p) => p.alive) : [])];
  for (const g of hitPool) {
    if (!g.alive) continue;
    const d0 = V.sub(g.pos, prevPos), sc = segClosest(d0, V.sub(g.vel || ZERO, a.vel), dt);
    if (sc.dist <= (g.radius || 15) + 12) {
      kh69Explode(W, a, g.pos);
      return;
    }
  }

  // 3) 지면 충돌 시: 순항 구간에서 급경사 산지에 닿을 뻔하면 살짝 밀어 올려 지형회피를 보장하고, 종말 구간이면 즉시 폭발
  const gh = terrainH(a.pos[0], a.pos[2]);
  if (a.pos[1] <= gh + 2) {
    if (horizDist <= S.diveDist * 0.6) {
      kh69Explode(W, a, a.pos.slice());
      return;
    }
    a.pos[1] = gh + 18;
    if (a.vel[1] < 20) a.vel[1] = 20;
  }

  if (a.t > S.life) { a.alive = false; msg(W, `${S.name} 연료 소진`, 2); }
}

function missileMass(w, t) { return t < w.burn ? w.massKg - w.propMassKg * (t / w.burn) : w.dryMassKg; }

function missileMassFor(m) {
  const w = m && m.w;
  if (w && (w.dualPulse || w.ductedRocket)) return Math.max(w.dryMassKg, w.massKg - (m.propBurnedKg || 0));
  return missileMass(w, m.t);
}

function stepDualPulse(m, w, machM, distToTgt, dt) {
  const dp = w && w.dualPulse;
  if (!dp) return null;
  if (!m.pulsePhase) { m.pulsePhase = 'P1'; m.pulseT = 0; m.coastT = 0; m.propBurnedKg = 0; }
  if (m.noThrust && m.pulsePhase !== 'DONE') {
    if (m.pulsePhase === 'COAST') m.coastT = (m.coastT || 0) + dt;
    return 0;
  }
  if (m.pulsePhase === 'P1') {
    const rem = Math.max(0, dp.p1Dur - (m.pulseT || 0));
    const burnDt = Math.min(dt, rem);
    if (dp.p1Dur > 0 && burnDt > 0) {
      m.propBurnedKg = Math.min(w.propMassKg, (m.propBurnedKg || 0) + dp.p1PropKg * (burnDt / dp.p1Dur));
    }
    m.pulseT = (m.pulseT || 0) + dt;
    if (m.pulseT >= dp.p1Dur) {
      m.pulsePhase = 'COAST';
      m.pulseT = 0;
      m.coastT = 0;
    }
    return burnDt > 0 ? dp.p1Thrust : 0;
  }
  if (m.pulsePhase === 'COAST') {
    m.coastT = (m.coastT || 0) + dt;
    const minCoast = dp.minCoastT != null ? dp.minCoastT : 1.4;
    const machTrig = machM <= (dp.reigniteMach || 1.2);
    const distTrig = distToTgt != null && distToTgt <= (dp.reigniteDist || 15000);
    if (m.coastT >= minCoast && (machTrig || distTrig)) {
      m.pulsePhase = 'P2';
      m.pulseT = 0;
      m.p2Ignited = true;
      m.p2Trigger = (distTrig && !machTrig) ? 'DIST' : (machTrig && !distTrig) ? 'MACH' : 'BOTH';
    } else {
      return 0;
    }
  }
  if (m.pulsePhase === 'P2') {
    const rem = Math.max(0, dp.p2Dur - (m.pulseT || 0));
    const burnDt = Math.min(dt, rem);
    if (dp.p2Dur > 0 && burnDt > 0) {
      m.propBurnedKg = Math.min(w.propMassKg, (m.propBurnedKg || 0) + dp.p2PropKg * (burnDt / dp.p2Dur));
    }
    m.pulseT = (m.pulseT || 0) + dt;
    if (m.pulseT >= dp.p2Dur) {
      m.pulsePhase = 'DONE';
      m.pulseT = 0;
    }
    return burnDt > 0 ? dp.p2Thrust : 0;
  }
  return 0;
}

function stepDuctedRocket(W, m, w, machM, alt, distToTgt, dt) {
  const dr = w && w.ductedRocket;
  if (!dr) return null;
  if (!m.ramState) {
    m.ramState = 'BOOST';
    m.ramFuelKg = dr.ramPropKg;
    m.propBurnedKg = 0;
    m.ramThrottle = 1.0;
    m.flameoutT = 0;
    m.relightCount = 0;
    m.stallCount = 0;
  }
  if (m.noThrust && m.ramState !== 'DONE') {
    m.ramThrottle = 0;
    return 0;
  }
  if (m.ramState === 'DONE') {
    m.ramThrottle = 0;
    return 0;
  }
  // 1단 통합 고체 부스터: 대기 흡입 무관하게 3초간 안정 점화하여 램제트 작동 마하수로 급가속
  if (m.ramState === 'BOOST') {
    const rem = Math.max(0, dr.boostT - Math.max(0, m.t - dt));
    const burnDt = Math.min(dt, rem);
    if (dr.boostT > 0 && burnDt > 0) {
      const used = dr.boostPropKg * (burnDt / dr.boostT);
      m.propBurnedKg = Math.min(w.propMassKg, (m.propBurnedKg || 0) + used);
    }
    m.ramThrottle = 1.0;
    if (m.t >= dr.boostT) {
      const wantTerm0 = !!m.pit || (distToTgt != null && distToTgt <= dr.terminalDist) || machM <= dr.terminalMach;
      m.ramState = wantTerm0 ? 'TERMINAL' : 'CRUISE';
    }
    return burnDt > 0 ? dr.boostN : 0;
  }
  const h = Math.max(0, alt || 0);
  // 인테이크 스톨(FLAMEOUT) 상태: 연료 소비 중단(보존), 쿨다운 후 저받음각 & 충분한 램압력(Mach>=1.65) 회복 시 자동 재점화
  if (m.ramState === 'FLAMEOUT') {
    m.flameoutT = (m.flameoutT || 0) + dt;
    m.ramThrottle = 0;
    if ((m.ramFuelKg || 0) <= 1e-5) { m.ramState = 'DONE'; return 0; }
    const canRelight =
      m.flameoutT >= (dr.relightCooldown || 1.6) &&
      (m.aoaDeg || 0) <= (dr.relightAoaDeg || 11.0) &&
      machM >= (dr.relightMinMach || 1.65) &&
      h <= (dr.relightMaxAlt || 18000);
    if (!canRelight) return 0;
    const wantTerm = !!m.pit || (distToTgt != null && distToTgt <= dr.terminalDist) || machM <= dr.terminalMach;
    m.ramState = wantTerm ? 'TERMINAL' : 'CRUISE';
    m.flameoutT = 0;
    m.relightCount = (m.relightCount || 0) + 1;
    m._ramRelightFx = true;
  }
  if ((m.ramFuelKg || 0) <= 1e-5) {
    m.ramState = 'DONE';
    m.ramThrottle = 0;
    return 0;
  }
  // 고받음각 인테이크 스톨 / 아음속 램압 상실 판정 (낮은 확률적 언스타트)
  const aoa = m.aoaDeg || 0;
  const subsonicUnstart = machM < 1.15;
  if (aoa > (dr.stallAoaDeg || 16.0) || subsonicUnstart) {
    const ex = clamp((aoa - (dr.stallAoaDeg || 16.0)) / 12.0, 0, 1);
    const altRisk = 1 + clamp((h - 7000) / 12000, 0, 0.55);
    const pPerSec = subsonicUnstart ? 0.45 : ((dr.stallBaseProb || 0.025) + ((dr.stallMaxProb || 0.12) - (dr.stallBaseProb || 0.025)) * ex) * altRisk;
    const pFrame = 1 - Math.exp(-pPerSec * dt);
    if (rnd() < pFrame) {
      m.ramState = 'FLAMEOUT';
      m.flameoutT = 0;
      m.ramThrottle = 0;
      m.stallCount = (m.stallCount || 0) + 1;
      m._ramStallFx = true;
      return 0;
    }
  }
  // 가변 유량 스로틀(Throttling): 중거리 순항 시 연료 절약, 종말 18km/Pitbull/감속 시 100% 풀스로틀 개방
  const wantTerminal = !!m.pit || (distToTgt != null && distToTgt <= dr.terminalDist) || machM <= dr.terminalMach;
  if (wantTerminal) {
    m.ramState = 'TERMINAL';
    m.ramThrottle = 1.0;
  } else {
    m.ramState = 'CRUISE';
    const mErr = clamp(((dr.cruiseTargetMach || 3.4) - machM) / 0.8, 0, 1);
    m.ramThrottle = (dr.cruiseThrottleMin || 0.38) + ((dr.cruiseThrottleMax || 0.62) - (dr.cruiseThrottleMin || 0.38)) * mErr;
  }
  // 고고도 공기밀도 연동 램제트 흡기 추력 감쇠: 얇은 대기에서 산소 흡입량 감소 -> 항력 저하와 균형
  const rhoRatio = clamp(dens(h) / 1.225, 0.08, 1.0);
  const altFactor = Math.max(dr.minFrac || 0.22, Math.pow(rhoRatio, 0.58));
  m.ramIntakeFactor = altFactor;
  const fuelNeed = (dr.maxFuelRateKgS || 2.4) * m.ramThrottle * (0.45 + 0.55 * altFactor) * dt;
  const fuelUsed = Math.min(m.ramFuelKg, fuelNeed);
  const burnFrac = fuelNeed > 1e-6 ? (fuelUsed / fuelNeed) : 0;
  m.ramFuelKg = Math.max(0, m.ramFuelKg - fuelUsed);
  m.propBurnedKg = Math.min(w.propMassKg, (m.propBurnedKg || 0) + fuelUsed);
  if (m.ramFuelKg <= 1e-5) m.ramState = 'DONE';
  return (dr.maxThrustN || 15800) * altFactor * m.ramThrottle * burnFrac;
}

function applyBankToTurn(m, w, a, dir, spd, rhoM, dt) {
  const btt = w && w.btt;
  if (!btt) return a;
  let up = m.up ? V.sub(m.up, V.mul(dir, V.dot(m.up, dir))) : [0, 1, 0];
  if (V.len(up) < 1e-4) up = Math.abs(dir[1]) < 0.9 ? V.sub([0, 1, 0], V.mul(dir, dir[1])) : V.sub([1, 0, 0], V.mul(dir, dir[0]));
  up = V.norm(up);
  const aMag = V.len(a);
  if (aMag <= 1e-4) {
    m.up = up;
    m.bttRollErrDeg = 0;
    m.aoaDeg = Math.max(0, (m.aoaDeg || 0) - 40 * dt);
    return a;
  }
  const aDir = V.mul(a, 1 / aMag);
  const cosE = clamp(V.dot(up, aDir), -1, 1);
  const absErr = Math.acos(cosE);
  const maxStep = (btt.rollRateDeg || 420) * D2R * dt;
  let remErr = 0;
  if (absErr <= maxStep) {
    up = aDir.slice();
    remErr = 0;
  } else {
    let ax = V.cross(up, aDir);
    const axL = V.len(ax);
    ax = axL > 1e-5 ? V.mul(ax, 1 / axL) : dir; // 정확히 180° 반전 시 동체 축(dir) 기준 롤링
    up = V.add(V.mul(up, Math.cos(maxStep)), V.mul(V.cross(ax, up), Math.sin(maxStep)));
    up = V.norm(V.sub(up, V.mul(dir, V.dot(up, dir))));
    remErr = Math.max(0, absErr - maxStep);
  }
  m.up = up;
  m.bttRollErrDeg = remErr * R2D;
  const yawAuth = btt.yawAuthority != null ? btt.yawAuthority : 0.22;
  const pitchComp = V.dot(a, up);
  const latVec = V.sub(a, V.mul(up, pitchComp));
  const effPitch = pitchComp >= 0 ? pitchComp : pitchComp * yawAuth;
  const effA = V.add(V.mul(up, effPitch), V.mul(latVec, yawAuth));
  // 유효 받음각(AoA) 추정: 피치 선회 G / 동압 제곱근 + 롤 미정렬 구간 측면 유동 왜곡 가산
  const effG = V.len(effA) / G0;
  const qFactor = clamp((0.5 * rhoM * spd * spd) / 145000, 0.38, 2.2);
  const sideslipAoa = (aMag / G0) * Math.sin(remErr) * 0.28;
  m.aoaDeg = clamp(effG * (btt.aoaPerG || 0.58) / Math.sqrt(qFactor) + sideslipAoa, 0, 38);
  return effA;
}

function missileCd(w, mach) {
  if (mach <= 0.8) return w.cdSub;
  if (mach < 1.15) return w.cdSub + (w.cdTrans - w.cdSub) * ((mach - 0.8) / 0.35);
  // 초음속에서는 파형항력이 줄어드는 단순 곡선. Mach 4 이상에서도 cdSup를 유지한다.
  return w.cdTrans + (w.cdSup - w.cdTrans) * clamp((mach - 1.15) / 1.35, 0, 1);
}

function missileArea(w) { return Math.PI * w.diaM * w.diaM / 4; }

function missileThrustN(w, t, alt) {
  if (w.altSustain) {
    // Meteor: 1단 부스터(boostT초 동안 boostN 추력) 연소 후, 2단 서스테인 모터는 고도에 반비례(고도가 올라갈수록 추력이 낮아짐)하여 총 burn초까지 연소
    if (t >= w.burn) return 0;
    const as = w.altSustain;
    if (t < as.boostT) return as.boostN;
    const h = Math.max(0, alt || 0);
    const altFactor = Math.max(as.minFrac || 0.2, 1 / (1 + h / (as.hScale || 9000)));
    return as.sustainN0 * altFactor;
  }
  if (w.stages) { let tt = t; for (const [dur, n] of w.stages) { if (tt < dur) return n; tt -= dur; } return 0; }   // 다단 추력 (AIM-120D: 1단 부스트 + 2단 서스테인)
  if (t >= w.burn) return 0;
  // AIM-7M의 MK-58은 dual-thrust 계열: 초기 부스트 후 저추력 유지. 수치는 평균추력 보정값을 보존한 추정 분배.
  if (w.boostThrustN) return t < w.boostTime ? w.boostThrustN : w.sustainThrustN;
  return w.thrustN;
}

function guide(m, tp, tv, ta, N, apn) {
  const R = V.sub(tp, m.pos), d = V.len(R) || 1, Rh = V.mul(R, 1 / d);
  const Vr = V.sub(tv, m.vel), R2 = d * d;
  const Om = V.mul(V.cross(R, Vr), 1 / R2); // 시선각 변화율 벡터 (LOS rotation rate vector Ω)
  const Vc = Math.max(80, -V.dot(Vr, Rh));  // 폐쇄속도 Vc (양수 유지로 발산 방지)
  let a = V.mul(V.cross(Om, Rh), N * Vc);   // TPNG 가속도: a_TPN = N * Vc * (Ω × Rh)
  if (apn && ta) {
    const aT = V.sub(ta, V.mul(Rh, V.dot(ta, Rh))); // 시선에 수직인 표적 가속도 성분
    a = V.madd(a, aT, N / 2);
  }
  const vDir = V.norm(m.vel);
  return V.sub(a, V.mul(vDir, V.dot(a, vDir)));
}

function guideHoj(m, tp, N, dt) {
  const uNow = V.norm(V.sub(tp, m.pos));
  const uPrev = m.hojPrevLos || uNow;
  m.hojPrevLos = uNow;
  const safeDt = Math.max(dt || (1 / 60), 1 / 240);
  const rawOm = V.mul(V.cross(uPrev, uNow), 1 / safeDt);
  // 짐벌 추적 필터 지연(Low-pass lag) 및 재밍 각도 노이즈(Angular Jitter) 반영
  const prevOm = m.hojOm || rawOm;
  const alpha = Math.min(1, safeDt * 7.5);
  const filtOm = V.add(V.mul(prevOm, 1 - alpha), V.mul(rawOm, alpha));
  m.hojOm = filtOm;
  const tNoise = (m.t || 0) * 13.7 + (m.id || 1) * 2.3;
  const jitter = [Math.sin(tNoise) * 0.032, Math.cos(tNoise * 1.13) * 0.032, Math.sin(tNoise * 0.79) * 0.032];
  const effOm = V.add(filtOm, jitter);
  const a = V.mul(V.cross(effOm, m.vel), (N || 3.4) * 0.88);
  const vDir = V.norm(m.vel);
  return V.sub(a, V.mul(vDir, V.dot(a, vDir)));
}

function getCloudCoverAt(W, pos) {
  if (!W || !pos) return 0;
  const env = W.env;
  if (W.player && W.player.pos && V.dist(pos, W.player.pos) < 80 && env && env.inCloud > 0.05) {
    return clamp(env.inCloud, 0, 1);
  }
  const wx = (env && env.weather) || W.weather || 'CLEAR';
  const wxDens = (wx === 'STORM') ? 0.95 : (wx === 'RAIN' || wx === 'OVERCAST' || wx === 'CANYON_OVERCAST') ? 0.75 : (wx === 'CLOUDY') ? 0.55 : 0;
  if (wxDens <= 0) return 0;
  const alt = pos[1];
  if (alt < 2200 || alt > 5000) return wx === 'STORM' ? 0.28 : 0;
  const centerDist = Math.abs(alt - 3600) / 1400;
  return clamp((1 - centerDist) * wxDens, 0, 1);
}

function getMultipathEnv(W, T) {
  if (!T || !T.pos) return { active: false, seaGroundK: 0, isSea: false, building: null, nearChaff: null, synergyMul: 1 };
  const surfH = Math.max(0, terrainH(T.pos[0], T.pos[2]));
  const agl = T.pos[1] - surfH;
  const isSea = surfH <= 2.5;
  const seaGroundK = (agl >= -5 && agl <= 55) ? clamp(1 - agl / 55, 0, 1) : 0;
  let building = null;
  let bDist = Infinity;
  const blds = (typeof window !== 'undefined' && Array.isArray(window._activeMpCityBuildings)) ? window._activeMpCityBuildings : null;
  if (blds && blds.length && T.pos[1] < 560) {
    for (let i = 0; i < blds.length; i++) {
      const b = blds[i];
      if (T.pos[1] > b.h + 45) continue;
      const dx = Math.abs(T.pos[0] - b.x) - b.hw;
      const dz = Math.abs(T.pos[2] - b.z) - b.hd;
      if (dx > 220 || dz > 220) continue;
      const dEdge = Math.hypot(Math.max(0, dx), Math.max(0, dz));
      if (dEdge < 220 && dEdge < bDist) { bDist = dEdge; building = b; }
    }
  }
  let nearChaff = null;
  let cDist = Infinity;
  if (W && W.decoys && W.decoys.length) {
    for (let i = 0; i < W.decoys.length; i++) {
      const d = W.decoys[i];
      if (!d.alive || d.type !== 'chaff' || d.t > 2.8) continue;
      const cd = V.dist(d.pos, T.pos);
      if (cd < 420 && cd < cDist) { cDist = cd; nearChaff = d; }
    }
  }
  const active = seaGroundK > 0.08 || !!building;
  const synergyMul = (active && nearChaff) ? 1.85 : 1.0;
  return { active, seaGroundK, isSea, building, bDist, nearChaff, cDist, synergyMul };
}

function applyMultipathOffset(W, m, tp, T) {
  if (!tp || !T || !T.pos) return tp;
  const mp = getMultipathEnv(W, T);
  let ox = tp[0], oy = tp[1], oz = tp[2];
  const phase = (m.t || 0) * 9.5 + (m.id || 0) * 1.9;
  if (mp.seaGroundK > 0.05) {
    // 해수면(거울 반사) / 지면 초저공 멀티패스: 하향 반사 허상으로 미사일을 지표로 유도
    const k = mp.seaGroundK;
    const seaBoost = mp.isSea ? 1.32 : 1.0;
    const downBias = (22 + 12 * Math.sin(phase) * 0.5 + 10 * k) * k * seaBoost * mp.synergyMul;
    const latGlint = Math.cos(phase * 1.3) * 18 * k * mp.synergyMul;
    ox += latGlint; oy -= downBias; oz -= latGlint * 0.7;
  }
  if (mp.building) {
    // 도시 빌딩숲 멀티패스: 인접 초고층 빌딩 벽면 쪽으로 레이더 반사 중심 이탈
    const bk = clamp(1 - (mp.bDist || 0) / 220, 0.15, 1.0) * mp.synergyMul;
    const pull = clamp(0.42 * bk, 0, 0.78);
    ox += (mp.building.x - ox) * pull;
    oz += (mp.building.z - oz) * pull;
    oy = Math.max(12, oy - 14 * bk);
  }
  if (mp.nearChaff) {
    // 채프 클라우드 물리 반사체: 채프가 퍼진 구름 중심 쪽으로 미사일 추적점 편향
    const spreadFrac = clamp((mp.nearChaff.spreadR || 24) / 95, 0.25, 1.0);
    const ck = clamp(1 - (mp.cDist || 0) / 420, 0.12, 1.0) * spreadFrac * (mp.active ? 0.62 : 0.34);
    ox += (mp.nearChaff.pos[0] - ox) * ck;
    oy += (mp.nearChaff.pos[1] - oy) * ck;
    oz += (mp.nearChaff.pos[2] - oz) * ck;
  }
  return [ox, oy, oz];
}

function reacquire(W, m, dir, maxAng) {
  const o = m.orig;
  const wantType = m.w.seek === 'IR' ? 'flare' : 'chaff';
  const ang = (x) => V.angle(V.sub(x.pos, m.pos), dir);
  if (o.alive && ang(o) < maxAng && hasLOS(m.pos, o.pos)) { m.tgt = o; return; }
  let best = null;
  for (const d of W.decoys) if (d.alive && d.type === wantType && ang(d) < maxAng * 1.6 && (!best || ang(d) < ang(best))) best = d;
  if (best) m.tgt = best; else m.lost = true;
}

function aesaSpotJamState(W, e) {
  const P = W && W.player;
  if (!P || !P.alive || !P.ac || (!P.ac.aesaSpotJam && !P.ac.aesaJammer) || !e || !e.alive || e.side !== 1) return 'NONE';
  if (e.isAasPart || e.isSubPart || e.isXanxusPart || e.isChandelierPart || e.isStonehengePart) return 'NONE';
  const R = P.radar;
  if (!R || R.sensor !== 'RADAR' || R.mode === 'FAIL' || R.mode === 'OFF') return 'NONE';
  const tr = R.tracks && R.tracks[e.id];
  if (!isStt(P, e.id) || !tr || tr.age >= 3.0) return 'NONE';
  // 주 STT 표적 1기 집중 재밍 (선택된 R.tgt 우선, 미선택 시 첫 STT 표적)
  const sttList = R.sttSet || [];
  const primaryId = (R.tgt != null && sttList.includes(R.tgt)) ? R.tgt : sttList[0];
  if (e.id !== primaryId) return 'SECONDARY';
  const g6JamMul = (P.gen6Trait && P.gen6Trait.mods && P.gen6Trait.mods.jamMul) || 1.0;
  const rawBand = Array.isArray(P.ac.aesaSpotJamRange)
    ? P.ac.aesaSpotJamRange
    : (P.ac.aesaJammer ? [5500, P.ac.aesaJammer.range || 26000] : [6000, 35000]);
  const band = [rawBand[0] / Math.max(0.75, g6JamMul), rawBand[1] * g6JamMul];
  const d = V.dist(P.pos, e.pos);
  if (d < band[0]) return 'BURN_THROUGH';
  if (d > band[1]) return 'OUT_OF_RANGE';
  return 'JAMMED';
}

function isAesaSpotJammed(W, e) {
  return aesaSpotJamState(W, e) === 'JAMMED';
}

function ownerTracks(own, tgt) {
  if (!own.alive || own.aesaJammed) return false;
  if (own.kind === 'player') { const tr = own.radar.tracks[tgt.id]; return !!tr && (tr.tws || isStt(own, tgt.id)) && tr.age < 1.6; }
  return own.rad && (own.rad.state === 'TWS' || own.rad.state === 'STT');
}

function ownerStt(own, tgt) {
  if (!own.alive || own.aesaJammed) return false;
  if (own.kind === 'player') return isStt(own, tgt.id);
  return own.rad && own.rad.state === 'STT';
}

function missileDmgVsAir(m, T) {
  if (T.isXanxusPart) {
    // 육상전함의 복합장갑 사이드 스커트(sideSkirt)는 일반 공대공 미사일(AAM)로는 피해를 줄 수 없음 (폭탄/공대지/대함 미사일/레일건 필요)
    if (T.partType === 'sideSkirt') return 0;
    // 스커트를 제외한 모든 육상전함 부위(보조 무한궤도, 상부 무장, 로켓 스러스터, 원자로 코어)는 공대공 미사일로도 피해 가능!
    const isLightIr = m.w.seek === 'IR' && m.type !== 'r27et';
    return m.type === 'r37' ? 175 : isLightIr ? 95 : 125;
  }
  const isLightIr = m.w.seek === 'IR' && m.type !== 'r27et';
  if (T.isAasPart) return m.type === 'r37' ? 165 : isLightIr ? 85 : 115;
  if (T.isX40) return m.type === 'r37' ? 115 : isLightIr ? 75 : 95;
  if (T.ace) return (T.hpMax || T.hp) * 0.35;
  const dmgTable = (typeof isHardcoreApexDiff === 'function' && !isHardcoreApexDiff() && typeof MISSILE_DMG_STD !== 'undefined') ? MISSILE_DMG_STD : MISSILE_DMG;
  const fam = m.type === 'r37' ? 'r37' : isLightIr ? 'ir' : 'radar', c = dmgTable[fam][T.kind === 'bomber' ? 'bomber' : 'escort'];
  const baseMax = T.hpMax || T.hp || 100;
  // 부위 파괴 모델 적용 공중 적기: 강력한 직격 시 동체·조종석 즉사 가능, 외곽(주익·엔진·레이돔) 피탄 시 부위 완파 및 무력화 유도
  if (typeof usesAirSubsys === 'function' && usesAirSubsys(T)) {
    const heavyMul = m.type === 'r37' ? 1.25 : 1.0;
    if (rnd() < c.kill) return baseMax * (0.86 + rnd() * 0.16) * heavyMul;
    return baseMax * (c.frac[0] + rnd() * (c.frac[1] - c.frac[0])) * heavyMul;
  }
  if (rnd() < c.kill) return T.hp;
  return baseMax * (c.frac[0] + rnd() * (c.frac[1] - c.frac[0]));
}

function stepMissile(W, m, dt) {
  const w = m.w; m.t += dt; m.tick -= dt;
  const doTick = m.tick <= 0; if (doTick) m.tick += 0.1;
  let spd = V.len(m.vel); const dir = V.mul(m.vel, 1 / spd), p0 = m.pos.slice();
  let tp = null, tv = null, ta = ZERO; m.radiating = false;
  const dTarget = (x) => x.alive === false || (x.life && x.t >= x.life);
  if (!m.lost && m.orig && isIepwsRearBlocked(m.pos, m.orig)) {
    m.lost = true;
    m.radiating = false;
    if (m.owner && m.owner.kind === 'player' && !m._iepwsMsg) {
      m._iepwsMsg = true;
      call(W, 'JAMMED BY IEPWS — HEAD-ON ONLY!', '#55d8ff');
      msg(W, `${wpnDisplayName(m.owner, m.type)} 유도가 적 ADFX-02의 후방 IEPWS(ECM+DIRCM) 방어막에 차단되었습니다! 정면(헤드온)에서 공격하십시오!`, 3.0);
    } else if (m.orig && m.orig.kind === 'player' && !m._iepwsDefMsg) {
      m._iepwsDefMsg = true;
      call(W, 'IEPWS DEFLECTED MISSILE!', '#7dff8a');
    }
  }
  const pa = m.owner.kind === 'player' && w.seek === 'ARH';
  const sarhNow = () => w.seek === 'SARH' && (!w.twsLaunch || m.illum);   // AIM-7P는 종말 조명(m.illum) 전에는 SARH가 아니라 TWS 중간유도   // 플레이어 능동 레이더 미사일: 재포착(REACQ) 대상
  if (!m.lost) {
    if (w.seek === 'IR') {
      if (m.loal && !m.seekOn) {   // LOAL 데이터링크 구간: 시커 꺼짐(플레어 무관). 발사기가 STT를 유지하면 표적 위치를 갱신, 아니면 마지막 추정을 외삽. 표적 8km 이내에서 시커 활성.
        const o = m.orig, own = m.owner;
        if (doTick) { m.fresh = own.alive && o.alive && ((isStt(own, o.id) && hasLOS(own.pos, o.pos)) || (m.linkLoal && linkFresh(W, o))); if (m.fresh) m.est = { pos: o.pos.slice(), vel: o.vel.slice() }; }
        if (!m.fresh) m.est.pos = V.madd(m.est.pos, m.est.vel, dt);
        if (!o.alive) m.lost = true;
        else if (V.dist(m.pos, o.pos) <= (w.loalSeekerRange || LOAL.seekerRange)) { m.seekOn = true; m.tgt = o; }
        else { tp = m.est.pos; tv = m.est.vel; ta = ZERO; }
      } else if (dTarget(m.tgt)) reacquire(W, m, dir, 12 * D2R);
      if (!m.lost && !(m.loal && !m.seekOn)) {
        const T = m.tgt, rel = V.sub(T.pos, m.pos);
        const gimbalLim = (w.gimbal || w.fov || 42) * D2R;
        const offAng = V.angle(rel, dir);
        // QAAM 진성 재선회 추격(루프백): 빗나가 시커 각도를 벗어나도 잔여 수명·속도·재추격 횟수 내에서는 180° 급선회해 재추격!
        if (w.reattackMax > 0 && T.alive && m.t > 1.5) {
          const canLoop = (m.t < (w.life || 36) - 4.0) && (spd > (w.reattackMinSpeed || 185)) && (!doTick || hasLOS(m.pos, T.pos));
          if (m.reattacking) {
            if (!canLoop) {
              m.lost = true;
              m.reattacking = false;
            } else if (offAng <= gimbalLim * 0.85) {
              m.reattacking = false;
            }
          } else if (offAng > gimbalLim) {
            if (canLoop && (m.reattacks || 0) < w.reattackMax) {
              m.reattacking = true;
              m.reattacks = (m.reattacks || 0) + 1;
              if (m.owner && m.owner.kind === 'player' && m.reattacks === 1) {
                msg(W, `${w.name} 빗나감 감지 — 고기동 재선회 추격 개시!`, 1.8);
              }
            } else {
              m.lost = true;
            }
          }
        } else if ((m.t > 1.5 && offAng > gimbalLim) || (doTick && !hasLOS(m.pos, T.pos))) {
          m.lost = true;
        }
        if (!m.lost && m.reattacking) {
          tp = T.pos; tv = T.vel; ta = ZERO;
        } else if (!m.lost) {
          const irccm = w.irccm || { type: 'IIR', flareMul: 1.0 };

          // [1] Tracking Suspension (AIM-9M): 플레어 급등 감지 시 시커를 일시 정지(Suspend)하고 직전 속도 벡터로 관성 외삽 비행
          if (irccm.type === 'SUSPEND') {
            if (m.irSuspendT > 0) {
              m.irSuspendT -= dt;
              m.est.pos = V.madd(m.est.pos, m.est.vel, dt);
              tp = m.est.pos; tv = m.est.vel; ta = ZERO;
              if (m.irSuspendT <= 0) {
                const relNow = V.sub(T.pos, m.pos);
                if (T.alive && V.angle(relNow, dir) <= gimbalLim && hasLOS(m.pos, T.pos)) {
                  m.tgt = T;
                  tp = T.pos; tv = T.vel; ta = T.acc || ZERO;
                } else {
                  m.lost = true;
                }
              }
            } else {
              if (doTick && T.kind) {
                for (const d of W.decoys) {
                  if (d.alive && d.type === 'flare' && d.t < 0.65 && V.dist(d.pos, T.pos) < (irccm.triggerRange || 1450)) {
                    const dm = V.sub(d.pos, m.pos);
                    if (V.angle(dm, rel) < 18 * D2R) {
                      if (rnd() < (irccm.triggerProb || 0.86)) {
                        m.irSuspendT = irccm.suspendDur || 1.15;
                        m.est = { pos: T.pos.slice(), vel: T.vel.slice() };
                        if (m.owner && m.owner.kind === 'player' && !m._suspNotice) {
                          m._suspNotice = true;
                          msg(W, `${w.name} IRCCM 작동 (시커 추적 일시정지 — 관성 외삽 추적 중)`, 1.8);
                        }
                      } else if (rnd() < 0.25 * (irccm.flareMul || 0.45)) {
                        m.tgt = d;
                      }
                      break;
                    }
                  }
                }
              }
              if (!(m.irSuspendT > 0)) {
                tp = m.tgt.pos; tv = m.tgt.vel; ta = m.tgt.acc || ZERO;
              }
            }
          }
          // [2] Gatewidth (R-73): 초반/원거리에는 게이트 시야각이 넓다가(±7.5°) 표적에 근접할수록 극단적으로 좁아짐(±1.4°)
          else if (irccm.type === 'GATEWIDTH') {
            if (doTick && T.kind) {
              const distToTgt = V.len(rel);
              const nearD = irccm.nearDist || 800, farD = irccm.farDist || 4500;
              const nearG = irccm.nearGateDeg || 1.4, farG = irccm.farGateDeg || 7.5;

              // 거리 비율(0: 초근접 ~ 1: 원거리) + 발사 직후 0.8초간은 초기 포착을 위해 넓은 게이트 유지
              const distFrac = clamp((distToTgt - nearD) / Math.max(1, farD - nearD), 0, 1);
              const timeFrac = clamp(1 - m.t / 0.8, 0, 1);
              const baseGateDeg = nearG + (farG - nearG) * Math.max(distFrac, timeFrac * 0.7);

              // 표적의 횡이동 각속도(LOS Rate)가 매우 크면 짐벌 추적 지연으로 게이트가 소폭 벌어짐
              const Vr = V.sub(T.vel, m.vel), R2 = Math.max(1, V.dot(rel, rel));
              const losRateDeg = (V.len(V.cross(rel, Vr)) / R2) * R2D;
              const effGateDeg = clamp(baseGateDeg + Math.max(0, losRateDeg - 14) * 0.10, nearG, irccm.maxGateDeg || 8.5);
              const gateRad = effGateDeg * D2R;

              for (const d of W.decoys) {
                if (d.alive && d.type === 'flare' && V.dist(d.pos, T.pos) < 1200) {
                  const dm = V.sub(d.pos, m.pos);
                  if (V.angle(dm, rel) <= gateRad) {
                    const ch = clamp((d.heat * (1 - d.t / d.life) / (T.heat || 1)) * 0.05 * (irccm.flareMul || 0.38), 0, 0.65);
                    if (rnd() < ch) { m.tgt = d; break; }
                  }
                }
              }
            }
            tp = m.tgt.pos; tv = m.tgt.vel; ta = m.tgt.acc || ZERO;
          }
          // [3] NONE (R-60M 등 비-IRCCM 구형 시커): 게이트 축소나 IIR 락온 면역 없이 플레어에 취약
          else if (irccm.type === 'NONE') {
            const fMul = (irccm && irccm.flareMul != null) ? irccm.flareMul : 1.5;
            if (doTick && T.kind) {
              const cloudCov = getCloudCoverAt(W, T.pos);
              if (cloudCov > 0.35 && rnd() < 0.14 * cloudCov) { m.lost = true; }
              const cloudFlareMul = 1 + 1.2 * cloudCov;
              for (const d of W.decoys) {
                if (d.alive && d.type === 'flare' && V.dist(d.pos, T.pos) < 1600) {
                  const dm = V.sub(d.pos, m.pos);
                  if (V.angle(dm, dir) < gimbalLim) {
                    const ch = clamp(d.heat * (1 - d.t / d.life) / (T.heat || 1) * 0.05 * fMul * cloudFlareMul, 0, 0.88) * (V.angle(dm, rel) < 25 * D2R ? 1 : 0.35);
                    if (rnd() < ch) { m.tgt = d; break; }
                  }
                }
              }
            }
            tp = m.tgt.pos; tv = m.tgt.vel; ta = m.tgt.acc || ZERO;
          }
          // [4] IIR (AIM-9X / R-74 / MICA IR / IRIS-T / PL-10 / AAM-5 / QAAM): 사전 락온 시간(lockT)에 비례해 플레어 저항 상승
          else {
            const iir = isIirAim9(m);
            const fMul = (irccm && irccm.flareMul != null) ? irccm.flareMul : 0.80;
            const subGateDeg = (irccm && irccm.gateDeg) || 18;
            if (doTick && T.kind) {
              const cloudCov = getCloudCoverAt(W, T.pos);
              if (cloudCov > 0.40 && rnd() < (iir ? 0.045 : 0.11) * cloudCov) { m.lost = true; }
              const cloudFlareMul = 1 + 1.15 * cloudCov;
              for (const d of W.decoys) {
                if (d.alive && d.type === 'flare' && V.dist(d.pos, T.pos) < 1500) {
                  const dm = V.sub(d.pos, m.pos);
                  if (V.angle(dm, dir) < gimbalLim) {
                    let ch = clamp(d.heat * (1 - d.t / d.life) / (T.heat || 1) * 0.05 * cloudFlareMul, 0, 0.78) * fMul * (V.angle(dm, rel) < subGateDeg * D2R ? 1 : 0.25);
                    if (iir) ch *= 1 - clamp(m.lockT / iirFullLockT(m), 0, 1);
                    if (rnd() < ch) { m.tgt = d; break; }
                  }
                }
              }
            }
            tp = m.tgt.pos; tv = m.tgt.vel; ta = m.tgt.acc || ZERO;
          }
        }
      }
    } else {
      const own = m.owner, o = m.orig;
      if (!m.pit) {
        if (doTick) {
          const los = own.alive ? hasLOS(own.pos, o.pos) : true;
          if (own.alive && !los) m.blockT += 0.1; else m.blockT = Math.max(0, m.blockT - 0.1);
          const dlActive = (!!w.linkGuide || m.impreciseDl || (own.kind === 'player' && own.radar && own.radar.sensor !== 'RADAR')) && w.seek === 'ARH' && linkFresh(W, o);
          const ownTrk = los && ownerTracks(own, o) && m.blind <= 0;
          const fresh = ownTrk || dlActive;
          const isImprecise = m.impreciseDl || (!ownTrk && dlActive && !w.linkGuide) || (own.kind === 'player' && own.radar && own.radar.sensor === 'IRST');
          if (pa) {   // 중간유도 단절 판정(재포착 트리거)
            const tr = own.radar.tracks[o.id], sw = own.radar.mode === 'STT' && maxStt(own) === 1 && !isStt(own, o.id);
            m.cutNow = !dlActive && (!own.alive || !los || m.blind > 0 || sw || !tr || (!tr.tws && !isStt(own, o.id)) || tr.age > REACQ.staleT);
          }
          if (m.blind > 0) m.blind -= 0.1;
          m.fresh = fresh;
          if (w.manualTerminalStt && !m.lost) {
            // R-27ER: 플레이어가 원하는 시점/거리에서 직접 STT를 걸면(또는 발사 시점부터 STT이면) 즉시 종말 연속파(CW) 조명 활성화!
            const distNow = V.dist(m.pos, o.pos);
            if (los && ownerStt(own, o)) {
              if (!m.illum) {
                m.illum = true; m.lostT = 0;
                if (own.kind === 'player') {
                  call(W, `R-27ER CW ILLUMINATION (${(distNow / 1000).toFixed(1)}KM)`, '#7dff8a');
                  msg(W, `${wpnDisplayName(own, m.type)} 수동 STT 종말 조명 가동! (표적 거리 ${(distNow / 1000).toFixed(1)}km)`, 2.0);
                }
              }
            } else if (!m.illum) {
              if (distNow <= (w.sttWarnDist || 5500) && !m._sttPrompted && own.kind === 'player') {
                m._sttPrompted = true;
                call(W, 'R-27ER TERMINAL — PRESS [R] FOR STT!', '#ffd24a');
                msg(W, `${wpnDisplayName(own, m.type)} 표적 ${(distNow / 1000).toFixed(1)}km 접근! 명중시키려면 지금 [R키]를 눌러 STT 조명을 거십시오!`, 3.0);
              }
              if (distNow <= 750) {
                // 표적 750m 이내까지 수동 STT 조명을 걸어주지 않으면 반능동 시커가 반사파를 받지 못해 유도 상실(빗나감)
                m.lost = true;
                if (own.kind === 'player') msg(W, `${wpnDisplayName(own, m.type)} 미조명 빗나감 (종말 단계 전 수동 STT 전환 필요!)`, 2.5);
              }
            }
          } else if (w.terminalStt && !m.illum && !m.lost && V.dist(m.pos, o.pos) <= w.terminalStt) {   // AIM-7P 자동 종말 조명: 레이더가 표적에 자동으로 STT를 건다
            const Rr = own.radar, trk = Rr && Rr.tracks[o.id], inStt = own.alive && own.kind === 'player' && isStt(own, o.id);
            const effOwn = own.alive && own.kind === 'player' ? getEffectiveRadarRanges(own, o) : { fovRad: 60 * D2R, lockR: 999999 };
            const can = own.alive && own.kind === 'player' && !own.ac.noRadar && trk && trk.age < 2 && !isStealthBlocked(own, o) && los && V.dist(o.pos, own.pos) <= effOwn.lockR && V.angle(V.sub(o.pos, own.pos), own.f) < effOwn.fovRad && (inStt || Rr.sttSet.length < maxStt(own));
            if (can) { if (!inStt) setStt(Rr, maxStt(own) > 1 ? Rr.sttSet.concat([o.id]) : [o.id]); m.illum = true; m.lostT = 0; if (own.kind === 'player') msg(W, wpnDisplayName(own, m.type) + ' 종말 조명 STT', 1.5); }
            else { m.lost = true; if (own.kind === 'player') msg(W, wpnDisplayName(own, m.type) + ' 종말 조명 실패 (STT 슬롯/거리/시야/트랙)', 2); }
          }
          if (sarhNow()) {
            if (los && ownerStt(own, o)) m.lostT = 0; else m.lostT += 0.1;
            if (m.lostT > 0.8) m.lost = true;
          }
          if (m.blockT > 1.0 && !pa) m.lost = true; // 지형 차단: 재추적 불가 (플레이어 ARH는 자체 레이더 재포착으로 넘어간다)
          if (w.seek === 'ARH' && own.kind === 'player' && !pa && own.radar.mode === 'STT' && maxStt(own) === 1 && !isStt(own, o.id)) m.lost = true; // STT가 다른 표적에 걸리면 데이터링크 상실
          if (own.alive && fresh && !m.lost && !dlActive) {
            const rr = rangeRate(own.pos, own.vel, o.pos, o.vel);
            m.zeroT = Math.abs(rr) < 5 ? m.zeroT + 0.1 : 0;
            const sigNotch = !!(o && o.sig && o.sig.active && o.sig.dopplerNotch);
            if (rnd() < notchProb(rr) * NOTCH.probMul * (w.brk || 1) || m.zeroT >= NOTCH.holdT) {
              if (sarhNow()) m.lost = true; else { m.blind = 3; m.zeroT = 0; }
            } else if (sigNotch && rnd() < 0.36 * (w.brk || 1)) {
              // 방어 빔 노치/테일슬라이드 시그니처 기동 중 도플러 필터 교란 (IRST·IR 미사일 무관)
              if (sarhNow()) m.lost = true; else { m.blind = Math.max(m.blind, 1.4); m.zeroT = 0; }
            }
          }
          if (fresh && !m.lost) {
            if (isImprecise) {
              // DL(레이더 OFF) 또는 IRST(거리 미상) 중간유도: 위치/속도에 오차가 섞여 정밀 레이더 유도보다 부정확함
              const nr = (typeof IRST_SPEC !== 'undefined' ? IRST_SPEC.dlNoise : 280);
              m.est = {
                pos: [o.pos[0] + rsym(nr), o.pos[1] + rsym(nr * 0.6), o.pos[2] + rsym(nr)],
                vel: [o.vel[0] + rsym(35), o.vel[1] + rsym(20), o.vel[2] + rsym(35)],
              };
            } else {
              m.est = { pos: o.pos.slice(), vel: o.vel.slice() };
            }
          }
        }
        m.dlActive = !!m.fresh;
        if (!m.fresh) {
          m.dlLostT = (m.dlLostT || 0) + dt;
          m.est.pos = V.madd(m.est.pos, m.est.vel, dt);
        } else {
          m.dlLostT = 0;
        }
        if (pa && !m.lost) {
          const want = m.cutNow || m.hold;
          if (w.insFlyout) {
            // MICA EM NG: 중간유도가 끊겨도 추진을 유지한 채 관성항법(INS)으로 예상 위치(m.est.pos)까지 비행, 예상 지점 8km(insPitRange) 이전에서 자체 AESA 레이더 시커 액티브!
            if (want && !m.insMode && !m.pit) {
              m.insMode = true;
              msg(W, wpnDisplayName(m.owner, m.type) + ' 중간유도 단절 - INS 관성항법 예상 위치 비행', 2.5);
            } else if (!want && m.insMode) {
              m.insMode = false;
            }
            const pitDist = w.insPitRange || w.pit || 8000;
            if (!m.pit && V.dist(m.pos, m.est.pos) <= pitDist) {
              m.pit = true; m.insMode = false; m.reacq = false; m.hold = false;
              const o = m.orig, ro = V.sub(o.pos, m.pos);
              if (o.alive && V.len(ro) <= pitDist * 1.35 && V.angle(ro, dir) <= (w.gimbal || w.fov) * D2R && hasLOS(m.pos, o.pos)) {
                m.tgt = o; m.est = { pos: o.pos.slice(), vel: o.vel.slice() };
                if (m.owner.kind === 'player') call(W, 'PITBULL INS ACTIVE', '#ff5');
              } else {
                m.lost = true;
                if (m.owner.kind === 'player') call(W, 'PITBULL INS MISS', '#fa5');
              }
            }
          } else {
            // 일반 ARH 재포착: 단절되면 INS 예측 지점으로 비행하며 실표적이 PITBULL 거리 + 시야각 안일 때만 락온
            if (want && !m.reacq) { m.reacq = true; m.reacqT = 0; msg(W, wpnDisplayName(m.owner, m.type) + ' 데이터링크 단절 — INS 관성 예측 비행', 2); }
            else if (!want && m.reacq) m.reacq = false;
            if (m.reacq && doTick) {
              m.reacqT += 0.1;
              const o = m.orig, ro = V.sub(o.pos, m.pos);
              if (m.reacqT > REACQ.maxT) m.lost = true;
              else if (o.alive && V.len(ro) <= w.pit && V.angle(ro, dir) <= (w.gimbal || w.fov) * D2R && hasLOS(m.pos, o.pos)) {
                m.pit = true; m.reacq = false; m.hold = false; m.tgt = o; m.est = { pos: o.pos.slice(), vel: o.vel.slice() }; call(W, 'PITBULL RELOCK', '#ff5');
              }
            }
          }
        }
        if (w.seek === 'ARH' && !m.pit && !m.lost && V.dist(m.pos, m.est.pos) <= (w.insPitRange || w.pit)) {
          m.pit = true; m.insMode = false; m.reacq = false;
          // 데이터링크가 끊긴 상태에서 피트불 진입 시, 실표적이 능동 시커 FOV·거리 내에 있어야만 종말 포착 성공
          if (!m.dlActive && m.orig) {
            const ro = V.sub(m.orig.pos, m.pos);
            const pitLim = (w.insPitRange || w.pit || 12000) * 1.25;
            if (!m.orig.alive || V.len(ro) > pitLim || V.angle(ro, dir) > (w.gimbal || w.fov) * D2R || !hasLOS(m.pos, m.orig.pos)) {
              m.lost = true;
            }
          }
          if (!m.lost && m.owner.kind === 'player') call(W, 'PITBULL', '#ff5');
        }
        if (!m.lost) {
          if (sarhNow()) { // 발사기 조명으로 실제 표적 위치 사용 + 채프 유혹
            m.radiating = true;
            if (dTarget(m.tgt)) reacquire(W, m, dir, 8 * D2R);
            if (!m.lost) { chaffSeduce(W, m, dir, doTick, w.fov); tp = m.tgt.pos; tv = m.tgt.vel; ta = m.tgt.acc || ZERO; }
          } else {
            tp = m.est.pos; tv = m.est.vel;
            const lf = w.loft; let loftAlt = 0;
            if (lf && !m.reacq) {
              if (lf.bands) {   // AIM-120D: 발사 시점 표적 거리로 천장 고도를 한 번 정하고, 1단 추진(climbT) 동안 천장까지 상승
                if (m.loftAlt === undefined) { const d0 = V.dist(m.pos, m.est.pos); m.loftAlt = (lf.bands.find((b) => d0 <= b[0]) || lf.bands[lf.bands.length - 1])[1]; }
                if (m.t < lf.climbT && m.pos[1] < m.loftAlt) loftAlt = m.loftAlt;
              } else if (m.t < lf.t && V.dist(m.pos, m.est.pos) > lf.minRange) loftAlt = lf.alt;   // R-37M: loft.t 전까지, 가까워지면 해제
            }
            if (loftAlt > 0) {   // 표적 방향의 고고도 가상점으로 솟구쳤다가, 해제되면 실제 표적으로 유도
              const hx = m.est.pos[0] - m.pos[0], hz = m.est.pos[2] - m.pos[2], hl = Math.hypot(hx, hz) || 1;
              tp = [m.pos[0] + (hx / hl) * lf.lead, loftAlt, m.pos[2] + (hz / hl) * lf.lead]; tv = ZERO;
            }
          }
        }
      }
      if (m.pit && !m.lost) { // 능동 탐색기
        if (!(m.passiveHoj && m.hojMode)) m.radiating = true;
        if (dTarget(m.tgt)) reacquire(W, m, dir, 8 * D2R);
        if (pa && !m.lost) {
          const o = m.orig;
          if (m.tgt === o) m.est = { pos: o.pos.slice(), vel: o.vel.slice() };   // 락온 중에는 추정을 실표적에 맞춰 둔다(탐색 전환 시 마지막 위치/속도)
          else {
            m.est.pos = V.madd(m.est.pos, m.est.vel, dt);
            // 채프에 속은 상태: 실표적이 채프와 분리되고 PITBULL 거리 + 시야각 안이면 확률적으로 재락
            const T0 = m.tgt, ro = V.sub(o.pos, m.pos);
            if (doTick && T0.type === 'chaff' && o.alive && (m.relocks || 0) < REACQ.maxRelock && V.len(ro) <= w.pit && V.angle(ro, dir) <= (w.gimbal || w.fov) * D2R
              && V.angle(ro, V.sub(T0.pos, m.pos)) >= REACQ.sepDeg * D2R && hasLOS(m.pos, o.pos) && rnd() < REACQ.relockP) {
              m.tgt = o; m.relocks = (m.relocks || 0) + 1; msg(W, wpnDisplayName(m.owner, m.type) + ' 재락온', 1.5);
            }
          }
        }
        if (!m.lost) {
          const T = m.tgt;
          if (V.angle(V.sub(T.pos, m.pos), dir) > (w.gimbal || w.fov) * D2R || (doTick && !hasLOS(m.pos, T.pos))) {
            if (pa && T !== m.orig && T.type === 'chaff' && m.orig.alive) { m.pit = false; m.reacq = true; m.hold = true; m.reacqT = 0; m.tgt = m.orig; }   // 채프에 끌려 시야 이탈: 자체 탐색으로 전환
            else m.lost = true;
          } else {
            chaffSeduce(W, m, dir, doTick, w.fov);
            // 실제 EW(거리별 감쇄 + RPVGO 거리·속도 게이트 이탈) + 확률 기반 HOJ(Home-on-Jam) 판정
            // [ESM vs EMCON 분리]: 플레이어는 BARRAGE/SPOT/ESM, 적기는 BARRAGE/SPOT/EMCON 사용
            const isEnemyMsl = !(m.owner.kind === 'player' || m.owner.kind === 'wingman');
            const isRadarSeek = (w.seek === 'ARH' || w.seek === 'SARH');
            let jamSrc = isRadarSeek ? (isEnemyMsl ? findActiveJammerSource(W, m.pos, m.orig) : null) : null;
            // 플레이어 미사일도 적기의 능동 재밍(ewActive/jamT: BARRAGE/SPOT)을 정상 인식하도록 보강
            if (!isEnemyMsl && isRadarSeek && !jamSrc) {
              const je = (m.hojTgt && m.hojTgt.alive) ? m.hojTgt : m.orig;
              if (je && je.alive && (je.ewActive || (je.jamT || 0) > 0) && je.ewMode !== 'EMCON') {
                const em = je.ewMode === 'SPOT' ? 'SPOT' : 'BARRAGE';
                const ecfg = EW_MODES[em] || EW_MODES.BARRAGE;
                const dJe = V.dist(m.pos, je.pos);
                const eEff = clamp(1 - Math.pow(clamp(dJe / Math.max(1, ecfg.range), 0, 1), ecfg.falloffPow), 0.12, 1.0);
                jamSrc = { ent: je, pos: je.pos, dist: dJe, range: ecfg.range, burnThrough: ecfg.burnThrough, jamEff: eEff, mode: em, coneDeg: ecfg.coneDeg, hojDetectBase: ecfg.hojDetectBase, isEscort: false };
              }
            }
            const aesaJammedEnemy = !isEnemyMsl && m.orig && m.orig.aesaJammed;
            const ecmJammed = isRadarSeek && (!!jamSrc || aesaJammedEnemy) && !isIepwsActiveOn(m.orig);
            const jamEff = jamSrc ? (jamSrc.jamEff || 0.5) : (aesaJammedEnemy ? 0.75 : 0);
            const burnThroughR = calcBurnThroughRange(w, jamSrc);
            const distToTgtNow = V.dist(m.pos, m.tgt.pos);
            const canHoj = missileSupportsHoj(w);
            // 재밍 중단 시 분기: 멀티플레이(ESM 즉각 회피) vs 싱글플레이(적 EMCON 시 ARH 능동 복귀/재탐색, 플레이어 ESM 시 시커 거리 판정)
            if (m.wasHojMode && !ecmJammed && distToTgtNow > burnThroughR) {
              m.hojMode = false;
              m.wasHojMode = false;
              m.passiveHoj = false;
              m.hojTgt = null;
              m._hojRollMode = null;
              if (W.isMultiplayer) {
                // [멀티플레이 ESM 회피]: 번스루 바깥에서 ESM 전환 시 HOJ 락 즉시 해제
                m.lost = true;
              } else if (!isEnemyMsl) {
                // [싱글플레이 적 EMCON]: 적이 재밍을 꺼도 ARH는 즉시 소멸하지 않고 능동 복귀 또는 INS 재탐색(reacq)으로 전환!
                if (w.seek === 'ARH') {
                  const o = m.orig;
                  const ro = o && o.alive ? V.sub(o.pos, m.pos) : null;
                  const pitLim = (w.insPitRange || w.pit || 12000);
                  if (o && o.alive && V.len(ro) <= pitLim && V.angle(ro, dir) <= (w.gimbal || w.fov) * D2R && hasLOS(m.pos, o.pos)) {
                    m.tgt = o;
                    m.pit = true;
                    m.radiating = true;
                    m.est = { pos: o.pos.slice(), vel: o.vel.slice() };
                    if (m.owner.kind === 'player') call(W, 'HOJ→ARH ACTIVE', '#ff5');
                  } else if (o && o.alive) {
                    m.tgt = o;
                    m.pit = false;
                    m.reacq = true;
                    m.hold = true;
                    m.reacqT = 0;
                    m.est = { pos: o.pos.slice(), vel: o.vel.slice() };
                    if (m.owner.kind === 'player') msg(W, wpnDisplayName(m.owner, m.type) + ' 적 EMCON — INS 능동 재탐색 전환', 2);
                  } else {
                    m.lost = true;
                  }
                } else {
                  // SARH는 자체 능동 시커가 없으므로 모기 STT 조명이 없으면 락 상실
                  if (!(m.owner && m.owner.alive && m.orig && isStt(m.owner, m.orig.id))) m.lost = true;
                  else m.radiating = true;
                }
              } else {
                // [싱글플레이 플레이어 ESM]: 번스루 바깥에서 ESM 전환 시 적 ARH가 자체 시커(pit) 사거리 안이면 능동 복귀(노칭 가능), 밖이면 락 해제
                const pitLim = (w.pit || 10000);
                if (w.seek === 'ARH' && distToTgtNow <= pitLim) {
                  m.radiating = true;
                } else {
                  m.lost = true;
                }
              }
            } else if (ecmJammed && distToTgtNow > burnThroughR) {
              const curModeKey = (jamSrc && jamSrc.mode) || 'AESA';
              // 확률 기반 HOJ 전환: 최신 DRFM 재머(특히 SPOT)는 미사일이 속고 있는지조차 모르게 RPVGO 기만 (수동 패시브 HOJ 발사는 유지)
              if (m.passiveHoj) {
                m._hojRollMode = curModeKey;
                m._hojDetected = true;
              } else if (m._hojRollMode !== curModeKey) {
                m._hojRollMode = curModeKey;
                const hojBase = (jamSrc && jamSrc.hojDetectBase != null) ? jamSrc.hojDetectBase : 0.30;
                const hojProb = canHoj ? clamp(hojBase * (0.65 + 0.55 * jamEff), 0, 0.75) : 0;
                m._hojDetected = rnd() < hojProb;
              }
              if (m._hojDetected) {
                m.hojMode = true;
                m.wasHojMode = true;
                m.rpvgoT = 0;
                if (jamSrc && jamSrc.ent && jamSrc.ent.alive && V.angle(V.sub(jamSrc.pos, m.pos), dir) < 48 * D2R) {
                  m.hojTgt = jamSrc.ent;
                  m.tgt = jamSrc.ent;
                }
              } else {
                // RPVGO (Range-Velocity Gate Pull-Off): 미사일이 속고 있는지 모른 채 거리·속도 게이트가 서서히 이탈
                m.hojMode = false;
                m.rpvgoT = (m.rpvgoT || 0) + (doTick ? 0.1 : dt) * (0.75 + 1.05 * jamEff);
                if (m.rpvgoT * 145 * jamEff > 460 && doTick && rnd() < 0.25 * jamEff) {
                  m.lost = true; // 게이트 완전 이탈 시 락 상실
                }
              }
            } else {
              // 번스루(Burn-through) 이내 진입: 능동/반능동 레이더가 재밍을 뚫고 정상 정밀 추적으로 복귀
              if (m.hojMode && m.passiveHoj) {
                m.passiveHoj = false;
                m.radiating = true;
                if (m.owner && m.owner.kind === 'player') call(W, 'BURN-THROUGH ARH', '#ff5');
              }
              m.hojMode = false;
              m.hojTgt = null;
              m.rpvgoT = Math.max(0, (m.rpvgoT || 0) - dt * 2.5);
            }
            // PITBULL도 노칭 가능 (단, HOJ 모드에서는 재밍 전파 방위각을 직접 역추적하므로 노칭 면제)
            if (!m.lost && doTick && m.tgt.kind && !m.hojMode) {
              const rrp = V.dot(m.tgt.vel, V.norm(V.sub(m.tgt.pos, m.pos)));
              m.zeroP = Math.abs(rrp) < 5 ? (m.zeroP || 0) + 0.1 : 0;
              const sigNotchP = !!(m.tgt && m.tgt.sig && m.tgt.sig.active && m.tgt.sig.dopplerNotch);
              const notchP = notchProb(rrp) * NOTCH.probMul + (sigNotchP ? 0.24 : 0);
              if (rnd() < notchP || m.zeroP >= NOTCH.holdT) m.lost = true;
            }
            if (!m.lost) {
              const trackEnt = (m.hojMode && m.hojTgt && m.hojTgt.alive) ? m.hojTgt : m.tgt;
              if (!m.hojMode && m.rpvgoT > 0.05 && jamEff > 0) {
                // RPVGO 위장 표적 위치(거리 게이트 이탈) 및 속도(도플러 속도 게이트 이탈) 생성
                const losU = V.norm(V.sub(trackEnt.pos, m.pos));
                const sideU = V.norm(V.cross(losU, [0, 1, 0])) || [1, 0, 0];
                const signR = (m.id % 2 === 0) ? 1 : -1;
                const rangePull = clamp(m.rpvgoT * 145 * jamEff, 0, 520);
                const velPull = clamp(m.rpvgoT * 85 * jamEff, 0, 260);
                tp = V.madd(V.madd(trackEnt.pos, losU, rangePull * 0.72), sideU, signR * rangePull * 0.58);
                tv = V.madd(V.madd(trackEnt.vel, losU, -velPull * 0.75), sideU, signR * velPull * 0.45);
                ta = ZERO;
              } else {
                tp = trackEnt.pos; tv = trackEnt.vel; ta = trackEnt.acc || ZERO;
              }
            }
          }
        }
      }
    }
  }
  // 추진 상태 선계산: 이중 펄스 재점화(마하 1.2 이하 또는 종말 진입) 및 연소 연동 TVC 판정
  const rhoM = dens(m.pos[1]), machM = spd / soundSpd(m.pos[1]);
  m.noThrust = !!(pa && m.reacq && !m.pit);   // 재포착 탐색 중에는 추진 중단(코스트)
  const dpRefPos = (m.orig && m.orig.alive) ? m.orig.pos : (m.est && m.est.pos) ? m.est.pos : tp;
  const distToTgtDp = dpRefPos ? V.dist(m.pos, dpRefPos) : null;
  const thrustN = m.noThrust ? 0
    : w.dualPulse ? stepDualPulse(m, w, machM, distToTgtDp, dt)
    : w.ductedRocket ? stepDuctedRocket(W, m, w, machM, m.pos[1], distToTgtDp, dt)
    : missileThrustN(w, m.t, m.pos[1]);
  m.thrustN = thrustN;
  m.burning = thrustN > 0;
  const mm = missileMassFor(m);
  if (w.dualPulse && m.p2Ignited && !m._p2FxDone) {
    m._p2FxDone = true;
    W.fx.push({ type: 'sigSnap', pos: m.pos.slice(), t: 0, dur: 0.35, r0: 1.5, r1: 12 });
  }
  if (w.ductedRocket && m._ramRelightFx) {
    m._ramRelightFx = false;
    if (W && W.fx) W.fx.push({ type: 'sigSnap', pos: m.pos.slice(), t: 0, dur: 0.32, r0: 1.5, r1: 11 });
  }
  if (w.ductedRocket && m._ramStallFx) {
    m._ramStallFx = false;
    if (W && W.fx) W.fx.push({ type: 'sigSnap', pos: m.pos.slice(), t: 0, dur: 0.28, r0: 1.0, r1: 7 });
  }
  const tvcActive = !!(w.tvc && m.burning);
  m.tvcActive = tvcActive;
  const rhoRef4k = dens(4000);
  const aeroAltGMul = (tvcActive || m.pos[1] <= 4000) ? 1.0 : clamp(Math.pow(clamp(rhoM / rhoRef4k, 0.12, 1.0), 0.34), 0.58, 1.0);
  m.aeroAltGMul = aeroAltGMul;
  m.curGmax = (tvcActive ? w.gmax : (w.aeroGmax != null ? w.aeroGmax : w.gmax)) * aeroAltGMul;

  // 기동: 평시에는 TPNG(참비례항법) + 초저공 멀티패스 반사 왜곡을 적용하고, 재밍 시에는 각도 변화율 기반 순수 비례항법(HOJ)으로 전환
  let a = ZERO; m.la = 0;
  if (tp) {
    const isRadarMsl = (w.seek === 'ARH' || w.seek === 'SARH');
    const isEnemyMsl = !(m.owner.kind === 'player' || m.owner.kind === 'wingman');
    const useHoj = !!(isRadarMsl && m.hojMode && !isIepwsActiveOn(m.orig));

    const effTp = isRadarMsl ? applyMultipathOffset(W, m, tp, (useHoj && m.hojTgt) || m.tgt || m.orig) : tp;
    if (m.reattacking) {
      // QAAM 재선회 추격 기동: 표적 방향으로 최대 횡가속(TVC/공력 G한계)을 인가해 180° 급선회 복귀
      const toT = V.norm(V.sub(effTp, m.pos));
      const perp = V.sub(toT, V.mul(dir, V.dot(toT, dir)));
      const turnAxis = V.len(perp) > 1e-4
        ? V.norm(perp)
        : (Math.abs(dir[1]) < 0.9 ? V.norm(V.cross(dir, [0, 1, 0])) : [1, 0, 0]);
      a = V.mul(turnAxis, m.curGmax * G0);
    } else if (useHoj) {
      // HOJ: 거리·폐쇄속도 미상 수동 방위 추적(0.68x 기동 효율 + 각도 지터) -> 고속 횡기동으로 회피 여지 증가, EW 소등 시 락 해제
      a = V.mul(guideHoj(m, effTp, w.apnN || 4, dt), 0.68);
      if (isEnemyMsl && (m.hojTgt === W.player || m.tgt === W.player)) {
        W.playerHojThreat = true;
      }
    } else {
      // TPNG: 폐쇄속도(Vc)와 시선각 변화율(Ω), 시선 법선(Rh) 기반 참비례항법
      a = guide(m, effTp, tv, ta, w.apnN || 4, w.guid === 'APN');
      if (isRadarMsl && inJamRange(W, m.pos) && !isEnemyMsl) {
        a = V.mul(a, JAM.allyMul); // 아군 미사일은 EA-18G 전자전 지원 시 유도 이득 증폭
      }
    }
    if (m.orig && m.orig.kind === 'player' && m.orig.alive && m.orig.aoaLimActive) {
      // PW-Mk.I AOA 리미터 활성화: 나를 추적 중인 모든 미사일(IR/ARH/SARH)의 유도력을 절반(50%)으로 감쇄!
      a = V.mul(a, (typeof AOA_LIMITER_SPEC !== 'undefined' && AOA_LIMITER_SPEC.mslGuideMul) || 0.5);
    }
    if (m.orig && m.orig.isUav45 && m.orig.alive) {
      // UAV-45 말레볼제 / X-40 TLS UAV 초고기동 회피: 추적 미사일 유도 가속도 감쇄 + 스냅 회피 중 유도 완전 상실
      const uSpec = m.orig.uavSpec || (m.orig.isX40TlsUav && typeof X40_TLS_UAV_SPEC !== 'undefined' ? X40_TLS_UAV_SPEC : (typeof UAV45_SPEC !== 'undefined' ? UAV45_SPEC : null));
      a = V.mul(a, (uSpec && uSpec.mslGuideMul) || 0.28);
      if (m.orig.uavEvading && V.dist(m.pos, m.orig.pos) <= ((uSpec && uSpec.evadeBreakR) || 980)) {
        m.lost = true;
      }
    }
    if (w.seek === 'IR' && m.dircmT > 0) {   // Su-57 DIRCM: 레이저 조사 시간(0~1.5초)에 비례해 유도력(유도 가속도)이 100% -> 0%로 감소
      const maxDT = (typeof DIRCM !== 'undefined' ? DIRCM.maxT : 1.5);
      const dircmMul = clamp(1 - m.dircmT / maxDT, 0, 1);
      a = V.mul(a, dircmMul);
    }
    // 연소 연동 TVC: 모터가 연소 중(m.burning)일 때만 TVC 최대 G 및 오프보어 선회율 발휘, 연소 종료 후 고고도 공력 감쇠 한계로 전환
    let turn = tvcActive ? w.turn : ((w.aeroTurn != null ? w.aeroTurn : w.turn) * aeroAltGMul);
    let gm = m.curGmax;
    if (w.boostT && m.burning) {
      if (w.dualPulse && m.pulsePhase === 'P2') {
        const p2Frac = clamp(1 - (m.pulseT || 0) / Math.max(0.5, w.dualPulse.p2Dur), 0, 1);
        turn += ((w.turnL || w.turn) - turn) * (0.65 * p2Frac + 0.35);
      } else if (m.t < w.boostT) {
        const k = 1 - m.t / w.boostT;
        turn += ((w.turnL || w.turn) - turn) * k;
      }
    }
    const amax = Math.min(turn * D2R * spd, gm * G0);
    if (w.boostT && m.burning) { // 오프보어사이트 연소 중 TVC: 시선각 오차가 크면 최대 선회율로 표적 방향으로 즉시 꺾음
      const los = V.norm(V.sub(tp, m.pos)), h = V.angle(los, dir), wg = clamp((h - 6 * D2R) / (25 * D2R), 0, 1);
      if (wg > 0) { const perp = V.sub(los, V.mul(dir, V.dot(los, dir))), pl = V.len(perp); if (pl > 1e-6) a = V.add(V.mul(a, 1 - wg), V.mul(perp, (amax * wg) / pl)); }
    }
    const al = V.len(a); if (al > amax) a = V.mul(a, amax / al);
    if (w.btt) a = applyBankToTurn(m, w, a, dir, spd, rhoM, dt);
    m.la = Math.min(V.len(a), amax);
  } else if (w.btt) {
    applyBankToTurn(m, w, ZERO, dir, spd, rhoM, dt);
  }
  // 추진: 연소 중에는 현재 펄스/단 추력/실제 잔여 질량, 코스트에는 1/2 ρv²CdA + 선회 유도손실.
  const keDragMul = (m.keDragCutT && m.t < m.keDragCutT) ? 0.72 : 1.0;
  const dragN = 0.5 * rhoM * spd * spd * missileCd(w, machM) * missileArea(w) * keDragMul;
  const turnDragN = mm * w.turnLoss * m.la;
  spd += ((thrustN - dragN - turnDragN) / mm) * dt;
  spd = Math.max(spd, 0);
  m.vel = V.mul(V.norm(V.add(V.mul(dir, spd), V.mul(a, dt))), spd);
  if (m.lost) m.vel[1] -= G0 * dt;
  m.pos = V.madd(m.pos, m.vel, dt);
  if (((m.t * 20) | 0) !== (((m.t - dt) * 20) | 0)) { m.trail.push(m.pos.slice()); if (m.trail.length > 50) m.trail.shift(); }

  // 직격/근접신관: 상대운동 선분 최근접점
  const pool = m.owner.side === 0 ? [...W.bombers, ...W.escorts] : [W.player, ...(W.wingmen || []).filter((w) => w.alive), ...(W.patrols || []).filter((p) => p.alive), ...(W.mission === 8 && W.carrier && W.carrier.alive ? [W.carrier] : [])];
  for (const A of pool) {
    if (!A.alive) continue;
    const d0 = V.sub(V.madd(A.pos, A.vel, -dt), p0), vr = V.sub(A.vel, m.vel);
    const sc = segClosest(d0, vr, dt);
    const R = A.radius + (m.owner.kind === 'player' ? 8 : 0);
    if (sc.dist < R) {
      m.alive = false; W.fx.push({ type: 'boom', pos: m.pos.slice(), t: 0 });
      const dmg = m.owner.side === 0 ? missileDmgVsAir(m, A) : (A === W.carrier ? 240 : MISSILE_DMG_VS_PLAYER[0] + rnd() * (MISSILE_DMG_VS_PLAYER[1] - MISSILE_DMG_VS_PLAYER[0]));
      const hitSrc = wpnDisplayName(m.owner, m.type) + (w.seek === 'IR' ? ' (IR)' : w.seek === 'SARH' ? ' (SARH, 발사기 STT 유지)' : ' (ARH)');
      if (A.kind === 'player' && m.owner) {
        W.lastHitMeta = {
          kind: 'MISSILE', mslId: m.id, wpnName: wpnDisplayName(m.owner, m.type), seek: w.seek,
          ownerId: m.owner.id, ownerName: m.owner.callsign || (ENEMY_TYPES[m.owner.code] && ENEMY_TYPES[m.owner.code].name) || m.owner.name || ('적기 "' + (m.owner.code || 'FTR') + '"'),
          ownerPos: m.owner.pos ? m.owner.pos.slice() : null, ownerVel: m.owner.vel ? m.owner.vel.slice() : null,
          mslPos: p0.slice(), mslVel: m.vel.slice()
        };
      }
      if (A.isXanxusPart && A.partType === 'sideSkirt') {
        if (m.owner.kind === 'player') {
          call(W, `SKIRT ARMOR DEFLECTED — USE BOMBS / AGM!`, '#aaa');
          msg(W, `[복합장갑 도탄] ${A.callsign}는 공대공 미사일이 통하지 않습니다! 폭탄이나 공대지 미사일(AGM/Kh/SDB)로 타격하십시오!`, 2.8);
        }
        return;
      }
      if (m.owner.kind === 'wingman') wingHurt(W, A, dmg, hitSrc, m.owner, p0, m.vel);
      else {
        const pl = m.owner.kind === 'player';
        const mCred = pl
          ? { by: 'player', type: m.type }
          : {
              by: (m._fromRemote || (m.owner && m.owner.isRemotePlayer)) ? 'remote_player' : 'ai',
              fromRemoteMp: !!(m._fromRemote || (m.owner && m.owner.isRemotePlayer)),
              attackerCallsign: m.owner ? (m.owner.callsign || m.owner.name || (ENEMY_TYPES[m.owner.code] && ENEMY_TYPES[m.owner.code].name) || 'AI BANDIT') : 'AI BANDIT',
              attackerTeam: (m.owner && m.owner.mpBotTeam) || null,
              type: m.type,
            };
        if (A.isAasPart && A.hitDirRule && !checkAasWeaponDir(W, A, p0, m.vel).ok) {
          hurt(W, A, dmg, hitSrc, mCred, p0, m.vel);
          return;
        }
        if (pl) recordPlayerDmg(A, m.type, dmg);
        hurt(W, A, dmg, hitSrc, mCred, p0, m.vel);
      }
      if (m.owner.kind === 'player') { // 명중 피드백
        if (W.stats && W.stats.hits) W.stats.hits.aam++;
        recordHitFeedback(W, { kill: !A.alive });
        if (A.alive) {
          const tgtLabel = A.callsign || (A.ace ? A.callsign : A.kind === 'bomber' ? '폭격기' : '호위기');
          const hasValidHp = Number.isFinite(A.hp) && Number.isFinite(A.hpMax) && A.hpMax > 0;
          if (W.isMultiplayer && (A.isRemotePlayer || !hasValidHp)) {
            msg(W, `HIT - ${tgtLabel}`, 2.5);
          } else if (hasValidHp) {
            msg(W, `HIT - ${tgtLabel} 잔여 ${clamp(Math.round((A.hp / A.hpMax) * 100), 0, 100)}%`, 3);
          } else {
            msg(W, `HIT - ${tgtLabel}`, 2.5);
          }
        }
        if (A.ace && A.alive && typeof triggerScenarioEvent === 'function') {
          A.aceMslHits = (A.aceMslHits || 0) + 1;
          if (A.aceMslHits === 1) triggerScenarioEvent(W, 'aceHit_' + A.ace, true);
          else if (A.aceMslHits >= 2) triggerScenarioEvent(W, 'aceLow_' + A.ace, true);
        }
      }
      return;
    }
  }
  const missMsg = (why) => { if (m.owner.kind === 'player') msg(W, wpnDisplayName(m.owner, m.type) + ' ' + why + ' (MISS)', 2.5); };
  if (m.pos[1] < terrainH(m.pos[0], m.pos[2])) {
    m.alive = false; W.fx.push({ type: 'boom', pos: m.pos.slice(), t: 0 });
    if (m.owner && m.owner.kind !== 'player' && m.orig === W.player && W.player && W.player.alive && W.player._multipathActive) {
      if (!W.mpBonusPopups) W.mpBonusPopups = [];
      W.mpBonusPopups.push({ label: '🌊 멀티패스 미사일 회피', pts: 80, col: '#55d8ff', t: 0, dur: 2.5 });
      call(W, '🌊 MULTIPATH EVADE! 적 미사일 지면 추락 (+80 PT)', '#55d8ff');
    }
    missMsg('지면 충돌'); return;
  }
  // 도시 빌딩숲 미사일 물리 충돌 판정 (빌딩 뒤로 꺾거나 멀티패스로 적 미사일 자폭 유도)
  const bldsM = (typeof window !== 'undefined' && Array.isArray(window._activeMpCityBuildings)) ? window._activeMpCityBuildings : null;
  if (bldsM && bldsM.length && m.pos[1] < 540) {
    for (let bi = 0; bi < bldsM.length; bi++) {
      const b = bldsM[bi];
      if (m.pos[1] <= b.h && Math.abs(m.pos[0] - b.x) <= b.hw + 3 && Math.abs(m.pos[2] - b.z) <= b.hd + 3) {
        m.alive = false;
        W.fx.push({ type: 'boom', pos: m.pos.slice(), t: 0 });
        if (typeof window !== 'undefined' && window.SFX && W.player && W.player.pos) {
          window.SFX.playExplosion(V.dist(W.player.pos, m.pos), false);
        }
        if (m.owner && m.owner.kind !== 'player' && m.orig === W.player && W.player && W.player.alive) {
          if (!W.mpBonusPopups) W.mpBonusPopups = [];
          W.mpBonusPopups.push({ label: '🏙 빌딩 차폐 미사일 회피', pts: 80, col: '#7dff8a', t: 0, dur: 2.5 });
          call(W, '🏙 BUILDING SHIELD! 적 미사일 빌딩 충돌 (+80 PT)', '#7dff8a');
        }
        missMsg('빌딩 충돌');
        return;
      }
    }
  }
  const motorExhausted = w.dualPulse ? (m.pulsePhase === 'DONE')
    : w.ductedRocket ? (m.ramState === 'DONE' || (m.ramState === 'FLAMEOUT' && machM < (w.ductedRocket.relightMinMach || 1.65) * 0.72))
    : (m.t > w.burn);
  if (m.t > w.life || (motorExhausted && spd < w.minMach * soundSpd(m.pos[1]))) { m.alive = false; missMsg(m.lost ? '유도 상실 후 소실' : '에너지 소진'); return; }
  if (m.lost && !m.lostMsg && m.owner.kind === 'player') { m.lostMsg = 1; msg(W, wpnDisplayName(m.owner, m.type) + ' 유도 상실', 2); }
}

function chaffSeduce(W, m, dir, doTick, fov) {
  if (!doTick || !m.tgt.kind) return;
  const fd = fov == null ? 40 : fov;
  const T = m.tgt, rel = V.sub(T.pos, m.pos), rr = rangeRate(m.pos, m.vel, T.pos, T.vel);
  const g6EwChaff = (T && T.kind === 'player' && T.gen6Trait && T.gen6Trait.mods && T.gen6Trait.mods.jamMul) ? T.gen6Trait.mods.jamMul : 1.0;
  const jamSrcC = findActiveJammerSource(W, m.pos, m.orig);
  const inJam = !!jamSrcC;
  const isEnemyChaffMsl = !(m.owner && (m.owner.kind === 'player' || m.owner.kind === 'wingman'));
  // RPVGO 기만 중(비-HOJ 또는 미탐지 DRFM) 거리 감쇄 반영 채프 유인 배율 + 초저공/빌딩 멀티패스 채프 시너지(×2.4)
  const rpvgoChaffMul = (inJam && isEnemyChaffMsl && !m.hojMode) ? (1 + 1.8 * (jamSrcC.jamEff || 0.5)) : 1.0;
  const mpEnvC = getMultipathEnv(W, T);
  const mpChaffSynergy = mpEnvC.active ? 2.4 : 1.0;
  const jamMul = (inJam ? (isEnemyChaffMsl ? JAM.enemyChaffMul : JAM.allyChaffMul) : 1) * g6EwChaff * rpvgoChaffMul * mpChaffSynergy;
  for (const d of W.decoys) if (d.alive && d.type === 'chaff' && V.dist(d.pos, T.pos) < 800 && V.angle(V.sub(d.pos, m.pos), dir) < fd * D2R) {
    if (V.angle(V.sub(d.pos, m.pos), rel) < 10 * D2R && rnd() < (0.02 + (Math.abs(rr) < 60 ? 0.12 : 0)) * (T.kind === 'player' ? CHAFF.player : CHAFF.enemy) * ((m.w && m.w.chaffMul) || 1) * jamMul) { m.tgt = d; return; }
  }
}

const EW_MODES = {
  ESM:     { name: 'ESM (전자지원 · 아군 레이더 강화)', range: 30000, burnThrough: 0,    falloffPow: 1.0,  coneDeg: 180, hojDetectBase: 0,    emcon: false, isEsm: true },
  EMCON:   { name: 'EMCON (적 전자침묵)',             range: 0,     burnThrough: 0,    falloffPow: 1.0,  coneDeg: 180, hojDetectBase: 0,    emcon: true,  isEsm: false },
  BARRAGE: { name: 'BARRAGE (광대역 전방위)',          range: 16000, burnThrough: 4200, falloffPow: 1.25, coneDeg: 180, hojDetectBase: 0.42, emcon: false, isEsm: false },
  SPOT:    { name: 'SPOT (협대역 전방집중)',           range: 36000, burnThrough: 1600, falloffPow: 2.20, coneDeg: 16,  hojDetectBase: 0.18, emcon: false, isEsm: false },
};

function findActiveJammerSource(W, pos, origTgt) {
  let best = null;
  let bestEff = 0;
  const checkJammer = (ent, modeKey, range, burnThrough, falloffPow, coneDeg, hojDetectBase, isEscort) => {
    if (!ent || !ent.alive || !ent.pos) return;
    const rel = V.sub(pos, ent.pos);
    const d = V.len(rel);
    if (d > range) return;
    if (coneDeg < 180 && ent.f && d > 50) {
      const angDeg = V.angle(rel, ent.f) * R2D;
      if (angDeg > coneDeg) return;
    }
    // 거리별 재밍 정도 감소: 사거리 끝으로 갈수록 재밍 위력 감쇄 (Spot은 감쇄가 적음)
    const jamEff = clamp(1 - Math.pow(clamp(d / Math.max(1, range), 0, 1), falloffPow), 0.12, 1.0);
    if (jamEff > bestEff) {
      bestEff = jamEff;
      best = { ent, pos: ent.pos, dist: d, range, burnThrough, jamEff, mode: modeKey, coneDeg, hojDetectBase, isEscort };
    }
  };
  if (W.player && W.player.alive && W.player.ac && W.player.ac.hasJammer) {
    const pm = W.player.ewMode || 'ESM';
    if (pm === 'BARRAGE' || pm === 'SPOT') {
      const cfg = EW_MODES[pm];
      checkJammer(W.player, pm, cfg.range, cfg.burnThrough, cfg.falloffPow, cfg.coneDeg, cfg.hojDetectBase, true);
    }
  }
  if (W.wingmen && W.wingmen.length) {
    for (const w of W.wingmen) {
      if (!w.alive) continue;
      if (w.hasJamAura || w.ewJamming) {
        const wm = w.ewMode || 'BARRAGE';
        const cfg = EW_MODES[wm] || EW_MODES.BARRAGE;
        if (!cfg.emcon && !cfg.isEsm) checkJammer(w, wm, cfg.range, cfg.burnThrough, cfg.falloffPow, cfg.coneDeg, cfg.hojDetectBase, true);
      }
    }
  }
  if (origTgt && origTgt.alive && origTgt.ac && origTgt.ac.alq131) {
    const r = (typeof ALQ131 !== 'undefined' ? ALQ131.range : 15000);
    checkJammer(origTgt, 'ALQ131', r, 2600, 1.35, 180, 0.36, false);
  }
  return best;
}

// 아군 레이더에 대한 ESM 보너스 및 Barrage/Spot 재밍 간섭 계산 (매 프레임 플레이어 레이더 보정용)
function updatePlayerEwRadarEffects(W) {
  const P = W && W.player;
  if (!P || !P.alive) return;
  let rangeMul = 1.0;
  let twsPenMul = 1.0;
  // 1) ESM 모드(자신 또는 반경 30km 내 아군 EW기): 탐지거리 +22%, TWS 패널티 50% 완화
  const selfEsm = !!(P.ac && P.ac.hasJammer && (P.ewMode || 'ESM') === 'ESM');
  let allyEsm = false;
  let friendlyJamInterfere = 0;
  for (const w of (W.wingmen || [])) {
    if (!w || !w.alive || !w.pos) continue;
    const isEw = !!(w.hasJamAura || w.ewJamming || (w.ac && w.ac.hasJammer));
    if (!isEw) continue;
    const d = V.dist(P.pos, w.pos);
    const wm = w.ewMode || 'ESM';
    if (wm === 'ESM' && d <= EW_MODES.ESM.range) {
      allyEsm = true;
    } else if (wm === 'BARRAGE' && d <= EW_MODES.BARRAGE.range) {
      const eff = clamp(1 - Math.pow(d / EW_MODES.BARRAGE.range, EW_MODES.BARRAGE.falloffPow), 0.12, 1.0);
      friendlyJamInterfere = Math.max(friendlyJamInterfere, 0.24 * eff);
    } else if (wm === 'SPOT' && d <= EW_MODES.SPOT.range && w.f) {
      const angDeg = V.angle(V.sub(P.pos, w.pos), w.f) * R2D;
      if (angDeg <= EW_MODES.SPOT.coneDeg) {
        const eff = clamp(1 - Math.pow(d / EW_MODES.SPOT.range, EW_MODES.SPOT.falloffPow), 0.12, 1.0);
        friendlyJamInterfere = Math.max(friendlyJamInterfere, 0.30 * eff);
      }
    }
  }
  if (selfEsm || allyEsm) {
    rangeMul *= 1.22;
    twsPenMul *= 0.50;
  }
  if (friendlyJamInterfere > 0) {
    rangeMul *= (1 - friendlyJamInterfere);
  }
  // 2) 적기 EW 재밍 수신 판정 (적 EW 기체가 플레이어 레이더를 재밍할 때 B-Scope 노이즈 + STT/RWS 교란 발생)
  let hostileJamLvl = 0;
  let hostileJamAzFrac = null;
  for (const e of (W.escorts || [])) {
    if (!e || !e.alive || !e.pos) continue;
    const isEnemyEw = !!(e.ewJamming || e.hasJamAura || (e.ac && e.ac.hasJammer) || e.code === '34' || e.code === 'ef');
    if (!isEnemyEw) continue;
    const rel = V.sub(e.pos, P.pos);
    const d = V.len(rel);
    const maxR = 26000;
    if (d > maxR || d < 2800) continue; // 번스루(2.8km) 이내면 정상 락온
    const eff = clamp(1 - Math.pow(d / maxR, 1.45), 0.12, 1.0) * 0.85;
    if (eff > hostileJamLvl) {
      hostileJamLvl = eff;
      const fwdHor = V.norm([P.f[0], 0, P.f[2]]) || [0, 0, 1];
      const rightHor = [fwdHor[2], 0, -fwdHor[0]];
      const azRad = Math.atan2(rel[0] * rightHor[0] + rel[2] * rightHor[2], rel[0] * fwdHor[0] + rel[2] * fwdHor[2]);
      hostileJamAzFrac = clamp(azRad / (60 * D2R), -0.95, 0.95);
    }
  }
  const totalJamLvl = Math.max(hostileJamLvl, friendlyJamInterfere * 2.2);
  if (hostileJamLvl > 0) rangeMul *= (1 - 0.35 * hostileJamLvl);
  P._ewRadarRangeMul = rangeMul;
  P._ewTwsPenMul = twsPenMul;
  P._ewAllyInterfere = friendlyJamInterfere;
  P._radarJamLevel = clamp(totalJamLvl, 0, 1);
  P._radarJamAzFrac = hostileJamLvl >= friendlyJamInterfere * 2.2 ? hostileJamAzFrac : null;
  P._radarJamKind = hostileJamLvl > 0.10 ? 'HOSTILE' : (friendlyJamInterfere > 0.05 ? 'FRIENDLY' : null);
  // 능동 환경 전술 상태 캐시 (구름 IR 차폐 / 초저공·빌딩 멀티패스 방패)
  P._cloudCover = getCloudCoverAt(W, P.pos);
  const mpP = getMultipathEnv(W, P);
  P._multipathActive = !!mpP.active;
  P._multipathBuilding = !!mpP.building;
}

function missileSupportsHoj(w) {
  if (!w) return false;
  if (w.seek === 'ARH') return true;
  if (w.seek === 'SARH') {
    const nm = String(w.name || '').toUpperCase();
    return nm.includes('7M') || nm.includes('7P') || nm.includes('27ER') || !!w.hojCapable;
  }
  return false;
}

function calcBurnThroughRange(w, jamSrc) {
  const baseBt = (jamSrc && jamSrc.burnThrough) || 3200;
  const isModernAesa = !!(w && (w.dualPulse || w.ductedRocket || (w.chaffMul != null && w.chaffMul <= 0.45)));
  return isModernAesa ? Math.round(baseBt * 0.80) : baseBt;
}

function inJamRange(W, pos) {
  return !!findActiveJammerSource(W, pos, null);
}

function toggleJam(W) {
  const P = W.player; if (!P.alive || !P.ac.hasJammer) { if (P.alive) msg(W, '재밍 포드 없음', 1.5); return; }
  const order = ['ESM', 'BARRAGE', 'SPOT'];
  const cur = P.ewMode || 'ESM';
  const next = order[(order.indexOf(cur) + 1) % order.length];
  P.ewMode = next;
  P.jamT = next === 'ESM' ? 0 : 9999; // ESM은 EMCON, Barrage/Spot은 능동 재밍
  if (typeof beep === 'function') beep(next === 'ESM' ? 420 : next === 'BARRAGE' ? 680 : 920, 0.08, 0.035);
  if (next === 'ESM') {
    call(W, 'EW MODE: ESM (EMCON)', '#7dff8a');
    msg(W, 'ESM 모드(EMCON): 재밍 소등(HOJ 락 해제) · 아군 레이더 탐지거리 +22% & TWS 패널티 50% 완화', 3.0);
  } else if (next === 'BARRAGE') {
    call(W, 'EW MODE: BARRAGE JAMMING', '#ffd24a');
    msg(W, 'BARRAGE 재밍: 전방위 16km 광대역 RPVGO 교란 (주의: 반경 내 아군 레이더도 간섭)', 3.0);
  } else {
    call(W, 'EW MODE: SPOT JAMMING', '#38e8ff');
    msg(W, 'SPOT 재밍: 화면 중앙 ±16° 36km 집중 RPVGO 교란 · 초단 번스루(1.6km) · 감쇄 최소', 3.0);
  }
}

function stepBullet(W, b, dt) {
  b.t += dt; const p0 = b.pos.slice();
  if (!b.noGravity && !b.isPlsl) b.vel[1] -= G0 * dt;
  b.pos = V.madd(b.pos, b.vel, dt);
  if (b.isPlsl && !b._cloudAttened && b.pos[1] >= 2600 && b.pos[1] <= 4600 && (W.weather === 'overcast' || W.weather === 'storm' || W.weather === 'rain')) {
    const atten = (typeof RAVEN_PLSL_SPEC !== 'undefined' && RAVEN_PLSL_SPEC.cloudAtten) || 0.45;
    b.dmg *= atten;
    b._cloudAttened = true;
  }
  // 적 CIWS 탄막(b.isCiws === true)만 비행 중인 미사일(AGM/하푼/Kh-35/Kh-31P/Kh-69/Kh-59/Kh-29)을 요격 가능!
  // 일반 대공포(AAG)는 미사일을 요격하지 못하며, CIWS도 폭탄류(자유낙하 폭탄, SDB, JDAM, KAB-500)는 요격하지 못한다.
  if (b.side === 1 && b.isCiws) {
    const interceptPool = [...(W.ashms || []), ...(W.kh31ps || []), ...(W.kh69s || []), ...(W.agms || []), ...(W.kh59s || []), ...(W.kh29s || [])];
    for (const m of interceptPool) {
      if (!m.alive) continue;
      const d0 = V.sub(V.madd(m.pos, m.vel, -dt), p0), sc = segClosest(d0, V.sub(m.vel, b.vel), dt);
      const ciwsMul = (m.spec && m.spec.ciwsInterceptMul != null) ? m.spec.ciwsInterceptMul : 1.0;
      if (sc.dist < ((m.hitRadius || 2.5) + 2.0) * ciwsMul) {
        if (ciwsMul < 1.0 && rnd() > ciwsMul) continue;
        b.alive = false;
        m.hp = (m.hp == null ? 105 : m.hp) - b.dmg;
        if (m.hp <= 0) {
          m.alive = false;
          if (W.stats && W.stats.interceptedByEnemy) {
            if (m.type === 'kh31p' || m.type === 'kh69' || m.type === 'jassm' || m.type === 'cheonryong' || m.type === 'taurus' || m.type === 'slamer' || m.type === 'sdb') W.stats.interceptedByEnemy.agm++;
            else W.stats.interceptedByEnemy.ashm++;
          }
          W.fx.push({ type: 'boom', pos: m.pos.slice(), t: 0 });
          msg(W, `${m.name} 미사일이 적 CIWS 탄막에 요격당했습니다!`, 2.5);
        }
        return;
      }
    }
  }
  // 아군 AWACS 기지 CIWS 탄막 및 플레이어 수동 기총: 접근 중인 적 미사일 + 유도 폭탄 직접 요격! (무유도 폭탄은 요격 불가)
  if (b.side === 0) {
    const guidedBombs = (W.bombs || []).filter((bm) => bm && bm.alive && isGuidedBombObj(bm));
    const fPool = b.isFriendlyBaseCiws
      ? [...(W.kh47s || []), ...(W.ashms || []), ...(W.kh31ps || []), ...(W.kh69s || []), ...(W.sdbs || []), ...(W.agms || []), ...(W.kh59s || []), ...(W.kh29s || []), ...guidedBombs]
      : [...(W.sdbs || []), ...guidedBombs];
    for (const m of fPool) {
      if (!m || !m.alive) continue;
      if (m.owner === W.player || (m.owner && m.owner.team && m.owner.team === W.mpTeam)) continue;
      const d0 = V.sub(V.madd(m.pos, m.vel || [0, 0, 0], -dt), p0), sc = segClosest(d0, V.sub(m.vel || [0, 0, 0], b.vel), dt);
      if (sc.dist < (m.hitRadius || 2.8) + (b.isFriendlyBaseCiws ? 5.2 : 4.0)) {
        b.alive = false;
        m.hp = (m.hp == null ? 75 : m.hp) - (b.mslDmg || b.dmg || 35);
        if (m.hp <= 0) {
          m.alive = false;
          const isNuke = isNukeBombObj(m);
          W.fx.push({ type: 'boom', pos: m.pos.slice(), t: 0, big: isNuke || m.type === 'kh47' });
          const refPos = (b.isFriendlyBaseCiws && W.mpBaseAa && W.mpBaseAa.pos) ? W.mpBaseAa.pos : (W.player ? W.player.pos : p0);
          const dInt = V.dist(refPos, m.pos);
          if (typeof window !== 'undefined' && typeof window.mpRecordTelemetryEvent === 'function') {
            window.mpRecordTelemetryEvent('intercept', {
              method: b.isFriendlyBaseCiws ? 'CIWS' : 'GUN',
              distM: dInt,
              isNuke,
            });
          }
          if (m.mpBombId && typeof window !== 'undefined' && window.MP_NET && typeof window.MP_NET.sendWeaponIntercepted === 'function') {
            window.MP_NET.sendWeaponIntercepted(m.mpBombId, isNuke, m.name || m.type || '유도폭탄');
          }
          if (isNuke) {
            msg(W, `☢ [SDI] ${b.isFriendlyBaseCiws ? `기지 CIWS(${b.src || 'CIWS'})` : '기총 수동 사격'}으로 낙하 중인 핵폭탄(${m.name || 'B61'})을 공중 요격했습니다!`, 4.0);
          } else {
            msg(W, `🛡 ${b.isFriendlyBaseCiws ? `기지 CIWS(${b.src || 'CIWS'})` : '수동 기총'}이(가) ${m.name || '유도무장'}을(를) 격추했습니다! (${Math.round(dInt)}m)`, 2.5);
          }
        }
        return;
      }
    }
  }
  const applyHeiSplash = (hitPos, directTarget) => {
    if (!b.splashR || b.side !== 0) return;
    const is105 = b.isAc130Shell === '105mm';
    const is40 = b.isAc130Shell === '40mm';
    W.fx.push({ type: 'boom', pos: hitPos.slice(), t: is105 ? 0.15 : is40 ? 0.75 : 1.35, big: is105 });
    const sPool = [
      ...W.bombers, ...W.escorts, ...W.ground,
      ...((W.sub && W.sub.alive && !W.sub.submerged) ? (W.sub.parts || []) : []),
      ...((W.xanxus && W.xanxus.alive) ? (W.xanxus.parts || []).filter((p) => p.alive) : []),
      ...((W.chandelier && W.chandelier.alive) ? (W.chandelier.parts || []).filter((p) => p.alive) : []), ...((W.stonehenge && W.stonehenge.alive) ? (W.stonehenge.parts || []).filter((p) => p.alive) : []),
      ...W.allies
    ];
    let bestAffTag = '';
    for (const T of sPool) {
      if (!T.alive || T === directTarget) continue;
      const d = V.dist(T.pos, hitPos);
      if (d <= b.splashR + (T.radius || 0)) {
        const k = clamp(d / b.splashR, 0, 1);
        let sDmg = b.splashDmg * (1 - 0.5 * k);
        if (is105 && typeof calc105mmArmorAffinity === 'function') {
          const aff = calc105mmArmorAffinity(T, b.shellMode || 'HE');
          sDmg *= aff.mul;
          if (aff.tag && !bestAffTag) bestAffTag = aff.tag;
        }
        if (T.isAasPart && T.hitDirRule && !checkAasWeaponDir(W, T, hitPos, b.vel).ok) continue;
        if (b.wing) {
          wingHurt(W, T, sDmg * (b.wingMul != null ? b.wingMul : 1.0), 'GAU-8/A 30mm HEI (윙맨)', b.wing, hitPos, b.vel);
        } else {
          recordPlayerDmg(T, 'gun', sDmg);
          hurt(W, T, sDmg, b.src || 'GAU-8/A 30mm 고폭소이탄(HEI 광역)', { by: 'player', type: 'gun' }, hitPos, b.vel);
          if (!T.friendly) W.gunHitT = W.t;
        }
      }
    }
    if (is105 && bestAffTag && !directTarget) {
      call(W, `105MM [${b.shellMode || 'HE'}] — ${bestAffTag}`, (b.shellMode === 'HEAT') ? '#55ffff' : '#ff9a3c');
    }
  };

  const pool = b.side === 0
    ? [
        ...W.bombers, ...W.escorts, ...W.ground,
        ...((W.sub && W.sub.alive && !W.sub.submerged) ? (W.sub.parts || []) : []),
        ...((W.xanxus && W.xanxus.alive) ? (W.xanxus.parts || []).filter((p) => p.alive) : []),
        ...((W.chandelier && W.chandelier.alive) ? (W.chandelier.parts || []).filter((p) => p.alive) : []), ...((W.stonehenge && W.stonehenge.alive) ? (W.stonehenge.parts || []).filter((p) => p.alive) : []),
        ...W.allies
      ]
    : [W.player, ...(W.wingmen || []).filter((w) => w.alive), ...(W.patrols || []).filter((p) => p.alive), ...(W.mission === 8 && W.carrier && W.carrier.alive ? [W.carrier] : [])];
  const classifyGunTarget = (T) => {
    if (!T) return 'softGnd';
    if (T.kind === 'player' || T.kind === 'escort' || T.kind === 'bomber' || T.kind === 'wingman' || T.kind === 'patrol') return 'air';
    if (T.isShip || T.isCarrier || T.isSubPart || T.isAasPart || T.isChandPart || T.isStonehengePart || T.isXanxusPart || T.isBunker || T.isArmor) return 'armor';
    const tag = `${T.kind || ''} ${T.type || ''} ${T.name || ''} ${T.gtype || ''}`;
    if (/tank|t-72|t-90|m1a|btr|bmp|apc|ifv|ship|ddg|cg|cvn|cruiser|destroyer|frigate|corvette|bunker|silo|sam|sub|xanxus|chand|stonehenge|aas|carrier|armored/i.test(tag)) return 'armor';
    return 'softGnd';
  };
  for (const A of pool) {
    if (!A.alive) continue;
    const d0 = V.sub(V.madd(A.pos, A.vel || ZERO, -dt), p0), sc = segClosest(d0, V.sub(A.vel || ZERO, b.vel), dt);
    const hitTol = (b.isAc130Shell === '105mm') ? 4.5 : (b.isAc130Shell === '40mm') ? 2.8 : 1.5;
    if (sc.dist < (A.radius || 6) + hitTol) {
      b.alive = false;
      const fireMeta = (b.fireProb > 0)
        ? { fireProb: b.fireProb, rateNorm: b.rateNorm != null ? b.rateNorm : 1, roundCode: b.roundCode || '', attacker: b.owner || null, side: b.side }
        : null;
      if (b.wing) {
        const wMul = b.wingMul != null ? b.wingMul : 1.0;
        W._pendingFireMeta = fireMeta;
        wingHurt(W, A, b.dmg * wMul, b.isDu ? 'GAU-8/A 30mm DU (윙맨)' : '기총 (윙맨)', b.wing, p0, b.vel);
        W._pendingFireMeta = null;
        if (b.splashR > 0) applyHeiSplash(V.madd(p0, b.vel, sc.t), A);
        return;
      }
      const shooterName = b.ownerName || (b.owner && typeof enemyDisplayName === 'function' ? enemyDisplayName(b.owner) : null);
      const roundTag = b.roundCode ? ` [${b.roundCode}]` : '';
      const hitLabel = b.side === 0
        ? (b.src || (b.isDu ? `GAU-8/A 30mm 열화우라늄탄${roundTag}` : b.splashR ? `고폭소이탄${roundTag}` : `기총${roundTag}`))
        : (b.src || (shooterName ? `${shooterName} 기총${roundTag}` : `기총 (적)${roundTag}`));
      let effDirectDmg = b.dmg;
      if (b.side === 0 && b.isAc130Shell === '105mm' && typeof calc105mmArmorAffinity === 'function') {
        const aff = calc105mmArmorAffinity(A, b.shellMode || 'HE');
        effDirectDmg *= aff.mul;
        if (aff.tag) {
          call(W, `105MM [${b.shellMode || 'HE'}] — ${aff.tag}`, aff.mul > 1 ? '#7dff8a' : '#ffaa44');
        }
      } else if (!b.isAc130Shell) {
        const tClass = classifyGunTarget(A);
        const beltMul = tClass === 'air' ? (b.airMul != null ? b.airMul : 1.0)
          : tClass === 'armor' ? (b.armorMul != null ? b.armorMul : 1.0)
          : (b.softGndMul != null ? b.softGndMul : 1.0);
        effDirectDmg *= beltMul;
      }
      if (b.side === 0 && A.isAasPart && A.hitDirRule && !checkAasWeaponDir(W, A, p0, b.vel).ok) {
        hurt(W, A, effDirectDmg, hitLabel, { by: 'player', type: 'gun' }, p0, b.vel);
        return;
      }
      if (A.kind === 'player' && b.side === 1) {
        W.lastHitMeta = {
          kind: b.isCiws ? 'CIWS' : b.isPulseLaser ? 'PLSL' : 'GUN',
          wpnName: hitLabel,
          seek: 'GUN',
          ownerId: b.ownerId || (b.owner && b.owner.id) || null,
          ownerName: shooterName || hitLabel,
          ownerPos: (b.owner && b.owner.pos) ? b.owner.pos.slice() : p0.slice(),
          ownerVel: (b.owner && b.owner.vel) ? b.owner.vel.slice() : b.vel.slice(),
          mslPos: p0.slice(),
          mslVel: b.vel.slice(),
        };
      }
      const finalLabel = (b.side === 0 && b.isRearTurret) ? (b.src || 'GSh-23 후방 방어 터렛') : hitLabel;
      const credType = (b.side === 0 && b.isRearTurret) ? 'rear_turret' : 'gun';
      if (b.side === 0) {
        recordPlayerDmg(A, 'gun', effDirectDmg);
        if (b.isRearTurret && W.player && W.player.turret) W.player.turret.shotsHit = (W.player.turret.shotsHit || 0) + 1;
      }
      W._pendingFireMeta = fireMeta;
      const bCred = b.side === 0
        ? { by: 'player', type: credType, mode: b.turretMode || null }
        : {
            by: (b._fromRemote || (b.owner && b.owner.isRemotePlayer)) ? 'remote_player' : 'ai',
            fromRemoteMp: !!(b._fromRemote || (b.owner && b.owner.isRemotePlayer)),
            attackerCallsign: shooterName || (b.owner && (b.owner.callsign || b.owner.name)) || (b.isCiws ? 'CIWS' : 'AI BANDIT'),
            attackerTeam: (b.owner && b.owner.mpBotTeam) || null,
            type: 'gun',
          };
      hurt(W, A, effDirectDmg, finalLabel, bCred, p0, b.vel);
      W._pendingFireMeta = null;
      if (b.side === 0) {
        W.gunHitT = W.t;
        if (b.splashR > 0) applyHeiSplash(V.madd(p0, b.vel, sc.t), A);
      }
      return;
    }
  }
  const gh = terrainH(b.pos[0], b.pos[2]);
  if (b.pos[1] < gh) {
    b.alive = false;
    if (b.splashR > 0 && b.side === 0) {
      const h0 = Math.max(0, p0[1] - terrainH(p0[0], p0[2])), h1 = b.pos[1] - gh;
      const f = h0 > h1 ? clamp(h0 / (h0 - h1), 0, 1) : 1;
      const hitPos = V.madd(p0, V.sub(b.pos, p0), f);
      applyHeiSplash(hitPos, null);
    }
    return;
  }
  if (b.t > (b.life || 2.5)) b.alive = false;
}

function stepDecoy(d, dt) {
  d.t += dt;
  if (d.type === 'chaff') {
    // 채프: 강한 공기저항으로 빠르게 감속, 시간 경과에 따라 확산(spreadR), 속도 0 상태가 일정 시간 지속 시 즉시 소멸
    d.vel = V.mul(d.vel, Math.exp(-3.4 * dt));
    d.vel[1] -= 1.6 * dt;
    d.spreadR = Math.min(95, (d.spreadR || 12) + 34 * dt);
    const hSpd = Math.hypot(d.vel[0], d.vel[2]);
    if (hSpd < 12) {
      d.zeroSpdT = (d.zeroSpdT || 0) + dt;
      if (d.zeroSpdT >= 2.2) { d.alive = false; return; }
    } else {
      d.zeroSpdT = 0;
    }
  } else {
    d.vel = V.mul(d.vel, Math.exp(-0.25 * dt));
    d.vel[1] -= 3 * dt;
  }
  d.pos = V.madd(d.pos, d.vel, dt);
  if (d.t >= d.life) d.alive = false;
}

const RCS_RANGE = { bomber: 120000, escort: 100000 };

function stepRadar(W, P, dt) {
  const R = P.radar;
  if (P.ac.noRadar) { R.mode = 'NONE'; R.tgt = null; return; }
  if (!R.sensor) R.sensor = 'RADAR';
  const rSys = (P.subsys && P.subsys.radome) ? P.subsys.radome : null;
  if (rSys && rSys.dead && R.sensor === 'RADAR') {
    if (P.ac.hasIrst) {
      R.sensor = 'IRST';
      setStt(R, []);
      msg(W, '레이돔 완파로 레이더가 고장나 IRST 광학 모드로 자동 전환되었습니다', 3);
    } else {
      R.mode = 'FAIL'; R.tracks = {}; R.sttSet = []; R.tgt = null;
      return;
    }
  }
  if (R.sensor === 'OFF') {
    R.mode = 'OFF'; R.tracks = {}; R.sttSet = [];
    return;
  }
  R.timer -= dt; if (R.timer > 0) return; R.timer += 0.1;
  if (!R.sttSet) R.sttSet = [];
  if (R.mode === 'STT' && !R.sttSet.length && R.tgt != null) R.sttSet = [R.tgt];
  const isIrst = R.sensor === 'IRST';
  const sttN = R.sttSet.length, per = P.ac.sttPeriphery || 0;
  const ewTwsMul = (P && P._ewTwsPenMul != null) ? P._ewTwsPenMul : 1.0;
  const twsN = Object.values(R.tracks).filter((t) => t.tws && t.e.alive).length, twsPen = ((P.hasIepws && typeof IEPWS_SPEC !== 'undefined' && IEPWS_SPEC.equipTwsPenalty != null) ? Math.max(P.ac.twsPenalty || 0.3, IEPWS_SPEC.equipTwsPenalty) : (P.ac.twsPenalty != null ? P.ac.twsPenalty : 1)) * ewTwsMul;
  const rProf = (typeof getRadarProfile === 'function') ? getRadarProfile(P.ac) : { gen: 'MECH', notchGateMs: 36, notchBlockT: 2.4 };
  if (!R._notchBlock) R._notchBlock = {};
  for (const e of [...W.bombers, ...W.escorts]) {
    if (!e.alive) {
      delete R.tracks[e.id]; delete R._notchBlock[e.id];
      R.sttSet = R.sttSet.filter((id) => id !== e.id);
      if (R.tgt === e.id) { R.tgt = null; if (!R.sttSet.length) R.mode = 'TWS'; }
      continue;
    }
    // 고고도 AWACS 보호: 일반 기체 레이더에서는 표적 소거(요격기만 예외적으로 포착·추격 가능)
    if (typeof isHighAltAwacsProtected === 'function' && isHighAltAwacsProtected(W, e, P)) {
      delete R.tracks[e.id];
      R.sttSet = R.sttSet.filter((id) => id !== e.id);
      if (R.tgt === e.id) { R.tgt = null; if (!R.sttSet.length) R.mode = 'TWS'; }
      continue;
    }
    if (R._notchBlock[e.id] > 0) R._notchBlock[e.id] = Math.max(0, R._notchBlock[e.id] - 0.1);
    const rel = V.sub(e.pos, P.pos), d = V.len(rel);
    // 펄스 도플러(PD) 노치 게이트 완전 소거: 기체 레이더별 제로-도플러 폭(|rangeRate| <= notchGateMs) 진입 시 RWS·TWS·STT 전부에서 즉시 소거
    if (!isIrst && d > 4500) {
      const rrNow = rangeRate(P.pos, P.vel, e.pos, e.vel);
      const inPdNotch = Math.abs(rrNow) <= rProf.notchGateMs;
      const inSigNotch = !!(e.sig && e.sig.active && e.sig.dopplerNotch);
      if (inPdNotch || inSigNotch || R._notchBlock[e.id] > 0) {
        if (inPdNotch) R._notchBlock[e.id] = Math.max(R._notchBlock[e.id] || 0, rProf.notchBlockT || 2.0);
        if (inSigNotch) R._notchBlock[e.id] = Math.max(R._notchBlock[e.id] || 0, 0.55);
        const hadStt = R.sttSet.includes(e.id);
        delete R.tracks[e.id];
        if (hadStt) { R.sttSet = R.sttSet.filter((x) => x !== e.id); msg(W, 'STT LOST — 표적 PD 도플러 노치', 1.8); }
        if (R.tgt === e.id) R.tgt = null;
        continue;
      }
      // ECM 재밍 피격 효과: STT 락이 간헐적으로 RWS로 풀리거나, RWS 표적이 노치처럼 갑자기 소실됨
      const pJam = P._radarJamLevel || 0;
      if (pJam > 0.12) {
        const isSttNow = R.sttSet.includes(e.id);
        if (isSttNow && rnd() < 0.045 * pJam) {
          R.sttSet = R.sttSet.filter((x) => x !== e.id);
          if (!R.sttSet.length) R.mode = 'RWS';
          msg(W, '⚠ ECM 재밍 간섭 — STT 락 소실 (RWS 복귀)', 1.8);
        } else if (!isSttNow && R.tracks[e.id] && rnd() < 0.055 * pJam) {
          R._notchBlock[e.id] = 1.0 + rnd() * 1.2;
          delete R.tracks[e.id];
          if (R.tgt === e.id) R.tgt = null;
          continue;
        }
      }
    }
    let tr = R.tracks[e.id];
    if (!tr) tr = R.tracks[e.id] = { e, age: 99, pos: e.pos.slice(), vel: e.vel.slice(), nt: 0, blockT: 0, zeroT: 0, noRange: isIrst };
    tr.age += 0.1; tr.nt -= 0.1; tr.blockT = Math.max(0, tr.blockT - 0.1); if (tr.age > 8) tr.tws = false;
    const isS = R.sttSet.includes(e.id);
    if (sttN > 0 && !isS && !per) continue;
    if (!isS && tr.nt > 0) continue;
    const realRadOn = typeof isRealismModOn === 'function' && isRealismModOn('realisticRadar');
    const iv = (isS ? 0 : sttN > 0 ? per : tr.tws ? 0.9 + 0.35 * Math.max(0, twsN - 1) * twsPen : 2.4) * (realRadOn && !isS ? 1.40 : 1.0); tr.nt = iv;
    let det = false;
    const eff = !isIrst ? getEffectiveRadarRanges(P, e) : null;
    const envModR = (typeof getEnvCombatModifiers === 'function') ? getEnvCombatModifiers(W, P) : null;
    const docR = (typeof getNationDoctrine === 'function' && P.ac) ? getNationDoctrine(P.ac.key) : null;
    const radEnvMul = (envModR ? envModR.radarMul : 1) * (docR ? (docR.radarRangeMul || 1) : 1);
    const irEnvMul = (envModR ? envModR.irMul : 1) * (docR ? (docR.irLockMul || 1) : 1);
    if (isIrst) {
      // IRST 모드: 스텔스·도플러 노치 무관, 적의 열원(AB/Dry) 및 야간/기상·국가 교리 반영
      const maxIrD = irstDetectRange(P, e) * irEnvMul;
      const irFov = ((typeof IRST_SPEC !== 'undefined' && IRST_SPEC.fovDeg) || 40) * D2R;
      det = d <= maxIrD && V.angle(rel, P.f) < irFov && hasLOS(P.pos, e.pos);
    } else {
      const effFov = eff.fovRad * (realRadOn ? 0.76 : 1.0);
      det = d < eff.detR * radEnvMul && V.angle(rel, P.f) < effFov && tr.blockT <= 0 && hasLOS(P.pos, e.pos);
    }
    if (det) { tr.pos = e.pos.slice(); tr.vel = e.vel.slice(); tr.age = 0; tr.noRange = isIrst; }
    // 레이더 기체별 최대 락온 거리(lockRangeM) 초과 시 STT 자동 해제
    if (!isIrst && R.sttSet.includes(e.id) && d > eff.lockR * radEnvMul * 1.08) {
      R.sttSet = R.sttSet.filter((x) => x !== e.id);
      msg(W, `STT LOST — 레이더 락온 거리 이탈 (최대 ${Math.round((eff.lockR * radEnvMul) / 1000)}km)`, 2);
    }
    // ADFX-02 IEPWS 후방·측면 락온 완전 봉인
    if (isIepwsRearBlocked(P.pos, e)) {
      tr.tws = false;
      tr.iepwsLockProg = 0;
      if (R.sttSet.includes(e.id)) { R.sttSet = R.sttSet.filter((x) => x !== e.id); msg(W, 'STT LOST — 적 후방 IEPWS 재밍 영역 진입', 2); }
    }
    // 스텔스기 거리 제한
    if (!isIrst && isStealthBlocked(P, e, isS)) {
      tr.tws = false;
      if (R.sttSet.includes(e.id)) { R.sttSet = R.sttSet.filter((x) => x !== e.id); msg(W, 'STT LOST — 스텔스 거리 이탈', 2); }
    }
  }
  for (const id of R.sttSet.slice()) { const tr = R.tracks[id]; if (!tr || tr.age > 3) { R.sttSet = R.sttSet.filter((x) => x !== id); msg(W, 'STT LOST', 2); } }
  if (P.twsSalvo && !isIrst && R.sensor !== 'OFF' && !R.sttSet.length) {
    const curTr = R.tgt ? R.tracks[R.tgt] : null;
    const pinned0 = Array.isArray(P.twsPinnedIds) ? P.twsPinnedIds[0] : null;
    if (!curTr || !curTr.e || !curTr.e.alive || curTr.age > 3.0 || pinned0 !== R.tgt || !curTr.tws) {
      repinTwsToCurrentTarget(W, P);
    }
  }
  R.mode = R.sttSet.length ? 'STT' : Object.values(R.tracks).some((t) => t.tws && t.e.alive) ? 'TWS' : 'RWS';

  // F-16V AESA 스팟 재밍(aesaSpotJam): 주 STT 표적 1기(6~35km, 6km 미만 번스루)의 레이더를 먹통(NONE)으로 만들고 유도 중인 비능동 레이더 미사일 차단!
  for (const e of [...W.bombers, ...W.escorts]) {
    if (!e || !e.alive) continue;
    const jammed = isAesaSpotJammed(W, e);
    e.aesaJammed = jammed;
    if (jammed) {
      e.aesaJamCred = true; // 아군 윙맨이 격추하더라도 플레이어의 전자전 어시스트 전과로 인정
      if (e.rad && e.rad.state !== 'NONE') {
        e.rad.state = 'NONE'; e.rad.t = 0; e.rad.lost = 99;
      }
      for (const m of (W.missiles || [])) {
        if (m.alive && !m.lost && m.owner === e && (m.w.seek === 'ARH' || m.w.seek === 'SARH') && !m.pit) {
          m.fresh = false;
          if (m.w.seek === 'SARH') m.lost = true;
        }
      }
    }
  }
}

function sttLockedTarget(P) {
  if (P.ac.noRadar) return null; // 레이더가 없는 기체는 STT 자체가 불가능 -> SEAM 슬레이빙도 불가
  const R = P.radar, ids = R.sttSet && R.sttSet.length ? R.sttSet : (R.mode === 'STT' && R.tgt != null ? [R.tgt] : []);   // 다중 STT면 선택 표적(없으면 첫 STT 표적)으로 슬레이빙
  const id = ids.includes(R.tgt) ? R.tgt : ids[0], tr = id != null ? R.tracks[id] : null;
  return tr && tr.e.alive ? tr.e : null;
}

function stepLink(W, dt) {
  if (!W.link) W.link = {};
  const P = W.player;
  const pAc = P && P.ac;
  const pDl = (typeof getAircraftDatalink === 'function') ? getAircraftDatalink(pAc) : { id: 'LINK16', name: 'Link-16', short: 'L16', color: '#54f0a0' };
  const pCanDl = (typeof playerCanUseDatalink === 'function') ? playerCanUseDatalink(pAc) : true;
  const stats = {
    playerDl: pDl.id,
    playerDlName: pDl.name,
    playerDlShort: pDl.short,
    playerDlColor: pDl.color,
    playerCanDl: pCanDl,
    linked: 0,
    total: 0,
    mismatch: 0,
    noWingDl: 0,
    rxOnlyWing: 0,
  };
  for (const w of W.wingmen || []) {
    if (!w.alive) continue;
    const wAc = w.ac || (w.isUav45 ? pAc : (typeof AIRCRAFT !== 'undefined' ? AIRCRAFT.f15 : null));
    const compat = (typeof getDatalinkCompatStatus === 'function')
      ? getDatalinkCompatStatus(pAc, wAc)
      : { ok: true, reason: 'ok', playerDl: pDl.id, wingDl: 'LINK16', label: 'DL 연동' };
    w.dlCompat = compat;
    stats.total++;
    if (compat.ok && !w.radomeDead) stats.linked++;
    else if (compat.code === 'MISMATCH') stats.mismatch++;
    else if (compat.code === 'NO_WING_DL') stats.noWingDl++;
    else if (compat.code === 'WING_NO_RADAR') stats.rxOnlyWing++;
  }
  W.dlStats = stats;

  if (!pCanDl) {
    W.link = {};
    return;
  }

  W.linkT = (W.linkT || 0) - dt;
  if (W.linkT <= 0) {
    W.linkT += LINK.period;
    const doc = (typeof getNationDoctrine === 'function' && pAc) ? getNationDoctrine(pAc.key) : null;
    const docDlMul = (doc && doc.dlRangeMul) ? doc.dlRangeMul : 1.0;
    const myTeam = W.mpTeam || 'BLUE';
    const awacsTeam = W.mpAwacs && W.mpAwacs[myTeam];
    const awacsBoosted = !!(awacsTeam && awacsTeam.deployed && awacsTeam.alive);
    const awacsMul = awacsBoosted ? 1.35 : 1.0;
    const envMod = (typeof getEnvCombatModifiers === 'function') ? getEnvCombatModifiers(W, P) : null;
    const wxRadarMul = (envMod && envMod.radarMul) ? envMod.radarMul : 1.0;
    const dlRangeMul = docDlMul * awacsMul * wxRadarMul;
    const allTargets = [...(W.bombers || []), ...(W.escorts || [])];

    // 1) 싱글 윙맨 + 멀티플레이 아군 편대기(W.allies) 전체에서 규격 호환 데이터링크만 엄격 공유 (LINK16 / TKS2 / JIDS / OMNI)
    const friendlySensors = [...(W.wingmen || []), ...(W.allies || [])];
    for (const w of friendlySensors) {
      if (!w.alive || w.gs || w.radomeDead) continue;
      if (w.dlCompat && !w.dlCompat.ok) continue;
      const wAcKey = (w.ac && w.ac.key) || w.model || w.code || 'f15';
      if (typeof areDatalinksCompatible === 'function' && !areDatalinksCompatible(pAc, wAcKey)) continue;
      const wFwd = w.f || [0, 0, 1];
      for (const e of allTargets) {
        if (!e.alive || isStealthBlocked(w, e)) continue;
        const rel = V.sub(e.pos, w.pos);
        const maxR = (RCS_RANGE[e.kind] || 42000) * dlRangeMul;
        if (V.len(rel) < maxR && V.angle(rel, wFwd) < (LINK.radarDeg + (awacsBoosted ? 15 : 0)) * D2R && hasLOS(w.pos, e.pos)) {
          W.link[e.id] = { e, pos: e.pos.slice(), vel: e.vel.slice(), t: W.t, by: w.code || w.callsign || 'ALLY', precise: awacsBoosted || docDlMul >= 1.15 };
        }
      }
    }
    // 2) 멀티플레이 아군 점령 레이더 사이트 및 전장 투입 AWACS(E-737/A-100/KJ-2000 규격 호환 시에만!) 정밀 DL 공유
    const cq = W.mpMatch && W.mpMatch.conquest;
    if (cq && cq.radarSite && cq.radarSite.owner === myTeam && cq.radarSite.pos) {
      for (const e of allTargets) {
        if (!e.alive) continue;
        if (V.dist(cq.radarSite.pos, e.pos) < 38000 * dlRangeMul && hasLOS([cq.radarSite.pos[0], cq.radarSite.pos[1] + 60, cq.radarSite.pos[2]], e.pos)) {
          W.link[e.id] = { e, pos: e.pos.slice(), vel: e.vel.slice(), t: W.t, by: 'RADAR-SITE', precise: true };
        }
      }
    }
    const awacsKey = (awacsTeam && awacsTeam.awacsType) || 'e737';
    const awacsCompat = (typeof areDatalinksCompatible !== 'function') || areDatalinksCompatible(pAc, awacsKey);
    if (awacsBoosted && awacsCompat && awacsTeam.pos) {
      for (const e of allTargets) {
        if (!e.alive) continue;
        if (V.dist(awacsTeam.pos, e.pos) < 68000 * wxRadarMul) {
          W.link[e.id] = { e, pos: e.pos.slice(), vel: e.vel.slice(), t: W.t, by: awacsKey.toUpperCase() + '-DL', precise: true };
        }
      }
    }
  }
  for (const id in W.link) { const l = W.link[id]; if (!l.e.alive || W.t - l.t > LINK.showT) delete W.link[id]; }
}

// 육안 시인 거리 계산 (기종 크기 · 야간/AB 화염 · 기상 · FLIR/NAVFLIR 탑재 여부 반영)
function getVisualSpotRange(W, e) {
  let baseR = (e && (e.kind === 'bomber' || e.isAwacs || e.isTanker)) ? 6400 : ((e && (e.isUav || e.isM6Uav)) ? 2400 : 3800);
  const env = W && W.env;
  const clockMin = env && typeof env.clockMin === 'number' ? env.clockMin : 14 * 60 + 30;
  const isNight = clockMin < 5 * 60 + 30 || clockMin >= 20 * 60;
  const wx = (env && env.weather) || 'CLEAR';
  const P = W && W.player;
  const hasFlir = !!(P && typeof hasFlirSystem === 'function' && hasFlirSystem(P.ac));
  const isHarrierNa = !!(P && P.ac && P.ac.key === 'harrier_na');
  if (isNight) {
    // FLIR 기체(특히 Harrier NA Night Attack)는 야간 시야 페널티 대신 열영상 시인 거리 대폭 확대!
    baseR *= hasFlir ? (isHarrierNa ? 1.38 : 1.22) : 0.52;
    const spd = e && e.vel ? V.len(e.vel) : 0;
    if ((e && e.ab) || spd > 305) baseR += hasFlir ? 2100 : 1450;
  }
  if (wx === 'STORM' || wx === 'RAIN') baseR *= hasFlir ? 0.82 : 0.48;
  else if (wx === 'CLOUDY' || wx === 'OVERCAST') baseR *= hasFlir ? 0.94 : 0.78;
  return baseR;
}

// 고고도(7,200m 이상 또는 STANDOFF 궤도) AWACS는 일반 적기가 타겟팅·격추 불가(타겟에서 소거), 요격기만 예외적으로 격추 가능!
function isHighAltInterceptorUnit(u) {
  if (!u) return false;
  const k = String((u.ac && u.ac.key) || u.acKey || u.model || u.code || '').toLowerCase();
  if (typeof isInterceptorAc === 'function' && isInterceptorAc(k)) return true;
  return ['mig31', 'mig31k', 'pakdp', 'f14d', 'f15jsi', 'ja37', 'j35j', '31'].includes(k);
}

function isHighAltAwacsProtected(W, target, attacker) {
  if (!W || !W.isMultiplayer || !target) return false;
  const isPlayerAw = !!(target === W.player && (W.mpIsAwacs || target.isAwacsPlayer));
  const isEntAw = !!(target.isAwacs || target.isAwacsPlayer || target.awacsType);
  if (!isPlayerAw && !isEntAw) return false;
  const alt = (target.pos && target.pos[1]) || 0;
  let inStandoff = false;
  if (W.mpAwacs) {
    const tSide = isPlayerAw ? (W.mpTeam || 'BLUE') : (target.team || (W.mpTeam === 'BLUE' ? 'RED' : 'BLUE'));
    const awSt = W.mpAwacs[tSide];
    if (awSt && (!awSt.deployed || awSt.phase === 'STANDOFF')) inStandoff = true;
  }
  if (!inStandoff && alt < 7200) return false;
  // 요격기(MiG-31/PAK DP/F-14D/F-15JSI/JA-37/J-35J 등)는 예외적으로 고고도 AWACS 격추 가능!
  if (isHighAltInterceptorUnit(attacker)) return false;
  return true;
}

// 내 레이더/IRST, 아군 DL, 또는 육안 시인 거리 내에 있는 적기만 화면/HUD에 표시 (미탐지 기체 완전 제거)
function isAirTargetSpotted(W, P, e) {
  if (!e || !e.alive) return false;
  if (!W || !P || !P.alive) return true;
  if (W.isTraining || W.cutscene) return true;
  if (e.side === 0 || e.isFriendly || e.isTanker) return true;
  if (isHighAltAwacsProtected(W, e, P)) return false;
  if (W.mpDfmState && W.mpDfmState.active && W.mpDfmState.tgt === e) return true;
  if (P.irTgt === e) return true;
  // 0) 1~2세대 클래식 제트기(무레이더): 거리와 무관하게 시선(LOS)만 확보되면 표적 식별·마커 표시!
  if (P.ac && P.ac.isClassicJet && isTargetVisibleFromPos(P.pos, e.pos, 4)) return true;
  // 1) 자체 레이더 / IRST 트랙
  const tr = P.radar && P.radar.tracks && P.radar.tracks[e.id];
  if (tr && tr.age < 4.0) return true;
  // 2) 아군 데이터링크(DL)
  if (linkFresh(W, e)) return true;
  // 3) 육안 시인 거리 이내 (기상/야간/지형 차폐 반영)
  const d = V.dist(P.pos, e.pos);
  const visR = getVisualSpotRange(W, e);
  if (d <= visR && isTargetVisibleFromPos(P.pos, e.pos, 4)) return true;
  return false;
}

function linkFresh(W, e) {
  if (!W || !W.player || (typeof playerCanUseDatalink === 'function' && !playerCanUseDatalink(W.player.ac))) return false;
  const l = W.link && W.link[e.id];
  return !!l && e.alive && W.t - l.t <= LINK.holdT;
}

function linkOnly(W) {
  const P = W && W.player;
  if (!P || (typeof playerCanUseDatalink === 'function' && !playerCanUseDatalink(P.ac))) return [];
  const R = P.radar, out = [];
  for (const id in (W.link || {})) { const l = W.link[id], tr = R.tracks[id]; if (l.e.alive && !(tr && tr.age < 2.5)) out.push(l); }
  return out.sort((a, b) => V.dist(a.pos, P.pos) - V.dist(b.pos, P.pos));
}

function loalTarget(P, W) {
  const w1 = WPN[resolveIrWpnKey(P)] || WPN.aim9;
  if (P.ac.noRadar || (w1 && w1.noIir)) return null;
  let e = sttLockedTarget(P), link = false;
  if (!e && W && P.radar.tgt != null) { const l = W.link && W.link[P.radar.tgt]; if (l && linkFresh(W, l.e)) { e = l.e; link = true; } }   // STT가 없으면 선택한 링크 표적(윙맨이 찾은 적)으로
  if (!e) return null;
  const d = V.dist(e.pos, P.pos);
  const maxRange = (w1 && w1.loalRange) || LOAL.range;
  const seekerRange = (w1 && w1.loalSeekerRange) || LOAL.seekerRange;
  return { e, d, link, maxRange, seekerRange, ok: d <= maxRange && (link || hasLOS(P.pos, e.pos)) };
}

function updateSeeker(W, P) {
  P.loalTgt = null; P.irTgt = null; W.irLock = false; P.agmPt = null; P.agmDist = null; P.seekSlaved = false;
  P.irPreFlared = false; P.irSlaveTgt = null; P.irSlaveLockR = 0; P.irSlaveOutOfGimbal = false;
  if (!P.alive) return;
  const irKey = activeIrWpnKey(P);
  if (irKey) {
    // 1번 단거리 IR(AIM-9X/R-73/R-74/MICA IR) 및 2번 장거리 열추적(R-27ET) 통합 시커 제어
    // SEAM / IRST 슬레이빙: 레이더 STT 표적 (R-27ET는 레이더 TWS / IRST 선택 표적 포함)이 있으면 그쪽으로 시커를 자동 지향한다.
    const wSpec = WPN[irKey] || WPN.aim9;
    const isCagedOnly = !!(wSpec && wSpec.cagedOnly); // AIM-9B / R-3S: 영구 케이지드(SEAM·언케이지·HMD 전부 불가, 기수 정면 고정)
    const hasHmd = !isCagedOnly && (typeof hasHmdAc === 'function' ? hasHmdAc(P.ac) : true);
    const maxGimbalDeg = isCagedOnly ? IR_CONE_DEG : ((wSpec && (wSpec.hmdConeDeg || wSpec.gimbal)) || 80);
    // SEAM (Sidewinder Expanded Acquisition Mode): HMD 미탑재 기체라도 레이더 STT가 있으면 시커 슬레이빙은 여전히 유효! (단, 영구 케이지드 AIM-9B/R-3S 제외)
    let slaved = isCagedOnly ? null : sttLockedTarget(P);
    if (!isCagedOnly && !slaved && wSpec.irFrontRange && P.radar && P.radar.sensor !== 'OFF' && P.radar.tgt != null) {
      const tr = P.radar.tracks[P.radar.tgt];
      if (tr && tr.e && tr.e.alive && tr.age < 3.5) slaved = tr.e;
    }
    if (slaved) {
      P.seekSlaved = true;
      P.irSlaveTgt = slaved;
      const relS = V.sub(slaved.pos, P.pos);
      const offGimbal = wSpec.noLoal && (V.angle(relS, P.f) > maxGimbalDeg * D2R);
      P.irSlaveOutOfGimbal = offGimbal;
      P.irSlaveLockR = irRange(P, slaved, irKey);
      if (!offGimbal) {
        if (isPreFlared(W, P, slaved, null, wSpec)) P.irPreFlared = true;
        if (irLockOK(P, slaved, null, wSpec.noLoal ? maxGimbalDeg : 180, W, irKey)) {
          P.irTgt = slaved;
          W.irLock = true;
        }
      }
    }
    // 슬레이브 락이 없거나 보어사이트 직접 조준 모드일 때: HMD 보유 시 자유시점(P.seekDir), HMD 미보유/케이지드 시 기수 정면(P.f) 고정!
    if (!P.irTgt && (!slaved || wSpec.noLoal)) {
      const dir = hasHmd ? (P.seekDir || P.f) : P.f; let best = null, ba = 9;
      for (const e of [...W.bombers, ...W.escorts]) {
        if (!e.alive) continue;
        const rel = V.sub(e.pos, P.pos), ang = V.angle(rel, dir);
        if (ang < IR_CONE_DEG * D2R && V.angle(rel, P.f) < maxGimbalDeg * D2R && isPreFlared(W, P, e, dir, wSpec)) {
          P.irPreFlared = true;
        }
        if (ang < ba && V.angle(rel, P.f) < maxGimbalDeg * D2R && irLockOK(P, e, dir, null, W, irKey)) { best = e; ba = ang; }
      }
      if (best) { P.irTgt = best; W.irLock = true; }
    }
    // 발사 전 락온 유지 시간(dwell): IIR 미사일 전용 (R-27ET/R-73 등 noIir는 누적 생략)
    // 공방전 전용 Hard-DFM 근접 추격 중에는 AIM-9X/IRIS-T 등 IIR 학습시간을 1.85배 가속 (카운터 직후 역락온 보너스 포함)
    const dfmIirMul = (W && W.isMultiplayer && W.mpDfmState && W.mpDfmState.active && P.irTgt && P.irTgt === W.mpDfmState.tgt) ? 1.85 : ((W && W.mpDfmThreat && W.mpDfmThreat.counterSuccessT > 0) ? 1.65 : 1.0);
    P.irLockT = (!wSpec.noIir && P.irTgt && P.irTgt === P.irLockPrev) ? P.irLockT + DT * dfmIirMul : 0;
    P.irLockPrev = P.irTgt;
    if (!P.irTgt && !wSpec.noLoal) P.loalTgt = loalTarget(P, W);
  } else {
    P.irLockT = 0; P.irLockPrev = null; // 시커를 다른 데로 돌리면(무장 변경) 추적이 끊긴 것으로 간주
    // AN/AAQ-14 LANTIRN 타게팅 포드 업데이트 (A-10C 등 hasTgp 기체)
    if (P.ac && P.ac.hasTgp) {
      const maxR = (typeof LANTIRN !== 'undefined' ? LANTIRN.range : 28000);
      const gimb = ((typeof LANTIRN !== 'undefined' ? LANTIRN.gimbalDeg : 135) * D2R);
      if (P.tgpTgt) {
        if (!P.tgpTgt.alive) {
          const prevPos = P.tgpPt || P.tgpTgt.pos;
          const next = (W.ground || []).filter((g) => g.alive && !g.friendly && V.dist(g.pos, prevPos) < 4000).sort((a, b) => V.dist(a.pos, prevPos) - V.dist(b.pos, prevPos))[0] || null;
          if (next) {
            P.tgpTgt = next; P.tgpPt = next.pos.slice(); P.tgpMode = 'POINT';
          } else {
            P.tgpTgt = null; P.tgpMode = P.tgpPt ? 'AREA' : 'BORE';
          }
        } else {
          P.tgpPt = P.tgpTgt.pos.slice();
          P.tgpMode = 'POINT';
        }
      }
      if (P.seekDir) {
        const ptLook = agmPoint(P.pos, V.norm(P.seekDir), maxR);
        if (ptLook) {
          let snap = null, bestD = 320;
          for (const g of (W.ground || [])) {
            if (!g.alive || g.friendly) continue;
            const d = Math.hypot(g.pos[0] - ptLook[0], g.pos[2] - ptLook[2]);
            if (d < bestD) { snap = g; bestD = d; }
          }
          if (snap) { P.tgpTgt = snap; P.tgpPt = snap.pos.slice(); P.tgpMode = 'POINT'; }
          else { P.tgpTgt = null; P.tgpPt = ptLook; P.tgpMode = 'AREA'; }
        }
      } else if (!P.tgpPt) {
        const autoG = (W.ground || []).filter((g) => g.alive && !g.friendly && V.dist(g.pos, P.pos) <= maxR && V.angle(V.sub(g.pos, P.pos), P.f) <= 35 * D2R)
          .sort((a, b) => V.angle(V.sub(a.pos, P.pos), P.f) - V.angle(V.sub(b.pos, P.pos), P.f))[0];
        if (autoG) { P.tgpTgt = autoG; P.tgpPt = autoG.pos.slice(); P.tgpMode = 'POINT'; }
      }
      if (P.tgpPt && (V.dist(P.tgpPt, P.pos) > maxR * 1.15 || V.angle(V.sub(P.tgpPt, P.pos), P.f) > gimb)) {
        P.tgpTgt = null; P.tgpPt = null; P.tgpMode = 'BORE';
      }
    }
    if (P.wsel === 6 && isAsrocActiveOnSlot6(P)) {
      if (P.kh29Pt) {
        P.asrocPt = [P.kh29Pt[0], 0, P.kh29Pt[2]];
      } else {
        const pt = agmPoint(P.pos, V.norm(P.seekDir || P.f), ASROC_SPEC.range);
        const fallbackSubPt = W.sub ? (W.sub.detected ? [W.sub.pos[0], 0, W.sub.pos[2]] : (W.sub.searchCenter || [W.sub.pos[0], 0, W.sub.pos[2]])) : null;
        P.asrocPt = pt ? [pt[0], 0, pt[2]] : fallbackSubPt;
      }
      P.asrocDist = P.asrocPt ? V.dist(P.asrocPt, P.pos) : null;
    } else {
      P.asrocPt = null; P.asrocDist = null;
    }
    if (P.wsel === 6 && isAgmActiveOnSlot6(P)) { // AGM-65: LANTIRN 타게팅 포드 락온 표적이 있으면 포드로 자동 슬레이빙, 없으면 프리캠/기수 시선 지형 교차점 사용
      if (P.ac && P.ac.hasTgp && P.tgpPt && !P.seekDir) {
        P.agmPt = P.tgpPt.slice();
        P.agmDist = V.dist(P.agmPt, P.pos);
      } else {
        const pt = agmPoint(P.pos, V.norm(P.seekDir || P.f));
        if (pt) { P.agmPt = pt; P.agmDist = V.dist(pt, P.pos); }
        else { P.agmPt = null; P.agmDist = null; }
      }
    } else {
      P.agmPt = null; P.agmDist = null;
    }
    const armSlotActive = (P.wsel === 6 && isKh31pActiveOnSlot6(P)) || (P.wsel === 0 && P.hasKh31p && !getSlotWeaponEntries(P, 0).length);
    if (armSlotActive) {
      P.armTgt = findArmEmitter(W, P);
    } else {
      P.armTgt = null;
    }
    if (P.wsel === 5 && isSlotWeaponActive(P, 5, 'SDB')) {
      P.sdbSol = getSdbSolution(W, P);
    } else {
      P.sdbSol = null;
    }
    if (P.wsel === 6 && isAdmmActiveOnSlot6(P)) {
      P.admmLocks = calcAdmmSmartLocks(W, P);
    } else {
      P.admmLocks = [];
    }
  }
}

function stepRwr(W, P, dt) {
  W.rwrT -= dt; if (W.rwrT > 0) return; W.rwrT += 0.4;
  const out = [];
  // 롤/피치에 영향받지 않도록 기수 방향(수평 투영)을 기준으로 방위 계산
  const hf = V.norm([P.f[0], 0, P.f[2]]), hr = [hf[2], 0, -hf[0]];
  const rwrSpec = (typeof getAircraftRwrSpec === 'function') ? getAircraftRwrSpec(P.ac) : { type: 'DIGITAL' };
  const isWestAnalog = rwrSpec && rwrSpec.type === 'WEST_ANALOG';
  const coarseRad = isWestAnalog ? ((rwrSpec.coarseAzDeg || 15) * D2R) : 0;
  const effRwrDeg = (typeof isL150Upgraded === 'function' && isL150Upgraded(P.ac)) ? (P.ac.rwrDeg * 0.65) : P.ac.rwrDeg;
  const brgOf = (pos) => {
    const rel = V.sub(pos, P.pos);
    let ang = Math.atan2(V.dot(rel, hr), V.dot(rel, hf)) + rsym(effRwrDeg * D2R) * DIFF.rwrErr;
    if (coarseRad > 0) ang = Math.round(ang / coarseRad) * coarseRad;
    return ang;
  };
  const pwrOf = (d, mode, maxR) => {
    const base = clamp(1 - d / (maxR || 55000), 0.06, 1);
    if (mode === 'MSL') return clamp(0.45 + clamp(1 - d / 28000, 0, 1) * 0.55, 0.45, 1);
    if (mode === 'STT') return clamp(base * 0.82 + 0.24, 0.28, 1);
    return clamp(base * 0.78, 0.06, 0.82);
  };
  for (const e of W.escorts) if (e.alive && e.rad.state !== 'NONE') {
    const d = V.dist(e.pos, P.pos);
    const dy = e.pos[1] - P.pos[1];
    const isAw = !!(e.isAwacs || e.code === 'AWACS' || /AWACS/i.test(e.callsign || ''));
    const cat = isAw ? 'C' : 'П';
    const rCode = isWestAnalog ? 'A' : (d > RWR_ID_RANGE ? '?' : e.code);
    out.push({ brg: brgOf(e.pos), code: rCode, mode: e.rad.state, d, dy, cat, pwr: pwrOf(d, e.rad.state, 56000) });
  }
  for (const m of W.missiles) if (m.alive && m.tgt === P && m.radiating) {
    const d = V.dist(m.pos, P.pos);
    out.push({ brg: brgOf(m.pos), missile: true, d, dy: m.pos[1] - P.pos[1], cat: 'П', pwr: pwrOf(d, 'MSL', 28000) });
  }
  // MAWS(현대기 전용, 구형 서방/동구 아날로그 RWR 미지원): IR 미사일 접근 시 RWR에 `IR` 마커 표시
  if (P.ac.maws && !isWestAnalog) for (const m of W.missiles) if (m.alive && m.tgt === P && !m.radiating && V.dist(m.pos, P.pos) < P.ac.maws.range) {
    const d = V.dist(m.pos, P.pos);
    out.push({ brg: brgOf(m.pos), missile: true, irMissile: m.w && m.w.seek === 'IR', d, dy: m.pos[1] - P.pos[1], cat: 'П', pwr: pwrOf(d, 'MSL', 14000), maws: true });
  }
  // 지상 SAM / 함정 레이더: 탐색(RWS 심볼) / 록온(STT, 점멸) / 발사된 미사일(M). 심볼 코드 'S' + SPO-15 키릴 분류(З/X/H/F)
  for (const g of W.ground) if (g.alive && !g.friendly && (g.kind === 'sam' || g.kind === 'ship') && ((g.state && g.state !== 'IDLE') || (g.essmState && g.essmState !== 'IDLE'))) {
    const d = V.dist(g.pos, P.pos);
    const dy = g.pos[1] - P.pos[1];
    const essmLock = (g.essmState === 'LOCK' && g.essmTgt === P);
    const isStt = ((g.state === 'LOCK' && (g.kind !== 'ship' || g.samTgt === P)) || essmLock);
    const mode = isStt ? 'STT' : 'RWS';
    let cat = 'X';
    if (g.isEw || g.kind === 'radar') cat = 'F';
    else if (g.kind === 'ship') cat = essmLock ? 'X' : 'З';
    else if (g.shortRange || (g.range && g.range < 14000)) cat = 'H';
    else if (g.range && g.range >= 32000) cat = 'З';
    out.push({ brg: brgOf(g.pos), code: 'S', mode, d, dy, cat, pwr: pwrOf(d, mode, 52000) });
  }
  for (const s of W.sams) if (s.alive && s.radiating) {
    const d = V.dist(s.pos, P.pos);
    const cat = (s.site && s.site.kind === 'ship' && !s.isEssm) ? 'З' : 'X';
    out.push({ brg: brgOf(s.pos), missile: true, d, dy: s.pos[1] - P.pos[1], cat, pwr: pwrOf(d, 'MSL', 28000) });
  }
  for (const m of W.altMissiles) if (m.alive && !m.lost) {
    const d = V.dist(m.pos, P.pos);
    out.push({ brg: brgOf(m.pos), missile: true, d, dy: m.pos[1] - P.pos[1], cat: 'З', pwr: pwrOf(d, 'MSL', 30000) });
  }
  W.rwr = out;
}

function stepWorld(W, inp) {
  const dt = DT, P = W.player;
  if (W.cutscene) { stepCutscene(W, dt); return; }   // 컷신 중에는 월드(플레이어 포함) 전체 정지
  for (const f of W.fx) {
    f.t += dt;
    if (f.type === 'ejectChute' && f.pos) {
      if (f.t < 0.65 && f.vel) {
        f.vel[1] -= G0 * 0.8 * dt;
        f.pos = V.madd(f.pos, f.vel, dt);
      } else {
        // 개산(Parachute deploy) 후 느린 낙하산 강하 + 미세한 좌우 흔들림
        const sway = Math.sin(f.t * 2.1) * 2.2;
        f.pos[0] += sway * dt;
        f.pos[1] = Math.max(terrainH(f.pos[0], f.pos[2]) + 1.5, f.pos[1] - 9.0 * dt);
      }
    } else if (f.type === 'fireFlame' && f.pos && f.vel) {
      f.pos = V.madd(f.pos, f.vel, dt);
    }
  }
  W.fx = W.fx.filter((f) => f.t < (f.dur || 2));
  if (W.muzzleFlashes && W.muzzleFlashes.length) {
    for (const mf of W.muzzleFlashes) mf.t += dt;
    W.muzzleFlashes = W.muzzleFlashes.filter((mf) => mf.t < (mf.dur || 0.055));
  }
  for (const m of W.msgs) m.t -= dt; W.msgs = W.msgs.filter((m) => m.t > 0);
  W.flash = Math.max(0, W.flash - dt);
  stepCamShake(W, dt);
  if (typeof stepRadio === 'function') stepRadio(W, dt);
  if (W.over && W.over !== 'CLEAR') {
    updatePlayerEwRadarEffects(W);
  // 천음속 수증기 응결 원뿔(Prandtl-Glauert Vapor Cone) & 음속 돌파 소닉 붐(Sonic Boom) 처리
  const updateTransonicVapor = (ac, isPl) => {
    if (!ac || !ac.alive || !ac.pos || !ac.vel) { if (ac) ac.vaporCone = 0; return; }
    const sp = V.len(ac.vel);
    const mach = sp / Math.max(250, soundSpd(ac.pos[1]));
    const altHumidity = clamp(1.15 - (ac.pos[1] / 12500), 0.25, 1.0);
    const weatherBoost = (W.env && (W.env.weather === 'CLOUDY' || W.env.weather === 'STORM' || W.env.inCloud > 0.1)) ? 1.25 : 1.0;
    // 마하 0.95 ~ 1.05 천음속 구간에서 삼각형 피크로 수증기 응결 원뿔 형성
    const distFromM1 = Math.abs(mach - 1.0);
    const targetCone = distFromM1 < 0.065 ? clamp((1 - distFromM1 / 0.065) * altHumidity * weatherBoost, 0, 1) : 0;
    ac.vaporCone = (ac.vaporCone || 0) + (targetCone - (ac.vaporCone || 0)) * Math.min(1, dt * 8.5);
    if (isPl) {
      ac._sonicCd = Math.max(0, (ac._sonicCd || 0) - dt);
      if (ac._prevMach != null && ac._prevMach < 1.0 && mach >= 1.0 && ac._sonicCd <= 0) {
        ac._sonicCd = 4.5;
        W.fx.push({ type: 'sonicRing', pos: ac.pos.slice(), dir: (ac.f || [0, 0, 1]).slice(), t: 0, dur: 0.55 });
        W.camShake = Math.max(W.camShake || 0, 0.55);
        W.camShakeT = Math.max(W.camShakeT || 0, 0.22);
        W.camShakeDur = Math.max(W.camShakeDur || 0.22, 0.22);
        if (typeof window !== 'undefined' && window.SFX) {
          const isCk = (typeof view !== 'undefined' && view && view.mode === 'cockpit');
          window.SFX.playSonicBoom(isCk);
        }
      }
      ac._prevMach = mach;
    }
  };
  updateTransonicVapor(W.player, true);
  for (const e of (W.escorts || [])) updateTransonicVapor(e, false);
  for (const w of (W.wingmen || [])) updateTransonicVapor(w, false);

  W.playerHojThreat = false;
  for (const m of W.missiles) if (m.alive) stepMissile(W, m, dt); W.missiles = W.missiles.filter((m) => m.alive);
    stepMw1Dispenser(W, dt);
  for (const b of W.bombs) if (b.alive) stepBomb(W, b, dt); W.bombs = W.bombs.filter((b) => b.alive);
    for (const a of (W.sdbs || [])) if (a.alive) stepSdbBomb(W, a, dt); if (W.sdbs) W.sdbs = W.sdbs.filter((a) => a.alive);
    stepTacticalNukeWave(W, dt);
    for (const a of W.agms) if (a.alive) stepAgmMissile(W, a, dt); W.agms = W.agms.filter((a) => a.alive);
    for (const a of W.kh59s) if (a.alive) stepKh59Missile(W, a, dt); W.kh59s = W.kh59s.filter((a) => a.alive);
    for (const a of (W.kh69s || [])) if (a.alive) stepKh69Missile(W, a, dt); if (W.kh69s) W.kh69s = W.kh69s.filter((a) => a.alive);
    for (const a of W.kh29s) if (a.alive) stepKh29Missile(W, a, dt); W.kh29s = W.kh29s.filter((a) => a.alive);
    for (const a of W.kh47s) if (a.alive) stepKh47Missile(W, a, dt); W.kh47s = W.kh47s.filter((a) => a.alive);
    for (const a of (W.ashms || [])) if (a.alive) stepAshmMissile(W, a, dt); if (W.ashms) W.ashms = W.ashms.filter((a) => a.alive);
    for (const a of (W.kh31ps || [])) if (a.alive) stepKh31pMissile(W, a, dt); if (W.kh31ps) W.kh31ps = W.kh31ps.filter((a) => a.alive);
    for (const a of (W.admms || [])) if (a.alive) stepAdmmMissile(W, a, dt); if (W.admms) W.admms = W.admms.filter((a) => a.alive);
    for (const m of (W.mpbms || [])) if (m.alive) stepMpbmMissile(W, m, dt); if (W.mpbms) W.mpbms = W.mpbms.filter((m) => m.alive);
    if (typeof stepMpbmBlasts === 'function') stepMpbmBlasts(W, dt);
    for (const t of (W.torpedoes || [])) if (t.alive) stepTorpedo(W, t, dt); if (W.torpedoes) W.torpedoes = W.torpedoes.filter((t) => t.alive);
    for (const r of (W.asrocs || [])) if (r.alive) stepAsrocRocket(W, r, dt); if (W.asrocs) W.asrocs = W.asrocs.filter((r) => r.alive);
    for (const m of W.altMissiles) if (m.alive) stepAltMissile(W, m, dt); W.altMissiles = W.altMissiles.filter((m) => m.alive);
    if (!W._apexLearned && typeof commitAiSortieLearning === 'function') commitAiSortieLearning(W);
    if (!W._replaySaved && typeof finalizeAndSaveSortieReplay === 'function') finalizeAndSaveSortieReplay(W);
    W.t += dt; return;
  }
  W.t += dt;
  if (typeof stepEnvironment === 'function') stepEnvironment(W, dt);
  if (W.mission === 8 && W.carrier && W.carrier.alive) stepMission7Carrier(W, dt);
  if (W.mission === 8) stepMission7Patrols(W, dt);
  W._arclightGlitchHit = false;
  if (P.alive) {
    stepPlayer(W, P, inp, dt);
    if (typeof stepCcrpAutoRelease === 'function') stepCcrpAutoRelease(W, P, dt);
    stepCmBurst(W, P, dt);
    stepPlayerGun(W, P, inp, dt);
    if (typeof stepHoldBombDrop === 'function') stepHoldBombDrop(W, P, inp, dt);
    if (P.ac && P.ac.hasMultiTurrets && typeof stepBm335MultiTurrets === 'function') stepBm335MultiTurrets(W, P, dt);
    else if (typeof stepRearTurret === 'function') stepRearTurret(W, P, inp, dt);
    stepStealthBay(W, P, dt);
    stepDircm(W, P, dt);
    stepTowedDecoy(W, P, dt);
    stepTwsSalvoQueue(W, P, dt);
    stepRailgun(W, P, dt, inp);
    if (typeof stepAdfxTls === 'function') stepAdfxTls(W, P, dt);
    if (typeof stepAircraftFires === 'function') stepAircraftFires(W, P, dt, true);
  }
  if (typeof stepCordiumTrails === 'function') stepCordiumTrails(W, dt);
  if (typeof stepApexTelemetry === 'function') stepApexTelemetry(W, dt);
  if (typeof stepApexSquadronCoordinator === 'function') stepApexSquadronCoordinator(W, dt);
  if (typeof stepOmegaAiCommander === 'function') stepOmegaAiCommander(W, dt);
  if (typeof stepSquadronDragBag === 'function') stepSquadronDragBag(W, dt);
  for (const b of W.bombers) if (b.alive) aiBomber(W, b, dt);
  for (const e of W.escorts) if (e.alive) {
    if (e.isRemotePlayer) {
      if (e.rg && (e.rg.state === 'HOLD_CHARGE' || e.rg.state === 'CHARGE' || (e.rg.state === 'BURST' && e.rg.finisherWait))) {
        const rSpec = (typeof getRailgunSpec === 'function') ? getRailgunSpec(e) : null;
        if (rSpec && typeof applyArclightLineJamming === 'function') {
          applyArclightLineJamming(W, e, rSpec, e.rg, dt);
        }
      }
      continue;
    }
    if (e.isBfmDrone) {
      // 비무장 BFM 훈련 표적기: stepTrainingWorld의 협조 드론 컨트롤러가 단독 제어
      continue;
    }
    if (e.isSluav && e.sluavClimbing && e.pos[1] < (e.sluavClimbAlt || 200)) {
      stepSluavLaunchClimb(W, e, dt);
    } else {
      e.sluavClimbing = false;
      aiEscort(W, e, dt);
      if (e.isSluav) enforceSluavMinAltitude(e, dt);
    }
    stepStealthBay(W, e, dt); stepDircm(W, e, dt); stepRailgun(W, e, dt); if (typeof stepAdfxTls === 'function') stepAdfxTls(W, e, dt);
  }
  if (!W._arclightGlitchHit && (W.arclightGlitch || 0) > 0) {
    W.arclightGlitch = Math.max(0, W.arclightGlitch - dt * 4.0);
    if (W.arclightGlitch <= 0.005) {
      W.arclightGlitch = 0;
      W.arclightGlitchStage = 0;
    }
  }
  stepWingmenWithUav45Autonomy(W, dt);
  // AI 기체(폭격기/호위기/에이스) 및 UAV-45 말레볼제 지형 충돌 판정 + 기동 격추(Maneuver Kill) 보상 연동
  if (W.mission === 7 && W.aas && W.aas.alive) stepAas(W, dt);
  if (W.mission === 8 && W.sub && W.sub.alive) stepSubmarine(W, dt);
  if (W.mission === 9 && W.xanxus && W.xanxus.alive) stepXanxus(W, dt);
  if (W.mission === 10 && W.chandelier && W.chandelier.alive) stepChandelier(W, dt);
  if (W.mission === 12) stepStonehenge(W, dt);
  if (W.mission === 13 && typeof stepMission13 === 'function') stepMission13(W, dt);
  if (typeof stepAirDamageFx === 'function') stepAirDamageFx(W, dt);
  if (typeof stepAircraftFires === 'function') {
    for (const u of [...W.bombers, ...W.escorts, ...(W.wingmen || [])]) {
      if (u && u.alive && !u.isRemotePlayer && u.subsys && u.subsys.fires) {
        stepAircraftFires(W, u, dt, false);
      }
    }
  }
  if (typeof stepDebris === 'function') stepDebris(W, dt);
  if (typeof stepFallingMidAirCollisions === 'function') stepFallingMidAirCollisions(W, dt);
  for (const u of [...W.bombers, ...W.escorts]) {
    if (!u.alive || u.isAasPart || u.isSubPart || u.isBfmDrone || u.isRemotePlayer) continue;
    const gh = terrainH(u.pos[0], u.pos[2]);
    if (u.pos[1] <= gh + (u.radius || 6) * 0.5) {
      const fromDamage = !!(u.crippledSpin || u.fcsStall || u.flameout || (u.cred && u.cred.by === 'player'));
      if (!fromDamage && P.alive && V.dist(u.pos, P.pos) <= 5500) {
        awardManeuverKillMastery(W, u);
      }
      const crashCause = u.fcsStall ? 'FCS 파괴 실속 추락' : u.crippledSpin ? '편익 절단 스핀 추락' : u.flameout ? '엔진 완파 추락' : '지형 충돌 (기동 격추)';
      killAc(W, u, crashCause);
    }
  }
  for (const w of (W.wingmen || [])) {
    if (!w.alive || w.gs || w.isRemotePlayer) continue;
    if (w.rtbState === 'APPROACH' || w.rtbState === 'ROLLOUT' || w.rtbState === 'REARM') continue;
    const gh = terrainH(w.pos[0], w.pos[2]);
    if (w.pos[1] <= gh + (w.radius || 6) * 0.5) {
      const wCause = w.fcsStall ? 'FCS 파괴 실속 추락' : w.crippledSpin ? '편익 절단 스핀 추락' : w.flameout ? '엔진 완파 추락' : '저공 기동 중 지면 충돌';
      killAc(W, w, wCause);
    }
  }
  updatePlayerEwRadarEffects(W);
  // 천음속 수증기 응결 원뿔(Prandtl-Glauert Vapor Cone) & 음속 돌파 소닉 붐(Sonic Boom) 처리
  const updateTransonicVapor = (ac, isPl) => {
    if (!ac || !ac.alive || !ac.pos || !ac.vel) { if (ac) ac.vaporCone = 0; return; }
    const sp = V.len(ac.vel);
    const mach = sp / Math.max(250, soundSpd(ac.pos[1]));
    const altHumidity = clamp(1.15 - (ac.pos[1] / 12500), 0.25, 1.0);
    const weatherBoost = (W.env && (W.env.weather === 'CLOUDY' || W.env.weather === 'STORM' || W.env.inCloud > 0.1)) ? 1.25 : 1.0;
    // 마하 0.95 ~ 1.05 천음속 구간에서 삼각형 피크로 수증기 응결 원뿔 형성
    const distFromM1 = Math.abs(mach - 1.0);
    const targetCone = distFromM1 < 0.065 ? clamp((1 - distFromM1 / 0.065) * altHumidity * weatherBoost, 0, 1) : 0;
    ac.vaporCone = (ac.vaporCone || 0) + (targetCone - (ac.vaporCone || 0)) * Math.min(1, dt * 8.5);
    if (isPl) {
      ac._sonicCd = Math.max(0, (ac._sonicCd || 0) - dt);
      if (ac._prevMach != null && ac._prevMach < 1.0 && mach >= 1.0 && ac._sonicCd <= 0) {
        ac._sonicCd = 4.5;
        W.fx.push({ type: 'sonicRing', pos: ac.pos.slice(), dir: (ac.f || [0, 0, 1]).slice(), t: 0, dur: 0.55 });
        W.camShake = Math.max(W.camShake || 0, 0.55);
        W.camShakeT = Math.max(W.camShakeT || 0, 0.22);
        W.camShakeDur = Math.max(W.camShakeDur || 0.22, 0.22);
        if (typeof window !== 'undefined' && window.SFX) {
          const isCk = (typeof view !== 'undefined' && view && view.mode === 'cockpit');
          window.SFX.playSonicBoom(isCk);
        }
      }
      ac._prevMach = mach;
    }
  };
  updateTransonicVapor(W.player, true);
  for (const e of (W.escorts || [])) updateTransonicVapor(e, false);
  for (const w of (W.wingmen || [])) updateTransonicVapor(w, false);

  W.playerHojThreat = false;
  for (const m of W.missiles) if (m.alive) stepMissile(W, m, dt);
  for (const b of W.bullets) if (b.alive) stepBullet(W, b, dt);
  for (const d of W.decoys) if (d.alive) stepDecoy(d, dt);
  stepMw1Dispenser(W, dt);
  for (const b of W.bombs) if (b.alive) stepBomb(W, b, dt);
  for (const a of (W.sdbs || [])) if (a.alive) stepSdbBomb(W, a, dt);
  for (const a of W.agms) if (a.alive) stepAgmMissile(W, a, dt);
  for (const a of W.kh59s) if (a.alive) stepKh59Missile(W, a, dt);
  for (const a of (W.kh69s || [])) if (a.alive) stepKh69Missile(W, a, dt);
  for (const a of W.kh29s) if (a.alive) stepKh29Missile(W, a, dt);
  for (const a of W.kh47s) if (a.alive) stepKh47Missile(W, a, dt);
  for (const a of (W.ashms || [])) if (a.alive) stepAshmMissile(W, a, dt);
  for (const a of (W.kh31ps || [])) if (a.alive) stepKh31pMissile(W, a, dt);
  for (const a of (W.admms || [])) if (a.alive) stepAdmmMissile(W, a, dt);
  for (const m of (W.mpbms || [])) if (m.alive) stepMpbmMissile(W, m, dt);
  if (typeof stepMpbmBlasts === 'function') stepMpbmBlasts(W, dt);
  for (const t of (W.torpedoes || [])) if (t.alive) stepTorpedo(W, t, dt);
  for (const r of (W.asrocs || [])) if (r.alive) stepAsrocRocket(W, r, dt);
  stepRockets(W, dt);
  stepVikhrs(W, dt);
  // 미션 4.5에서는 레이더 역원뿔에 걸려 발각되기 전(alertLevel === 0)에는 모든 SAM과 대공포가 완전히 미작동(IDLE) 상태를 유지한다!
  if (W.ground.length || W.sams.length) {
    if (W.mission === 5.5 && W.m45 && W.m45.alertLevel === 0) {
      for (const g of W.ground) {
        if (g.kind === 'sam') { g.state = 'IDLE'; g.lockT = 0; }
      }
    } else {
      stepGround(W, dt);   // ai.js: AAG / SAM 사이트 + SAM 미사일
    }
  }
  if (W.mission === 5.5) stepMission45(W, inp, dt);
  if (W.mission === 5.6 && typeof stepMission56 === 'function') stepMission56(W, inp, dt);
  stepTacticalNukeWave(W, dt);
  if (W.mission === 6) { stepAltLimit(W, dt); for (const m of W.altMissiles) if (m.alive) stepAltMissile(W, m, dt); }
  W.missiles = W.missiles.filter((m) => m.alive); W.bullets = W.bullets.filter((b) => b.alive); W.decoys = W.decoys.filter((d) => d.alive);
  W.bombs = W.bombs.filter((b) => b.alive);
  if (W.sdbs) W.sdbs = W.sdbs.filter((a) => a.alive); W.sams = W.sams.filter((s) => s.alive); W.agms = W.agms.filter((a) => a.alive); W.kh59s = W.kh59s.filter((a) => a.alive);
  W.kh29s = W.kh29s.filter((a) => a.alive);
  if (W.kh69s) W.kh69s = W.kh69s.filter((a) => a.alive);
  W.kh47s = W.kh47s.filter((a) => a.alive);
  if (W.ashms) W.ashms = W.ashms.filter((a) => a.alive);
  if (W.kh31ps) W.kh31ps = W.kh31ps.filter((a) => a.alive);
  if (W.admms) W.admms = W.admms.filter((a) => a.alive);
  if (W.mpbms) W.mpbms = W.mpbms.filter((m) => m.alive);
  if (W.torpedoes) W.torpedoes = W.torpedoes.filter((t) => t.alive);
  if (W.asrocs) W.asrocs = W.asrocs.filter((r) => r.alive);
  if (W.rockets) W.rockets = W.rockets.filter((r) => r.alive);
  if (W.vikhrs) W.vikhrs = W.vikhrs.filter((v) => v.alive);
  if (W.debris) W.debris = W.debris.filter((d) => d.alive);
  W.altMissiles = W.altMissiles.filter((m) => m.alive);
  if (P.alive) { stepRadar(W, P, dt); stepLink(W, dt); stepRwr(W, P, dt); updateSeeker(W, P); updateVikhrSeeker(W, P); }
  if (typeof window !== 'undefined') {
    window._activeMpCityBuildings = (W.isMultiplayer && Array.isArray(W.mpCityBuildings) && W.mpCityBuildings.length) ? W.mpCityBuildings : null;
  }
  if (W.isMultiplayer && W.mpMode === 'CAPITAL_CONQUEST') {
    if (W.mpMapRevealT > 0) W.mpMapRevealT = Math.max(0, W.mpMapRevealT - dt);
    // 1) Urban Capital 3D skyscraper physical collision
    if (P.alive && Array.isArray(W.mpCityBuildings) && W.mpCityBuildings.length) {
      for (let i = 0; i < W.mpCityBuildings.length; i++) {
        const b = W.mpCityBuildings[i];
        if (P.pos[1] < b.h + 3 && Math.abs(P.pos[0] - b.x) < b.hw + 7 && Math.abs(P.pos[2] - b.z) < b.hd + 7) {
          hurt(W, P, 999, '빌딩 충돌');
          break;
        }
      }
    }
    // 2) Naval Fleet Strike: hostile Escort DDGs AND Flagship Carrier self-defense SAM/ESSM/CIWS
    if (W.mpConquestIsNaval) {
      for (const s of W.ground) {
        if (s.alive && s.kind === 'ship' && !s.friendly) stepShipDefense(W, s, dt);
      }
    }
    // 3) Capital Conquest / Multiplayer Hard-DFM + High-Speed ASM corridor + Counter Maneuver + Focus Closeup timer
    if (W.mpFocusCam && W.mpFocusCam.t > 0) {
      W.mpFocusCam.t = Math.max(0, W.mpFocusCam.t - dt);
      if (W.mpFocusCam.t <= 0) W.mpFocusCam = null;
    }
    const acKey = String((P.ac && P.ac.key) || W.aircraft || 'f16').toLowerCase();
    const acCls = (typeof AIRCRAFT_CLASS !== 'undefined' && AIRCRAFT_CLASS[acKey]) || 'MULTIROLE';
    const isAwacsRole = !!(W.mpIsAwacs || P.isAwacsPlayer || P.isAwacs);
    const isNukeAc = acKey === 'f35c_nuke';
    const isLindwurmAc = acKey === 'bm335';
    const roleProf = isAwacsRole
      ? { role: 'AWACS', airMul: 0.0, groundMul: 0.0, canDfm: false, canAsm: false, strictDfmAsm: false, minAsmSpd: 99999 }
      : isNukeAc
      ? { role: 'MULTIROLE', airMul: 1.00, groundMul: 1.00, canDfm: false, canAsm: true, strictDfmAsm: true, minAsmSpd: 305 }
      : isLindwurmAc
        ? { role: 'LINDWURM', airMul: 0.25, groundMul: 2.20, canDfm: false, canAsm: true, strictDfmAsm: false, minAsmSpd: 205 }
        : acCls === 'BOMBER'
          ? { role: 'BOMBER', airMul: 0.50, groundMul: 1.80, canDfm: false, canAsm: true, strictDfmAsm: false, minAsmSpd: 225 }
          : acCls === 'ATTACK'
            ? { role: 'ATTACK', airMul: 0.80, groundMul: 1.20, canDfm: false, canAsm: true, strictDfmAsm: false, minAsmSpd: 245 }
            : acCls === 'FIGHTER'
              ? { role: 'FIGHTER', airMul: 1.20, groundMul: 0.80, canDfm: true, canAsm: false, strictDfmAsm: false, minAsmSpd: 9999 }
              : { role: acCls, airMul: 1.00, groundMul: 1.00, canDfm: true, canAsm: true, strictDfmAsm: true, minAsmSpd: 305 };
    W.mpRoleProf = roleProf;

    const cq = W.mpMatch && W.mpMatch.conquest;
    const enemyTeam = W.mpTeam === 'BLUE' ? 'RED' : 'BLUE';
    const enemyBase = cq && cq.bases && cq.bases[enemyTeam];
    const targetUnlocked = !!(cq && enemyBase && (cq.isNaval ? ((cq.aliveEscorts && cq.aliveEscorts[enemyTeam]) === 0) : (cq.radarSite && cq.radarSite.owner === W.mpTeam)));
    if (targetUnlocked && !W._prevAsmTargetUnlocked) {
      W.mpAsmTurnSeq = (W.mpAsmTurnSeq || 0) + 1;
    }
    W._prevAsmTargetUnlocked = targetUnlocked;
    const asmLockedOut = !!(W.mpAsmTurnSeq && W.mpAsmLockedOutTurn === W.mpAsmTurnSeq);
    const asmEligible = !!roleProf.canAsm && !asmLockedOut;
    const dirFromBase = W.mpTeam === 'BLUE' ? 1 : -1;
    // Helper for Ace Combat-style special action bonus score popups
    const pushMpBonus = (label, pts, col) => {
      if (!W.mpBonusPopups) W.mpBonusPopups = [];
      W.mpBonusPopups.push({ label, pts, col: col || '#ffd24a', t: 0, dur: 2.6 });
      if (W.mpBonusPopups.length > 5) W.mpBonusPopups.shift();
      W.mpBonusScoreTotal = (W.mpBonusScoreTotal || 0) + (pts || 0);
    };
    if (W.mpBonusPopups && W.mpBonusPopups.length) {
      for (const bp of W.mpBonusPopups) bp.t += dt;
      W.mpBonusPopups = W.mpBonusPopups.filter((bp) => bp.t < bp.dur);
    }
    // Tick Attack 30s DFM Immunity & Bomber 6s Emergency Escape Speed Boost
    W.mpDfmImmuneT = Math.max(0, (W.mpDfmImmuneT || 0) - dt);
    if (W.mpBomberBoostT > 0) {
      W.mpBomberBoostT = Math.max(0, W.mpBomberBoostT - dt);
      if (P.alive && P.vel) {
        const bSpd = V.len(P.vel);
        const bCap = Math.max(330, ((P.ac && P.ac.vMax) ? P.ac.vMax * 1.38 : 420));
        if (bSpd > 1 && bSpd < bCap) {
          P.vel = V.mul(V.mul(P.vel, 1 / bSpd), Math.min(bCap, bSpd + 135 * dt));
        }
      }
    }

    const prevAsm = W.mpAsmState || { active: false, gatesPassed: 0, passedMask: 0, tracerT: 0, boostFloorSpd: 0, boostKt: 0, boostConsumed: false };
    let asmActive = false;
    let inCorridorBox = false;
    let asmProgress = 0;
    let gatesPassed = prevAsm.gatesPassed || 0;
    let passedMask = prevAsm.passedMask || 0;
    let boostFloorSpd = prevAsm.boostFloorSpd || 0;
    let boostKt = prevAsm.boostKt || 0;
    let boostConsumed = !!prevAsm.boostConsumed;
    // Proportional ASM speed boost based on each aircraft's top speed (vMax)
    const acVMax = (P.ac && P.ac.vMax) ? P.ac.vMax : 380;
    const ASM_GATE_BOOST_MPS = clamp(acVMax * 0.042, 6.2, 16.5); // ~12kt (A-10) ~ +32kt (high-speed interceptors)
    const ASM_GATE_BOOST_KT = Math.round(ASM_GATE_BOOST_MPS * 1.94384);
    // Dynamic S-Curve ASM routes that rotate every ASM turn/window
    const ASM_ROUTE_VARIANTS = [
      { name: 'ALPHA S-SLALOM', gates: [{ dz: 14500, xOff: 0, y: 1050 }, { dz: 11400, xOff: 1050, y: 820 }, { dz: 8300, xOff: -1050, y: 620 }, { dz: 5200, xOff: 900, y: 440 }, { dz: 2100, xOff: 0, y: 280 }] },
      { name: 'BRAVO INV-SLALOM', gates: [{ dz: 14500, xOff: 0, y: 1050 }, { dz: 11400, xOff: -1100, y: 820 }, { dz: 8300, xOff: 1050, y: 620 }, { dz: 5200, xOff: -900, y: 440 }, { dz: 2100, xOff: 0, y: 280 }] },
      { name: 'CHARLIE WIDE-HOOK', gates: [{ dz: 14500, xOff: -700, y: 1080 }, { dz: 11400, xOff: 1250, y: 840 }, { dz: 8300, xOff: 850, y: 630 }, { dz: 5200, xOff: -1050, y: 450 }, { dz: 2100, xOff: 0, y: 280 }] },
      { name: 'DELTA DOUBLE-CHICANE', gates: [{ dz: 14500, xOff: 800, y: 1060 }, { dz: 11400, xOff: -950, y: 830 }, { dz: 8300, xOff: 1150, y: 620 }, { dz: 5200, xOff: -800, y: 440 }, { dz: 2100, xOff: 0, y: 280 }] },
      { name: 'ECHO DEEP-FLANK', gates: [{ dz: 14500, xOff: -900, y: 1080 }, { dz: 11400, xOff: -1200, y: 840 }, { dz: 8300, xOff: 950, y: 620 }, { dz: 5200, xOff: 850, y: 440 }, { dz: 2100, xOff: 0, y: 280 }] },
    ];
    const routeSeed = ((W.mpAsmTurnSeq || 1) + (W.mpRoomId ? W.mpRoomId.charCodeAt(0) : 0)) % ASM_ROUTE_VARIANTS.length;
    const activeRoute = ASM_ROUTE_VARIANTS[Math.abs(routeSeed) % ASM_ROUTE_VARIANTS.length];
    const ASM_SLALOM_GATES = activeRoute.gates;
    const getAsmSlalomCenterX = (dzAlongVal) => {
      if (dzAlongVal >= ASM_SLALOM_GATES[0].dz) return ASM_SLALOM_GATES[0].xOff * dirFromBase;
      const last = ASM_SLALOM_GATES[ASM_SLALOM_GATES.length - 1];
      if (dzAlongVal <= last.dz) return last.xOff * dirFromBase;
      for (let i = 0; i < ASM_SLALOM_GATES.length - 1; i++) {
        const g0 = ASM_SLALOM_GATES[i];
        const g1 = ASM_SLALOM_GATES[i + 1];
        if (dzAlongVal <= g0.dz && dzAlongVal >= g1.dz) {
          const t = (g0.dz - dzAlongVal) / Math.max(1, g0.dz - g1.dz);
          return (g0.xOff + (g1.xOff - g0.xOff) * t) * dirFromBase;
        }
      }
      return 0;
    };
    const curSpd = P.alive ? V.len(P.vel || ZERO) : 0;
    const speedOk = curSpd >= roleProf.minAsmSpd;
    const maxDx = roleProf.strictDfmAsm ? 980 : 1380;
    const maxAlt = roleProf.strictDfmAsm ? 1180 : 1480;
    if (P.alive && targetUnlocked && asmEligible && enemyBase && enemyBase.pos) {
      const dzAlong = (P.pos[2] - enemyBase.pos[2]) * dirFromBase;
      const slalomCenterX = enemyBase.pos[0] + getAsmSlalomCenterX(dzAlong);
      const dx = Math.abs(P.pos[0] - slalomCenterX);
      const alt = P.pos[1];
      const headingOk = V.dot(P.f, [0, 0, -dirFromBase]) > 0.55;
      if (dzAlong >= 300 && dzAlong <= 15200 && dx <= maxDx && alt >= 20 && alt <= maxAlt && headingOk) {
        inCorridorBox = true;
        if (speedOk) {
          asmActive = true;
          asmProgress = clamp(1 - dzAlong / 15200, 0, 1);
          // 5-gate S-curve slalom combo tracking (14.5 -> 11.4 -> 8.3 -> 5.2 -> 2.1km)
          for (let gi = 0; gi < ASM_SLALOM_GATES.length; gi++) {
            const bit = 1 << gi;
            const g = ASM_SLALOM_GATES[gi];
            const gx = enemyBase.pos[0] + g.xOff * dirFromBase;
            const gateDx = Math.abs(P.pos[0] - gx);
            if (!(passedMask & bit) && dzAlong <= g.dz + 220 && gateDx <= maxDx * 1.1) {
              passedMask |= bit;
              gatesPassed = Math.min(5, gatesPassed + 1);
              W.camShake = Math.max(W.camShake || 0, 0.55 + gatesPassed * 0.08);
              W.camShakeT = 0.20; W.camShakeDur = 0.20;
              if (typeof window !== 'undefined' && window.SFX) window.SFX.playAsmGate(gatesPassed);
              else if (typeof beep === 'function') beep(560 + gatesPassed * 95, 0.07, 0.03);
              // Forced speed boost proportional to aircraft vMax per gate passed (maintained until weapon release)
              if (!boostConsumed) {
                const maxCap = acVMax * 1.18;
                const baseFloor = boostFloorSpd > 0 ? boostFloorSpd : Math.max(curSpd, roleProf.minAsmSpd);
                boostFloorSpd = Math.min(maxCap, baseFloor + ASM_GATE_BOOST_MPS);
                boostKt = Math.min(ASM_GATE_BOOST_KT * 5, boostKt + ASM_GATE_BOOST_KT);
                if (P.vel && curSpd > 1) {
                  const boostedSpd = Math.min(maxCap, curSpd + ASM_GATE_BOOST_MPS);
                  const dirV = V.mul(P.vel, 1 / curSpd);
                  P.vel = V.mul(dirV, boostedSpd);
                }
              }
            }
          }
          if (gatesPassed < 1) gatesPassed = 1;
          // Maintain forced ASM gate speed boost until weapon release
          if (!boostConsumed && boostFloorSpd > 0 && P.vel) {
            const nowSpd = V.len(P.vel);
            if (nowSpd > 1 && nowSpd < boostFloorSpd) {
              const targetSpd = Math.min(boostFloorSpd, nowSpd + 160 * dt);
              const dirV = V.mul(P.vel, 1 / nowSpd);
              P.vel = V.mul(dirV, targetSpd);
            }
          }
          // Roll stabilization + soft low-altitude TFR cushion for thrilling low-level penetration
          if (P.w && Math.abs(inp.roll || 0) < 0.18) P.w[2] *= Math.max(0, 1 - 2.4 * dt);
          if (alt < 130 && P.vel && P.vel[1] < -6 && P.w && (inp.pitch || 0) <= 0.1) {
            P.w[0] = Math.min(P.w[0] + 1.4 * dt, 0.55);
          }
          // Visual AAA flak tracers crisscrossing ASM corridor (suppressed in test ceasefire mode)
          if (!isTestCeasefire(W)) {
            let tAcc = (prevAsm.tracerT || 0) - dt;
            if (!W.mpAsmTracers) W.mpAsmTracers = [];
            if (tAcc <= 0) {
              tAcc = 0.14;
              const origin = [enemyBase.pos[0] + rsym(650), 25 + Math.random() * 45, enemyBase.pos[2] + dirFromBase * (200 + Math.random() * 1400)];
              const aimPt = [P.pos[0] + rsym(240), Math.max(50, P.pos[1] + rsym(140)), P.pos[2] - dirFromBase * (120 + Math.random() * 450)];
              const tDir = V.norm(V.sub(aimPt, origin));
              W.mpAsmTracers.push({ pos: origin, vel: V.mul(tDir, 920), t: 0, life: 1.4 });
              if (W.mpAsmTracers.length > 28) W.mpAsmTracers.shift();
            }
            prevAsm.tracerT = tAcc;
          }
        }
      }
    }
    if (!asmActive) {
      gatesPassed = 0;
      passedMask = 0;
      boostFloorSpd = 0;
      boostKt = 0;
      boostConsumed = false;
    }
    if (W.mpAsmTracers && W.mpAsmTracers.length) {
      for (const tr of W.mpAsmTracers) {
        tr.t += dt;
        tr.pos[0] += tr.vel[0] * dt;
        tr.pos[1] += tr.vel[1] * dt;
        tr.pos[2] += tr.vel[2] * dt;
      }
      W.mpAsmTracers = W.mpAsmTracers.filter((tr) => tr.t < tr.life);
    }
    // Allied EW cover check (EA-18G / J-16D / Tornado ECR jamming within 25km)
    let ewCover = false;
    if (P.alive && asmActive) {
      const allyPool = [...(W.wingmen || []), ...(W.allies || [])];
      for (const al of allyPool) {
        if (!al || !al.alive || !al.ewJamming || !al.pos) continue;
        if (V.dist(al.pos, P.pos) <= 25000) { ewCover = true; break; }
      }
    }
    const asmDmgMul = asmActive ? (1.15 + Math.max(0, gatesPassed - 1) * 0.10) : 1.0;
    W.mpAsmState = {
      active: asmActive,
      inCorridorBox,
      speedOk,
      curSpdKt: Math.round(curSpd * 1.94384),
      minSpdKt: Math.round(roleProf.minAsmSpd * 1.94384),
      eligible: asmEligible,
      lockedOut: asmLockedOut,
      strict: !!roleProf.strictDfmAsm,
      unlocked: targetUnlocked,
      targetPos: enemyBase ? enemyBase.pos : null,
      dirFromBase,
      progress: asmProgress,
      gatesPassed,
      passedMask,
      gates: ASM_SLALOM_GATES,
      routeName: activeRoute.name,
      boostFloorSpd,
      boostKt,
      boostConsumed,
      dmgMul: asmDmgMul,
      ewCover,
      tracerT: prevAsm.tracerT || 0,
    };

    // Tick countered state for pursuer
    if (W.mpDfmCountered && W.mpDfmCountered.t > 0) {
      W.mpDfmCountered.t = Math.max(0, W.mpDfmCountered.t - dt);
      if (W.mpDfmCountered.t <= 0) W.mpDfmCountered = null;
    }

    // Resolve aircraft-authentic Counter Maneuver (VIFF / TVC Signature PSM / Barrel Roll or BFM Scissors)
    const resolveCounterManeuver = (ac) => {
      if (!ac) return { kind: 'BARREL_ROLL', name: '고G 배럴 롤 역전', brakeMul: 0.72, pitchRate: 1.65, rollRate: 2.6, pullbackSpd: 0, dur: 1.05 };
      if (ac.hasViff) {
        return { kind: 'VIFF', name: 'VIFF 노즐 급제동 반전', brakeMul: 0.36, pitchRate: 3.4, rollRate: 0.9, pullbackSpd: 260, dur: 0.92 };
      }
      if (ac.tvc) {
        const sig = (typeof getSignatureManeuverForAc === 'function') ? getSignatureManeuverForAc(ac) : null;
        const sigName = (sig && (sig.name || sig.title)) ? `${sig.name || sig.title} (PSM 반격)` : '코브라·쿨비트 급제동 반전 (PSM)';
        return { kind: 'TVC_SIG', name: sigName, brakeMul: 0.34, pitchRate: 4.4, rollRate: 1.5, pullbackSpd: 295, dur: 0.92 };
      }
      const fastRoll = (ac.rr || 0) >= 150 * D2R;
      return fastRoll
        ? { kind: 'BARREL_ROLL', name: '고G 배럴 롤 역전 (BFM)', brakeMul: 0.72, pitchRate: 1.6, rollRate: 2.7, pullbackSpd: 0, dur: 1.05 }
        : { kind: 'BFM_SCISSORS', name: '롤링 시저스 역전 (BFM)', brakeMul: 0.70, pitchRate: 1.85, rollRate: 1.85, pullbackSpd: 0, dur: 1.05 };
    };

    // Defender DFM Threat detection + Strict Counter Zone + Aircraft-Authentic Counter Maneuver -> Immediate Forced CRA
    const prevThreat = W.mpDfmThreat || { active: false, attacker: null, threatT: 0, counterReady: false, counterCd: 0, counterSuccessT: 0, exec: null };
    let counterCd = Math.max(0, (prevThreat.counterCd || 0) - dt);
    let counterSuccessT = Math.max(0, (prevThreat.counterSuccessT || 0) - dt);
    let counterExec = prevThreat.exec || null;
    let autoEngageDfmTgt = null;
    let autoEngageManeuverName = '';
    let dfmTriggerConsumed = false;

    if (counterExec && P.alive) {
      counterExec.t = Math.max(0, counterExec.t - dt);
      const frac = 1 - counterExec.t / Math.max(0.1, counterExec.dur);
      const mv = counterExec.maneuver;
      const isPsm = mv.kind === 'TVC_SIG' || mv.kind === 'VIFF';
      if (isPsm && frac < 0.48 && P.pos && P.f) {
        // Visceral PSM/VIFF snap-backwards aerodynamic slam so the enemy visibly blasts past your canopy
        const slipDecay = 1 - frac / 0.48;
        P.pos = V.madd(P.pos, P.f, -(mv.pullbackSpd || 280) * (0.45 + 0.55 * slipDecay) * dt);
        if (P.vel) {
          const spNow = V.len(P.vel);
          const minKeep = Math.max(92, (P.ac && P.ac.vMin ? P.ac.vMin * 1.15 : 95));
          if (spNow > minKeep) P.vel = V.mul(P.vel, Math.max(minKeep / spNow, 1 - 1.55 * dt));
        }
      }
      if (P.w) {
        if (mv.kind === 'VIFF') {
          P.w[0] += (frac < 0.48 ? mv.pitchRate : -mv.pitchRate * 0.95) * dt * 2.8;
          P.w[2] += (frac > 0.4 ? mv.rollRate : 0.25) * dt * 1.6;
        } else if (mv.kind === 'TVC_SIG') {
          // Sharp Cobra/PSM nose snap-up -> hard nose slam onto overshot enemy's 6 o'clock
          P.w[0] += (frac < 0.46 ? mv.pitchRate : -mv.pitchRate * 1.05) * dt * 3.1;
          P.w[2] += (frac > 0.42 ? mv.rollRate : 0.3) * dt * 2.2;
        } else if (mv.kind === 'BARREL_ROLL') {
          // F-4 등 비-TVC 기체: 확실한 360° 고G 배럴 롤 직접 회전 + 코르크스크류 횡이동
          const rollStep = 6.2 * dt;
          P.r = V.norm(rotV(P.r, P.f, rollStep));
          P.u = V.cross(P.f, P.r);
          P.w[0] += mv.pitchRate * dt * 2.6;
          P.w[2] += 4.2 * dt;
          if (P.pos) {
            const cork = Math.sin(frac * Math.PI);
            P.pos = V.madd(V.madd(P.pos, P.r, 52 * cork * dt), P.u, 36 * Math.cos(frac * Math.PI * 2) * dt);
          }
        } else {
          // BFM Rolling Scissors: 강렬한 좌·우 S자 고G 뱅크 반전
          const scisDir = frac < 0.5 ? 1 : -1;
          const rollStep = scisDir * 5.6 * dt;
          P.r = V.norm(rotV(P.r, P.f, rollStep));
          P.u = V.cross(P.f, P.r);
          P.w[0] += mv.pitchRate * dt * 2.8;
          P.w[2] += scisDir * 3.8 * dt;
        }
      }
      // 전 기종 반격 중 양쪽 윙팁 고G 수증기(Vapor) 트레일 이펙트 방출
      counterExec.fxAcc = (counterExec.fxAcc || 0) - dt;
      if (counterExec.fxAcc <= 0 && W.fx && P.pos && P.r) {
        counterExec.fxAcc = 0.055;
        for (const side of [-1, 1]) {
          W.fx.push({
            type: 'sigVapor',
            pos: V.madd(V.madd(P.pos, P.r, side * 6.8), P.f, -2.5),
            t: 0, dur: 0.45, r0: 1.8, r1: 8.5,
          });
        }
      }
      // 반격 중 적기가 좌우로 빠져도 내 기체가 적기 바로 뒤(6시)까지 적극적으로 따라붙어 DFM/STT 유지!
      if (frac >= 0.30 && counterExec.attacker && counterExec.attacker.alive && P.pos) {
        const atk = counterExec.attacker;
        const atkFwd = atk.f || P.f;
        const tailGoal = V.madd(atk.pos, atkFwd, -240);
        const toTail = V.sub(tailGoal, P.pos);
        const dTail = V.len(toTail);
        if (dTail > 40 && dTail < 2200) {
          const trackK = clamp((frac - 0.30) / 0.70, 0, 1);
          P.pos = V.madd(P.pos, V.mul(toTail, 1 / dTail), Math.min(dTail, 185 * trackK * dt));
        }
        if (P.w) {
          const toAtk = V.norm(V.sub(atk.pos, P.pos));
          P.w[0] += clamp(V.dot(toAtk, P.u) * 5.2, -2.8, 2.8) * dt * 3.4;
          P.w[1] += clamp(V.dot(toAtk, P.r) * 4.5, -2.4, 2.4) * dt * 3.2;
        }
      }
      if (counterExec.t <= 0) {
        // Role-specific Counter Maneuver payoff:
        // - ATTACK: 30s DFM Immunity
        // - BOMBER / LINDWURM: 6s massive Emergency Escape Speed Boost
        // - FIGHTER / MULTIROLE / STRIKE / SPECIAL: Immediate Forced CRA (DFM lock) on overshot enemy!
        if (roleProf.role === 'ATTACK') {
          W.mpDfmImmuneT = 30.0;
          pushMpBonus('🛡 공격기 카운터 이탈 · 30초 DFM 면역', 100, '#7dff8a');
          call(W, '🛡 DFM 반격 성공! 30초간 DFM 면역 활성화!', '#7dff8a');
        } else if (roleProf.role === 'BOMBER' || roleProf.role === 'LINDWURM') {
          W.mpBomberBoostT = 6.0;
          if (P.vel) {
            const bSpd = V.len(P.vel);
            const bTarget = Math.max(bSpd + 60, acVMax * 1.38);
            if (bSpd > 1) P.vel = V.mul(V.mul(P.vel, 1 / bSpd), bTarget);
          }
          pushMpBonus('🚀 폭격기 긴급 이탈 부스트', 100, '#ffd24a');
          call(W, '🚀 폭격기 긴급 이탈 부스트! 고속 이탈 개시!', '#ffd24a');
        } else if (counterExec.attacker && counterExec.attacker.alive) {
          autoEngageDfmTgt = counterExec.attacker;
          autoEngageManeuverName = mv.name || 'COUNTER';
          pushMpBonus(`⚡ ${mv.name || 'COUNTER'} · 강제 CRA 역전`, 100, '#38e8ff');
        }
        counterExec = null;
      }
    } else if (!P.alive) {
      counterExec = null;
    }

    let threatAttacker = null, threatDist = Infinity;
    if (P.alive && !counterExec && !(W.mpDfmImmuneT > 0)) {
      for (const e of (W.escorts || [])) {
        if (!e.alive || !e.pos) continue;
        const eToP = V.sub(P.pos, e.pos);
        const d = V.len(eToP);
        if (d < 80 || d > 2600) continue;
        const eFwd = e.f || [0, 0, 1];
        if (V.dot(V.norm(eToP), eFwd) > 0.72 && V.dot(P.f, eFwd) > 0.30) {
          if (d < threatDist) { threatDist = d; threatAttacker = e; }
        }
      }
    }
    let threatT = threatAttacker ? Math.min(3.5, (prevThreat.threatT || 0) + dt) : Math.max(0, (prevThreat.threatT || 0) - dt * 2.5);
    const inCounterZone = !!(threatAttacker && threatDist <= 1250 && threatT >= 0.85 && curSpd >= 115 && counterCd <= 0 && !asmActive && !counterExec);
    const previewManeuver = resolveCounterManeuver(P.ac);
    if (inCounterZone && inp.dfmTrigger && P.vel && P.w) {
      dfmTriggerConsumed = true;
      const isPsm = previewManeuver.kind === 'TVC_SIG' || previewManeuver.kind === 'VIFF';
      const targetSpd = Math.max(95, curSpd * previewManeuver.brakeMul);
      P.vel = curSpd > 1 ? V.mul(P.vel, targetSpd / curSpd) : V.mul(P.f, targetSpd);
      P.w[0] += previewManeuver.pitchRate * (isPsm ? 1.15 : 0.9);
      P.w[2] += previewManeuver.rollRate * 0.7;
      if (previewManeuver.kind === 'VIFF' && P.ac && P.ac.hasViff) {
        P.viffAngle = Math.min(98, (P.viffAngle || 0) + 75);
      }
      // If pursuer is a local AI bot, blast them cleanly past our canopy so the overshoot feels immediate & dramatic!
      if (threatAttacker && !threatAttacker.isRemotePlayer && threatAttacker.vel && threatAttacker.pos) {
        const pDir = V.norm(threatAttacker.vel);
        const overshootAhead = isPsm ? clamp(threatDist + 420, 480, 960) : Math.min(320, threatDist * 0.65);
        threatAttacker.pos = V.madd(threatAttacker.pos, pDir, overshootAhead);
        if (isPsm) {
          threatAttacker.vel = V.mul(pDir, Math.max(V.len(threatAttacker.vel), curSpd * 1.18, 310));
        }
      }
      if (typeof MP !== 'undefined' && typeof MP.sendDfmCounter === 'function' && threatAttacker && threatAttacker.peerId) {
        MP.sendDfmCounter(threatAttacker.peerId, previewManeuver.name);
      }
      const dur = previewManeuver.dur || 1.05;
      counterExec = { t: dur, dur, attacker: threatAttacker, maneuver: previewManeuver, isPsm };
      W.camShake = isPsm ? 2.1 : 1.4;
      W.camShakeT = isPsm ? 0.52 : 0.38;
      W.camShakeDur = isPsm ? 0.52 : 0.38;
      W.flash = isPsm ? 0.42 : 0.28;
      counterCd = 8.0;
      counterSuccessT = 2.6;
      threatT = 0;
      if (typeof window !== 'undefined' && window.SFX) {
        window.SFX.playPsmCounter(isPsm);
      } else if (typeof beep === 'function') {
        if (isPsm) { beep(210, 0.16, 0.06); beep(1040, 0.12, 0.05); }
        else beep(980, 0.12, 0.05);
      }
      call(W, `⚡ COUNTER [${previewManeuver.name}]! 공수 교대!`, '#ffea55');
    }
    W.mpDfmThreat = isAwacsRole ? {
      active: false, attacker: null, dist: 0, threatT: 0,
      counterReady: false, maneuverName: '', counterCd: 0, counterSuccessT: 0, exec: null,
    } : {
      active: !!(threatAttacker && threatT >= 0.35),
      attacker: threatAttacker,
      dist: threatAttacker ? threatDist : 0,
      threatT,
      counterReady: inCounterZone,
      maneuverName: previewManeuver.name,
      counterCd,
      counterSuccessT,
      exec: counterExec,
    };

    // Hard-DFM (manual key trigger [Space+B / Shift+Space] + Assault Circle + Red Lock + gentle lead assist + Forced CRA after Counter)
    const prevDfm = W.mpDfmState || { active: false, tgt: null, ready: false, readyTgt: null, holdT: 0, circleProg: 0, redLock: false, dist: 0, offDeg: 0, forcedCra: false };
    const allowForcedCra = !isAwacsRole && !!(autoEngageDfmTgt || prevDfm.forcedCra);
    const dfmBreaking = !P.alive || isAwacsRole || (!roleProf.canDfm && !allowForcedCra) || P.cobra || P.aoaLimiterOff || asmActive || !!counterExec;
    let bestTgt = null, bestScore = Infinity, bestDist = 0, bestOffDeg = 0;
    if (!dfmBreaking) {
      const baseD = roleProf.strictDfmAsm ? 2000 : 2600;
      const baseDeg = roleProf.strictDfmAsm ? 26 : 38;
      const maxD = prevDfm.active ? (baseD + 500) : baseD;
      const maxDeg = prevDfm.active ? (baseDeg + 10) : baseDeg;
      for (const e of (W.escorts || [])) {
        if (!e.alive || e.isAwacs || e.isAwacsPlayer) continue;
        const rel = V.sub(e.pos, P.pos);
        const d = V.len(rel);
        if (d < 85 || d > maxD) continue;
        const offDeg = V.angle(rel, P.f) * R2D;
        if (offDeg > maxDeg) continue;
        const tailDot = V.dot(P.f, e.f || P.f);
        if (tailDot < 0.25) continue; // rear-hemisphere pursuit only
        const sc = d + offDeg * 18 - (prevDfm.tgt === e ? 320 : 0);
        if (sc < bestScore) { bestScore = sc; bestTgt = e; bestDist = d; bestOffDeg = offDeg; }
      }
    }

    let dfmActive = false;
    let dfmTgt = null;
    let dfmHoldT = 0;
    let circleProg = 0;
    let redLock = false;
    let readyTgt = null;
    let forcedCra = false;

    if (autoEngageDfmTgt && autoEngageDfmTgt.alive && !dfmBreaking) {
      // Counter Maneuver role-reversal IMMEDIATELY forces CRA (DFM Lock) on the overshot enemy!
      dfmActive = true;
      dfmTgt = autoEngageDfmTgt;
      dfmHoldT = 1.75; // Instant high Assault Circle progress -> fast Red Lock
      forcedCra = true;
      bestDist = V.dist(dfmTgt.pos, P.pos);
      bestOffDeg = V.angle(V.sub(dfmTgt.pos, P.pos), P.f) * R2D;
      if (typeof beep === 'function') beep(960, 0.11, 0.05);
      call(W, `🔥 강제 CRA 발동 [${autoEngageManeuverName || 'COUNTER'}] — 적기 후방 락온!`, '#38e8ff');
    } else if (prevDfm.active && prevDfm.tgt && prevDfm.tgt.alive && !dfmBreaking) {
      const rel = V.sub(prevDfm.tgt.pos, P.pos);
      const d = V.len(rel);
      const offDeg = V.angle(rel, P.f) * R2D;
      const keepMaxD = prevDfm.forcedCra ? 3400 : (roleProf.strictDfmAsm ? 2700 : 3400);
      const keepMaxDeg = prevDfm.forcedCra ? 78 : (roleProf.strictDfmAsm ? 62 : 72);
      if (!dfmTriggerConsumed && inp.dfmTrigger) {
        // Manual disengage
        dfmActive = false;
        if (typeof beep === 'function') beep(440, 0.06, 0.03);
      } else if (d >= 75 && d <= keepMaxD && offDeg <= keepMaxDeg) {
        dfmActive = true;
        dfmTgt = prevDfm.tgt;
        forcedCra = !!prevDfm.forcedCra;
        bestDist = d;
        bestOffDeg = offDeg;
        dfmHoldT = Math.min(6.0, (prevDfm.holdT || 0) + dt);
      }
    } else if (bestTgt && !dfmBreaking) {
      readyTgt = bestTgt;
      if (!dfmTriggerConsumed && inp.dfmTrigger) {
        // Manual engage!
        dfmActive = true;
        dfmTgt = bestTgt;
        dfmHoldT = 0.1;
        W.camShake = Math.max(W.camShake || 0, 0.55);
        W.camShakeT = 0.18; W.camShakeDur = 0.18;
        if (typeof beep === 'function') beep(780, 0.09, 0.04);
      }
    }

    // DFM engaged on an enemy -> notify server & immediately break/lockout enemy ASM for the rest of this turn!
    if (dfmActive && dfmTgt && (!prevDfm.active || prevDfm.tgt !== dfmTgt)) {
      if (dfmTgt.peerId && typeof MP !== 'undefined' && typeof MP.sendDfmEngage === 'function') {
        MP.sendDfmEngage(dfmTgt.peerId);
      }
      if (dfmTgt.asmActive) {
        dfmTgt.asmActive = false;
        dfmTgt.mpAsmLockedOutTurn = true;
        dfmTgt.mpAsmPullUpT = 999;
        pushMpBonus('⚡ ASM 강제 차단 (턴 봉쇄)', 150, '#7dff8a');
        if (typeof beep === 'function') beep(1180, 0.12, 0.05);
        call(W, `⚡ ASM 강제 차단! ${dfmTgt.callsign || '적기'} 중첩 소멸 · 이번 턴 ASM 사용 불가!`, '#7dff8a');
      }
    }

    if (dfmActive && dfmTgt) {
      // DFM 중인 타겟에 자동으로 레이더 STT 락온 부여 (수동 락온 불필요)
      if (P.radar && !P.ac.noRadar && P.radar.sensor !== 'OFF' && dfmTgt.id != null) {
        const R = P.radar;
        if (!R.tracks) R.tracks = {};
        if (!R.tracks[dfmTgt.id]) {
          R.tracks[dfmTgt.id] = { e: dfmTgt, pos: dfmTgt.pos.slice(), vel: (dfmTgt.vel || ZERO).slice(), age: 0, tws: true };
        } else {
          R.tracks[dfmTgt.id].e = dfmTgt;
          R.tracks[dfmTgt.id].pos = dfmTgt.pos.slice();
          R.tracks[dfmTgt.id].vel = (dfmTgt.vel || ZERO).slice();
          R.tracks[dfmTgt.id].age = 0;
          R.tracks[dfmTgt.id].tws = true;
        }
        R.tgt = dfmTgt.id;
        if (R.mode !== 'STT' || !isStt(P, dfmTgt.id)) {
          setStt(R, [dfmTgt.id]);
        }
      }
      const circleDur = roleProf.strictDfmAsm ? 2.6 : 2.1;
      circleProg = clamp(dfmHoldT / circleDur, 0, 1);
      redLock = circleProg >= 0.85;
      if (redLock && !prevDfm.redLock) {
        if (typeof window !== 'undefined' && window.SFX) window.SFX.playRedLock();
        else if (typeof beep === 'function') beep(1120, 0.10, 0.04);
      }
      // Hard-DFM pursuit assist: 적기가 좌우로 빠져도 꼬리 뒤까지 적극적으로 따라붙어 DFM/STT 유지
      if (P.w) {
        const leadPos = V.madd(dfmTgt.pos, dfmTgt.vel || ZERO, clamp(bestDist / 1100, 0.08, 0.50));
        const toLead = V.norm(V.sub(leadPos, P.pos));
        const localPitch = V.dot(toLead, P.u);
        const localYaw = V.dot(toLead, P.r);
        const stickMag = Math.hypot(inp.pitch || 0, inp.roll || 0);
        const assistGain = stickMag < 0.25 ? 3.4 : 1.45;
        P.w[0] += clamp(localPitch * assistGain, -1.45, 1.45) * dt * 2.6;
        P.w[1] += clamp(localYaw * assistGain, -1.20, 1.20) * dt * 2.4;
        // 적기가 좌우로 강하게 꺾을 때 내 기체 속도 벡터도 적기 후미(6시) 쪽으로 자연스럽게 끌려가며 추격
        if (P.vel && dfmTgt.pos) {
          const tailPt = V.madd(dfmTgt.pos, dfmTgt.f || P.f, -210);
          const toTailV = V.sub(tailPt, P.pos);
          const dTailV = V.len(toTailV);
          const curV = V.len(P.vel);
          if (dTailV > 60 && curV > 40) {
            const wantVDir = V.mul(toTailV, 1 / dTailV);
            const curVDir = V.mul(P.vel, 1 / curV);
            const pullK = clamp((stickMag < 0.25 ? 1.55 : 0.72) * dt, 0, 0.22);
            P.vel = V.mul(V.norm(V.add(V.mul(curVDir, 1 - pullK), V.mul(wantVDir, pullK))), curV);
          }
        }
        if (!inp.thrUp && !inp.thrDn && dfmTgt.vel) {
          const tgtSpd = V.len(dfmTgt.vel);
          if (curSpd > tgtSpd + 35) P.thr = Math.max(0.25, P.thr - 0.35 * dt);
          else if (curSpd < tgtSpd - 35) P.thr = Math.min(1.0, P.thr + 0.35 * dt);
        }
        if (redLock) {
          W.camShake = Math.max(W.camShake || 0, 0.18);
          W.camShakeT = Math.max(W.camShakeT || 0, 0.08);
          W.camShakeDur = Math.max(W.camShakeDur || 0.1, 0.1);
        }
      }
    }
    W.mpDfmState = {
      active: dfmActive,
      tgt: dfmTgt,
      ready: !dfmActive && !!readyTgt,
      readyTgt,
      holdT: dfmHoldT,
      circleProg,
      redLock,
      forcedCra,
      dist: bestDist,
      offDeg: bestOffDeg,
      strict: !!roleProf.strictDfmAsm,
    };
  }
  if (W.isTraining && typeof stepTrainingWorld === 'function') stepTrainingWorld(W, dt);
  else if (!W.isMultiplayer) stepMission(W, dt);
  if (typeof stepBlackbox === 'function') stepBlackbox(W, dt);
  if (typeof stepReplayRecorder === 'function') stepReplayRecorder(W, dt);
  checkSituationalTutorials(W);
  if (!W.isTraining && (W.over === 'CLEAR' || W.phase === 'CLEAR') && !W._clearRecorded) {
    W._clearRecorded = true;
    if (typeof recordWorldClear === 'function') recordWorldClear(W);
    const clrKp = typeof getMissionClearKpBonus === 'function' ? getMissionClearKpBonus(W) : 0;
    if (clrKp > 0 && typeof awardNationKillPoints === 'function' && P && P.ac) {
      const gained = awardNationKillPoints(P.ac, clrKp, W);
      if (gained && gained.amount > 0) {
        W.clearKpBonus = gained.amount;
        msg(W, `MISSION CLEAR BONUS: 국가 테크트리 +${gained.amount} KP 추가 지급!`, 6);
      }
    }
  }
  if (!W.isTraining && W.over && !W._apexLearned && typeof commitAiSortieLearning === 'function') {
    commitAiSortieLearning(W);
  }
  if (!W.isTraining && W.over && !W._replaySaved && typeof finalizeAndSaveSortieReplay === 'function') {
    finalizeAndSaveSortieReplay(W);
  }
}

function fireKh47(W) {
  const P = W.player; if (!P.alive) return;
  const S = typeof kh47Spec === 'function' ? kh47Spec(P) : KH47;
  const isYj21 = !!(S && S.isAntiShipBallistic);
  if ((P.st.kh47 || 0) <= 0) { msg(W, `${S.name} 소진`, 1.5); return; }
  let tgtPt = P.kh29Pt ? P.kh29Pt.slice() : null;
  if (!tgtPt && isYj21) {
    // YJ-21 극초음속 대함 탄도탄: 맵 핑이 없어도 전방/최근접 적 함선(항모·구축함)을 자동 표적화!
    const ships = (W.ground || []).filter((g) => g && g.alive && !g.friendly && g.kind === 'ship');
    if (ships.length) {
      ships.sort((a, b) => V.dist(P.pos, a.pos) - V.dist(P.pos, b.pos));
      tgtPt = ships[0].pos.slice();
    }
  }
  if (!tgtPt) { msg(W, `${S.name}: 맵(M)에서 타격 목표 지점을 먼저 지정하세요`, 2); return; }

  const rel47 = consumePylonStore(P, 'kh47', isYj21 ? 'yj21' : 'kh47', 0);
  const mnt47 = (typeof resolveWeaponLaunchMount === 'function') ? resolveWeaponLaunchMount(P, 'kh47', isYj21 ? 'yj21' : 'kh47', rel47, 0) : null;
  const m = {
    id: ++_id, type: 'kh47', name: S.name, spec: S, owner: P,
    hp: S.hp || 90, hpMax: S.hp || 90, radius: 5, hitRadius: 2.5,
    spiralPhase: rnd() * Math.PI * 2,
    pos: mnt47 ? mnt47.pos : V.madd(V.madd(P.pos, P.f, 10), P.u, -1.0),
    vel: V.add(V.madd(P.vel, P.f, 50 + ((typeof calcSupersonicLaunchBonus === 'function' ? calcSupersonicLaunchBonus(P.ac, V.len(P.vel), P.pos[1]).bonusVel : 0) * 1.5)), mnt47 ? (mnt47.ejectVel || [0, 0, 0]) : [0, 0, 0]),
    mountType: mnt47 ? mnt47.mountType : 'centerline', stationId: mnt47 ? mnt47.stationId : null,
    target: tgtPt, t: 0, alive: true,
    phase: 'CLIMB',
    trail: [],
  };
  W.kh47s.push(m); P.st.kh47--;
  consumeAsmSpeedBoost(W);
  W.stats.launched++; if (W.stats && W.stats.shotsFired) W.stats.shotsFired.kh47++;
  call(W, isYj21 ? 'YJ-21 HYPERSONIC ASBM AWAY' : 'Kh-47M2 KINZHAL AWAY', isYj21 ? '#ff7043' : '#fa5');
  msg(W, isYj21
    ? 'YJ-21 공중발사 극초음속 대함 탄도탄 발사! 마하 8+ 급강하로 적 함대를 강타합니다'
    : 'Kh-47M2 킨잘 발사 - 고고도 상승 후 종말 나선 회피 기동으로 극초음속 급강하합니다', 4);
}

function kh47Explode(W, a, pos) {
  a.alive = false;
  const S = a.spec || KH47;
  W.fx.push({ type: 'boom', pos: pos.slice(), t: 0, big: true });
  const pool = [...W.bombers, ...W.escorts, ...W.ground, ...((W.stonehenge && W.stonehenge.alive) ? (W.stonehenge.parts || []).filter((p) => p.alive) : []), ...W.allies];
  let hit = 0;
  for (const A of pool) {
    if (!A.alive) continue;
    if (V.dist(A.pos, pos) > (S.radius || KH47.radius) + (A.radius || 0)) continue;
    const matchMul = (typeof getWeaponMatchupMul === 'function') ? getWeaponMatchupMul(S.isAntiShipBallistic ? 'yj21' : 'kh47', A) : 1.0;
    const shipBonus = (S.isAntiShipBallistic && (A.kind === 'ship' || A.isSubPart)) ? 1.55 : 1.0;
    hurt(W, A, (S.dmg || KH47.dmg) * matchMul * shipBonus, S.name); if (!A.friendly) hit++;
  }
  if (hit > 0 && W.stats && W.stats.hits) W.stats.hits.kh47++;
  if (!hit) msg(W, KH47.name + ' 목표 주변 낙하 폭발', 3);
}

function stepKh47Missile(W, a, dt) {
  a.t += dt;
  const prevPos = a.pos.slice();
  let spd = V.len(a.vel) || 1, dir = V.mul(a.vel, 1 / spd);

  const dx = a.target[0] - a.pos[0], dz = a.target[2] - a.pos[2];
  const horizDist = Math.hypot(dx, dz);
  const horizDir = horizDist > 1 ? [dx / horizDist, 0, dz / horizDist] : [dir[0], 0, dir[2]];

  if (a.phase === 'CLIMB') {
    // 표적 방향으로 전진하며 약 55도 각도로 성층권(30,000m)까지 급상승
    const wantDir = V.norm([horizDir[0] * 0.57, 0.82, horizDir[2] * 0.57]);
    const ang = Math.acos(clamp(V.dot(dir, wantDir), -1, 1));
    const maxTurn = (KH47.turn || 65) * D2R * dt;
    dir = ang <= maxTurn ? wantDir : rotV(dir, V.norm(V.cross(dir, wantDir)), maxTurn);
    spd = Math.min(KH47.speed, spd + KH47.accel * dt);

    if (a.pos[1] >= KH47.cruiseAlt) {
      a.phase = 'CRUISE';
    } else if (horizDist <= (KH47.diveDist || 22000)) {
      a.phase = 'DIVE';
    }
  } else if (a.phase === 'CRUISE') {
    // 고도 30,000m에서 마하 9(3000m/s)로 수평 순항 비행하다가 목표 수평거리 22km 이내 진입 시 급강하 전환
    const vy = clamp((KH47.cruiseAlt - a.pos[1]) * 2.0, -200, 200);
    const wantDir = V.norm([horizDir[0], vy / Math.max(spd, 1), horizDir[2]]);
    const ang = Math.acos(clamp(V.dot(dir, wantDir), -1, 1));
    const maxTurn = (KH47.turn || 65) * D2R * dt;
    dir = ang <= maxTurn ? wantDir : rotV(dir, V.norm(V.cross(dir, wantDir)), maxTurn);
    spd = Math.min(KH47.speed, spd + KH47.accel * dt);

    if (horizDist <= (KH47.diveDist || 22000)) {
      a.phase = 'DIVE';
    }
  } else {
    // 종말 단계(DIVE): 30,000m 고도에서 급강하하며 12km 이하 밀집 대기권 진입 시 공력 감속(마하 4.6 ≈ 1550m/s) + 준탄도 고속 S자 회피 기동
    const targetSpot = [a.target[0], terrainH(a.target[0], a.target[2]), a.target[2]];
    const toTgt = V.sub(targetSpot, a.pos), d3d = V.len(toTgt) || 1;
    const baseDir = V.mul(toTgt, 1 / d3d);
    const rt = V.norm(V.cross([0, 1, 0], baseDir)), up = V.cross(baseDir, rt);
    // 목표 거리 800m~3000m 구간까지 준탄도 S자 회피 유지 후 마지막 800m에서 탄착점으로 수렴
    const env = clamp((d3d - 800) / 2200, 0, 1);
    const amp = (KH47.spiralAmp || 280) * env;
    const angS = a.t * (KH47.spiralFreq || 2.2) + (a.spiralPhase || 0);
    const spiralOffset = V.add(V.mul(rt, Math.cos(angS) * amp), V.mul(up, Math.sin(angS) * amp * 0.55));
    const aimSpot = V.add(targetSpot, spiralOffset);

    const wantDir = V.norm(V.sub(aimSpot, a.pos));
    const ang = Math.acos(clamp(V.dot(dir, wantDir), -1, 1));
    const maxTurn = (KH47.turn || 65) * 1.4 * D2R * dt;
    dir = ang <= maxTurn ? wantDir : rotV(dir, V.norm(V.cross(dir, wantDir)), maxTurn);
    const decelAlt = KH47.decelAlt || 12000;
    const altFrac = clamp(a.pos[1] / decelAlt, 0, 1);
    const diveMaxSpd = (KH47.speedLow || 1550) + (KH47.speed - (KH47.speedLow || 1550)) * altFrac;
    if (spd > diveMaxSpd) spd = Math.max(diveMaxSpd, spd - 260 * dt);
    else spd = Math.min(diveMaxSpd, spd + KH47.accel * 1.2 * dt);
  }

  a.vel = V.mul(dir, spd);
  a.pos = V.madd(a.pos, a.vel, dt);

  if (((a.t * 20) | 0) !== (((a.t - dt) * 20) | 0)) {
    a.trail.push(a.pos.slice());
    if (a.trail.length > 50) a.trail.shift();
  }

  // 초속 3000m/s(프레임당 50m 이동)에서도 목표를 뚫고 지나치지 않도록 선분 최근접(스윕) + 지면 보간 판정 적용
  const targetSpot = [a.target[0], terrainH(a.target[0], a.target[2]), a.target[2]];
  const scTgt = segClosest(V.sub(targetSpot, prevPos), V.mul(a.vel, -1), dt);
  if (a.phase === 'DIVE' && scTgt.dist <= 40) {
    kh47Explode(W, a, targetSpot);
    return;
  }
  const gh = terrainH(a.pos[0], a.pos[2]);
  if (a.pos[1] <= gh) {
    const h0 = Math.max(0, prevPos[1] - terrainH(prevPos[0], prevPos[2]));
    const h1 = a.pos[1] - gh;
    const frac = h0 > h1 ? clamp(h0 / (h0 - h1), 0, 1) : 1;
    const hitPos = V.madd(prevPos, V.sub(a.pos, prevPos), frac);
    kh47Explode(W, a, Math.hypot(hitPos[0] - targetSpot[0], hitPos[2] - targetSpot[2]) < 75 ? targetSpot : hitPos);
    return;
  }

  if (a.t > KH47.life) { a.alive = false; msg(W, KH47.name + ' 연료 소진', 2); }
}

function initMission3Fleet(W) {
  const P = W.player;
  P.pos = MISSION3_FLEET.start.slice();
  P.vel = [0, 0, 220]; P.f = [0, 0, 1]; P.r = [1, 0, 0]; P.u = [0, 1, 0]; P.w = [0, 0, 0];
  P.onGround = false; P.gear = false; P.thr = 0.75;
  if (P.hasAshm) P.wsel = 9;
  W.ground = []; W.escorts = []; W.bombers = []; W.ashms = [];
  W.fleetAlert = false; W.fleetReinfT = 0; W.fleetInited = true; W.cvnSunkMsg = false;
  // 미션 4(해상 함대 돌파) 아군 항공모함 배치: 공중 재보급 대신 항모 착함으로만 보급·수리 가능!
  W.carrier = {
    id: ++_id, kind: 'carrier', name: '아군 항공모함 (CVN)',
    alive: true, hp: 5000, hpMax: 5000,
    pos: [0, 0, -24000], f: [0, 0, 1],
  };

  const fc = MISSION3_FLEET.fleetCenter;
  const shipProf = typeof resolveShipProfileForWorld === 'function' ? resolveShipProfileForWorld(W) : null;
  const shipHpMul = shipProf ? shipProf.hpMul : 1.0;
  const isWw2Fleet = !!(shipProf && shipProf.ww2Fleet);
  for (const s of MISSION3_FLEET.ships) {
    const spec = SHIPS[s.type];
    const korName = isWw2Fleet
      ? (s.type === 'ddg' ? '플레처급 구축함 (WWII)' : s.type === 'cg' ? '볼티모어급 중순양함 (WWII)' : '에식스급 항공모함 (WWII)')
      : (s.type === 'ddg' ? '캅카스급 구축함' : s.type === 'cg' ? '스푸트니크급 방공순양함' : 'ESF 기함 항공모함');
    const scaledHp = Math.round(spec.hp * shipHpMul);
    W.ground.push({
      id: ++_id, kind: 'ship', shipType: s.type, name: korName, eraTier: shipProf ? shipProf.tier : null,
      side: 1, alive: true, hp: scaledHp, hpMax: scaledHp, radius: spec.radius,
      pos: [fc[0] + s.dx, 0, fc[2] + s.dz], vel: [0, 0, 0],
      state: 'IDLE', lockT: 0, reloadT: 1.5, stock: isWw2Fleet ? 0 : spec.samStock,
      samBurstLeft: 0, samBurstT: 0, samBurstTgt: null,
      essmState: 'IDLE', essmLockT: 0, essmReloadT: 1.0, essmStock: isWw2Fleet ? 0 : (spec.essmStock || 0),
      essmBurstLeft: 0, essmBurstT: 0, essmBurstTgt: null, essmTgt: null,
      ciwsMounts: spec.ciwsMounts || 1, ciwsAmmo: spec.ciwsAmmo, burstT: 0, coolT: 0, gunAcc: 0, rtick: 0, blockT: 0, zeroT: 0, lost: 0
    });
  }

  // 텐그리 스카이레이더 선봉 편대 3기(칸, 신풍, 신수) 초기 스폰
  const tengriDefs = [
    { callsign: "텐그리 1 '칸'", dx: 0, dz: -12000, alt: 1200, isKhan: true, hp: isWw2Fleet ? 110 : 220 },
    { callsign: "텐그리 2 '신풍'", dx: -1800, dz: -10500, alt: 900, isKhan: false, hp: isWw2Fleet ? 80 : 150 },
    { callsign: "텐그리 3 '신수'", dx: 1800, dz: -10500, alt: 900, isKhan: false, hp: isWw2Fleet ? 80 : 150 },
  ];
  for (let i = 0; i < tengriDefs.length; i++) {
    const td = tengriDefs[i];
    const sp = [fc[0] + td.dx, td.alt, fc[2] + td.dz];
    const dir = [0, 0, -1];
    const rCode = isWw2Fleet
      ? (i === 0 ? 'm19' : 'm17')
      : (typeof resolveEnemyCodeForWorld === 'function' ? resolveEnemyCodeForWorld(W, '18', { isAce: !!td.isKhan, slotIdx: i, waveKey: 'm4_tengri' }) : '18');
    const e = mkEscort(rCode, sp, i % 2 ? 1 : -1, dir);
    e.hfwd = dir; e.hside = [-dir[2], 0, dir[0]]; e.hunt = true;
    e.hp = e.hpMax = td.isKhan ? td.hp : e.hp; e.gMax = (ENEMY_TYPES[rCode] || ENEMY_TYPES['18']).g;
    e.isTengri = true; e.isKhan = td.isKhan; if (td.isKhan) e.isFlightLead = true; e.callsign = td.callsign;
    W.escorts.push(e);
  }

  msg(W, isWw2Fleet
    ? '미션 4 (2차대전 함대 클래식): SAM 없는 2차대전기 함대 출현! 기총·로켓·폭탄으로 함대를 격파하고 항모/섬 활주로에서 보급하세요!'
    : `미션 4: 고래 사냥 작전 — 함재기 전용 출격! 맵(M) 남쪽 아군 항공모함 또는 섬 육상 활주로에 착륙하여 보급·수리가 가능합니다. ${ashmName(P.ac)}(Key 9)로 적 함대를 격파하세요!`, 8);
}

function stepMission3Fleet(W, dt) {
  if (!W.fleetInited) initMission3Fleet(W);
  const P = W.player;
  const ships = W.ground.filter((g) => g.kind === 'ship');
  const aliveShips = ships.filter((g) => g.alive);
  const sunkCount = ships.length - aliveShips.length;
  const cvnAlive = aliveShips.find((s) => s.shipType === 'cvn');
  if (sunkCount >= 3 && (!W.checkpoint || !W.checkpoint.saved) && typeof saveCheckpoint === 'function') {
    saveCheckpoint(W, '적 함선 3척 격침 완료');
  }

  // 공중 재보급 라인 제거: 이제 남쪽 아군 항공모함(W.carrier)에 착함(어레스팅 와이어 포착)해야만 보급 및 수리 진행!

  // 항공모함 격침 시 추가 함재기 증원 중단 안내
  if (!cvnAlive && !W.cvnSunkMsg && ships.some((s) => s.shipType === 'cvn')) {
    W.cvnSunkMsg = true;
    call(W, 'CARRIER SUNK - NO MORE REINFORCEMENTS', '#7dff8a');
    msg(W, '적 항공모함 격침 확인! 함재기 증원과 10km 이내 ESSM 방공망이 무력화되었습니다!', 6);
    if (typeof triggerScenarioEvent === 'function') triggerScenarioEvent(W, 'cvnSunk');
  }

// 방공망 미가동(대기) 상태에서도 플레이어가 30km 이내로 접근하면 경고 목적으로 SAM 발사 준비(락온)를 건다 (Kh-31P 역추적 가능)
  const warnR = MISSION3_FLEET.warnLockRange || 30000;
  let warnCount = 0;
  if (!W.fleetAlert && P.alive) {
    for (const s of aliveShips) {
      const ant = [s.pos[0], s.pos[1] + SHIP_SAM.antennaH, s.pos[2]];
      const dp = V.dist(ant, P.pos), agl = P.pos[1] - terrainH(P.pos[0], P.pos[2]);
      if (!isStealthBlocked(s, P) && dp <= warnR && agl >= SHIP_SAM.minAGL && hasLOS(ant, P.pos)) {
        s.state = 'LOCK'; s.samTgt = P; warnCount++;
      } else {
        s.state = 'IDLE'; s.samTgt = null;
      }
    }
    if (warnCount > 0 && !W.fleetWarnMsg) {
      W.fleetWarnMsg = true;
      call(W, 'WARNING - FLEET SAM LOCK (30KM)', '#fa4');
      msg(W, '경고: 적 함대 30km 반경 진입! 적함이 접근 차단 경고용 SAM 락온(발사 준비)을 걸었습니다! (Kh-31P 사격 가능)', 5);
      if (typeof triggerScenarioEvent === 'function') triggerScenarioEvent(W, 'fleetWarn30km');
    } else if (warnCount === 0) {
      W.fleetWarnMsg = false;
    }
  }

  // 적함이 1척 이상 격침되거나 미사일(하푼/Kh-35/Kh-31P 10km 이내, Kh-47M2 55km 이내)이 접근하면 방공망 본격 가동
  const incomingMsl = aliveShips.some((s) =>
    (W.ashms || []).some((m) => m.alive && V.dist(s.pos, m.pos) <= SHIP_ESSM.ashmLockRange) ||
    (W.kh31ps || []).some((m) => m.alive && V.dist(s.pos, m.pos) <= SHIP_ESSM.ashmLockRange) ||
    (W.kh69s || []).some((m) => m.alive && V.dist(s.pos, m.pos) <= SHIP_ESSM.ashmLockRange) ||
    (W.sdbs || []).some((m) => m.alive && V.dist(s.pos, m.pos) <= SHIP_ESSM.ashmLockRange * ((m.spec && m.spec.samDetectMul != null) ? m.spec.samDetectMul : 1.0)) ||
    (W.kh47s || []).some((m) => m.alive && V.dist(s.pos, m.pos) <= SHIP_SAM.kh47LockRange)
  );
  if ((sunkCount >= 1 || incomingMsl) && !W.fleetAlert) {
    W.fleetAlert = true;
    W.fleetReinfT = sunkCount >= 1 ? 0.1 : MISSION3_FLEET.reinforceInterval;
    call(W, 'FLEET ALERT - AIR DEFENSE ACTIVE', '#f44');
    msg(W, '함대 방공망 가동! 10km 바깥은 SM-2ER(3점사), 10km 이내는 항모 ESSM 및 다연장 CIWS가 요격합니다!', 6);
    if (typeof triggerScenarioEvent === 'function') triggerScenarioEvent(W, 'fleetAlert');
  }

  if (W.fleetAlert && !W.over) {
    if (cvnAlive) {
      W.fleetReinfT -= dt;
      if (W.fleetReinfT <= 0) {
        W.fleetReinfT = MISSION3_FLEET.reinforceInterval;
        const refPos = cvnAlive.pos;
        for (let i = 0; i < 2; i++) {
          const sp = [refPos[0] + (i === 0 ? -600 : 600), 2500, refPos[2]];
          const dir = V.norm(V.sub(P.pos, sp));
          const baseCode = i === 0 ? '18' : '33';
          const rCode = typeof resolveEnemyCodeForWorld === 'function' ? resolveEnemyCodeForWorld(W, baseCode, { slotIdx: i, waveKey: 'm4_cvn_' + Math.floor(W.t) }) : baseCode;
          const e = mkEscort(rCode, sp, i % 2 ? 1 : -1, dir);
          e.hfwd = dir; e.hside = [-dir[2], 0, dir[0]]; e.hunt = true; e.hpMax = e.hp; e.gMax = (ENEMY_TYPES[rCode] || ENEMY_TYPES['18']).g;
          if (i === 0) {
            e.isFlightLead = true;
            e.callsign = ((ENEMY_TYPES[rCode] && ENEMY_TYPES[rCode].name) || rCode) + ' [LEAD]';
          }
          W.escorts.push(e);
        }
        call(W, 'BANDIT REINFORCEMENT', '#fa4');
        msg(W, '적 항공모함에서 F/A-18E 요격기 2기가 증원되었습니다! (2분 주기)', 4);
      }
    }

    for (const s of aliveShips) stepShipDefense(W, s, dt);
  }

  if (!W.over && aliveShips.length === 0) {
    W.phase = 'CLEAR'; W.over = 'CLEAR';
    call(W, 'MISSION ACCOMPLISHED', '#5f5');
    msg(W, '적 해상 함대 전멸 - MISSION 4 CLEAR!', 10);
  }
}

function stepShipDefense(W, s, dt) {
  const P = W.player, rm = DIFF.rangeMul || 1;
  const shipProf = typeof resolveShipProfileForWorld === 'function' ? resolveShipProfileForWorld(W) : null;
  const sSam = shipProf ? shipProf.sam : SHIP_SAM;
  const sEssm = shipProf ? shipProf.essm : SHIP_ESSM;
  const sCiws = shipProf ? shipProf.ciws : CIWS;
  const wShipSam = shipProf ? shipProf.shipSamWpn : WPN.shipSam;
  const wEssm = shipProf ? shipProf.essmWpn : WPN.essm;

  if (isTestCeasefire(W)) {
    // ?test 모드: 적 함선이 레이더 LOCK 전파는 방사(대레이더 미사일 역추적 테스트 가능)하되 실제 미사일·CIWS는 발사하지 않음
    const ant = [s.pos[0], s.pos[1] + sSam.antennaH, s.pos[2]];
    if (P && P.alive && !isStealthBlocked(s, P) && V.dist(ant, P.pos) <= sSam.lockRange * rm) {
      s.state = 'LOCK'; s.samTgt = P;
    } else {
      s.state = 'IDLE'; s.samTgt = null;
    }
    s.samBurstLeft = 0; s.essmBurstLeft = 0;
    return;
  }
  const ant = [s.pos[0], s.pos[1] + sSam.antennaH, s.pos[2]];

  // 미사일에 현재 배정된 요격 미사일(비행 중 + 점사 대기 중) 수 집계
  const countAssignedSams = (m, wpnFilter) => {
    let cnt = 0;
    for (const sm of (W.sams || [])) {
      if (sm.alive && !sm.lost && sm.orig === m && (!wpnFilter || sm.w === wpnFilter)) cnt++;
    }
    for (const sh of W.ground) {
      if (!sh.alive || sh.kind !== 'ship') continue;
      if ((!wpnFilter || wpnFilter === wShipSam) && sh.samBurstLeft > 0 && sh.samBurstTgt === m) cnt += sh.samBurstLeft;
      if ((!wpnFilter || wpnFilter === wEssm) && sh.essmBurstLeft > 0 && sh.essmBurstTgt === m) cnt += sh.essmBurstLeft;
    }
    return cnt;
  };

  // --- 0. 진행 중인 장거리 함대공(SM-1/SM-2ER) 점사(Burst) 발사 처리 ---
  if (s.samBurstLeft > 0) {
    s.samBurstT -= dt;
    if (s.samBurstT <= 0) {
      const bTgt = (s.samBurstTgt && s.samBurstTgt.alive) ? s.samBurstTgt : (P.alive ? P : null);
      const dTgt = bTgt ? V.dist(ant, bTgt.pos) : 0;
      if (bTgt && s.stock > 0 && dTgt >= sSam.minRange) {
        s.stock--;
        s.samBurstLeft--;
        s.samBurstT = sSam.burstGap || 0.22;
        const shotIdx = (sSam.salvo || 3) - s.samBurstLeft;
        const isMsl = bTgt !== P;
        const baseDir = V.norm(V.sub(bTgt.pos, ant));
        const loftUp = isMsl ? 0.04 : clamp(dTgt / 25000, 0.05, 0.38);
        const dir = V.norm(V.add(baseDir, [rsym(0.015), loftUp + shotIdx * 0.015, rsym(0.015)]));
        W.sams.push({
          id: ++_id, site: s, w: wShipSam, tgt: bTgt, orig: bTgt,
          pos: [ant[0] + (shotIdx - 2) * 3, ant[1] + 2, ant[2]], vel: V.mul(dir, 140),
          t: 0, tick: 0.1, alive: true, lost: false, active: isMsl && dTgt <= wShipSam.seekerRange, radiating: bTgt === P, supT: 0, zeroP: 0, trail: [], la: 0
        });
        W.stats.samLaunched = (W.stats.samLaunched || 0) + 1;
        if (W.stats && W.stats.enemySamFired) W.stats.enemySamFired.sm2++;
      } else {
        s.samBurstLeft = 0;
      }
    }
  }

  // --- 1. 장거리 함대공 표적 선정 ---
  s.reloadT = Math.max(0, s.reloadT - dt);
  let samTgt = null, bestScore = Infinity;

  // (a) Kh-47M2 킨잘 요격 배정
  for (const m of (W.kh47s || [])) {
    if (!m.alive) continue;
    const dm = V.dist(ant, m.pos);
    if (dm <= sSam.kh47LockRange * rm && dm >= sSam.minRange && hasLOS(ant, m.pos)) {
      const assigned = countAssignedSams(m, wShipSam);
      if (assigned >= 3) continue;
      const score = dm + assigned * 25000;
      if (score < bestScore) { samTgt = m; bestScore = score; }
    }
  }
  // (b) 플레이어 기체 조준 (스텔스 모드 기체는 SAM 락온 불가)
  if (!samTgt && P.alive && !isStealthBlocked(s, P)) {
    const dp = V.dist(ant, P.pos), agl = P.pos[1] - terrainH(P.pos[0], P.pos[2]);
    if (dp <= sSam.searchRange * rm && dp >= sSam.minRange && agl >= sSam.minAGL && hasLOS(ant, P.pos)) {
      samTgt = P;
    }
  }

  if (s.stock > 0 && samTgt) {
    const dTgt = V.dist(ant, samTgt.pos);
    const isMsl = samTgt !== P;
    const lockLim = (isMsl ? sSam.kh47LockRange : sSam.lockRange) * rm;
    if (dTgt <= lockLim && dTgt >= sSam.minRange) {
      const effShipLockTime = sSam.lockTime * (DIFF.samLockMul || 1.0);
      const effShipReload = sSam.reload * (DIFF.samReloadMul || 1.0);
      if (s.samTgt !== samTgt) { s.samTgt = samTgt; s.lockT = isMsl ? effShipLockTime * 0.6 : 0; }
      s.state = 'LOCK'; s.lockT += dt;
      if (s.lockT >= effShipLockTime && s.reloadT <= 0 && (!s.samBurstLeft || s.samBurstLeft <= 0)) {
        s.lockT = 0; s.reloadT = effShipReload;
        const maxSalvo = Math.min(sSam.salvo || 3, DIFF.shipSalvoMax || 3);
        const salvo = Math.min(maxSalvo, s.stock);
        s.samBurstLeft = salvo;
        s.samBurstT = 0;
        s.samBurstTgt = samTgt;
        if (isMsl) {
          call(W, `${wShipSam.name} ${salvo}-BURST INTERCEPT`, '#fa4');
          msg(W, `${s.name}에서 ${samTgt.name} 요격용 ${wShipSam.name} ${salvo}점사 발사!`, 2.5);
        } else {
          call(W, `FLEET ${wShipSam.name} ${salvo}-BURST`, '#f44');
          msg(W, `${s.name}에서 장거리 함대공 미사일 ${wShipSam.name} ${salvo}점사 발사`, 2.5);
        }
      }
    } else {
      s.state = 'SEARCH'; s.lockT = 0;
    }
  } else {
    s.state = 'IDLE'; s.lockT = 0; s.samTgt = null;
  }

  // --- 1-B. 항공모함(CVN) 전용 근거리 방공망 (Sea Sparrow / RIM-162 ESSM) ---
  if (s.essmStock > 0 || s.essmBurstLeft > 0) {
    const eAnt = [s.pos[0], s.pos[1] + sEssm.antennaH, s.pos[2]];
    if (s.essmBurstLeft > 0) {
      s.essmBurstT -= dt;
      if (s.essmBurstT <= 0) {
        const bTgt = (s.essmBurstTgt && s.essmBurstTgt.alive) ? s.essmBurstTgt : null;
        const dTgt = bTgt ? V.dist(eAnt, bTgt.pos) : Infinity;
        if (bTgt && s.essmStock > 0 && dTgt <= sEssm.lockRange && dTgt >= sEssm.minRange) {
          s.essmStock--;
          s.essmBurstLeft--;
          s.essmBurstT = sEssm.burstGap || 0.18;
          const shotIdx = (sEssm.salvo || 2) - s.essmBurstLeft;
          const baseDir = V.norm(V.sub(bTgt.pos, eAnt));
          const dir = V.norm(V.add(baseDir, [rsym(0.015), 0.05 + shotIdx * 0.015, rsym(0.015)]));
          W.sams.push({
            id: ++_id, site: s, w: wEssm, tgt: bTgt, orig: bTgt,
            pos: [eAnt[0] + (shotIdx === 1 ? -4 : 4), eAnt[1] + 2, eAnt[2]], vel: V.mul(dir, 160),
            t: 0, tick: 0.1, alive: true, lost: false, active: true, radiating: bTgt === P, supT: 0, zeroP: 0, trail: [], la: 0
          });
          W.stats.samLaunched = (W.stats.samLaunched || 0) + 1;
          if (W.stats && W.stats.enemySamFired) W.stats.enemySamFired.essm++;
        } else {
          s.essmBurstLeft = 0;
        }
      }
    }

    s.essmReloadT = Math.max(0, (s.essmReloadT || 0) - dt);
    let essmTgt = null, essmBest = Infinity;

    for (const m of (W.ashms || [])) {
      if (!m.alive) continue;
      const dm = V.dist(eAnt, m.pos);
      if (dm <= sEssm.ashmLockRange && dm >= sEssm.minRange && hasLOS(eAnt, m.pos)) {
        const assigned = countAssignedSams(m, wEssm);
        if (assigned >= 1) continue;
        const score = dm + assigned * 8000;
        if (score < essmBest) { essmTgt = m; essmBest = score; }
      }
    }
    if (!essmTgt) {
      for (const m of [...(W.kh31ps || []), ...(W.kh69s || []), ...(W.sdbs || []), ...(W.kh47s || [])]) {
        if (!m.alive) continue;
        const dm = V.dist(eAnt, m.pos);
        const samMul = (m.spec && m.spec.samDetectMul != null) ? m.spec.samDetectMul : 1.0;
        if (dm <= sEssm.kh47LockRange * samMul && dm >= sEssm.minRange && hasLOS(eAnt, m.pos)) {
          const assigned = countAssignedSams(m, wEssm);
          if (assigned >= (m.type === 'kh47' ? 2 : 1)) continue;
          const score = dm + assigned * 8000;
          if (score < essmBest) { essmTgt = m; essmBest = score; }
        }
      }
    }
    if (!essmTgt && P.alive && !isStealthBlocked(s, P)) {
      const dp = V.dist(eAnt, P.pos), agl = P.pos[1] - terrainH(P.pos[0], P.pos[2]);
      if (dp <= sEssm.lockRange && dp >= sEssm.minRange && agl >= sEssm.minAGL && hasLOS(eAnt, P.pos)) {
        essmTgt = P;
      }
    }

    if (s.essmStock > 0 && essmTgt) {
      const isMsl = essmTgt !== P;
      if (s.essmTgt !== essmTgt) { s.essmTgt = essmTgt; s.essmLockT = isMsl ? sEssm.lockTime * 0.5 : 0; }
      s.essmState = 'LOCK'; s.essmLockT += dt;
      if (s.essmLockT >= sEssm.lockTime && s.essmReloadT <= 0 && (!s.essmBurstLeft || s.essmBurstLeft <= 0)) {
        s.essmLockT = 0; s.essmReloadT = sEssm.reload;
        const salvo = Math.min(sEssm.salvo || 2, s.essmStock);
        s.essmBurstLeft = salvo;
        s.essmBurstT = 0;
        s.essmBurstTgt = essmTgt;
        if (isMsl) {
          call(W, `CARRIER ${wEssm.name} INTERCEPT`, '#fa4');
          msg(W, `${s.name}에서 근거리 접근 ${essmTgt.name} 요격용 ${wEssm.name} ${salvo}발 발사!`, 2.5);
        } else {
          call(W, `CARRIER ${wEssm.name} LAUNCH`, '#f44');
          msg(W, `${s.name}에서 근거리 방공 미사일(${wEssm.name}) ${salvo}발 발사!`, 2.5);
        }
      }
    } else {
      s.essmState = 'IDLE'; s.essmLockT = 0; s.essmTgt = null;
    }
  }

  // --- 2. 다연장 CIWS (항모 3개 / 순양 2개 / 구축 1개 장착): 포탑별 독립 리드 사격 및 표적 분산 ---
  const mounts = s.ciwsMounts || (SHIPS[s.shipType] && SHIPS[s.shipType].ciwsMounts) || 1;
  const inRangeAshms = [];
  for (const m of [...(W.ashms || []), ...(W.kh31ps || []), ...(W.kh69s || []), ...(W.sdbs || []), ...(W.agms || []), ...(W.kh59s || []), ...(W.kh29s || [])]) {
    if (!m.alive) continue;
    const dm = V.dist(s.pos, m.pos);
    const ciwsMul = (m.spec && m.spec.ciwsInterceptMul != null) ? m.spec.ciwsInterceptMul : 1.0;
    if (dm <= sCiws.range * rm * ciwsMul && dm >= sCiws.minRange) inRangeAshms.push({ m, dm });
  }
  inRangeAshms.sort((a, b) => a.dm - b.dm);

  const playerInRange = P.alive && V.dist(s.pos, P.pos) <= sCiws.range * rm && V.dist(s.pos, P.pos) >= sCiws.minRange;
  const hasCiwsTgt = inRangeAshms.length > 0 || playerInRange;

  if (s.ciwsAmmo > 0 && hasCiwsTgt) {
    if (s.coolT > 0) {
      s.coolT -= dt;
    } else {
      s.burstT += dt;
      s.gunAcc += sCiws.rate * dt;
      while (s.gunAcc >= 1 && s.ciwsAmmo > 0) {
        s.gunAcc -= 1;
        for (let mIdx = 0; mIdx < mounts && s.ciwsAmmo > 0; mIdx++) {
          s.ciwsAmmo--;
          const zOff = mounts === 1 ? 0 : (mIdx - (mounts - 1) / 2) * 28;
          const xOff = mounts === 3 && mIdx === 1 ? 10 : 0;
          const gunPos = [s.pos[0] + xOff, s.pos[1] + 12, s.pos[2] + zOff];
          let cTgt = P, cDist = V.dist(gunPos, P.pos);
          if (inRangeAshms.length > 0) {
            const pick = inRangeAshms[(s.id + mIdx) % inRangeAshms.length];
            cTgt = pick.m; cDist = V.dist(gunPos, cTgt.pos);
          }
          const cStealthMul = (cTgt !== P && cTgt.spec && cTgt.spec.ciwsInterceptMul) ? (1 / Math.max(0.25, cTgt.spec.ciwsInterceptMul)) : 1.0;
          const aaDisp = DIFF.aaDispMul || 1.0;
          const spread = (cTgt === P ? sCiws.sigma * aaDisp : ((sCiws.sigmaMsl || 0.022) * cStealthMul));
          const tof = cDist / sCiws.muzzle;
          const lead = V.madd(cTgt.pos, cTgt.vel, tof); lead[1] += 0.5 * G0 * tof * tof;
          const aimDir = V.norm(V.sub(lead, gunPos));
          const jit = [rsym(spread), rsym(spread), rsym(spread)];
          const fireDir = V.norm(V.add(aimDir, jit));
          W.bullets.push({
            pos: gunPos,
            vel: V.mul(fireDir, sCiws.muzzle),
            t: 0, life: sCiws.life, side: 1, dmg: sCiws.dmg, isCiws: true, alive: true, src: `${s.name} CIWS #${mIdx + 1}`
          });
        }
      }
      if (s.burstT >= sCiws.burstOn) { s.burstT = 0; s.coolT = sCiws.burstOff; s.gunAcc = 0; }
    }
  } else {
    s.burstT = 0; s.gunAcc = 0;
  }
}

function fireAshm(W) {
  const P = W.player; if (!P.alive) return;
  const name = ashmName(P.ac);
  if ((P.st.ashm || 0) <= 0) { msg(W, `${name} 소진`, 1.5); return; }
  let launchWaypoint = P.kh29Pt ? P.kh29Pt.slice() : null;
  if (!launchWaypoint && W.isMultiplayer && W.mpConquestIsNaval) {
    // Auto-designate closest hostile Escort Destroyer, or hostile Flagship Carrier if escorts are cleared
    const hostileShips = (W.ground || []).filter((g) => g.alive && g.kind === 'ship' && !g.friendly);
    const escorts = hostileShips.filter((g) => g.mpEscortId);
    const pool = escorts.length ? escorts : hostileShips;
    if (pool.length) {
      pool.sort((a, b) => V.dist(P.pos, a.pos) - V.dist(P.pos, b.pos));
      launchWaypoint = [pool[0].pos[0], 0, pool[0].pos[2]];
    }
  }
  if (!launchWaypoint) { msg(W, `${name}: 맵(M)에서 함선 위치에 핑을 표시할 것`, 2); return; }

  const S = typeof ashmSpec === 'function' ? ashmSpec(P.ac) : ASHM;
  const sideAs = (P.bombSide = -(P.bombSide || 1));
  const relAs = consumePylonStore(P, 'ashm', 'ashm', sideAs);
  const mntAs = (typeof resolveWeaponLaunchMount === 'function') ? resolveWeaponLaunchMount(P, 'ashm', 'ashm', relAs, sideAs) : null;
  const m = {
    id: ++_id, type: 'ashm', name, spec: S, owner: P,
    hp: S.hp || 120, hpMax: S.hp || 130, radius: 5, hitRadius: 2,
    weavePhase: rnd() * Math.PI * 2,
    pos: mntAs ? mntAs.pos : V.madd(V.madd(P.pos, P.f, 8), P.u, -1.2),
    vel: V.add(V.madd(P.vel, P.f, 40), mntAs ? (mntAs.ejectVel || [0, 0, 0]) : [0, 0, 0]),
    mountType: mntAs ? mntAs.mountType : 'underwing', stationId: mntAs ? mntAs.stationId : null,
    waypoint: launchWaypoint,
    active: false, target: null, t: 0, alive: true, trail: []
  };
  if (!W.ashms) W.ashms = [];
  W.ashms.push(m); P.st.ashm--;
  consumeAsmSpeedBoost(W);
  if (W.isTraining && W.trainingKey === 'T3_ASHM_FLEET') {
    // [안전장치] 대함 미사일 발사 즉시 플레이어 기체 무적 판정 및 고도 10,000m 상공으로 자동 이동 (충돌 원천 차단)
    W.god = true;
    P.pos[1] = 10000;
    P.vel = [0, 0, 220];
    P.f = [0, 0, 1]; P.r = [1, 0, 0]; P.u = [0, 1, 0]; P.w = [0, 0, 0];
    W.ashmCamActive = true;
    W.ashmCamTarget = m;
    W.ashmCamHoldT = 0;

    const activeAshms = W.ashms.filter((x) => x.alive);
    if (W.trainingStep === 0) {
      // 1단계(1발 단독 사격): CIWS 탄막에 의한 확정 요격 관찰용 내구도 보정
      m.forceCiwsIntercept = true;
      m.hp = 35;
    } else if (W.trainingStep === 1) {
      // 2단계(2발 연속 살보): 1번탄이 CIWS 화력을 끄는 사이 2번탄이 확정 돌파하여 격침하도록 보정
      if (activeAshms.length === 1) {
        m.forceCiwsIntercept = true;
        m.hp = 45;
      } else if (activeAshms.length >= 2) {
        m.hp = 9999;
        W.ashmCamTarget = m;
      }
    }
  }
  if (typeof applyStoreReleaseRollImpulse === 'function') applyStoreReleaseRollImpulse(P, S.lb || ASHM.lb, (P.bombSide = -(P.bombSide || 1)), 0.65);
  W.stats.launched++; if (W.stats && W.stats.shotsFired) W.stats.shotsFired.ashm++; call(W, 'BRUISER', '#5cf');
  const srKm = ((S.seekerRange || ASHM.seekerRange) / 1000).toFixed(0);
  const modeHint = S.popupDist ? '종말 팝업 급강하' : S.terminalSkimAlt ? `${S.terminalSkimAlt}m 극초저공 시스키밍` : '고속 시스키밍 직격';
  msg(W, `${name} 발사 (HP ${m.hp}) - 목표 ${srKm}km 반경 능동 추적 및 ${modeHint}`, 3.5);
}

function stepAshmMissile(W, a, dt) {
  const S = a.spec || ASHM;
  const seekerR = S.seekerRange || ASHM.seekerRange;
  const turnDeg = S.turn || ASHM.turn;
  const hitRad = S.radius || ASHM.radius;
  const maxLife = S.life || ASHM.life;
  a.t += dt;
  const prevPos = a.pos.slice();
  let spd = V.len(a.vel) || 1, dir = V.mul(a.vel, 1 / spd);
  spd = Math.min(S.speed, spd + S.accel * dt);

  // 지정 핑 또는 가장 가까운 적함과 시커 거리 이내에 들어오면 자체 능동 레이더 가동
  let minShipDist = Math.hypot(a.waypoint[0] - a.pos[0], a.waypoint[2] - a.pos[2]);
  const groundPool = W.isMultiplayer ? W.ground.filter((g) => !g.friendly) : W.ground;
  const ashmTargets = [...groundPool, ...((W.sub && W.sub.alive && !W.sub.submerged) ? (W.sub.parts || []) : []), ...((W.xanxus && W.xanxus.alive) ? (W.xanxus.parts || []).filter((p) => p.alive) : []), ...((W.chandelier && W.chandelier.alive) ? (W.chandelier.parts || []).filter((p) => p.alive) : []), ...((W.stonehenge && W.stonehenge.alive) ? (W.stonehenge.parts || []).filter((p) => p.alive) : [])];
  for (const g of ashmTargets) {
    if (g.alive) minShipDist = Math.min(minShipDist, V.dist(a.pos, g.pos));
  }
  if (!a.active && minShipDist <= seekerR) {
    a.active = true;
    call(W, `${a.name} ACTIVE`, '#ff5');
  }

  // 자체 레이더 가동 시 시커 범위 내 가장 가까운 함선 탐색 및 락온
  if (a.active && (!a.target || !a.target.alive)) {
    let best = null, bestD = seekerR;
    for (const g of ashmTargets) {
      if (!g.alive) continue;
      const d = V.dist(a.pos, g.pos);
      if (d <= bestD) { best = g; bestD = d; }
    }
    if (best) a.target = best;
  }

  // 시스키밍(해수면 밀착 비행) + 기종별 종말 기동(Harpoon 팝업 급강하 / Kh-35 4m 초저공 / Exocet 고속 직격)
  let tgtX, tgtZ, dTgt = Infinity;
  if (a.target && a.target.alive) {
    tgtX = a.target.pos[0]; tgtZ = a.target.pos[2];
    dTgt = Math.hypot(tgtX - a.pos[0], tgtZ - a.pos[2]);
  } else {
    tgtX = a.waypoint[0]; tgtZ = a.waypoint[2];
    dTgt = Math.hypot(tgtX - a.pos[0], tgtZ - a.pos[2]);
  }

  const groundY = Math.max(terrainH(a.pos[0], a.pos[2]), 0);
  const baseSkimAlt = (S.terminalSkimAlt && dTgt <= (S.terminalSkimDist || 3000)) ? S.terminalSkimAlt : (S.skimAlt || ASHM.skimAlt);
  const skimY = groundY + baseSkimAlt;
  const altDiff = a.pos[1] - skimY;

  const inPopupClimb = !!(S.popupDist && dTgt <= S.popupDist && dTgt > (S.popupPeakDist || 850));
  const inPopupDive = !!(S.popupDist && dTgt <= (S.popupPeakDist || 850));

  let aimPt;
  if (inPopupClimb) {
    // AGM-84 Harpoon 종말 팝업(Pop-up): 표적 1.6km 전방에서 120m 상공으로 급상승
    a.poppingUp = true;
    const hDir = [(tgtX - a.pos[0]) / (dTgt || 1), 0, (tgtZ - a.pos[2]) / (dTgt || 1)];
    const climbLook = Math.max(220, dTgt - (S.popupPeakDist || 850) + 120);
    aimPt = [a.pos[0] + hDir[0] * climbLook, groundY + (S.popupAlt || 120), a.pos[2] + hDir[2] * climbLook];
  } else if (inPopupDive) {
    // AGM-84 Harpoon 종말 급강하: 팝업 정점 도달 후 함선 갑판으로 수직에 가깝게 급강하
    a.poppingUp = false;
    a.popupDiving = true;
    aimPt = [tgtX, (a.target ? a.target.pos[1] + 2 : groundY + 2), tgtZ];
  } else if (altDiff > 15 && dTgt > 2500) {
    // 1단계(급강하): 아직 시스키밍 고도보다 높으면, 목표 방향 전방 1.2km 지점의 해수면으로 즉시 내려꽂음
    const hDir = [(tgtX - a.pos[0]) / (dTgt || 1), 0, (tgtZ - a.pos[2]) / (dTgt || 1)];
    const diveLook = clamp(altDiff * 1.2, 400, 1200);
    aimPt = [a.pos[0] + hDir[0] * diveLook, skimY, a.pos[2] + hDir[2] * diveLook];
  } else {
    // 2단계(시스키밍 순항 & 종말 타격): 해수면 밀착 고도에 진입하면 수평을 유지하며 목표로 직행
    const finalY = dTgt > 2500 ? skimY : (a.target ? a.target.pos[1] + 4 : skimY);
    aimPt = [tgtX, finalY, tgtZ];
  }

  let wantDir = V.norm(V.sub(aimPt, a.pos));
  // 적함 근접 시 CIWS 리드 사격을 흔드는 좌우 S자 회피기동 수행 (Harpoon 팝업·급강하 중에는 직선 급기동 유지)
  if (!inPopupClimb && !inPopupDive && dTgt < (S.weaveRange || 3600) && dTgt > 450) {
    const env = clamp((dTgt - 450) / 1500, 0, 1);
    const wAng = Math.sin(a.t * (S.weaveFreq || 2.6) + (a.weavePhase || 0)) * (S.weaveDeg || 18) * D2R * env;
    wantDir = rotV(wantDir, [0, 1, 0], wAng);
  }

  const ang = Math.acos(clamp(V.dot(dir, wantDir), -1, 1));
  const turnMul = (inPopupClimb || inPopupDive) ? 1.85 : (altDiff > 15 || dTgt < 3600) ? 1.45 : 1.0;
  const maxTurn = turnDeg * turnMul * D2R * dt;
  dir = ang <= maxTurn ? wantDir : rotV(dir, V.norm(V.cross(dir, wantDir)), maxTurn);

  a.vel = V.mul(dir, spd);
  a.pos = V.madd(a.pos, a.vel, dt);

  if (((a.t * 20) | 0) !== (((a.t - dt) * 20) | 0)) {
    a.trail.push(a.pos.slice());
    if (a.trail.length > 45) a.trail.shift();
  }

  // 함선 및 부상 잠수함 부위 명중 판정 (스윕 판정 + 반경 충돌)
  for (const g of ashmTargets) {
    if (!g.alive) continue;
    const d0 = V.sub(g.pos, prevPos), sc = segClosest(d0, V.sub(g.vel || ZERO, a.vel), dt);
    if (sc.dist <= (g.radius || 20) + hitRad) {
      a.alive = false;
      if (W.stats && W.stats.hits) W.stats.hits.ashm++;
      W.fx.push({ type: 'boom', pos: a.pos.slice(), t: 0, big: true });
      const matchMul = (typeof getWeaponMatchupMul === 'function') ? getWeaponMatchupMul('ashm', g) : 1.0;
      hurt(W, g, (S.dmg || ASHM.dmg) * matchMul, a.name);
      return;
    }
  }

  // 지면/해수면 충돌 또는 수명 종료
  if (a.pos[1] <= terrainH(a.pos[0], a.pos[2])) {
    a.alive = false;
    W.fx.push({ type: 'boom', pos: a.pos.slice(), t: 0, big: false });
    return;
  }
  if (a.t > maxLife) { a.alive = false; msg(W, `${a.name} 연료 소진`, 2); }
}
