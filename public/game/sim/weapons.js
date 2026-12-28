// [sim/weapons.js] 무장 슬롯 해석 · 스텔스/DIRCM · 기총/폭탄/미사일/순항/재밍 · 레이더/데이터링크 · 월드 스텝

function getSlotWeaponEntries(P, slot) {
  if (!P || P.isAc130) return [];
  const st = P.st || {};
  const va = P.variantAmmo || null;
  const list = [];
  if (slot === 1 && P.ac && P.ac.stdEml) {
    // XFA-27 Rail: 1번 슬롯 IR 미사일 대신 측면창 표준 EML 2문
    list.push({ id: 'STDEML', name: P.ac.stdEml.name, ammo: st.stdEml || 0 });
    return list;
  }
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
          gbu27: (typeof GBU27 !== 'undefined' && GBU27.name) || 'GBU-27 Paveway III',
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
    if (P.ac && P.ac.heliosCore && typeof HELIOS_MODES !== 'undefined') {
      // ADF-01 Helios: 기수 고정 HELIOS CORE (FAN / AEGIS) — 0번 재입력으로 순환
      for (const m of HELIOS_MODES) list.push({ id: m.id, name: m.name, ammo: 1, infinite: true });
    }
    if (P.hasRailgun || (P.ac && P.ac.hasRailgun)) {
      list.push({ id: 'RAILGUN', name: typeof getRailgunSpec === 'function' ? getRailgunSpec(P).name : 'EML', ammo: 1, infinite: true });
    }
    if (P.ac && P.ac.fa36Specials && typeof getFa36SpState === 'function') {
      // FA-36 Game: HPAA(2발 일제) / SOD(자탄 10발) — 0번 재입력으로 순환, 둘 다 재장전형
      const fs = getFa36SpState(P);
      list.push({ id: 'HPAA', name: 'HPAA', ammo: fs.hpaa.ammo, regen: true });
      list.push({ id: 'SOD', name: 'SOD', ammo: fs.sod.ammo, regen: true });
    }
    if (P.ac && P.ac.xfa33Lswm && typeof getLswmState === 'function') {
      // XFA-33B Fenrir: LSWM 2발 (전량 소진 후 75초 재장전)
      const ls = getLswmState(P);
      if (ls) list.push({ id: 'LSWM', name: 'LSWM', ammo: ls.ammo, regen: true });
    }
    if (P.ac && P.ac.ea36Specials && typeof getEa36SpState === 'function') {
      // EA-36 Barricader: IEWS(통합 전자전 체계, 3회) / 4AAM(AIM-120D 4발 · 19초/발 재충전) — 0번 재입력으로 순환
      const es = getEa36SpState(P);
      if (es) {
        list.push({ id: 'IEWS', name: 'IEWS', ammo: es.iews.ready.length, regen: true });
        list.push({ id: '4AAM', name: '4AAM', ammo: es.aam4.ammo, regen: true });
      }
    }
    if (P.ac && P.ac.xfa33Hpm && typeof getHpmState === 'function') {
      // XFA-33A Fenrir: HPM 마이크로파탄 2발 (전량 소진 후 40초 재장전)
      const hs = getHpmState(P);
      if (hs) list.push({ id: 'HPM', name: 'HPM', ammo: hs.ammo, regen: true });
    }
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
    msg(W, `8번 무장(${typeof kh47Spec === 'function' ? kh47Spec(P).name : KH47.name}) 없음`, 1.5);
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
        if (n === 0 && P.rg && P.rg.state && P.rg.state !== 'IDLE' && P.rg.state !== 'PCHARGE') {
          msg(W, '레일건 차징·발사 중에는 무장을 전환할 수 없습니다', 1.4);
          return;
        }
        if (n === 0 && P.hl && P.hl.core && P.hl.core.state === 'ACTIVE') {
          msg(W, 'HELIOS CORE 가동 중에는 모드를 전환할 수 없습니다', 1.4);
          return;
        }
        if (n === 0 && P.ea36Sp && P.ea36Sp.aam4 && P.ea36Sp.aam4.queue.length) {
          msg(W, '4AAM 순차 발사 중에는 무장을 전환할 수 없습니다', 1.4);
          return;
        }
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


function stepWorld(W, inp) {
  const dt = DT, P = W.player;
  if (W.cutscene) { stepCutscene(W, dt); return; }   // 컷신 중에는 월드(플레이어 포함) 전체 정지
  for (const f of W.fx) {
    f.t += dt;
    if (f.type === 'ejectChute' && f.pos && !f.manual) {   // manual: 플레이어 낙하산은 sim/ejection.js가 옮긴다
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
  for (const m of W.missiles) if (m.alive) {
    try { stepMissile(W, m, dt); } catch (err) {
      m.alive = false;
      if (!W._missileErrLogged) { W._missileErrLogged = true; if (typeof console !== 'undefined' && console.error) console.error('[stepMissile]', err); }
    }
  }
  W.missiles = W.missiles.filter((m) => m.alive);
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
  if (W.mission === 8 && !W.rescue) stepMission7Patrols(W, dt);
  W._arclightGlitchHit = false;
  // 광학 위장(XFA-33): 송신기·해제 타이머·발사 감지 → P.cloaked 갱신 (stepPlayer의 마하 상한이 이 상태를 쓴다)
  if (P && P.ac && P.ac.opticalCamo && typeof stepOpticalCamo === 'function') stepOpticalCamo(W, P, dt);
  if (P.alive) {
    stepPlayer(W, P, inp, dt);
    if (!P.isSurface) {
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
      if (P.ac && P.ac.heliosCore && typeof stepHeliosCore === 'function') stepHeliosCore(W, P, dt, inp);
      if (P.ac && P.ac.fa36Specials && typeof stepFa36Specials === 'function') stepFa36Specials(W, P, dt);
      if (P.ac && P.ac.xfa33Lswm && typeof stepXfa33Specials === 'function') stepXfa33Specials(W, P, dt);
      if (P.ac && P.ac.ea36Specials && typeof stepEa36Specials === 'function') stepEa36Specials(W, P, dt);
      if (P.ac && P.ac.xfa33Hpm && typeof stepPlayerHpm === 'function') stepPlayerHpm(W, P, dt);
      if (P.ac && (P.ac.bellyEml || P.ac.stdEml) && typeof stepRailExtras === 'function') stepRailExtras(W, P, dt);
      if (typeof stepAircraftFires === 'function') stepAircraftFires(W, P, dt, true);
    } else {
      if (inp.surfMainFire && typeof fireSurfaceMainWeapon === 'function') fireSurfaceMainWeapon(W, P);
      if (inp.surfCoaxFire && typeof fireSurfaceCoaxMg === 'function') fireSurfaceCoaxMg(W, P);
    }
  }
  if (W.isMultiplayer && W.mpMode === 'CAPITAL_CONQUEST') {
    if (typeof stepSurfaceAiUnits === 'function') stepSurfaceAiUnits(W, dt);
    if (typeof stepSurfaceInfantrySquads === 'function') stepSurfaceInfantrySquads(W, dt);
    if (typeof stepSurfaceProjectiles === 'function') stepSurfaceProjectiles(W, dt);
    if (typeof flushMpSurfaceHits === 'function') flushMpSurfaceHits(W, false);
  }
  if (typeof stepCordiumTrails === 'function') stepCordiumTrails(W, dt);
  if (typeof stepHeliosShells === 'function') stepHeliosShells(W, dt);
  if (typeof stepApexTelemetry === 'function') stepApexTelemetry(W, dt);
  if (typeof stepApexSquadronCoordinator === 'function') stepApexSquadronCoordinator(W, dt);
  if (typeof stepOmegaAiCommander === 'function') stepOmegaAiCommander(W, dt);
  if (typeof stepSquadronDragBag === 'function') stepSquadronDragBag(W, dt);
  const held = !!(W.eject || W.rescue);   // 사출 · 구조 중에는 작전 진행과 보스를 멈춘다
  if (!W.rescue) for (const b of W.bombers) if (b.alive) aiBomber(W, b, dt);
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
  if (W.mission === 7 && W.aas && W.aas.alive && !held) stepAas(W, dt);
  if (W.mission === 8 && W.sub && W.sub.alive && !held) stepSubmarine(W, dt);
  if (W.mission === 9 && W.xanxus && W.xanxus.alive && !held) stepXanxus(W, dt);
  if (W.mission === 10 && W.chandelier && W.chandelier.alive && !held) stepChandelier(W, dt);
  if (W.mission === 12 && !held) stepStonehenge(W, dt);
  if (W.mission === 13 && !held && typeof stepMission13 === 'function') stepMission13(W, dt);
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
  for (const m of W.missiles) if (m.alive) {
    try { stepMissile(W, m, dt); } catch (err) {
      m.alive = false;
      if (!W._missileErrLogged) { W._missileErrLogged = true; if (typeof console !== 'undefined' && console.error) console.error('[stepMissile]', err); }
    }
  }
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
  if (W.mission === 5.5 && !W.eject && !W.rescue) stepMission45(W, inp, dt);
  if (W.mission === 5.6 && !W.eject && typeof stepMission56 === 'function') stepMission56(W, inp, dt);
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
  if (P.alive) { stepRadar(W, P, dt); if (typeof stepPassiveGeo === 'function') stepPassiveGeo(W, P, dt); stepLink(W, dt); stepRwr(W, P, dt); updateSeeker(W, P); updateVikhrSeeker(W, P); }
  if (typeof stepAiPassive === 'function') stepAiPassive(W, dt);
  if (typeof stepVisualSig === 'function') stepVisualSig(W, dt);
  // 헬리콥터 전용 Space+B 비상 미사일 회피 (10초 쿨다운, 2km 내 최근접 미사일 즉시 유도 차단 + 배럴롤 회피 기동, 전 모드 공용)
  if (P.alive && P.ac && P.ac.isHeli && inp && inp.dfmTrigger && typeof triggerHeliEmergencyEvade === 'function') {
    triggerHeliEmergencyEvade(W, P);
  }
  if (typeof stepAiReconUnits === 'function') stepAiReconUnits(W, dt);
  if (typeof window !== 'undefined') {
    window._activeMpCityBuildings = (W.isMultiplayer && Array.isArray(W.mpCityBuildings) && W.mpCityBuildings.length) ? W.mpCityBuildings : null;
  }
  if (W.isMultiplayer && W.mpMode === 'CAPITAL_CONQUEST') {
    if (W.mpMapRevealT > 0) W.mpMapRevealT = Math.max(0, W.mpMapRevealT - dt);
    // 1) Urban Capital 3D skyscraper physical collision
    if (P.alive && Array.isArray(W.mpCityBuildings) && W.mpCityBuildings.length && !(P.isSurface && P.surfaceSpec && P.surfaceSpec.collisionDamage)) {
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
    const acRoleObj = (typeof getAircraftRoleClass === 'function') ? getAircraftRoleClass(acKey) : null;
    const acCls = (acRoleObj && acRoleObj.id)
      || ((typeof AIRCRAFT_CLASS !== 'undefined' && AIRCRAFT_CLASS[acKey] && AIRCRAFT_CLASS[acKey].cat) || (typeof AIRCRAFT_CLASS !== 'undefined' && typeof AIRCRAFT_CLASS[acKey] === 'string' ? AIRCRAFT_CLASS[acKey] : 'MULTIROLE'));
    const isAwacsRole = !!(W.mpIsAwacs || P.isAwacsPlayer || P.isAwacs);
    const isHeliAc = !!(P.ac && P.ac.isHeli) || acCls === 'ATTACK_HELI' || acCls === 'TRANSPORT_HELI';
    const isReconAc = !!(P.ac && P.ac.isRecon) || acCls === 'RECON';
    const reconCanDfm = !!(isReconAc && (acKey === 'j8fr' || acKey === 'mig25rb'));
    const isNukeAc = acKey === 'f35c_nuke';
    const isLindwurmAc = acKey === 'bm335';
    const roleProf = isAwacsRole
      ? { role: 'AWACS', airMul: 0.0, groundMul: 0.0, adMul: 0.0, canDfm: false, canAsm: false, canCounter: false, strictDfmAsm: false, minAsmSpd: 99999 }
      : isHeliAc
        ? { role: acCls === 'TRANSPORT_HELI' ? 'TRANSPORT_HELI' : 'ATTACK_HELI', airMul: 0.90, groundMul: 1.35, adMul: 1.30, canDfm: false, canAsm: false, canCounter: false, strictDfmAsm: false, minAsmSpd: 99999 }
      : isReconAc
        ? { role: 'RECON', airMul: reconCanDfm ? 0.95 : 0.85, groundMul: 0.50, adMul: 0.50, canDfm: reconCanDfm, canAsm: false, canCounter: reconCanDfm, strictDfmAsm: false, minAsmSpd: 99999 }
      : isNukeAc
        ? { role: 'MULTIROLE', airMul: 1.00, groundMul: 1.00, adMul: 1.00, canDfm: false, canAsm: true, canCounter: true, strictDfmAsm: true, minAsmSpd: 305 }
      : isLindwurmAc
        ? { role: 'LINDWURM', airMul: 0.25, groundMul: 2.20, adMul: 2.20, canDfm: false, canAsm: true, canCounter: true, strictDfmAsm: false, minAsmSpd: 205 }
      : acCls === 'BOMBER'
        ? { role: 'BOMBER', airMul: 0.50, groundMul: 1.80, adMul: 1.80, canDfm: false, canAsm: true, canCounter: true, strictDfmAsm: false, minAsmSpd: 225 }
      : acCls === 'ATTACK'
        ? { role: 'ATTACK', airMul: 0.80, groundMul: 1.25, adMul: 1.25, canDfm: false, canAsm: true, canCounter: true, strictDfmAsm: false, minAsmSpd: 235 }
      : acCls === 'PENETRATOR'
        ? { role: 'PENETRATOR', airMul: 0.75, groundMul: 1.30, adMul: 1.30, canDfm: false, canAsm: true, canPreStrikeBase: true, canCounter: true, strictDfmAsm: false, minAsmSpd: 185 }
      : acCls === 'SEAD_EW'
        ? { role: 'SEAD_EW', airMul: 0.90, groundMul: 1.05, adMul: 1.60, canDfm: false, canAsm: true, canCounter: true, strictDfmAsm: false, minAsmSpd: 255 }
      : acCls === 'STRIKE'
        ? { role: 'STRIKE', airMul: 0.95, groundMul: 1.35, adMul: 1.35, canDfm: false, canAsm: true, canCounter: true, strictDfmAsm: false, minAsmSpd: 270 }
      : acCls === 'INTERCEPTOR'
        ? { role: 'INTERCEPTOR', airMul: 1.15, specialAirMul: 1.25, groundMul: 0.70, adMul: 0.70, canDfm: false, canAsm: false, canCounter: true, strictDfmAsm: false, minAsmSpd: 9999 }
      : acCls === 'FIGHTER'
        ? { role: 'FIGHTER', airMul: 1.20, groundMul: 0.80, adMul: 0.80, canDfm: true, canAsm: false, canCounter: true, strictDfmAsm: false, minAsmSpd: 9999 }
      : acCls === 'SPECIAL'
        ? { role: 'SPECIAL', airMul: 1.10, groundMul: 1.10, adMul: 1.10, canDfm: true, canAsm: true, canCounter: true, strictDfmAsm: true, minAsmSpd: 305 }
      : { role: 'MULTIROLE', airMul: 1.00, groundMul: 1.00, adMul: 1.00, canDfm: true, canAsm: true, canCounter: true, strictDfmAsm: true, minAsmSpd: 305 };
    W.mpRoleProf = roleProf;

    const cq = W.mpMatch && W.mpMatch.conquest;
    const enemyTeam = W.mpTeam === 'BLUE' ? 'RED' : 'BLUE';
    const enemyBase = cq && cq.bases && cq.bases[enemyTeam];
    const asmLib = (typeof ASM_ROUTES_LIB !== 'undefined') ? ASM_ROUTES_LIB : null;
    // 본진 타격 가능(서버 base_hit 판정과 동일): 육상 = 레이더 점령, 해상 = 적 호위함 전멸
    const baseHitOpen = !!(cq && enemyBase && (cq.isNaval ? ((cq.aliveEscorts && cq.aliveEscorts[enemyTeam]) === 0) : (cq.radarSite && cq.radarSite.owner === W.mpTeam)));
    // ASM 개방(명세 §11): 육상 = 레이더 점령 유지, 해상 = 적 호위함 전멸 + 중앙 해역 확보
    const targetUnlocked = !!(cq && enemyBase && (asmLib ? asmLib.isAsmOpen(cq, W.mpTeam) : baseHitOpen));
    const distToEnemyBase = (P.alive && enemyBase && enemyBase.pos) ? V.dist(P.pos, enemyBase.pos) : Infinity;
    const penetratorPreStrike = !!(roleProf.canPreStrikeBase && !baseHitOpen && enemyBase && distToEnemyBase <= 8000);
    // JTAC 플랜(서버 conquest:asm_plan, 아군 팀 전용) · 항공기별 ASM 소비(재보급 전까지) · DFM 봉쇄(같은 점령 회차 동안)
    const asmPlan = (W.mpAsmPlan && W.mpAsmPlan.team === W.mpTeam) ? W.mpAsmPlan : null;
    const captureEpoch = (cq && cq.captureEpoch && cq.captureEpoch[W.mpTeam]) || 0;
    const asmLockedOut = W.mpAsmLockedOutEpoch != null && W.mpAsmLockedOutEpoch === captureEpoch;
    const asmSpent = !!W.mpAsmSpent;
    const asmEligible = !isHeliAc && !!roleProf.canAsm && !asmLockedOut;
    const asmSlowAc = !!(asmLib && asmLib.isSlowRole(roleProf.role));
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
    // JTAC 지정 루트(public/game/data/asm_routes.js) 월드 게이트 캐시: 플랜·엄격 판정이 바뀔 때만 재계산
    // (서버가 같은 정의로 게이트 진행을 직접 판정해 본진 배율을 정하므로, 여기서는 HUD·효과·부스트용 예측만 수행)
    let asmGatesW = null;
    if (asmLib && asmPlan && enemyBase && enemyBase.pos) {
      const gKey = asmPlan.id + '|' + (roleProf.strictDfmAsm ? 1 : 0) + '|' + W.mpTeam;
      if (W._mpAsmGateKey !== gKey) {
        W._mpAsmGateKey = gKey;
        W._mpAsmGates = asmLib.buildWorldGates(asmPlan.routeId, asmPlan.ipIdx, W.mpTeam, enemyBase.pos, !!roleProf.strictDfmAsm);
        W.mpAsmRun = asmLib.newRun();
      }
      asmGatesW = W._mpAsmGates;
    } else {
      W._mpAsmGateKey = null;
      W._mpAsmGates = null;
    }
    const asmRoute = (asmLib && asmPlan) ? asmLib.getRoute(asmPlan.routeId) : null;
    if (asmLib && !W.mpAsmRun) W.mpAsmRun = asmLib.newRun();
    const asmRun = W.mpAsmRun || null;
    const curSpd = P.alive ? V.len(P.vel || ZERO) : 0;
    const speedOk = curSpd >= roleProf.minAsmSpd;
    const canStartAsm = !!(asmPlan && asmPlan.state === 'ACTIVE' && targetUnlocked && asmEligible && !asmSpent);
    let asmEv = null;
    if (P.alive && asmLib && asmRun && asmGatesW && asmGatesW.length && enemyBase && enemyBase.pos && asmEligible && (canStartAsm || asmRun.active)) {
      asmEv = asmLib.stepRun(asmRun, { pos: P.pos, prevPos: W._mpAsmPrevPos, fwd: P.f, spd: curSpd, dt }, asmGatesW, {
        basePos: enemyBase.pos, strict: !!roleProf.strictDfmAsm, minSpd: roleProf.minAsmSpd, canStart: canStartAsm,
      });
    } else if (asmRun && asmRun.active) {
      Object.assign(asmRun, asmLib.newRun());
      asmEv = 'END';
    }
    W._mpAsmPrevPos = P.alive ? P.pos.slice() : null;
    asmActive = !!(asmRun && asmRun.active);
    if (asmActive) {
      gatesPassed = asmRun.gatesPassed;
      passedMask = (1 << Math.min(30, gatesPassed)) - 1;
      asmProgress = asmGatesW && asmGatesW.length ? clamp(gatesPassed / asmGatesW.length, 0, 1) : 0;
      inCorridorBox = true;
    } else if (canStartAsm && asmGatesW && asmGatesW.length && P.alive) {
      const g0 = asmGatesW[0];
      inCorridorBox = Math.hypot(P.pos[0] - g0.pos[0], P.pos[2] - g0.pos[2]) <= g0.r * 1.6
        && P.pos[1] <= (roleProf.strictDfmAsm ? asmLib.GATE.maxAltStrict : asmLib.GATE.maxAlt);
    }
    if (asmEv === 'START' || asmEv === 'GATE' || asmEv === 'COMPLETE') {
      W.camShake = Math.max(W.camShake || 0, 0.55 + Math.min(9, gatesPassed) * 0.08);
      W.camShakeT = 0.20; W.camShakeDur = 0.20;
      if (typeof window !== 'undefined' && window.SFX) window.SFX.playAsmGate(gatesPassed);
      else if (typeof beep === 'function') beep(560 + gatesPassed * 95, 0.07, 0.03);
      // 게이트 통과마다 강제 가속 (무장 투하 전까지 유지)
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
      if (asmEv === 'COMPLETE' && typeof call === 'function' && asmPlan) {
        call(W, '⚡ 전 게이트 통과 (' + gatesPassed + '/' + asmGatesW.length + ') — 본진 타격 배율 ×' + asmLib.routeMul(asmPlan.routeId, gatesPassed, asmSlowAc).toFixed(2), '#7dff8a');
      }
    } else if (asmEv === 'END' && asmRun && typeof call === 'function') {
      const why = asmRun.endReason === 'TUBE_EXIT' ? '루트 이탈' : (asmRun.endReason === 'PASSED_BASE' ? '본진 통과' : '중단');
      call(W, 'ASM 런 종료 (' + why + ')', '#ffd24a');
    }
    if (asmActive && P.alive) {
      const alt = P.pos[1];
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
      if (!isTestCeasefire(W) && enemyBase && enemyBase.pos) {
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
    const asmDmgMul = (asmActive && asmLib && asmPlan) ? asmLib.routeMul(asmPlan.routeId, gatesPassed, asmSlowAc) : 1.0;
    const isStealthMultirole = !!(roleProf.role === 'MULTIROLE' && P.ac && P.ac.stealthLock > 0);
    const isReconMarkedNow = !!(P.reconMarkedUntil && W.t < P.reconMarkedUntil);
    const asmSilent = !!(asmActive && isStealthMultirole && !isReconMarkedNow);
    const asmReconExposed = !!(asmActive && isStealthMultirole && isReconMarkedNow);
    W.mpAsmState = {
      active: asmActive,
      silent: asmSilent,
      reconExposed: asmReconExposed,
      penetratorPreStrike,
      inCorridorBox,
      speedOk,
      curSpdKt: Math.round(curSpd * 1.94384),
      minSpdKt: Math.round(roleProf.minAsmSpd * 1.94384),
      eligible: asmEligible && !asmSpent,
      canAsmRole: !isHeliAc && !!roleProf.canAsm,
      lockedOut: asmLockedOut,
      spent: asmSpent,
      strict: !!roleProf.strictDfmAsm,
      unlocked: targetUnlocked,
      baseHitOpen,
      hasPlan: !!asmPlan,
      planState: asmPlan ? asmPlan.state : null,
      planBy: asmPlan ? asmPlan.byCallsign : null,
      ipIdx: asmPlan ? asmPlan.ipIdx : null,
      slow: asmSlowAc,
      maxMul: (asmLib && asmPlan && asmGatesW) ? asmLib.routeMul(asmPlan.routeId, asmGatesW.length, asmSlowAc) : 1.0,
      targetPos: enemyBase ? enemyBase.pos : null,
      dirFromBase,
      progress: asmProgress,
      gatesPassed,
      passedMask,
      gates: asmGatesW || [],
      gateCount: asmGatesW ? asmGatesW.length : 0,
      nextGate: asmActive ? asmRun.next : 0,
      routeName: asmRoute ? asmRoute.name : '',
      routeNameKo: asmRoute ? asmRoute.nameKo : '',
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
        // - INTERCEPTOR: 4.5s AB Emergency Escape Surge
        // - SEAD_EW: 4.0s ECM Pulse (disrupts hostile lock & breaks DFM)
        // - PENETRATOR / STRIKE: Low-alt Chaff & Flare Burst Escape + brief surge
        // - FIGHTER / MULTIROLE / SPECIAL / RECON(DFM): Immediate Forced CRA (DFM lock) on overshot enemy!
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
        } else if (roleProf.role === 'INTERCEPTOR') {
          W.mpBomberBoostT = 4.5;
          if (P.vel) {
            const bSpd = V.len(P.vel);
            const bTarget = Math.max(bSpd + 75, acVMax * 1.24);
            if (bSpd > 1) P.vel = V.mul(V.mul(P.vel, 1 / bSpd), bTarget);
          }
          P.abToggle = true;
          pushMpBonus('🔥 요격기 애프터버너 긴급 이탈', 100, '#38e8ff');
          call(W, '🔥 요격기 AB 긴급 이탈! 고속 분리 성공!', '#38e8ff');
        } else if (roleProf.role === 'SEAD_EW') {
          P.jamT = Math.max(P.jamT || 0, 4.0);
          W.mpDfmImmuneT = Math.max(W.mpDfmImmuneT || 0, 6.0);
          if (typeof dropCM === 'function') dropCM(W, P, 3);
          pushMpBonus('📡 ECM 펄스 4초 · 추격 락온 교란', 100, '#c084fc');
          call(W, '📡 ECM 펄스(4초) 방출! 적 추격 락온 무력화!', '#c084fc');
        } else if (roleProf.role === 'PENETRATOR' || roleProf.role === 'STRIKE') {
          W.mpDfmImmuneT = Math.max(W.mpDfmImmuneT || 0, 8.0);
          if (typeof dropCM === 'function') dropCM(W, P, 4);
          if (P.vel) {
            const bSpd = V.len(P.vel);
            const bTarget = Math.min(acVMax * 1.15, bSpd + 45);
            if (bSpd > 1) P.vel = V.mul(V.mul(P.vel, 1 / bSpd), bTarget);
          }
          pushMpBonus(roleProf.role === 'PENETRATOR' ? '🗡 침투기 채프·플레어 이탈' : '💨 전폭기 채프 연발 이탈', 100, '#ffb444');
          call(W, roleProf.role === 'PENETRATOR' ? '🗡 침투기 저공 채프·플레어 연발 이탈!' : '💨 전폭기 채프·플레어 연발 이탈!', '#ffb444');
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
    const counterAllowed = !isAwacsRole && (roleProf.canCounter !== false);
    if (P.alive && counterAllowed && !counterExec && !(W.mpDfmImmuneT > 0)) {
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
    const inCounterZone = !!(counterAllowed && threatAttacker && threatDist <= 1250 && threatT >= 0.85 && curSpd >= 115 && counterCd <= 0 && !asmActive && !counterExec);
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
      const mpNetC = (typeof window !== 'undefined') ? window.MP_NET : null;
      if (mpNetC && typeof mpNetC.sendDfmCounter === 'function' && threatAttacker && threatAttacker.peerId) {
        mpNetC.sendDfmCounter(threatAttacker.peerId, previewManeuver.name);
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
    const allowForcedCra = !isAwacsRole && !isHeliAc && !!(autoEngageDfmTgt || prevDfm.forcedCra);
    // 헬기는 능동 DFM 진입 불가 (고정익이 헬기 상대로 DFM 거는 것은 허용 — 아래 W.escorts 탐색에서 헬기 제외하지 않음)
    const dfmBreaking = !P.alive || isAwacsRole || isHeliAc || (!roleProf.canDfm && !allowForcedCra) || P.cobra || P.aoaLimiterOff || asmActive || !!counterExec;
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
      const mpNetE = (typeof window !== 'undefined') ? window.MP_NET : null;
      if (dfmTgt.peerId && mpNetE && typeof mpNetE.sendDfmEngage === 'function') {
        mpNetE.sendDfmEngage(dfmTgt.peerId);
      }
      if (dfmTgt.asmActive) {
        dfmTgt.asmActive = false;
        dfmTgt.mpAsmLockedOutTurn = true;
        dfmTgt.mpAsmPullUpT = 999;
        pushMpBonus('⚡ ASM 강제 차단 (점령 회차 봉쇄)', 150, '#7dff8a');
        if (typeof beep === 'function') beep(1180, 0.12, 0.05);
        call(W, `⚡ ASM 강제 차단! ${dfmTgt.callsign || '적기'} 돌파 소멸 · 이번 점령 회차 동안 ASM 봉쇄!`, '#7dff8a');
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
  else if (!W.isMultiplayer && !W.eject && !W.rescue) stepMission(W, dt);
  if (typeof stepEjection === 'function') stepEjection(W, dt);   // 기체를 바꿔 끼울 수 있으므로 작전 단계 뒤에서 처리
  if (typeof stepBlackbox === 'function') stepBlackbox(W, dt);
  if (typeof stepReplayRecorder === 'function') stepReplayRecorder(W, dt);
  checkSituationalTutorials(W);
  if (!W.isTraining && (W.over === 'CLEAR' || W.phase === 'CLEAR') && !W._clearRecorded) {
    W._clearRecorded = true;
    if (typeof recordWorldClear === 'function') recordWorldClear(W);
    let clrKp = typeof getMissionClearKpBonus === 'function' ? getMissionClearKpBonus(W) : 0;
    if (W.reserveUsed && typeof RESCUE_SPEC !== 'undefined') clrKp = Math.round(clrKp * RESCUE_SPEC.kpMul);   // 예비기 사용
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


function initMission3Fleet(W) {
  const P = W.player;
  P.pos = MISSION3_FLEET.start.slice();
  P.vel = [0, 0, 220]; P.f = [0, 0, 1]; P.r = [1, 0, 0]; P.u = [0, 1, 0]; P.w = [0, 0, 0];
  P.onGround = false; P.gear = false; P.thr = 0.75;
  if (P.hasAshm) P.wsel = 9;
  W.ground = []; W.escorts = []; W.bombers = []; W.ashms = [];
  W.fleetAlert = false; W.fleetReinfT = 0; W.fleetInited = true; W.cvnSunkMsg = false; W.firstEscortSunkMsg = false; W.cruiserSunkMsg = false;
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

  // 호위 구축함 / 방공순양함 최초 격침 시나리오 무선 이벤트 발화 (DTA-08)
  if (!W.firstEscortSunkMsg && ships.some((s) => s.shipType === 'ddg' && !s.alive)) {
    W.firstEscortSunkMsg = true;
    if (typeof triggerScenarioEvent === 'function') triggerScenarioEvent(W, 'firstEscortSunk');
  }
  if (!W.cruiserSunkMsg && ships.some((s) => s.shipType === 'cg' && !s.alive)) {
    W.cruiserSunkMsg = true;
    if (typeof triggerScenarioEvent === 'function') triggerScenarioEvent(W, 'cruiserSunk');
  }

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
            t: 0, life: sCiws.life, side: 1, dmg: sCiws.dmg, isCiws: true, alive: true, src: `${s.name} CIWS #${mIdx + 1}`, ciwsKey: `${s.id}:${mIdx}`
          });
        }
      }
      if (s.burstT >= sCiws.burstOn) { s.burstT = 0; s.coolT = sCiws.burstOff; s.gunAcc = 0; }
    }
  } else {
    s.burstT = 0; s.gunAcc = 0;
  }
}

