import { useEffect, useRef, useState } from "react";
import * as THREE from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import * as SkeletonUtils from "three/examples/jsm/utils/SkeletonUtils.js";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import { EffectComposer } from "three/examples/jsm/postprocessing/EffectComposer.js";
import { RenderPass } from "three/examples/jsm/postprocessing/RenderPass.js";
import { UnrealBloomPass } from "three/examples/jsm/postprocessing/UnrealBloomPass.js";
import { OutputPass } from "three/examples/jsm/postprocessing/OutputPass.js";

// Patrick's rigged female player (cleaned: flat kit colours, no texture atlas).
const FEMALE_URL = `${import.meta.env.BASE_URL}models/female-player.gltf.json`;
const MALE_URL = `${import.meta.env.BASE_URL}models/male-player.gltf.json`;
const ROBOT_URL = `${import.meta.env.BASE_URL}models/miami-robot.gltf.json`; // Miami's robots (every BOT card)
const LOGO_URL = (id) => `${import.meta.env.BASE_URL}logos3d/${id}.jpg`; // Patrick's team logos (helmets, midfield, end zones)
// a team logo cut into a round badge with a ring
function drawBadge(g, im, cx, cy, R, ring, rw) {
  g.save(); g.beginPath(); g.arc(cx, cy, R, 0, Math.PI * 2); g.closePath(); g.clip();
  g.drawImage(im, cx - R, cy - R, R * 2, R * 2); g.restore();
  if (ring) { g.beginPath(); g.arc(cx, cy, R - rw / 2, 0, Math.PI * 2); g.lineWidth = rw; g.strokeStyle = ring; g.stroke(); }
}
// Character traits that stay on with or without Zany
const TRAITS = {
  "Sample Wong": { glow: true }, // Project Wiselake's glowing elbow
  "Tremendous Ben": { scale: [1.3, 1.3, 1.3] }, // London's Big Ben: the nose tackle is a fact
  "Tall Fellow": { scale: [1, 1.2, 1] }, // Scouting report: extremely tall
};
function slotCards(team) {
  const out = {};
  if (!team) return out;
  const cards = [...(team.offense || []), ...(team.defense || [])];
  for (const [slot, poss] of Object.entries(SLOT_POS)) {
    const hit = poss.map((p) => cards.find((c) => c.pos === p)).filter(Boolean);
    out[slot] = hit.find((c) => c.kind === "F") || hit[0] || null;
  }
  return out;
}
const backName = (n) => { const w = String(n || "").replace(/^[A-Z]\./, "").trim().split(/\s+/); const l = w[w.length - 1] || ""; return /^\d+$/.test(l) ? "" : l.toUpperCase().slice(0, 11); };
const nameNum = (n) => { const m = String(n || "").match(/(\d{1,3})\s*$/); return m ? Number(m[1]) : null; };
// 3D slot -> roster position, used to find who is on the field for each team
const SLOT_POS = { qb: ["QB1"], rb: ["RB1"], wr1: ["WR1"], wr2: ["WR2"], te: ["TE1"], c: ["C"], lg: ["LG"], rg: ["RG"],
  dl1: ["DE1"], dl2: ["NT1"], dl3: ["DE2"], lb1: ["ILB1"], lb2: ["OLB1"], cb1: ["CB1"], cb2: ["CB2"], s: ["SS1", "FS1"] };
const HAIR = [["#C28F3B", "#6E4516"], ["#1A1210", "#0A0606"], ["#5A3418", "#2E1A0C"], ["#A8401E", "#5A200E"], ["#D8C8A8", "#8A7A60"]];

/* ============================================================
   MAYHEM '97 · 3D — the on-field view rebuilt as a low-poly,
   PlayStation-style 3D broadcast (NFL GameDay '97 spirit).
   Same props as RetroField in App.jsx, so the rules, modifiers,
   "on fire" streak and team cards stay exactly as they are.
   Everything here is procedural: blocky polygon players in each
   team's home/away kits, a swooping TV camera, chunky polygon
   explosions. Rendered at ~PS1 resolution with vertex wobble.
   ============================================================ */

const FIELD = 110, TO_GAIN = 10;
const HALF_W = 26.5; // field half-width (m)

// Kits copied from tools/kits_common.py: [helmet, jersey, pants] for home / away.
const WK = "#ECECEC";
const KITS = {
  la: [["#1A7F72", "#1C8A7A", "#1C8A7A"], ["#1C8A7A", WK, WK]],
  rome: [["#A5162A", "#A5162A", "#D4A32C"], ["#A5162A", WK, WK]],
  un: [["#1F5FBF", "#1F5FBF", "#1F5FBF"], ["#1F5FBF", WK, WK]],
  estes: [["#1F5A3A", "#1F5A3A", "#1F5A3A"], ["#1F5A3A", WK, WK]],
  dc: [["#1E2F5C", "#1E2F5C", "#1E2F5C"], ["#B3202C", WK, WK]],
  london: [["#5A2A7A", "#5A2A7A", "#5A2A7A"], ["#5A2A7A", WK, WK]],
  inca: [["#8A6A22", "#1E1E1E", "#1E1E1E"], ["#C9A030", WK, WK]],
  tokyo: [["#C0306A", "#C0306A", "#C0306A"], ["#C0306A", WK, WK]],
  sf: [["#C41E24", "#C41E24", "#C41E24"], ["#C41E24", WK, WK]],
  paris: [["#1E2A5A", "#1E2A5A", "#1E2A5A"], ["#1E2A5A", WK, WK]],
  cairo: [["#D4AF37", "#1C1C1C", "#1C1C1C"], ["#C9A030", WK, WK]],
  sydney: [["#B5561E", "#B5561E", "#B5561E"], ["#B5561E", WK, WK]],
  munich: [["#242424", "#242424", "#7A1A1E"], ["#B3202C", WK, WK]],
  bangkok: [["#1C2C5A", "#1C2C5A", "#1C2C5A"], ["#1C2C5A", WK, WK]],
  tashkent: [["#3CBF3A", "#1C1C1C", "#1C1C1C"], ["#3CBF3A", WK, WK]],
  saigon: [["#C8202A", "#C8202A", "#C8202A"], ["#C8202A", WK, WK]],
  mumbai: [["#4A2A6A", "#4A2A6A", "#4A2A6A"], ["#4A2A6A", WK, WK]],
  miami: [["#1A9A90", "#1A9A90", "#1A9A90"], ["#E8641E", WK, WK]],
  mexico: [["#1E5A32", "#1E5A32", "#1E5A32"], ["#C8202A", WK, WK]],
  chicago: [["#1E3A7A", "#1E3A7A", "#1E3A7A"], ["#1E3A7A", WK, WK]],
  assam: [["#283222", "#283222", "#283222"], ["#6FBF3A", WK, WK]],
  moscow: [["#8A1A1E", "#8A1A1E", "#8A1A1E"], ["#8A1A1E", WK, WK]],
  ottowa: [["#B3202C", "#2A1E1E", "#2A1E1E"], ["#B3202C", WK, WK]],
  ny: [["#1A1A1A", "#1A1A1A", "#C9A030"], ["#C9A030", WK, WK]],
};
const kitOf = (id, away) => (KITS[id] || KITS.la)[away ? 1 : 0];

const OFF_KEYS = ["c", "lg", "rg", "te", "qb", "rb", "wr1", "wr2"];
const DEF_KEYS = ["dl1", "dl2", "dl3", "lb1", "lb2", "cb1", "cb2", "s"];
const NUMS = { c: 55, lg: 66, rg: 71, te: 85, qb: 7, rb: 22, wr1: 81, wr2: 88, dl1: 90, dl2: 94, dl3: 97, lb1: 52, lb2: 54, cb1: 21, cb2: 24, s: 31 };
const BIG = new Set(["c", "lg", "rg", "dl1", "dl2", "dl3"]);
const OL = new Set(["c", "lg", "rg", "te"]);
const DL = new Set(["dl1", "dl2", "dl3"]);
const SKINS = ["#8D5524", "#C68642", "#E0AC69", "#F1C27D", "#5C3A21", "#A16E4B", "#3B2416", "#D9A066"];

const BOOM_WORDS = { mine: "KABOOM!", sack: "BOOM!", fumble: "KRAKK!", int: "PICK-SPLOSION!", td: "KA-BLAMMO!", pancake: "WHAM!", kick: "BOOM!", nitro: "BLAMMO!" };

/* ---------- small math helpers ---------- */
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const seg = (t, a, b) => clamp((t - a) / (b - a), 0, 1);
const ease = (u) => u * u * (3 - 2 * u);
const P = (x, z) => ({ x, z });
const clampX = (x) => clamp(x, -8, 118);
function mulberry(seed) {
  let a = seed >>> 0;
  return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
// keyframes [[t, x, z], ...] -> position function (linear between keys)
function kf(list) {
  return (t) => {
    if (t <= list[0][0]) return P(list[0][1], list[0][2]);
    for (let i = 1; i < list.length; i++) {
      if (t <= list[i][0]) {
        const [t0, x0, z0] = list[i - 1], [t1, x1, z1] = list[i];
        const u = t1 > t0 ? (t - t0) / (t1 - t0) : 1;
        return P(x0 + (x1 - x0) * u, z0 + (z1 - z0) * u);
      }
    }
    const l = list[list.length - 1];
    return P(l[1], l[2]);
  };
}
// closes on a moving target between t0 and t1 (w = how far it closes)
function pursue(start, target, t0, t1, w = 1, off = P(0, 0), lead = 0) {
  return (t) => {
    const s = start(t), g = target(t + lead), u = ease(seg(t, t0, t1)) * w;
    return P(s.x + (g.x + off.x - s.x) * u, s.z + (g.z + off.z - s.z) * u);
  };
}
// switch between position functions at time tc
const then = (a, tc, b) => (t) => (t < tc ? a(t) : b(t));

/* ---------- formation (field meters; offense attacks +x) ---------- */
function formation(L, kick = false) {
  if (kick) {
    return {
      c: P(L - 0.9, 0), lg: P(L - 0.9, -1.6), rg: P(L - 0.9, 1.6), te: P(L - 1, 3.2), wr1: P(L - 1, -3.2), wr2: P(L - 1.2, 4.8),
      qb: P(L - 7, 0.4), rb: P(L - 10.5, -2.2),
      dl1: P(L + 0.9, -2.3), dl2: P(L + 0.9, 0.1), dl3: P(L + 0.9, 2.4), lb1: P(L + 1, -4), lb2: P(L + 1, 4), cb1: P(L + 1.1, -5.6), cb2: P(L + 1.1, 5.6), s: P(Math.min(L + 14, 108), 0),
    };
  }
  return {
    c: P(L - 0.9, 0), lg: P(L - 0.9, -1.6), rg: P(L - 0.9, 1.6), te: P(L - 1.1, 3.4),
    qb: P(L - 4.5, 0), rb: P(L - 7.5, 0.4), wr1: P(L - 1.3, -14), wr2: P(L - 1.3, 15),
    dl1: P(L + 0.9, -2.3), dl2: P(L + 0.9, 0.1), dl3: P(L + 0.9, 2.4), lb1: P(L + 5, -3), lb2: P(L + 5, 3.5),
    cb1: P(L + 6, -14), cb2: P(L + 6, 15), s: P(Math.min(L + 13, 112), 1),
  };
}

/* ============================================================
   PLAYS — every App field animation ({type, from, to, margin,
   star, burned, sky, boom, good}) becomes a 3D choreography:
   per-player position + pose over time, the ball, the booms,
   the banners and the camera.
   ============================================================ */
function makePlan(sc, mod) {
  const T = sc.type;
  const rnd = mulberry(Math.floor((sc.id % 1) * 1e9) ^ Math.floor(sc.id));
  const L = sc.from ?? 0;
  const kick = T === "kick";
  const fm = formation(L, kick);
  const A = {}; // key -> { pos(t), pose(t) -> [name, k] | null, y(t)? }
  const st = (k) => () => fm[k];
  const plan = { L, actors: A, booms: [], banners: [], end: 3.3, focus: "ball", aura: null, cam: null, confettiAt: null };

  // ---- defaults: linemen fight, receivers run routes, DBs backpedal ----
  const runish = (T === "run" || T === "td" || T === "fumble") && !["stuff", "tfl"].includes(sc.res);
  for (const k of OL) {
    const f = fm[k];
    A[k] = { pos: kf([[0, f.x, f.z], [0.95, f.x + (runish ? 1.3 : -1.1), f.z]]), pose: (t) => (t < 0.06 ? [k === "c" ? "hike" : "stance3"] : ["block"]) };
  }
  for (const k of DL) {
    const f = fm[k];
    A[k] = { pos: kf([[0, f.x, f.z], [0.3, f.x - 0.2, f.z], [1.65, f.x - (runish ? 0.5 : 1.3), f.z * 0.9]]), pose: (t) => (t < 0.05 ? ["stance3"] : ["block"]) };
  }
  for (const k of ["wr1", "wr2"]) { const f = fm[k]; A[k] = { pos: kf([[0, f.x, f.z], [0.38, f.x + 5, f.z], [1.65, f.x + 17, f.z * 0.75]]) }; }
  for (const k of ["cb1", "cb2"]) { const f = fm[k]; A[k] = { pos: kf([[0, f.x, f.z], [0.38, f.x + 1.5, f.z], [1.65, f.x + 12, f.z * 0.8]]), pose: (t) => (t < 0.38 ? ["backpedal"] : null) }; }
  for (const k of ["lb1", "lb2"]) { const f = fm[k]; A[k] = { pos: kf([[0, f.x, f.z], [0.95, f.x + 1.5, f.z * 0.6]]) }; }
  A.s = { pos: kf([[0, fm.s.x, fm.s.z], [0.95, fm.s.x - 2, fm.s.z]]) };
  A.qb = { pos: st("qb") };
  A.rb = { pos: st("rb") };

  const hike = { mode: "flight", from: { x: L, y: 0.35, z: 0 }, toKey: "qb", t0: 0, t1: 0.16, apex: 0.25 };

  const R = sc.res || T;
  plan.keyT = 0.6; // the decisive moment (the broadcast graphic reveals the outcome die here)
  const COVER = { wr1: "cb1", wr2: "cb2", te: "s", rb: "lb1" };
  // a defender closes on a moving target, dives at tc and either lands the tackle or whiffs
  const diveAt = (k, target, t0, tc, off, missTo = null, after = "flat") => {
    const start = A[k].pos;
    const hit = target(tc);
    const land = missTo ? P(hit.x + missTo.x, hit.z + missTo.z) : P(hit.x - 0.9, hit.z + off.z);
    A[k] = {
      pos: then(pursue(start, target, t0, tc, 1, off), tc, kf([[tc, hit.x + off.x, hit.z + off.z], [tc + 0.32, land.x, land.z]])),
      pose: (t) => (t < tc - 0.22 ? null : t < tc + 0.3 ? ["dive", seg(t, tc - 0.22, tc + 0.12)] : t < tc + 1.4 ? ["flat", 1] : [after]),
    };
  };
  const celebrateAll = (t0) => {
    for (const k of DL) { const b = A[k].pose || (() => null); A[k].pose = (t) => (t > t0 + 0.4 ? ["kneel"] : b(t)); }
    for (const k of [...OL, "qb", "wr1", "wr2", "rb"]) { const b = A[k].pose || (() => null); A[k].pose = (t) => (t > t0 + 0.3 ? [k === "qb" || k.startsWith("wr") ? "celebrate" : "taunt"] : b(t)); }
  };
  const tdParty = (t0, carrier, x) => {
    plan.booms.push({ t: t0 + 0.08, kind: "td", at: { x: 115, y: 1, z: 0 }, big: true });
    plan.booms.push({ t: t0 + 0.4, kind: "kick", at: { x: 104, y: 9, z: -8 } });
    plan.booms.push({ t: t0 + 0.75, kind: "kick", at: { x: 117, y: 12, z: 9 } });
    plan.banners.push({ t: t0, text: sc.pts > 6 ? `TOUCHDOWN! +${sc.pts}` : "TOUCHDOWN!" });
    plan.confettiAt = t0;
    plan.keyT = Math.min(plan.keyT, t0);
    void x; void carrier;
  };

  /* ---------- PENALTY: the yellow d20 matched a flag number, the play is blown dead ---------- */
  if (T === "flag") {
    const offF = sc.flagSide === "off";
    for (const k of [...OFF_KEYS, ...DEF_KEYS]) {
      const f = fm[k];
      A[k] = { pos: kf([[0, f.x, f.z], [0.6, f.x, f.z]]), pose: (t) => (t < 0.35 ? (OL.has(k) || DL.has(k) ? [k === "c" ? "hike" : "stance3"] : ["ready"]) : ["stand"]) };
    }
    if (offF && sc.flagKind === 1) { const f = fm.lg; A.lg = { pos: kf([[0, f.x, f.z], [0.12, f.x, f.z], [0.3, f.x + 0.8, f.z]]), pose: (t) => (t < 0.12 ? ["stance3"] : t < 0.6 ? ["block"] : ["stand"]) }; }
    else if (!offF && sc.flagKind === 1) { const f = fm.dl2; A.dl2 = { pos: kf([[0, f.x, f.z], [0.1, f.x, f.z], [0.32, L - 0.8, f.z]]), pose: (t) => (t < 0.1 ? ["stance3"] : t < 0.6 ? ["rush"] : ["stand"]) }; }
    else {
      // holding / interference: the snap happens, then the whistle
      const hk = offF ? (sc.flagKind === 2 ? "lg" : "wr1") : (sc.flagKind === 2 ? "lb1" : "cb1");
      const f = fm[hk];
      A[hk] = { pos: kf([[0, f.x, f.z], [0.6, f.x + (offF ? 1 : -1.5), f.z * 0.95]]), pose: (t) => (t < 0.08 ? [OL.has(hk) ? "stance3" : "ready"] : t < 0.7 ? ["block"] : ["stand"]) };
    }
    plan.ball = () => ({ mode: "rest", p: { x: L, y: 0.13, z: 0 } });
    plan.flag = { t0: 0.3, t1: 0.95, from: { x: L - 4, y: 3.2, z: HALF_W + 2 }, to: { x: L + (offF ? -1.5 : 1.5), y: 0.04, z: 2.5 } };
    plan.banners.push({ t: 0.35, text: "FLAG!", bad: offF, until: 1.9 });
    plan.keyT = 0.35; plan.end = 2.6;
    plan.cam = () => ({ mode: "follow", target: "qb", off: [-13, 8, 9] });
    return plan;
  }

  /* ---------- THE CHASE (your ball): one step at a time ---------- */
  if (sc.chase) {
    const ck = sc._rk || "rb";
    const last = sc._last || {};
    const z0 = clamp(last[ck] ? last[ck].z : 0, -HALF_W + 2, HALF_W - 2);
    const X0 = sc.from;
    const lastOf = (k) => (last[k] ? P(last[k].x, last[k].z) : P(fm[k].x + (X0 - L) * 0.6, fm[k].z));
    for (const k of [...OFF_KEYS, ...DEF_KEYS]) { const p0 = lastOf(k); A[k] = { pos: () => p0, pose: null }; }
    const nearest = DEF_KEYS.map((k) => [k, Math.hypot(lastOf(k).x - X0, lastOf(k).z - z0)]).sort((a, b) => a[1] - b[1]).map((e) => e[0]);
    plan.focus = ck; if (sc.star) plan.aura = ck;
    if (R === "breakfree") {
      const td = !!sc.td;
      const X1 = td ? 113 : sc.to;
      const z1 = z0 * 0.7;
      const dur = Math.max(0.9, (X1 - X0) / 9.5);
      const run = kf([[0, X0, z0], [dur, X1, z1]]);
      const endT = dur + 0.4;
      A[ck] = { pos: then(run, dur, kf([[dur, X1, z1], [endT, X1 + (td ? 1.2 : 0.4), z1]])), pose: (t) => (t < dur ? ["carry"] : td ? (t < dur + 0.4 ? ["spike", seg(t, dur, dur + 0.35)] : ["celebrate"]) : ["ready"]) };
      const w = nearest[0];
      const p0 = lastOf(w);
      A[w] = { pos: kf([[0, p0.x, p0.z], [0.3, X0 + 2.4, z0 + 0.6], [0.62, X0 + 1.6, z0 + 1.6]]), pose: (t) => (t < 0.18 ? null : t < 0.55 ? ["dive", seg(t, 0.18, 0.45)] : ["flat", 1]) };
      plan.banners.push({ t: 0.3, text: "BREAKS FREE!", until: 1.3 });
      nearest.slice(1).forEach((k, i) => { const s0 = lastOf(k); A[k] = { pos: pursue(() => s0, run, 0.1, dur, td ? 0.7 : 0.8, P(-2 - i * 0.9, (i % 2 ? 1 : -1) * (1.2 + i * 0.6))), pose: td ? (t) => (t > dur + 0.3 ? ["kneel"] : null) : null }; });
      OFF_KEYS.filter((k) => k !== ck).forEach((k, i) => { const s0 = lastOf(k); A[k] = { pos: pursue(() => s0, run, 0.1, dur, 0.45, P(-4 - i, (i % 2 ? 1 : -1) * 3)), pose: td ? (t) => (t > dur + 0.3 ? ["celebrate"] : null) : null }; });
      plan.ball = (t) => (!td || t < dur + 0.12 ? { mode: "held", who: ck } : t < dur + 0.5 ? { mode: "flight", fromHand: ck, fromT: dur + 0.12, to: { x: X1 + 2, y: 0.12, z: z1 }, t0: dur + 0.12, t1: dur + 0.5, apex: 1.6, tumble: true } : { mode: "rest", p: { x: X1 + 2, y: 0.12, z: z1 } });
      plan.keyT = 0.3;
      if (td) { tdParty(dur, ck); plan.end = dur + 2.2; plan.cam = (t) => (t < dur ? { mode: "follow", target: ck, off: [-10, 6, 6.5] } : { mode: "orbit", target: ck, r: 11, h: 4.2, t0: dur }); }
      else { plan.hold = true; plan.end = endT + 0.2; plan.cam = () => ({ mode: "follow", target: ck, off: [-10, 6, 6.5] }); }
      return plan;
    }
    if (R === "tackle") {
      const tk = nearest[0];
      const run = kf([[0, X0, z0], [0.55, X0 + 1.0, z0]]);
      const hitT = 0.5;
      A[ck] = { pos: then(run, hitT, kf([[hitT, X0 + 0.9, z0], [hitT + 0.3, X0 + 0.3, z0]])), pose: (t) => (t < hitT ? ["carry"] : t < 2.4 ? ["flatBack", seg(t, hitT, hitT + 0.3)] : sc.fumble ? ["kneel"] : ["stand"]) };
      const p0 = lastOf(tk);
      A[tk] = { pos: then(kf([[0, p0.x, p0.z], [hitT, X0 + 1.6, z0 + 0.25]]), hitT, kf([[hitT, X0 + 1.6, z0 + 0.25], [hitT + 0.3, X0 + 0.6, z0 + 0.25]])), pose: (t) => (t < hitT - 0.22 ? null : t < hitT + 0.3 ? ["dive", seg(t, hitT - 0.22, hitT + 0.1)] : t < 1.6 ? ["flat", 1] : ["taunt"]) };
      nearest.slice(1, 4).forEach((k, i) => { const s0 = lastOf(k); A[k] = { pos: pursue(() => s0, run, 0, 1.2, 0.75, P(1.5 + i, (i % 2 ? 1 : -1) * (1.4 + i))) }; });
      if (sc.fumble) {
        const loose = { x: X0 + 2.4, z: z0 + 2 };
        const rec = nearest[1] || tk;
        const s0 = lastOf(rec);
        A[rec] = { pos: kf([[0, s0.x, s0.z], [1.1, loose.x + 0.7, loose.z], [1.35, loose.x, loose.z]]), pose: (t) => (t < 1.05 ? null : t < 1.4 ? ["dive", seg(t, 1.05, 1.3)] : ["flat", 1]) };
        plan.ball = (t) => (t < hitT ? { mode: "held", who: ck } : t < 1.0 ? { mode: "flight", fromHand: ck, fromT: hitT, to: { x: loose.x, y: 0.12, z: loose.z }, t0: hitT, t1: 1.0, apex: 2, tumble: true } : { mode: "rest", p: { x: loose.x, y: 0.12, z: loose.z } });
        plan.booms.push({ t: hitT, kind: "fumble", at: ck });
        plan.banners.push({ t: hitT, text: "FORCED FUMBLE!", bad: true });
      } else {
        plan.ball = () => ({ mode: "held", who: ck });
        plan.banners.push({ t: hitT, text: sc.strip ? "STRIP ATTEMPT... HELD ON!" : "DRAGGED DOWN", bad: true, until: 1.9 });
      }
      plan.keyT = hitT; plan.end = 2.8;
      plan.cam = () => ({ mode: "follow", target: ck, off: [-7, 4.2, 5.5] });
      return plan;
    }
    // slide: goes down safe
    A[ck] = { pos: kf([[0, X0, z0], [0.45, X0 + 0.6, z0]]), pose: (t) => (t < 0.3 ? ["carry"] : ["kneel"]) };
    nearest.slice(0, 3).forEach((k, i) => { const s0 = lastOf(k); A[k] = { pos: kf([[0, s0.x, s0.z], [0.9, X0 + 1.6 + i * 0.4, z0 + (i - 1) * 1.6]]), pose: (t) => (t > 0.95 ? ["stand"] : null) }; });
    plan.ball = () => ({ mode: "held", who: ck });
    plan.banners.push({ t: 0.35, text: "DOWN SAFE", until: 1.6 });
    plan.keyT = 0.35; plan.end = 2.2;
    plan.cam = () => ({ mode: "follow", target: ck, off: [-7, 4.2, 5.5] });
    return plan;
  }

  /* ---------- RUN PLAYS ---------- */
  if (T === "run" || T === "td" || T === "fumble") {
    const td = T === "td" || !!sc.td;
    const F0 = L;
    const holeZ = [-1.8, 0, 1.8][Math.floor(rnd() * 3)];
    A.qb = { pos: kf([[0, fm.qb.x, 0], [0.28, F0 - 4.7, 0.1], [0.8, F0 - 6, -2.6]]), pose: (t) => (t > 0.12 && t < 0.36 ? ["handoff"] : null) };
    plan.focus = "rb";
    if (sc.star) plan.aura = "rb";

    // stopped at (or behind) the line: STUFFED / TACKLE FOR LOSS / FUMBLE SCARE
    if (R === "stuff" || R === "tfl" || R === "scare") {
      const tfl = R === "tfl";
      const hitT = tfl ? 0.42 : 0.62;
      const hz = tfl ? holeZ * 0.5 : holeZ;
      const hitX = tfl ? F0 + (sc.gain ?? -3) + 0.3 : F0 - 0.2;
      const rbPath = kf([[0, fm.rb.x, fm.rb.z], [0.3, F0 - 4.4, 0.45], [hitT, hitX, hz]]);
      A.rb = {
        pos: then(rbPath, hitT, kf([[hitT, hitX, hz], [hitT + 0.35, hitX - 0.5, hz]])),
        pose: (t) => (t < 0.3 ? null : t < hitT ? ["carry"] : R === "scare" ? (t < hitT + 0.45 ? ["catch"] : t < 2.4 ? ["flatBack", seg(t, hitT + 0.4, hitT + 0.7)] : ["kneel"]) : t < 2.4 ? ["flatBack", seg(t, hitT, hitT + 0.3)] : ["kneel"]),
      };
      const first = tfl ? "dl1" : "dl2";
      diveAt(first, rbPath, 0.04, hitT, P(0.7, 0.15), null, "taunt");
      if (!tfl) {
        diveAt("lb1", rbPath, 0.1, hitT + 0.15, P(0.6, -0.7), null, "laugh");
        for (const k of OL) { const f = fm[k]; A[k].pos = kf([[0, f.x, f.z], [0.6, f.x - 0.3, f.z], [1.1, f.x - 1, f.z]]); }
      }
      for (const k of ["lb2", "s", "dl3"]) if (k !== first) A[k].pos = pursue(A[k].pos, rbPath, 0.2, hitT + 0.4, 0.7, P(1.6, fm[k].z > 0 ? 1.4 : -1.4));
      if (R === "scare") {
        const up = { x: hitX - 0.2, y: 2.1, z: hz };
        plan.ball = (t) => t < 0.16 ? hike : t < 0.3 ? { mode: "held", who: "qb" } : t < hitT ? { mode: "held", who: "rb" }
          : t < hitT + 0.45 ? { mode: "flight", fromHand: "rb", fromT: hitT, to: up, t0: hitT, t1: hitT + 0.25, apex: 0.6, tumble: true }
            : { mode: "held", who: "rb" };
        plan.ball = ((b) => (t) => (t >= hitT + 0.25 && t < hitT + 0.45 ? { mode: "flight", from: up, toKey: "rb", t0: hitT + 0.25, t1: hitT + 0.45, apex: 0.2, tumble: true } : b(t)))(plan.ball);
        plan.banners.push({ t: hitT + 0.1, text: "BOBBLE... HELD ON!", until: 2 });
        plan.booms.push({ t: hitT, kind: "fumble", at: "rb" });
      } else {
        plan.ball = (t) => (t < 0.16 ? hike : t < 0.3 ? { mode: "held", who: "qb" } : { mode: "held", who: "rb" });
        plan.banners.push({ t: hitT, text: tfl ? `LOSS OF ${Math.abs(sc.gain ?? 3)}!` : sc.strip ? "STRIP ATTEMPT!" : "STUFFED!", bad: true, until: 2 });
        if (tfl) plan.booms.push({ t: hitT, kind: "sack", at: "rb" });
      }
      plan.keyT = hitT; plan.end = 3.0;
      plan.cam = () => ({ mode: "follow", target: "rb", off: [-9, 5.5, 6] });
      return plan;
    }
    const F0b = F0;
    const T0 = td ? 114 : Math.max(sc.to ?? L, L - 3);
    const dist = Math.abs(T0 - F0b);
    const runEnd = T === "fumble" ? 0.62 : 0.62 + Math.max(0.55, dist / (td ? 10.5 : 10));
    const weave = (rnd() - 0.5) * 5;
    const rbRun = kf([[0, fm.rb.x, fm.rb.z], [0.3, F0 - 4.4, 0.45], [0.62, F0 - 0.4, holeZ], [(0.62 + runEnd) / 2, (F0 + T0) / 2, holeZ + weave], [runEnd, T0, holeZ + weave * 0.4]]);

    if (T === "fumble") {
      const hitT = 0.62;
      const rbPos = then(rbRun, hitT, kf([[hitT, F0 - 0.4, holeZ], [hitT + 0.3, F0 - 1.3, holeZ]]));
      A.rb = { pos: rbPos, pose: (t) => (t < 0.3 ? null : t < hitT ? ["carry"] : t < 1.9 ? ["flatBack", seg(t, hitT, hitT + 0.28)] : ["kneel"]) };
      const dlStart = A.dl2.pos;
      A.dl2 = { pos: then(pursue(dlStart, rbRun, 0.05, hitT, 1, P(0.6, 0)), hitT, kf([[hitT, F0 + 0.2, holeZ], [hitT + 0.3, F0 - 0.9, holeZ]])), pose: (t) => (t < 0.05 ? ["stance3"] : t < hitT - 0.2 ? null : t < hitT + 0.3 ? ["dive", seg(t, hitT - 0.2, hitT + 0.15)] : t < 1.55 ? ["flat", 1] : ["taunt"]) };
      const loose = { x: F0 + 2.6, z: holeZ + 3 }, loose2 = { x: F0 + 3.6, z: holeZ + 3.8 };
      const lbStart = A.lb1.pos;
      A.lb1 = { pos: then(pursue(lbStart, () => P(loose2.x, loose2.z), 0.4, 1.35, 1, P(0.8, 0)), 1.35, kf([[1.35, loose2.x + 0.8, loose2.z], [1.6, loose2.x, loose2.z]])), pose: (t) => (t < 1.15 ? null : t < 1.6 ? ["dive", seg(t, 1.15, 1.45)] : ["flat", 1]) };
      A.lb2 = { pos: pursue(A.lb2.pos, () => P(loose2.x, loose2.z), 0.4, 1.6, 0.8, P(2, 1.5)), pose: (t) => (t > 1.8 ? ["laugh"] : null) };
      plan.ball = (t) => t < 0.16 ? hike : t < 0.3 ? { mode: "held", who: "qb" } : t < hitT ? { mode: "held", who: "rb" }
        : t < 1.05 ? { mode: "flight", fromHand: "rb", fromT: hitT, to: { x: loose.x, y: 0.12, z: loose.z }, t0: hitT, t1: 1.05, apex: 2.4, tumble: true }
        : t < 1.38 ? { mode: "flight", from: { x: loose.x, y: 0.12, z: loose.z }, to: { x: loose2.x, y: 0.12, z: loose2.z }, t0: 1.05, t1: 1.38, apex: 0.7, tumble: true }
        : { mode: "rest", p: { x: loose2.x, y: 0.12, z: loose2.z } };
      plan.booms.push({ t: hitT, kind: "fumble", at: "rb" });
      plan.banners.push({ t: hitT + 0.05, text: "FUMBLE!", bad: true });
      plan.keyT = hitT;
      plan.cam = (t) => ({ mode: "follow", target: t < hitT ? "rb" : "ball", off: t < hitT ? [-11, 6.5, 6] : [-8, 5, 6] });
      plan.end = 3.3;
      return plan;
    }

    const pending = !!sc.pending && !td; // your chase comes next: the carrier is still loose
    const move = sc.move || "";
    const tm = 0.62 + (runEnd - 0.62) * 0.42;
    const used = new Set();
    // the ROD move, acted out against a linebacker
    if (move === "broken" || move === "stiff" || move === "hurdle") {
      used.add("lb1");
      const mp = rbRun(tm);
      if (move === "broken") { diveAt("lb1", rbRun, 0.15, tm, P(0.6, 0.5), P(-1.1, 1.2), "kneel"); plan.banners.push({ t: tm, text: "BROKEN TACKLE!", until: tm + 1 }); }
      if (move === "hurdle") { diveAt("lb1", rbRun, 0.15, tm, P(0.5, 0.05), P(-1.3, 0.1), "kneel"); plan.banners.push({ t: tm, text: "HURDLE!", until: tm + 1 }); }
      if (move === "stiff") {
        const st = A.lb1.pos;
        A.lb1 = { pos: then(pursue(st, rbRun, 0.15, tm, 1, P(0.75, 0.3)), tm, kf([[tm, mp.x + 0.75, mp.z + 0.3], [tm + 0.4, mp.x + 0.1, mp.z + 1.7]])), pose: (t) => (t < tm ? null : t < tm + 1.5 ? ["flatBack", seg(t, tm, tm + 0.35)] : ["kneel"]) };
        plan.banners.push({ t: tm, text: "STIFF-ARM!", until: tm + 1 });
        plan.booms.push({ t: tm + 0.05, kind: "pancake", at: "lb1" });
      }
      plan.keyT = tm;
    } else plan.keyT = 0.62;
    if (sc.quick) plan.banners.push({ t: 0.62, text: "QUICK BURST!", until: 1.5 });
    // the machine's chase, folded in: each broken tackle is a defender that whiffs
    const breaks = Math.min(3, sc.breaks || 0);
    const whiffers = ["cb2", "s", "cb1"].filter((k) => !used.has(k)).slice(0, breaks);
    whiffers.forEach((k, i) => { used.add(k); const tw = 0.62 + (runEnd - 0.62) * (0.6 + 0.12 * i); diveAt(k, rbRun, 0.2, tw, P(0.5, i % 2 ? -0.6 : 0.6), P(-1.2, i % 2 ? -1.3 : 1.3), "kneel"); });
    if (breaks) plan.banners.push({ t: 0.62 + (runEnd - 0.62) * 0.6, text: breaks > 1 ? `${breaks} BROKEN TACKLES!` : "SHAKES ONE MORE!", until: runEnd });

    const tackler = td || pending ? null : ["s", "lb1", "lb2", "cb1"].find((k) => !used.has(k) && (dist > 12 ? true : k !== "s")) || "lb2";
    const pancake = (sc.margin || 0) >= 25;
    const getUp = runEnd + 0.95;
    plan.end = pending ? runEnd + 0.7 : Math.max(3.3, getUp + (td ? 1.9 : 1.4));
    if (pending) plan.hold = true;
    const zEnd = holeZ + weave * 0.4;
    const rbAfter = td ? kf([[runEnd, T0, zEnd], [runEnd + 0.5, T0 + 1.5, holeZ * 0.3]]) : pending ? kf([[runEnd, T0, zEnd], [runEnd + 0.4, T0 + 0.3, zEnd]]) : kf([[runEnd, T0, zEnd], [runEnd + 0.3, T0 - 0.6, zEnd]]);
    const rbPos = then(rbRun, runEnd, rbAfter);
    const react = pancake || sc.star ? "taunt" : "laugh";
    const fumbleEnd = !!sc.chaseFumble;
    A.rb = {
      pos: rbPos,
      pose: (t) => (t < 0.3 ? null : t < runEnd ? (move === "stiff" && t > tm - 0.15 && t < tm + 0.25 ? ["stiffarm"] : ["carry"])
        : td ? (t < runEnd + 0.4 ? ["spike", seg(t, runEnd, runEnd + 0.35)] : ["celebrate"])
          : pending ? ["ready"]
            : t < getUp ? ["flatBack", seg(t, runEnd, runEnd + 0.28)] : fumbleEnd ? ["kneel"] : [react]),
    };
    if (move === "hurdle") { A.rb.y = (t) => { const u = seg(t, tm - 0.22, tm + 0.3); return u > 0 && u < 1 ? 1.25 * 4 * u * (1 - u) : 0; }; }
    if (sc.boom === "mine") {
      const mt = 0.78;
      A.rb.y = (t) => { const u = seg(t, mt, mt + 0.6); return u > 0 && u < 1 ? 5.5 * 4 * u * (1 - u) : 0; };
      const basePose = A.rb.pose;
      A.rb.pose = (t) => (t > mt && t < mt + 0.6 ? ["flail"] : basePose(t));
      plan.booms.push({ t: mt, kind: "mine", at: { x: F0 + 0.6, y: 0.3, z: holeZ }, big: true });
    }
    if (tackler) {
      used.add(tackler);
      const tStart = A[tackler].pos;
      A[tackler] = {
        pos: then(pursue(tStart, rbRun, 0.15, runEnd, 1, P(0.8, 0.25)), runEnd, kf([[runEnd, T0 + 0.8, zEnd + 0.25], [runEnd + 0.3, T0 - 0.2, zEnd + 0.25]])),
        pose: (t) => (t < runEnd - 0.22 ? null : t < runEnd + 0.3 ? ["dive", seg(t, runEnd - 0.22, runEnd + 0.12)] : t < getUp + 0.3 ? ["flat", 1] : ["stand"]),
      };
      if (sc.chaseStrip) plan.banners.push({ t: runEnd, text: "STRIP ATTEMPT... HELD ON!", until: runEnd + 1.3 });
    }
    // the rest of the defense chases (and misses, if it's a TD; closes in if the chase goes on)
    const chasers = DEF_KEYS.filter((k) => !used.has(k) && !DL.has(k));
    chasers.forEach((k, i) => {
      const off = P(1.5 + i * 1.3, (i % 2 ? 1 : -1) * (1.5 + i));
      A[k] = { pos: pursue(A[k].pos, rbRun, 0.25 + i * 0.05, runEnd + 0.2, td ? 0.82 : pending ? 0.8 : 0.72, off, td ? -0.25 : 0.1), pose: td ? (t) => (t > runEnd + 0.4 ? ["kneel"] : null) : null };
    });
    for (const [w, c] of [["wr1", "cb1"], ["wr2", "cb2"]]) {
      const cb = A[c].pos;
      A[w] = { pos: pursue(A[w].pos, cb, 0.2, 0.95, 0.85, P(-1, 0)), pose: (t) => (t > 0.9 && t < runEnd + 0.3 ? ["block"] : null) };
    }
    if (td) celebrateAll(runEnd);
    if (pancake) {
      A.dl2.pos = kf([[0, fm.dl2.x, fm.dl2.z], [0.38, fm.dl2.x - 0.3, 0], [0.65, fm.dl2.x + 1.4, 0]]);
      A.dl2.pose = (t) => (t < 0.05 ? ["stance3"] : t < 0.36 ? ["block"] : ["flatBack", seg(t, 0.36, 0.6)]);
      A.c.pose = (t) => (t < 0.06 ? ["hike"] : t < getUp ? ["block"] : ["taunt"]);
      plan.booms.push({ t: 0.4, kind: "pancake", at: "dl2" });
      plan.banners.push({ t: 0.4, text: "PANCAKE!", until: 1.2 });
    }
    if (fumbleEnd) {
      const loose = { x: T0 + 1.8, z: zEnd + 2.2 };
      const rec = chasers[0] || "lb2";
      const rs = A[rec].pos;
      A[rec] = { pos: then(rs, runEnd + 0.2, kf([[runEnd + 0.2, rs(runEnd + 0.2).x, rs(runEnd + 0.2).z], [runEnd + 0.75, loose.x + 0.7, loose.z], [runEnd + 1.0, loose.x, loose.z]])), pose: (t) => (t < runEnd + 0.7 ? null : t < runEnd + 1.05 ? ["dive", seg(t, runEnd + 0.7, runEnd + 0.95)] : ["flat", 1]) };
      plan.ball = (t) => t < 0.16 ? hike : t < 0.3 ? { mode: "held", who: "qb" } : t < runEnd ? { mode: "held", who: "rb" }
        : t < runEnd + 0.55 ? { mode: "flight", fromHand: "rb", fromT: runEnd, to: { x: loose.x, y: 0.12, z: loose.z }, t0: runEnd, t1: runEnd + 0.55, apex: 2.2, tumble: true }
          : { mode: "rest", p: { x: loose.x, y: 0.12, z: loose.z } };
      plan.booms.push({ t: runEnd, kind: "fumble", at: "rb" });
      plan.banners.push({ t: runEnd + 0.05, text: "FORCED FUMBLE!", bad: true });
    } else {
      plan.ball = (t) => t < 0.16 ? hike : t < 0.3 ? { mode: "held", who: "qb" }
        : !td || t < runEnd + 0.12 ? { mode: "held", who: "rb" }
          : t < runEnd + 0.5 ? { mode: "flight", fromHand: "rb", fromT: runEnd + 0.12, to: { x: T0 + 2.2, y: 0.12, z: holeZ * 0.3 }, t0: runEnd + 0.12, t1: runEnd + 0.5, apex: 1.6, tumble: true }
            : { mode: "rest", p: { x: T0 + 2.2, y: 0.12, z: holeZ * 0.3 } };
    }
    if (td) {
      tdParty(runEnd, "rb");
      plan.cam = (t) => (t < runEnd - 0.1 ? { mode: "follow", target: "rb", off: [-11, 6, 6.5] } : { mode: "orbit", target: "rb", r: 11, h: 4.2, t0: runEnd });
    } else plan.cam = () => ({ mode: "follow", target: "rb", off: [-11, 6.5, 6.5] });
    return plan;
  }

  /* ---------- PASS PLAYS ---------- */
  if (T === "pass" || T === "incomplete" || T === "int" || T === "sack") {
    const F0 = L;
    const drop = P(F0 - 7, 0);
    const rel = 0.5;
    const qbDrop = kf([[0, fm.qb.x, 0], [0.4, drop.x, 0]]);
    plan.focus = "qb";

    // the pocket collapses: SACK / STRIP SACK / DRAGGED DOWN scrambling
    if (R === "sack" || R === "stripsack" || R === "scramble") {
      const scr = R === "scramble";
      const sackT = scr ? 1.25 : 0.56;
      const endX = scr ? F0 + (sc.gain ?? -3) : drop.x;
      const qbRun = scr ? kf([[0, fm.qb.x, 0], [0.4, drop.x, 0], [0.75, drop.x + 0.5, -1.5], [sackT, endX, -5.5]]) : qbDrop;
      const qz = scr ? -5.5 : 0;
      const sacker = scr ? "lb1" : "dl2";
      A.qb = { pos: then(qbRun, sackT, kf([[sackT, endX, qz], [sackT + 0.35, endX - 1.2, qz + 0.2]])), pose: (t) => (t < (scr ? 0.4 : sackT) ? ["backpedal"] : t < sackT ? ["carry"] : t < 3 ? ["flatBack", seg(t, sackT, sackT + 0.3)] : ["kneel"]) };
      const sStart = A[sacker].pos;
      A[sacker] = { pos: then(pursue(sStart, qbRun, 0.04, sackT, 1, P(0.7, 0.1)), sackT, kf([[sackT, endX + 0.7, qz + 0.1], [sackT + 0.35, endX - 0.6, qz + 0.15]])), pose: (t) => (t < 0.05 && !scr ? ["stance3"] : t < sackT - 0.2 ? null : t < sackT + 0.32 ? ["dive", seg(t, sackT - 0.2, sackT + 0.1)] : t < 1.3 + (scr ? 0.7 : 0) ? ["flat", 1] : ["taunt"]) };
      if (!scr) { A.c.pose = (t) => (t < 0.06 ? ["hike"] : t < sackT ? ["block"] : ["flatBack", seg(t, sackT - 0.1, sackT + 0.15)]); A.c.pos = kf([[0, fm.c.x, 0], [0.4, fm.c.x - 1.6, 0.6]]); }
      if (sacker !== "lb1") A.lb1 = { pos: pursue(A.lb1.pos, qbRun, 0.2, 1.2, 0.75, P(2.5, -1.5)), pose: (t) => (t > 1.65 ? ["laugh"] : null) };
      for (const k of ["dl1", "dl3", ...(scr ? ["dl2"] : [])]) A[k].pos = pursue(A[k].pos, qbRun, 0.3, scr ? 1.4 : 1.0, 0.7, P(2, fm[k].z * 0.8));
      if (R === "stripsack") {
        const loose = { x: drop.x - 1.4, z: 1.6 };
        const rec = sc.lost ? "dl1" : "c";
        const rs = A[rec].pos;
        A[rec] = { pos: then(rs, 0.6, kf([[0.6, rs(0.6).x, rs(0.6).z], [1.05, loose.x + 0.7, loose.z], [1.3, loose.x, loose.z]])), pose: (t) => (t < 1.0 ? (rec === "c" && t < 0.06 ? ["hike"] : null) : t < 1.35 ? ["dive", seg(t, 1.0, 1.25)] : t < 2.2 ? ["flat", 1] : [sc.lost ? "taunt" : "stand"]) };
        plan.ball = (t) => t < 0.16 ? hike : t < sackT ? { mode: "held", who: "qb" }
          : t < 0.95 ? { mode: "flight", fromHand: "qb", fromT: sackT, to: { x: loose.x, y: 0.12, z: loose.z }, t0: sackT, t1: 0.95, apex: 1.8, tumble: true }
            : { mode: "rest", p: { x: loose.x, y: 0.12, z: loose.z } };
        plan.booms.push({ t: sackT, kind: "fumble", at: "qb" });
        plan.banners.push({ t: sackT, text: "STRIP SACK!", bad: true, until: 1.4 });
        plan.banners.push({ t: 1.4, text: sc.lost ? "TURNOVER!" : "OFFENSE RECOVERS!", bad: !!sc.lost });
      } else {
        plan.ball = (t) => (t < 0.16 ? hike : { mode: "held", who: "qb" });
        const big = !!(mod && mod.dB);
        plan.booms.push({ t: sackT, kind: big ? "nitro" : "sack", at: "qb", big });
        plan.banners.push({ t: sackT, text: scr ? `DRAGGED DOWN! ${sc.gain ?? -3}` : `SACK! ${sc.gain != null ? sc.gain : ""}`.trim(), bad: true });
      }
      plan.keyT = sackT;
      plan.end = Math.max(3.0, sackT + 2.2);
      plan.cam = (t) => ({ mode: "follow", target: "qb", off: t < 0.4 ? [-10, 6, 6] : [-6, 3.6, 5.5] });
      return plan;
    }

    // a checkdown stuffed at the line (DOD 2 / 6 on a pass)
    if (R === "stuff") {
      const qbPos = qbDrop;
      A.qb = { pos: qbPos, pose: (t) => (t < 0.32 ? ["backpedal"] : t < 0.62 ? ["throw", seg(t, 0.32, 0.6)] : ["stand"]) };
      const catchT = 0.92, hitT = 1.18;
      const rbR = kf([[0, fm.rb.x, fm.rb.z], [0.6, F0 - 3, 5], [catchT, F0 - 1.4, 6.2], [hitT, F0 - 0.2, 6.4]]);
      A.rb = { pos: then(rbR, hitT, kf([[hitT, F0 - 0.2, 6.4], [hitT + 0.3, F0 - 0.8, 6.4]])), pose: (t) => (t > catchT - 0.2 && t < catchT + 0.08 ? ["catch"] : t < catchT ? null : t < hitT ? ["carry"] : t < 2.6 ? ["flatBack", seg(t, hitT, hitT + 0.3)] : ["stand"]) };
      plan.focus = "rb";
      diveAt("lb2", rbR, 0.1, hitT, P(0.7, 0.1), null, "taunt");
      A.lb1.pos = pursue(A.lb1.pos, rbR, 0.3, hitT + 0.3, 0.8, P(1.6, -1.2));
      plan.ball = (t) => (t < 0.16 ? hike : t < rel ? { mode: "held", who: "qb" } : t < catchT ? { mode: "flight", fromHand: "qb", fromT: rel, toKey: "rb", t0: rel, t1: catchT, apex: 1.2, spiral: true } : { mode: "held", who: "rb" });
      plan.banners.push({ t: hitT, text: "STUFFED! NO GAIN", bad: true, until: 2.4 });
      plan.keyT = hitT; plan.end = 3.1;
      plan.cam = (t) => ({ mode: "follow", target: t < catchT ? "qb" : "rb", off: [-10, 6, 6.5] });
      return plan;
    }

    // batted at the line of scrimmage
    if (R === "batted") {
      A.qb = { pos: qbDrop, pose: (t) => (t < 0.32 ? ["backpedal"] : t < 0.62 ? ["throw", seg(t, 0.32, 0.6)] : ["stand"]) };
      const hitT = 0.68;
      A.dl2 = { pos: kf([[0, fm.dl2.x, fm.dl2.z], [0.4, F0 + 0.1, 0], [0.9, F0 - 0.2, 0.1]]), pose: (t) => (t < 0.05 ? ["stance3"] : t < 0.45 ? ["block"] : t < 1.0 ? ["swat"] : ["taunt"]), y: (t) => { const u = seg(t, 0.46, 0.92); return u > 0 && u < 1 ? 0.9 * 4 * u * (1 - u) : 0; } };
      const hitP = { x: F0 + 0.1, y: 3.0, z: 0.1 }, g1 = { x: F0 - 2.5, y: 0.12, z: 2.2 };
      plan.ball = (t) => t < 0.16 ? hike : t < rel ? { mode: "held", who: "qb" }
        : t < hitT ? { mode: "flight", fromHand: "qb", fromT: rel, to: hitP, t0: rel, t1: hitT, apex: 0.4, spiral: true }
          : t < hitT + 0.7 ? { mode: "flight", from: hitP, to: g1, t0: hitT, t1: hitT + 0.7, apex: 2.2, tumble: true }
            : { mode: "rest", p: g1 };
      plan.focus = "dl2";
      plan.banners.push({ t: hitT, text: "BATTED DOWN!", bad: true });
      plan.booms.push({ t: hitT, kind: "pancake", at: hitP });
      plan.keyT = hitT; plan.end = 3.0;
      plan.cam = () => ({ mode: "follow", target: "qb", off: [-9, 5.5, 6.5] });
      return plan;
    }

    // a throw: to the card's actual receiver, at the called depth
    const rk = sc._rk || "wr1", ck = COVER[rk] || "cb1";
    const td = !!sc.td;
    const pending = !!sc.pending && !td;
    const depthX = [7, 15, 23][sc.depth ?? 0] ?? 9;
    const rf = fm[rk];
    const sgn = rk === "wr1" ? -1 : 1;
    const T0 = td ? 114 : sc.to ?? F0 + 10;
    const catchX = R === "catch"
      ? clamp(sc.move === "spectacular" ? Math.min(T0, F0 + depthX + 3) : Math.min(T0 - 1.5, F0 + depthX), F0 + 1.5, td ? 110.5 : 108)
      : Math.min(F0 + depthX, 107);
    const C = P(catchX, rk === "rb" ? 7 : rk === "te" ? 4.5 + rnd() * 3 : sgn * (8 + rnd() * 4));
    const sky = !!sc.sky;
    const flightLen = sky ? 1.55 : clamp(Math.hypot(C.x - drop.x, C.z) / 24, 0.45, 1.25);
    const catchT = rel + flightLen;
    plan.keyT = catchT;
    const qbPos = qbDrop;
    A.qb = { pos: qbPos, pose: (t) => (t < 0.32 ? ["backpedal"] : t < 0.62 ? ["throw", seg(t, 0.32, 0.6)] : R === "int" && t > catchT + 0.4 ? ["kneel"] : td && t > catchT + 0.3 ? ["celebrate"] : ["stand"]) };
    const route = rk === "rb" ? kf([[0, rf.x, rf.z], [rel, F0 - 1, 5], [catchT, C.x, C.z]]) : kf([[0, rf.x, rf.z], [rel, F0 + (C.x - F0) * 0.5, rf.z * 0.85], [catchT, C.x, C.z]]);
    plan.focus = rk;
    if (sc.star) plan.aura = rk;
    for (const k of DL) A[k].pos = pursue(A[k].pos, qbPos, 0.2, 1.4, 0.45, P(1.6, fm[k].z * 0.8));
    if (rk !== "wr2") { A.wr2 = { pos: kf([[0, fm.wr2.x, fm.wr2.z], [0.5, F0 + 6, fm.wr2.z], [2.2, F0 + 22, 9]]) }; if (ck !== "cb2") A.cb2 = { pos: pursue(A.cb2.pos, A.wr2.pos, 0.3, 1.6, 0.9, P(1.4, -0.6)) }; }
    if (ck !== "lb1") A.lb1.pos = kf([[0, fm.lb1.x, fm.lb1.z], [0.9, F0 + 7, -6]]);
    if (ck !== "s") A.s = { pos: pursue(A.s.pos, () => C, 0.4, catchT + 0.4, 0.75, P(2.5, 2)) };
    if (rk === "rb") A.rb = { pos: route }; // (RB/TE targets run their own route; the rest keep theirs)
    const ballHeld = (t) => (t < 0.16 ? hike : t < rel ? { mode: "held", who: "qb" } : null);
    const apex = sky ? 22 : 2.2 + flightLen * 3.2;
    const camThrow = (t, after) => (t < rel ? { mode: "follow", target: "qb", off: [-11, 6.5, 6] } : t < catchT ? { mode: "follow", target: "ball", off: [-12, 8, 8] } : after);
    const leapY = (t0, t1, h) => (t) => { const u = seg(t, t0, t1); return u > 0 && u < 1 ? h * 4 * u * (1 - u) : 0; };

    if (R === "catch") {
      const burned = !!sc.burned, move = sc.move || "";
      const spect = move === "spectacular";
      const yacEnd = spect ? catchT + 0.05 : catchT + Math.max(0.45, (T0 - C.x) / 9);
      const getUp = spect ? catchT + 1.1 : yacEnd + 1;
      const tmY = catchT + (yacEnd - catchT) * 0.45;
      const wrAfter = spect ? kf([[catchT, C.x, C.z], [catchT + 0.35, C.x + 1.1, C.z]]) : kf([[catchT, C.x, C.z], [yacEnd, T0, C.z * 0.7], [yacEnd + 0.3, T0 + (burned || td ? 2 : pending ? 0.3 : -0.5), C.z * 0.7]]);
      const wr = then(route, catchT, wrAfter);
      A[rk] = {
        pos: wr,
        pose: (t) => (spect ? (t < catchT - 0.3 ? null : t < catchT + 0.3 ? ["dive", seg(t, catchT - 0.3, catchT + 0.1)] : t < getUp ? ["flat", 1] : td ? ["celebrate"] : pending ? ["ready"] : [sc.star ? "taunt" : "laugh"])
          : t > catchT - 0.22 && t < catchT + 0.1 ? ["catch"] : t < catchT ? null
            : t < yacEnd ? (move === "stiff" && t > tmY - 0.15 && t < tmY + 0.25 ? ["stiffarm"] : ["carry"])
              : td ? (t < yacEnd + 0.4 ? ["spike", seg(t, yacEnd, yacEnd + 0.35)] : ["celebrate"])
                : burned ? (t < yacEnd + 0.3 ? ["carry"] : ["taunt"])
                  : pending ? ["ready"]
                    : t < getUp ? ["flatBack", seg(t, yacEnd, yacEnd + 0.28)] : [sc.star ? "taunt" : "laugh"]),
      };
      if (move === "contested") {
        A[rk].y = leapY(catchT - 0.3, catchT + 0.12, 0.8);
        A[ck] = { pos: then(pursue(A[ck].pos, () => C, 0.35, catchT - 0.05, 1, P(0.6, 0.5)), catchT, kf([[catchT, C.x + 0.6, C.z + 0.5], [catchT + 0.4, C.x - 0.3, C.z + 1.2]])), pose: (t) => (t < catchT - 0.3 ? null : t < catchT + 0.15 ? ["swat"] : t < catchT + 1.3 ? ["flat", 1] : ["stand"]), y: leapY(catchT - 0.3, catchT + 0.12, 0.75) };
        plan.banners.push({ t: catchT, text: "CONTESTED CATCH!", until: catchT + 1.1 });
      }
      if (spect) plan.banners.push({ t: catchT, text: "SPECTACULAR CATCH!", until: catchT + 1.3 });
      if (move === "stiff" || move === "hurdle") {
        const mk = ck;
        const mp = wr(tmY);
        if (move === "stiff") {
          A[mk] = { pos: then(pursue(A[mk].pos, wr, 0.4, tmY, 1, P(0.75, 0.3)), tmY, kf([[tmY, mp.x + 0.75, mp.z + 0.3], [tmY + 0.4, mp.x + 0.1, mp.z + 1.7]])), pose: (t) => (t < tmY ? (t < 0.38 ? ["backpedal"] : null) : t < tmY + 1.5 ? ["flatBack", seg(t, tmY, tmY + 0.35)] : ["kneel"]) };
          plan.booms.push({ t: tmY + 0.05, kind: "pancake", at: mk });
          plan.banners.push({ t: tmY, text: "STIFF-ARM!", until: tmY + 1 });
        } else {
          diveAt(mk, wr, 0.4, tmY, P(0.5, 0.05), P(-1.3, 0.1), "kneel");
          A[rk].y = leapY(tmY - 0.22, tmY + 0.3, 1.25);
          plan.banners.push({ t: tmY, text: "HURDLE!", until: tmY + 1 });
        }
      }
      const tackler = td || pending || burned ? null : (move === "stiff" || move === "hurdle" || move === "contested") ? (ck === "s" ? "lb2" : "s") : ck;
      if (burned) {
        A[ck] = { pos: pursue(A[ck].pos, wr, 0.4, yacEnd, 0.95, P(-3.5, 0.8), -0.1), pose: (t) => (t > yacEnd + 0.5 ? ["kneel"] : null) };
        plan.banners.push({ t: catchT - 0.1, text: "BURNED!", until: catchT + 1.1 });
      } else if (tackler && !spect) {
        A[tackler] = { pos: then(pursue(A[tackler].pos, wr, 0.4, yacEnd, 1, P(0.8, 0.2)), yacEnd, kf([[yacEnd, T0 + 0.8, C.z * 0.7 + 0.2], [yacEnd + 0.3, T0 - 0.2, C.z * 0.7 + 0.2]])), pose: (t) => (t < yacEnd - 0.22 ? (t < 0.38 ? ["backpedal"] : null) : t < yacEnd + 0.3 ? ["dive", seg(t, yacEnd - 0.22, yacEnd + 0.1)] : t < yacEnd + 1.2 ? ["flat", 1] : ["stand"]) };
      } else if (spect && !td && !pending) {
        A[ck] = { pos: pursue(A[ck].pos, wr, 0.4, catchT + 0.6, 1, P(1, 0.6)), pose: (t) => (t > catchT + 0.7 ? ["stand"] : null) };
      } else if (pending || td) {
        if (!["contested"].includes(move) && move !== "stiff" && move !== "hurdle") A[ck] = { pos: pursue(A[ck].pos, wr, 0.4, yacEnd + 0.3, td ? 0.8 : 0.85, P(-2.2, 0.9)), pose: td ? (t) => (t > yacEnd + 0.4 ? ["kneel"] : null) : null };
      }
      if (sc.boom === "mine") {
        const mt = catchT + 0.3;
        const by = A[rk].y || (() => 0);
        A[rk].y = (t) => { const u = seg(t, mt, mt + 0.6); return u > 0 && u < 1 ? 5.5 * 4 * u * (1 - u) : by(t); };
        const bp = A[rk].pose; A[rk].pose = (t) => (t > mt && t < mt + 0.6 ? ["flail"] : bp(t));
        const mp = wr(mt);
        plan.booms.push({ t: mt, kind: "mine", at: { x: mp.x, y: 0.3, z: mp.z }, big: true });
      }
      const endBall = td ? yacEnd + 0.12 : Infinity;
      plan.ball = (t) => ballHeld(t) || (t < catchT ? { mode: "flight", fromHand: "qb", fromT: rel, toKey: rk, t0: rel, t1: catchT, apex, spiral: true }
        : t < endBall ? { mode: "held", who: rk }
          : t < endBall + 0.4 ? { mode: "flight", fromHand: rk, fromT: endBall, to: { x: T0 + 2, y: 0.12, z: C.z * 0.6 }, t0: endBall, t1: endBall + 0.4, apex: 1.6, tumble: true }
            : { mode: "rest", p: { x: T0 + 2, y: 0.12, z: C.z * 0.6 } });
      if (sky) plan.banners.push({ t: rel, text: "FROM THE SKY!", until: catchT + 0.2 });
      if (td) { celebrateAll(yacEnd); tdParty(yacEnd, rk); }
      if (pending) { plan.hold = true; plan.end = Math.max(yacEnd, catchT + 0.5) + 0.6; }
      else plan.end = Math.max(3.3, (spect ? getUp : yacEnd) + (td ? 2.2 : 2.1));
      plan.cam = (t) => camThrow(t, td && t > yacEnd ? { mode: "orbit", target: rk, r: 11, h: 4.2, t0: yacEnd } : { mode: "follow", target: rk, off: [-10, 6, 6.5] });
      return plan;
    }
    if (R === "inc" || R === "skyinc") {
      const sk = R === "skyinc";
      A[rk] = { pos: then(route, catchT, kf([[catchT, C.x, C.z], [catchT + 0.3, C.x + 1.4, C.z - 0.4 * sgn]])), pose: (t) => (sk ? (t > catchT + 0.3 ? ["stand"] : null) : t < catchT - 0.25 ? null : t < catchT + 0.3 ? ["dive", seg(t, catchT - 0.25, catchT + 0.15)] : t < catchT + 1.3 ? ["flat", 1] : ["stand"]) };
      A[ck] = { pos: pursue(A[ck].pos, () => C, 0.4, catchT, 1, P(1.4, 0.9)), pose: (t) => (t < 0.38 ? ["backpedal"] : t > catchT + 0.4 ? ["taunt"] : null) };
      const tgt = sk ? { x: C.x + 4, y: 0.12, z: C.z + 4 * sgn } : { x: C.x, y: 1.3, z: C.z };
      const g1 = { x: tgt.x + 4.5, y: 0.12, z: tgt.z - 1.5 * sgn }, g2 = { x: tgt.x + 6.5, y: 0.12, z: tgt.z - 2.2 * sgn };
      plan.ball = (t) => ballHeld(t)
        || (t < catchT ? { mode: "flight", fromHand: "qb", fromT: rel, to: tgt, t0: rel, t1: catchT, apex, spiral: true }
          : t < catchT + 0.3 ? { mode: "flight", from: tgt, to: g1, t0: catchT, t1: catchT + 0.3, apex: 0.3, tumble: true }
            : t < catchT + 0.65 ? { mode: "flight", from: g1, to: g2, t0: catchT + 0.3, t1: catchT + 0.65, apex: 0.9, tumble: true }
              : { mode: "rest", p: g2 });
      plan.banners.push({ t: catchT + 0.3, text: sk ? "FROM ORBIT... INCOMPLETE" : "INCOMPLETE!", bad: true });
      plan.cam = (t) => (t < rel ? { mode: "follow", target: "qb", off: [-11, 6.5, 6] } : { mode: "follow", target: "ball", off: [-12, 8, 8] });
      return plan;
    }
    if (R === "droppedpick" || R === "breakup") {
      const brk = R === "breakup";
      const cp = P(C.x + (brk ? 0.6 : 1.0), C.z + 0.35);
      A[rk] = { pos: then(route, catchT, kf([[catchT, C.x, C.z], [catchT + 0.4, C.x + 0.8, C.z - 0.3 * sgn]])), pose: (t) => (t > catchT - 0.3 && t < catchT + 0.15 ? ["catch"] : t > catchT + 0.6 ? ["stand"] : null), y: brk ? leapY(catchT - 0.3, catchT + 0.12, 0.8) : undefined };
      A[ck] = { pos: then(pursue(A[ck].pos, () => cp, 0.4, catchT - 0.05, 1), catchT, kf([[catchT, cp.x, cp.z], [catchT + 0.4, cp.x + 0.6, cp.z]])), pose: (t) => (t < 0.38 ? ["backpedal"] : t > catchT - 0.3 && t < catchT + 0.15 ? [brk ? "swat" : "catch"] : t < catchT ? null : brk ? ["taunt"] : t < catchT + 0.5 ? ["stand"] : ["kneel"]), y: brk ? leapY(catchT - 0.3, catchT + 0.12, 0.85) : undefined };
      const hitP = { x: cp.x, y: brk ? 2.7 : 1.5, z: cp.z };
      const g1 = { x: cp.x + 2.5, y: 0.12, z: cp.z + 1.6 }, g2 = { x: cp.x + 3.6, y: 0.12, z: cp.z + 2.2 };
      plan.ball = (t) => ballHeld(t)
        || (t < catchT ? { mode: "flight", fromHand: "qb", fromT: rel, to: hitP, t0: rel, t1: catchT, apex, spiral: true }
          : t < catchT + 0.45 ? { mode: "flight", from: hitP, to: g1, t0: catchT, t1: catchT + 0.45, apex: brk ? 1.4 : 0.6, tumble: true }
            : t < catchT + 0.7 ? { mode: "flight", from: g1, to: g2, t0: catchT + 0.45, t1: catchT + 0.7, apex: 0.4, tumble: true }
              : { mode: "rest", p: g2 });
      plan.focus = ck;
      plan.banners.push({ t: catchT + 0.1, text: brk ? "BROKEN UP!" : "DROPPED THE PICK!", bad: brk });
      if (brk) plan.booms.push({ t: catchT, kind: "pancake", at: hitP });
      plan.end = Math.max(3.3, catchT + 2.2);
      plan.cam = (t) => camThrow(t, { mode: "follow", target: ck, off: [-9, 5.5, 6.5] });
      return plan;
    }
    // interception
    const back = P(Math.max(C.x - 13, 2), C.z + 4 * -sgn);
    const cbPick = P(C.x + 1.0, C.z + 0.3);
    A[ck] = { pos: then(pursue(A[ck].pos, () => cbPick, 0.4, catchT - 0.05, 1), catchT, kf([[catchT, cbPick.x, cbPick.z], [catchT + 1.4, back.x, back.z]])), pose: (t) => (t < 0.38 ? ["backpedal"] : t > catchT - 0.22 && t < catchT + 0.12 ? ["catch"] : t < catchT ? null : t < catchT + 1.4 ? ["carry"] : ["laugh"]) };
    const cb = A[ck].pos;
    A[rk] = { pos: then(route, catchT, pursue(() => C, cb, catchT, catchT + 1.2, 0.55, P(3, 0))), pose: (t) => (t > catchT - 0.22 && t < catchT + 0.1 ? ["catch"] : t > catchT + 1.3 ? ["kneel"] : null) };
    plan.ball = (t) => ballHeld(t) || (t < catchT ? { mode: "flight", fromHand: "qb", fromT: rel, toKey: ck, t0: rel, t1: catchT, apex, spiral: true } : { mode: "held", who: ck });
    plan.booms.push({ t: catchT + 0.05, kind: "int", at: { x: cbPick.x, y: 1.2, z: cbPick.z } });
    plan.banners.push({ t: catchT + 0.1, text: "PICKED OFF!", bad: true });
    plan.focus = ck;
    plan.end = Math.max(3.3, catchT + 2.4);
    plan.cam = (t) => camThrow(t, { mode: "follow", target: ck, off: [9, 6, 7] });
    return plan;
  }

  if (kick) {
    const good = !!sc.good;
    const kickT = 0.42, arrive = kickT + 1.35;
    A.qb = { pos: st("qb"), pose: () => ["hold"] };
    A.rb = { pos: kf([[0, fm.rb.x, fm.rb.z], [kickT - 0.05, fm.qb.x - 0.7, fm.qb.z - 0.25], [kickT + 0.5, fm.qb.x + 0.6, fm.qb.z - 0.1]]), pose: (t) => (t < kickT - 0.08 ? null : t < kickT + 0.35 ? ["kick", seg(t, kickT - 0.08, kickT + 0.2)] : good ? ["celebrate"] : ["kneel"]) };
    for (const k of ["wr1", "wr2"]) { const f = fm[k]; A[k] = { pos: kf([[0, f.x, f.z], [0.6, f.x - 0.5, f.z]]), pose: (t) => (t < 0.06 ? ["stance3"] : ["block"]) }; }
    for (const k of ["lb1", "lb2", "cb1", "cb2"]) { const f = fm[k]; A[k] = { pos: kf([[0, f.x, f.z], [0.8, f.x - 2.2, f.z * 0.7]]), pose: (t) => (t < 0.05 ? ["stance3"] : ["rush"]) }; }
    A.s = { pos: kf([[0, fm.s.x, 0], [arrive, fm.s.x + 3, 0]]), pose: () => ["stand"] };
    const tee = { x: fm.qb.x + 0.05, y: 0.32, z: fm.qb.z - 0.3 };
    const goal = { x: 121, y: good ? 6.5 : 5, z: good ? 0 : -8.5 };
    const past = { x: 128, y: 0.12, z: good ? 0 : -12 };
    plan.ball = (t) => (t < kickT ? { mode: "rest", p: tee, upright: true }
      : t < arrive ? { mode: "flight", from: tee, to: goal, t0: kickT, t1: arrive, apex: 11, tumble: true }
        : t < arrive + 0.7 ? { mode: "flight", from: goal, to: past, t0: arrive, t1: arrive + 0.7, apex: 1, tumble: true }
          : { mode: "rest", p: past });
    plan.banners.push({ t: arrive - 0.1, text: good ? "IT'S GOOD!" : "WIDE LEFT!", bad: !good });
    if (good) plan.booms.push({ t: arrive, kind: "kick", at: { x: 121, y: 9, z: 0 } }, { t: arrive + 0.35, kind: "kick", at: { x: 121, y: 13, z: -6 } });
    plan.focus = "rb";
    plan.end = Math.max(3.3, arrive + 1.6);
    plan.cam = (t) => (t < kickT ? { mode: "follow", target: "rb", off: [-9, 3.6, 3] } : { mode: "follow", target: "ball", off: [-11, 4.5, 3.5], look: [6, 0, 0] });
    return plan;
  }

  plan.ball = (t) => (t < 0.16 ? hike : { mode: "held", who: "qb" });
  plan.cam = () => ({ mode: "follow", target: "qb", off: [-12, 7, 7] });
  return plan;
}

/* ============================================================
   RENDERING
   ============================================================ */
function canvasTex(w, h, draw, { nearest = false, repeat = null } = {}) {
  const c = document.createElement("canvas");
  c.width = w; c.height = h;
  draw(c.getContext("2d"), w, h);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  if (nearest) { t.magFilter = THREE.NearestFilter; t.minFilter = THREE.NearestFilter; t.generateMipmaps = false; }
  if (repeat) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(repeat[0], repeat[1]); }
  return t;
}
const PX = 16; // turf texture pixels per meter
function drawTurf(g, W, H, o) {
  const X = (m) => (m + 10) * PX, Z = (z) => (z + HALF_W) * PX;
  for (let m = 0; m < 110; m += 5) { g.fillStyle = (m / 5) % 2 ? "#1F6E31" : "#257D38"; g.fillRect(X(m), 0, 5 * PX + 1, H); }
  {
    // grain, a cross-mowed checker and worn patches between the hashes (drawn once per turf repaint)
    const r = mulberry(13);
    for (let z = 0; z < 2 * HALF_W; z += 5) { g.fillStyle = (z / 5) % 2 ? "rgba(255,255,255,0.025)" : "rgba(0,0,0,0.025)"; g.fillRect(X(0), Z(-HALF_W + z), 110 * PX, 5 * PX); }
    for (let i = 0; i < 26000; i++) { g.fillStyle = r() < 0.5 ? "rgba(0,0,0,0.08)" : "rgba(170,220,140,0.06)"; g.fillRect(X(r() * 110), r() * H, 2, 2); }
    for (let i = 0; i < 34; i++) {
      const x = X(15 + r() * 80), y = Z((r() - 0.5) * 9), rad = (1.5 + r() * 3.5) * PX;
      const gr = g.createRadialGradient(x, y, 0, x, y, rad); gr.addColorStop(0, "rgba(120,110,60,0.22)"); gr.addColorStop(1, "rgba(120,110,60,0)");
      g.fillStyle = gr; g.fillRect(x - rad, y - rad, rad * 2, rad * 2);
    }
  }
  // end zones in team colors (offense's own goal on the left, defense's on the right)
  const ez = (x0, col, dark, label, rot, im) => {
    g.fillStyle = col; g.fillRect(X(x0), 0, 10 * PX, H);
    g.fillStyle = dark; for (let i = -10; i < 70; i += 4) { g.beginPath(); g.moveTo(X(x0), Z(-HALF_W + i)); g.lineTo(X(x0 + 10), Z(-HALF_W + i - 10)); g.lineTo(X(x0 + 10), Z(-HALF_W + i - 8)); g.lineTo(X(x0), Z(-HALF_W + i + 2)); g.fill(); }
    g.save(); g.translate(X(x0 + 5), Z(0)); g.rotate(rot);
    let fs = 7 * PX; g.font = `bold ${fs}px Impact, 'Arial Black', sans-serif`;
    const maxW = (im ? 27 : 46) * PX, w = g.measureText(label).width;
    if (w > maxW) { fs = Math.floor(fs * maxW / w); g.font = `bold ${fs}px Impact, 'Arial Black', sans-serif`; }
    g.textAlign = "center"; g.textBaseline = "middle";
    g.lineWidth = 10; g.strokeStyle = "#00000099"; g.strokeText(label, 0, 0); g.fillStyle = "#FFFFFF"; g.fillText(label, 0, 0);
    if (im) for (const sx of [-19.5, 19.5]) drawBadge(g, im, sx * PX, 0, 3.6 * PX, "#FFFFFF", 6);
    g.restore();
  };
  ez(-10, o.offColor, o.offDark, o.offName, -Math.PI / 2, o.offLogo);
  ez(110, o.defColor, o.defDark, o.defName, Math.PI / 2, o.defLogo);
  if (o.mud) {
    const r = mulberry(7);
    for (let i = 0; i < 90; i++) {
      const x = r() * W, y = r() * H, rad = 30 + r() * 160;
      const gr = g.createRadialGradient(x, y, 0, x, y, rad);
      gr.addColorStop(0, "rgba(92,62,32,0.85)"); gr.addColorStop(1, "rgba(92,62,32,0)");
      g.fillStyle = gr; g.fillRect(x - rad, y - rad, rad * 2, rad * 2);
    }
  }
  g.fillStyle = "#FFFFFF";
  for (let m = 0; m <= 110; m += 5) g.fillRect(X(m) - (m % 10 ? 2 : 3), Z(-HALF_W), m % 10 ? 4 : 6, 2 * HALF_W * PX);
  for (let m = 1; m < 110; m++) if (m % 5) { for (const z of [-HALF_W + 0.6, -3.1, 3.1, HALF_W - 0.6]) g.fillRect(X(m) - 1.5, Z(z) - 6, 3, 12); }
  g.fillRect(X(-10), Z(-HALF_W) - 6, 130 * PX, 12); g.fillRect(X(-10), Z(HALF_W) - 6, 130 * PX, 12);
  g.fillRect(X(-10) - 6, 0, 12, H); g.fillRect(X(120) - 6, 0, 12, H);
  g.font = `bold ${3.4 * PX}px Impact, 'Arial Black', sans-serif`; g.textAlign = "center"; g.textBaseline = "middle";
  for (let m = 10; m <= 100; m += 10) {
    const n = String(Math.min(m, 110 - m));
    g.fillStyle = "#FFFFFFE8";
    g.fillText(n, X(m), Z(HALF_W - 6));
    g.save(); g.translate(X(m), Z(-HALF_W + 6)); g.rotate(Math.PI); g.fillText(n, 0, 0); g.restore();
  }
  // midfield badge
  g.save(); g.translate(X(55), Z(0));
  if (o.midLogo) drawBadge(g, o.midLogo, 0, 0, 7.5 * PX, "#FFFFFF", 10); // the home team's logo at midfield
  else {
    g.fillStyle = "#0A1838CC"; g.beginPath(); g.arc(0, 0, 6.5 * PX, 0, Math.PI * 2); g.fill();
    g.lineWidth = 8; g.strokeStyle = "#FFE14A"; g.stroke();
    g.font = `italic bold ${3.2 * PX}px Impact, 'Arial Black', sans-serif`; g.lineWidth = 10; g.strokeStyle = "#7A1000"; g.strokeText("M'97", 0, 0); g.fillStyle = "#FFE14A"; g.fillText("M'97", 0, 0);
  }
  g.restore();
}

function buildEngine(host, cb) {
  const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: "high-performance" });
  const DPR = Math.min(window.devicePixelRatio || 1, 2);
  renderer.setPixelRatio(DPR);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.NeutralToneMapping; // keeps kit colours true (ACES shifted them)
  renderer.toneMappingExposure = 1.0;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  const canvas = renderer.domElement;
  Object.assign(canvas.style, { width: "100%", height: "100%", display: "block" });
  host.appendChild(canvas);

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(40, 2, 0.1, 900);
  const pmrem = new THREE.PMREMGenerator(renderer);
  const envTex = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environment = envTex;
  scene.environmentIntensity = 0.35;
  const composer = new EffectComposer(renderer);
  composer.setPixelRatio(Math.min(DPR, 1.5));
  composer.addPass(new RenderPass(scene, camera));
  const bloom = new UnrealBloomPass(new THREE.Vector2(512, 256), 0.55, 0.3, 1.5);
  composer.addPass(bloom);
  composer.addPass(new OutputPass());
  const disposables = new Set();
  const track = (x) => { disposables.add(x); return x; };
  const psx = (m) => track(m); // (PS1 vertex wobble retired: the look is smooth now)
  const matCache = new Map();
  const lam = (color) => {
    if (!matCache.has(color)) matCache.set(color, track(new THREE.MeshStandardMaterial({ color, roughness: 0.6, metalness: 0.05 })));
    return matCache.get(color);
  };
  const G = {
    box: track(new THREE.BoxGeometry(1, 1, 1)),
    helmet: track(new THREE.IcosahedronGeometry(0.215, 1)),
    ico: track(new THREE.IcosahedronGeometry(1, 0)),
    tet: track(new THREE.TetrahedronGeometry(1, 0)),
    dodec: track(new THREE.DodecahedronGeometry(1, 0)),
    ring: track(new THREE.RingGeometry(0.8, 1.15, 12)),
    blob: track(new THREE.CircleGeometry(0.62, 8)),
    ball: track(new THREE.SphereGeometry(0.15, 7, 4)),
    cone: track(new THREE.ConeGeometry(0.32, 1.3, 5, 1, true)),
    cyl: track(new THREE.CylinderGeometry(1, 1, 1, 6)),
    oct: track(new THREE.OctahedronGeometry(0.12, 0)),
    quad: track(new THREE.PlaneGeometry(0.28, 0.18)),
  };

  /* ---------- lights, sky, stadium ---------- */
  scene.add(new THREE.AmbientLight(0xffffff, 0.1));
  const hemi = new THREE.HemisphereLight(0xdfeaff, 0x3c5a2c, 0.55); scene.add(hemi);
  const sun = new THREE.DirectionalLight(0xfff0dc, 1.9); sun.position.set(40, 70, 35);
  sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, { left: -30, right: 30, top: 30, bottom: -30, near: 1, far: 200 });
  sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.03;
  scene.add(sun); scene.add(sun.target);
  const skyTex = (top, mid, bot) => { const t = canvasTex(4, 256, (g, W, H) => { const gr = g.createLinearGradient(0, 0, 0, H); gr.addColorStop(0, top); gr.addColorStop(0.55, mid); gr.addColorStop(1, bot); g.fillStyle = gr; g.fillRect(0, 0, W, H); }); return track(t); };
  const daySky = track(canvasTex(512, 256, (g, W, H) => {
    // late-afternoon broadcast sky: deep blue overhead, warm haze at the rim, soft clouds
    const gr = g.createLinearGradient(0, 0, 0, H); gr.addColorStop(0, "#2A5DB0"); gr.addColorStop(0.5, "#7FAEE0"); gr.addColorStop(0.8, "#D9E4EE"); gr.addColorStop(1, "#F2E2C4");
    g.fillStyle = gr; g.fillRect(0, 0, W, H);
    const r = mulberry(21);
    for (let i = 0; i < 26; i++) {
      const cx = r() * W, cy = 20 + r() * H * 0.45, w = 40 + r() * 110;
      for (let j = 0; j < 7; j++) { const rr = w * (0.25 + r() * 0.3), x = cx + (r() - 0.5) * w, y = cy + (r() - 0.5) * w * 0.18; const cg = g.createRadialGradient(x, y, 0, x, y, rr); cg.addColorStop(0, "rgba(255,255,255,0.32)"); cg.addColorStop(1, "rgba(255,255,255,0)"); g.fillStyle = cg; g.fillRect(x - rr, y - rr, rr * 2, rr * 2); }
    }
  })), nightSky = skyTex("#05030F", "#1A1240", "#3A2A5A");
  const nitroLight = new THREE.PointLight(0xff3a00, 0, 60, 1.5); nitroLight.position.set(55, 8, 0); scene.add(nitroLight);
  const flashLight = new THREE.PointLight(0xffc060, 0, 40, 1.6); scene.add(flashLight);
  scene.fog = new THREE.Fog(0xc8d8e8, 170, 460);
  scene.background = daySky;

  // stars + moon (night game; Low Gravity makes it a moon game)
  const starGeo = track(new THREE.BufferGeometry());
  { const r = mulberry(11), pts = []; for (let i = 0; i < 420; i++) { const a = r() * Math.PI * 2, e = 0.15 + r() * 1.2, R = 380; pts.push(55 + Math.cos(a) * Math.cos(e) * R, Math.sin(e) * R * 0.6 + 20, Math.sin(a) * Math.cos(e) * R); } starGeo.setAttribute("position", new THREE.Float32BufferAttribute(pts, 3)); }
  const stars = new THREE.Points(starGeo, track(new THREE.PointsMaterial({ color: 0xffffff, size: 2, sizeAttenuation: false, fog: false })));
  scene.add(stars);
  const moon = new THREE.Mesh(track(new THREE.IcosahedronGeometry(22, 1)), track(new THREE.MeshBasicMaterial({ color: 0xf4efd0, fog: false })));
  moon.position.set(70, 120, -300); moon.visible = false; scene.add(moon);

  // turf (end zones re-painted when possession changes)
  const turfCanvasW = 130 * PX, turfCanvasH = 2 * HALF_W * PX;
  const grassBump = track(canvasTex(256, 256, (g, W, H) => {
    // tiny grass blades, tiled every 1.5 m, so the turf has grain up close
    g.fillStyle = "#808080"; g.fillRect(0, 0, W, H);
    const r = mulberry(31);
    for (let i = 0; i < 9000; i++) { const v = 60 + Math.floor(r() * 140); g.fillStyle = `rgb(${v},${v},${v})`; g.fillRect(r() * W, r() * H, 1, 2 + r() * 4); }
  }, { repeat: [130 / 1.5, (2 * HALF_W) / 1.5] }));
  grassBump.colorSpace = THREE.NoColorSpace;
  const turfMat = track(new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.92, metalness: 0, bumpMap: grassBump, bumpScale: 1.2 }));
  const turf = new THREE.Mesh(track(new THREE.PlaneGeometry(130, 2 * HALF_W)), turfMat);
  turf.rotation.x = -Math.PI / 2; turf.position.set(55, 0, 0); turf.receiveShadow = true; scene.add(turf);
  let turfKey = "";
  // team logos: loaded once each, then painted on the turf and the helmets
  const logoImgs = {}, logoWait = {}, logoListeners = {};
  const logoImg = (id, onReady) => {
    if (!id) return null;
    if (logoImgs[id]) return logoImgs[id];
    if (onReady) (logoListeners[id] = logoListeners[id] || []).push(onReady);
    if (!logoWait[id]) {
      logoWait[id] = 1;
      const im = new Image();
      im.onload = () => { logoImgs[id] = im; turfKey = ""; (logoListeners[id] || []).forEach((f) => f(im)); logoListeners[id] = []; };
      im.onerror = () => console.warn("logo failed", id);
      im.src = LOGO_URL(id);
    }
    return null;
  };
  const setTurf = (o) => {
    const imgs = { offLogo: logoImg(o.offId), defLogo: logoImg(o.defId), midLogo: logoImg(o.homeId) };
    const key = JSON.stringify(o) + Object.values(imgs).map((x) => (x ? 1 : 0)).join("");
    if (key === turfKey) return;
    turfKey = key;
    if (turfMat.map) turfMat.map.dispose();
    const tex = canvasTex(turfCanvasW, turfCanvasH, (g, W, H) => drawTurf(g, W, H, { ...o, ...imgs }));
    tex.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
    turfMat.map = tex; turfMat.needsUpdate = true;
  };
  const apron = new THREE.Mesh(track(new THREE.PlaneGeometry(260, 160)), track(new THREE.MeshStandardMaterial({ color: 0x2a6a36, roughness: 1 })));
  apron.rotation.x = -Math.PI / 2; apron.position.set(55, -0.03, 0); apron.receiveShadow = true; scene.add(apron);

  const crowdTex = track(canvasTex(512, 128, (g, W, H) => {
    g.fillStyle = "#1A1F2E"; g.fillRect(0, 0, W, H);
    const r = mulberry(5), cols = ["#C8202A", "#1F5FBF", "#FFE14A", "#ECECEC", "#2FA653", "#FF7A00", "#7A3AB0", "#F1C27D", "#8D5524", "#E0AC69", "#3A3A3A"];
    for (let y = 2; y < H; y += 6) for (let x = (y / 6) % 2 ? 1 : 4; x < W; x += 6) { if (r() < 0.9) { g.fillStyle = cols[Math.floor(r() * cols.length)]; g.fillRect(x, y, 4, 3); g.fillStyle = SKINS[Math.floor(r() * SKINS.length)]; g.fillRect(x + 1, y - 2, 2, 2); } }
    g.fillStyle = "#00000055"; for (let y = 0; y < H; y += 12) g.fillRect(0, y + 10, W, 2);
  }, { repeat: [7, 2] }));
  crowdTex.anisotropy = 4;
  const crowdMat = track(new THREE.MeshLambertMaterial({ map: crowdTex, color: 0xb0b0b0, emissiveMap: crowdTex, emissive: 0xffffff, emissiveIntensity: 0.38 })); // lit by the stadium lights even in shadow
  const adTex = track(canvasTex(1024, 32, (g, W, H) => {
    g.fillStyle = "#0A1838"; g.fillRect(0, 0, W, H);
    const items = [["MAYHEM '97", "#FFE14A"], ["POLYMATIC", "#5EC3E8"], ["ALL HAIL FOOTBALL!", "#FFFFFF"], ["KING CUSTOMER", "#FF7A00"], ["WORLD LEAGUE · S27", "#3DDC84"]];
    g.font = "bold 22px Impact, 'Arial Black', sans-serif"; g.textBaseline = "middle";
    let x = 10; let i = 0;
    while (x < W) { const [t, c] = items[i++ % items.length]; g.fillStyle = c; g.fillText(t, x, H / 2 + 1); x += g.measureText(t).width + 34; }
  }, { nearest: true, repeat: [3, 1] }));
  const adMat = track(new THREE.MeshBasicMaterial({ map: adTex }));
  const wallMat = track(new THREE.MeshLambertMaterial({ color: 0x20283a }));
  const makeStand = (len) => {
    const g = new THREE.Group();
    const slope = 0.6, D = 34;
    const plane = new THREE.Mesh(new THREE.PlaneGeometry(len, D), crowdMat);
    track(plane.geometry);
    plane.rotation.x = -(Math.PI / 2 - slope);
    plane.position.set(0, 2.4 + Math.sin(slope) * D / 2, -(Math.cos(slope) * D / 2));
    const wall = new THREE.Mesh(G.box, [wallMat, wallMat, wallMat, wallMat, adMat, wallMat]);
    wall.scale.set(len, 2.4, 0.6); wall.position.set(0, 1.2, 0.3);
    const rim = new THREE.Mesh(G.box, wallMat);
    rim.scale.set(len, 4, 2); rim.position.set(0, 2.4 + Math.sin(slope) * D + 2, -(Math.cos(slope) * D) - 1);
    g.add(plane, wall, rim);
    return g;
  };
  const standDefs = [[180, 55, -33, 0], [180, 55, 33, Math.PI], [70, -22, 0, Math.PI / 2], [70, 132, 0, -Math.PI / 2]];
  for (const [len, x, z, ry] of standDefs) { const s = makeStand(len); s.position.set(x, 0, z); s.rotation.y = ry; scene.add(s); }
  // close the bowl: corner stands, an upper deck and a roof canopy on both long sides
  for (const [x, z, ry] of [[-17, -29, Math.PI / 4], [127, -29, -Math.PI / 4], [-17, 29, (3 * Math.PI) / 4], [127, 29, (-3 * Math.PI) / 4]]) { const s = makeStand(26); s.position.set(x, 0, z); s.rotation.y = ry; scene.add(s); }
  const canopyMat = lam("#1A2130"), ribMat = lam("#8A93A6");
  for (const side of [-1, 1]) {
    const up = new THREE.Mesh(track(new THREE.PlaneGeometry(170, 18)), crowdMat);
    up.rotation.x = -(Math.PI / 2 - 0.75); if (side > 0) { up.rotation.y = Math.PI; up.rotation.x = Math.PI / 2 - 0.75; up.rotation.set(-(Math.PI / 2 - 0.75), Math.PI, 0, "YXZ"); }
    up.position.set(55, 33, side * 66); scene.add(up);
    const face = new THREE.Mesh(G.box, wallMat); face.scale.set(170, 3, 1); face.position.set(55, 26.5, side * 61); scene.add(face);
    const canopy = new THREE.Mesh(G.box, canopyMat); canopy.scale.set(176, 1.2, 26); canopy.position.set(55, 44, side * 62); canopy.rotation.x = side * 0.12; scene.add(canopy);
    for (let x = -30; x <= 140; x += 17) { const rib = new THREE.Mesh(G.box, ribMat); rib.scale.set(0.6, 0.8, 27); rib.position.set(x, 43.2, side * 62); rib.rotation.x = side * 0.12; scene.add(rib); }
  }
  // camera flashes twinkling in the crowd
  const flashGeo = track(new THREE.BufferGeometry());
  const NFL = 420, flashPos = [], flashCol = new Float32Array(NFL * 3);
  { const r = mulberry(17); for (let i = 0; i < NFL; i++) { const side = r() < 0.5 ? -1 : 1, d = r(); flashPos.push(-25 + r() * 160, 3 + d * 22, side * (34 + d * 26)); } }
  flashGeo.setAttribute("position", new THREE.Float32BufferAttribute(flashPos, 3));
  flashGeo.setAttribute("color", new THREE.BufferAttribute(flashCol, 3));
  const flashes = new THREE.Points(flashGeo, track(new THREE.PointsMaterial({ size: 3, sizeAttenuation: false, vertexColors: true, transparent: true, depthWrite: false, toneMapped: false, blending: THREE.AdditiveBlending })));
  scene.add(flashes);
  // light towers
  const poleMat = lam("#6A7080"), lampMat = track(new THREE.MeshBasicMaterial({ color: new THREE.Color(3.2, 3.0, 2.5), toneMapped: false }));
  for (const [x, z] of [[-14, -58], [124, -58], [-14, 58], [124, 58]]) {
    const pole = new THREE.Mesh(G.cyl, poleMat); pole.scale.set(0.8, 44, 0.8); pole.position.set(x, 22, z); scene.add(pole);
    const lamp = new THREE.Mesh(G.box, lampMat); lamp.scale.set(9, 4.5, 0.8); lamp.position.set(x, 45, z); lamp.lookAt(55, 0, 0); scene.add(lamp);
  }
  // goalposts
  const postMat = lam("#FFD21F");
  for (const gx of [-10, 120]) {
    const add = (sx, sy, sz, x, y, z) => { const m = new THREE.Mesh(G.cyl, postMat); m.scale.set(sx, sy, sz); m.position.set(x, y, z); scene.add(m); return m; };
    add(0.18, 3.1, 0.18, gx + (gx < 0 ? -1 : 1) * 1.6, 1.55, 0);
    const arm = add(0.15, 1.6, 0.15, gx + (gx < 0 ? -0.8 : 0.8), 3.05, 0); arm.rotation.z = Math.PI / 2;
    const bar = add(0.14, 5.7, 0.14, gx, 3.05, 0); bar.rotation.x = Math.PI / 2;
    add(0.12, 9, 0.12, gx, 7.5, -2.85); add(0.12, 9, 0.12, gx, 7.5, 2.85);
  }
  // jumbotron
  const jumboMat = track(new THREE.MeshBasicMaterial({ color: 0xffffff }));
  const jumbo = new THREE.Mesh(G.box, [wallMat, wallMat, wallMat, wallMat, wallMat, jumboMat]);
  jumbo.scale.set(1.5, 14, 30); jumbo.position.set(150, 30, 0); jumbo.rotation.y = 0; scene.add(jumbo);
  const jumboFace = new THREE.Mesh(track(new THREE.PlaneGeometry(30, 14)), jumboMat);
  jumboFace.position.set(149.2, 30, 0); jumboFace.rotation.y = -Math.PI / 2; scene.add(jumboFace);
  let jumboKey = "";
  const setJumbo = (line2) => {
    if (line2 === jumboKey) return; jumboKey = line2;
    if (jumboMat.map) jumboMat.map.dispose();
    jumboMat.map = canvasTex(256, 120, (g, W, H) => {
      g.fillStyle = "#05060A"; g.fillRect(0, 0, W, H);
      g.font = "italic bold 40px Impact, 'Arial Black', sans-serif"; g.textAlign = "center"; g.textBaseline = "middle";
      g.lineWidth = 6; g.strokeStyle = "#7A1000"; g.strokeText("MAYHEM '97", W / 2, 44); g.fillStyle = "#FFE14A"; g.fillText("MAYHEM '97", W / 2, 44);
      g.font = "bold 20px 'Courier New', monospace"; g.fillStyle = "#FF7A00"; g.fillText(line2, W / 2, 92);
    }, { nearest: true });
    jumboMat.needsUpdate = true;
  };
  setJumbo("ALL HAIL FOOTBALL!");

  // scrimmage + first-down lines
  const losLine = new THREE.Mesh(G.box, track(new THREE.MeshBasicMaterial({ color: 0x5ec3e8 })));
  losLine.scale.set(0.32, 0.02, 2 * HALF_W); losLine.position.y = 0.03; scene.add(losLine);
  const fdLine = new THREE.Mesh(G.box, track(new THREE.MeshBasicMaterial({ color: 0xffd86b })));
  fdLine.scale.set(0.32, 0.02, 2 * HALF_W); fdLine.position.y = 0.03; scene.add(fdLine);
  const marker = new THREE.Mesh(G.box, lam("#FF7A00")); marker.scale.set(0.5, 2, 0.5); marker.position.set(0, 1, HALF_W + 1.5); scene.add(marker);

  /* ---------- players ---------- */
  let femaleTpl = null, maleTpl = null, robotTpl = null;
  const loader = new GLTFLoader();
  // smooth the low-poly facets (keeping hard edges past ~55 degrees) and find the chest for numbers
  const prepTpl = (sceneObj) => {
    sceneObj.updateMatrixWorld(true);
    let chestZ = [-0.2, 0.22];
    sceneObj.traverse((o) => {
      if (!o.isSkinnedMesh) return;
      // keep Patrick's own faceted shading exactly as modelled in Blender
      const bones = o.skeleton.bones, ci = bones.findIndex((b) => b.name === "Chest");
      if (ci < 0) return;
      const cy = new THREE.Vector3().setFromMatrixPosition(bones[ci].matrixWorld).y;
      const P = o.geometry.attributes.position, SI = o.geometry.attributes.skinIndex, SW = o.geometry.attributes.skinWeight;
      for (let i = 0; i < P.count; i++) {
        let w = 0; for (let j = 0; j < 4; j++) if (SI.getComponent(i, j) === ci) w += SW.getComponent(i, j);
        const y = P.getY(i);
        if (w > 0.5 && Math.abs(Math.abs(P.getX(i))) < 0.12 && y > cy - 0.05 && y < cy + 0.25) { chestZ[0] = Math.min(chestZ[0], P.getZ(i)); chestZ[1] = Math.max(chestZ[1], P.getZ(i)); }
      }
      sceneObj.userData.chestY = cy;
      // helmet sides for the logo decals (the Helmet_White part, measured from the Head bone)
      const hi = bones.findIndex((b) => b.name === "Head");
      const mats = Array.isArray(o.material) ? o.material : [o.material];
      if (hi >= 0) {
        const hp = new THREE.Vector3().setFromMatrixPosition(bones[hi].matrixWorld);
        const groups = o.geometry.groups.length ? o.geometry.groups : [{ start: 0, count: o.geometry.index ? o.geometry.index.count : P.count, materialIndex: 0 }];
        const idx = o.geometry.index;
        const box = new THREE.Box3(), v = new THREE.Vector3();
        for (const gr of groups) {
          const m = mats[gr.materialIndex || 0];
          if (!m || !/helmet/i.test(m.name)) continue;
          for (let i = gr.start; i < gr.start + gr.count; i++) { const vi = idx ? idx.getX(i) : i; box.expandByPoint(v.fromBufferAttribute(P, vi)); }
        }
        if (!box.isEmpty()) {
          const c = box.getCenter(new THREE.Vector3());
          const prev = sceneObj.userData.helm;
          if (!prev || box.max.x > prev.x) sceneObj.userData.helm = { x: Math.max(Math.abs(box.min.x), box.max.x), y: c.y - hp.y, z: c.z - hp.z, h: box.max.y - box.min.y };
        }
      }
    });
    sceneObj.userData.chestZ = chestZ;
    return sceneObj;
  };
  const loadTpl = (url, set) => loader.load(url, (gltf) => { const t = prepTpl(gltf.scene); t.userData.clips = gltf.animations; set(t); rigKey = ""; }, undefined, (e) => console.warn("player model failed to load", url, e));
  loadTpl(FEMALE_URL, (t) => { femaleTpl = t; });
  loadTpl(MALE_URL, (t) => { maleTpl = t; });
  loadTpl(ROBOT_URL, (t) => { robotTpl = t; });
  const famCache = new Map();
  // Patrick's own materials: his roughness/metal values; only kit, skin and hair colours change per player
  const fLam = (name, color, src) => {
    const key = `${name}|${color}|${src ? src.uuid : ""}`;
    if (!famCache.has(key)) {
      const recolor = color != null;
      const m = new THREE.MeshStandardMaterial({ side: THREE.DoubleSide,
        color: recolor ? color : src ? src.color : 0xffffff, map: recolor ? null : src ? src.map : null,
        roughness: src ? src.roughness ?? 0.75 : 0.75, metalness: src ? src.metalness ?? 0 : 0, envMapIntensity: 0.6 });
      if (src && src.emissive && src.emissive.getHex() > 0) { m.emissive.copy(src.emissive); m.emissiveIntensity = 3; }
      famCache.set(key, track(m));
    }
    return famCache.get(key);
  };
  const qTmp = new THREE.Quaternion(), qTmp2 = new THREE.Quaternion();
  const numDecal = track(new THREE.PlaneGeometry(0.34, 0.34));
  const decalCache = new Map();
  const decalMat = (name, num, fg, edge) => {
    const k = `${name}|${num}|${fg}|${edge}`;
    if (!decalCache.has(k)) {
      const tex = track(canvasTex(128, 128, (g, W) => {
        g.textAlign = "center"; g.textBaseline = "middle"; g.lineJoin = "round";
        if (name) { g.font = `bold ${name.length > 8 ? 15 : 19}px Impact, 'Arial Black', sans-serif`; g.lineWidth = 4; g.strokeStyle = edge; g.strokeText(name, W / 2, 20); g.fillStyle = fg; g.fillText(name, W / 2, 20); }
        g.font = "bold 76px Impact, 'Arial Black', sans-serif"; g.lineWidth = 8; g.strokeStyle = edge; g.strokeText(String(num), W / 2, 78); g.fillStyle = fg; g.fillText(String(num), W / 2, 78);
      }));
      tex.anisotropy = 4;
      decalCache.set(k, track(new THREE.MeshStandardMaterial({ map: tex, transparent: true, alphaTest: 0.35, roughness: 0.55, polygonOffset: true, polygonOffsetFactor: -4, side: THREE.FrontSide })));
    }
    return decalCache.get(k);
  };
  const helmDecal = track(new THREE.PlaneGeometry(0.17, 0.17));
  const helmMats = new Map();
  const helmMat = (teamId) => {
    if (!helmMats.has(teamId)) {
      const c = document.createElement("canvas"); c.width = c.height = 256;
      const tex = track(new THREE.CanvasTexture(c)); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4;
      const m = track(new THREE.MeshStandardMaterial({ map: tex, transparent: true, alphaTest: 0.3, roughness: 0.35, metalness: 0.1, polygonOffset: true, polygonOffsetFactor: -4, visible: false }));
      const paint = (im) => { const g = c.getContext("2d"); g.clearRect(0, 0, 256, 256); drawBadge(g, im, 128, 128, 124, "#FFFFFF", 14); tex.needsUpdate = true; m.visible = true; };
      const im = logoImg(teamId, paint); if (im) paint(im);
      helmMats.set(teamId, m);
    }
    return helmMats.get(teamId);
  };
  function attachModel(r, tpl, kit, skin, hair, num, big, name = "", teamId = null) {
    const [helmC, jerC, pantC] = kit;
    const white = jerC === WK;
    const colors = { Jersey_Red: jerC, Pants_Blue: pantC, Helmet_White: helmC, Socks_White: white ? WK : jerC, Skin: skin, Hair_Blonde: hair[0], Hair_Shadow: tpl === maleTpl ? hair[0] : hair[1] };
    const model = SkeletonUtils.clone(tpl);
    model.traverse((o) => {
      if (!o.isMesh) return;
      o.frustumCulled = false;
      o.castShadow = true;
      const conv = (m) => fLam(m.name, colors[m.name] ?? null, m);
      o.material = Array.isArray(o.material) ? o.material.map(conv) : conv(o.material);
    });
    model.scale.setScalar(0.95);
    if (big) model.scale.set(1.06, 0.97, 1.06); // linemen: a little heavier
    r.body.visible = false; // the box rig keeps driving the pose, the model shows it
    r.root.add(model);
    const b = (n) => model.getObjectByName(n);
    const F = { hips: b("Hips"), spine: b("Spine"), head: b("Head"), thighL: b("Thigh_L"), thighR: b("Thigh_R"), shinL: b("Shin_L"), shinR: b("Shin_R"),
      clavL: b("Clavicle_L"), clavR: b("Clavicle_R"), upL: b("UpperArm_L"), upR: b("UpperArm_R"), foreL: b("Forearm_L"), foreR: b("Forearm_R"), tail: b("Ponytail_01") };
    F.rest = {};
    for (const k in F) if (F[k] && F[k].isObject3D) F.rest[k] = F[k].quaternion.clone();
    const arm = (side) => {
      const c = F["clav" + side], u = F["up" + side], f = F["fore" + side];
      const wU = c.quaternion.clone().multiply(u.quaternion), wF = wU.clone().multiply(f.quaternion);
      const dir = new THREE.Vector3(0, 1, 0).applyQuaternion(wU);
      const D = new THREE.Quaternion().setFromUnitVectors(dir.normalize(), new THREE.Vector3(0, -1, 0));
      return { cInv: c.quaternion.clone().invert(), DwU: D.clone().multiply(wU), DwF: D.clone().multiply(wF) };
    };
    F.armL = arm("L"); F.armR = arm("R");
    // jersey numbers, front and back, riding on the chest bone
    const chest = b("Chest");
    if (chest) {
      const fg = white ? helmC : lumOf(jerC) > 0.55 ? "#111111" : "#FFFFFF";
      const edge = white ? "#FFFFFF" : lumOf(jerC) > 0.55 ? "#FFFFFF" : helmC === jerC ? "#000000" : helmC;
      const [zb, zf] = tpl.userData.chestZ || [-0.2, 0.22];
      const back = new THREE.Mesh(numDecal, decalMat(name, num, fg, edge)); back.position.set(0, 0.08, zb - 0.015); back.rotation.y = Math.PI; back.scale.setScalar(1.15); chest.add(back);
      const front = new THREE.Mesh(numDecal, decalMat("", num, fg, edge)); front.position.set(0, 0.04, zf + 0.015); front.scale.setScalar(0.8); chest.add(front);
      F.nums = [front, back];
    }
    // the team logo on both sides of the helmet
    const head = b("Head"), hb = tpl.userData.helm;
    if (head && hb && teamId) {
      const m = helmMat(teamId);
      for (const sd of [1, -1]) { const d = new THREE.Mesh(helmDecal, m); d.position.set(sd * (hb.x + 0.006), hb.y + 0.01, hb.z); d.rotation.y = sd * Math.PI / 2; head.add(d); }
    }
    // Patrick's own animation clips (Idle, Run, Throw, Tackle, Tackled_Fall) drive those moves directly
    F.bones = []; model.traverse((o) => { if (o.isBone) F.bones.push([o, o.quaternion.clone(), o.position.clone()]); });
    if (tpl.userData.clips && tpl.userData.clips.length) {
      F.mixer = new THREE.AnimationMixer(model);
      F.actions = Object.fromEntries(tpl.userData.clips.map((c) => [c.name, F.mixer.clipAction(c)]));
      F.cur = null; F.clipT = 0;
    }
    r.fem = F;
    r.hR = b("Hand_R");
  }
  const CLIP = { run: "Run", carry: "Run", ready: "Idle", stand: "Idle", throw: "Throw", dive: "Tackle", flat: "Tackle", flatBack: "Tackled_Fall" };
  function driveModel(r, name, k, dt) {
    const F = r.fem, clipName = CLIP[name], act = F.actions && clipName && F.actions[clipName];
    if (act) {
      if (F.cur !== act) { if (F.cur) F.cur.stop(); act.reset(); act.play(); F.cur = act; F.clipT = 0; }
      const dur = act.getClip().duration;
      let t;
      if (name === "run" || name === "carry") { F.clipT += dt * clamp((r.spd || 6) / 7, 0.7, 1.5); t = F.clipT % dur; }
      else if (name === "ready" || name === "stand") { F.clipT += dt; t = F.clipT % dur; }
      else if (name === "flat") t = dur * 0.999;
      else t = clamp(k, 0, 1) * dur * 0.999;
      act.time = t; F.mixer.update(0);
      F.hips.position.x = 0; F.hips.position.z = 0;
      return;
    }
    if (F.cur) { F.cur.stop(); F.cur = null; }
    for (const [b, q, p] of F.bones) { b.quaternion.copy(q); b.position.copy(p); }
    retarget(r);
  }
  // copy the box rig's pose onto the skinned model's bones
  function retarget(r) {
    const F = r.fem;
    F.hips.quaternion.copy(r.body.quaternion);
    F.hips.position.y = r.body.position.y * (1.03 / 0.98);
    F.spine.quaternion.copy(r.torso.quaternion);
    F.head.quaternion.copy(r.head.quaternion);
    F.thighL.quaternion.copy(r.lL.quaternion).multiply(F.rest.thighL);
    F.thighR.quaternion.copy(r.lR.quaternion).multiply(F.rest.thighR);
    F.shinL.quaternion.copy(r.sL.quaternion).multiply(F.rest.shinL);
    F.shinR.quaternion.copy(r.sR.quaternion).multiply(F.rest.shinR);
    for (const [side, a, f] of [["L", r.aL, r.fL], ["R", r.aR, r.fR]]) {
      const A = F["arm" + side];
      const tU = qTmp.copy(a.quaternion).multiply(A.DwU);
      F["up" + side].quaternion.copy(A.cInv).multiply(tU);
      const tF = qTmp2.copy(a.quaternion).multiply(f.quaternion).multiply(A.DwF);
      F["fore" + side].quaternion.copy(tU.invert()).multiply(tF);
    }
    if (F.tail) F.tail.quaternion.copy(F.rest.tail).multiply(qTmp.setFromAxisAngle(new THREE.Vector3(1, 0, 0), 0.25 * Math.sin(r.ph * 2) * Math.min(1, (r.spd || 0) / 4)));
  }
  const numTexCache = new Map();
  const numTex = (n, bg, fg) => {
    const k = `${n}|${bg}|${fg}`;
    if (!numTexCache.has(k)) numTexCache.set(k, track(canvasTex(32, 32, (g, W, H) => {
      g.fillStyle = bg; g.fillRect(0, 0, W, H);
      g.font = "bold 22px Impact, 'Arial Black', sans-serif"; g.textAlign = "center"; g.textBaseline = "middle";
      g.lineWidth = 3; g.strokeStyle = fg === "#FFFFFF" ? "#000000AA" : "#FFFFFF88"; g.strokeText(String(n), W / 2, H / 2 + 1);
      g.fillStyle = fg; g.fillText(String(n), W / 2, H / 2 + 1);
    }, { nearest: true })));
    return numTexCache.get(k);
  };
  const numMatCache = new Map();
  const numMat = (n, bg, fg) => { const k = `${n}|${bg}|${fg}`; if (!numMatCache.has(k)) numMatCache.set(k, psx(new THREE.MeshLambertMaterial({ map: numTex(n, bg, fg), flatShading: true }))); return numMatCache.get(k); };
  const lumOf = (hex) => { const c = new THREE.Color(hex); return c.r * 0.3 + c.g * 0.59 + c.b * 0.11; };

  function buildRig(kit, num, big, skin) {
    const [helmC, jerC, pantC] = kit;
    const white = jerC === WK;
    const numFg = white ? helmC : lumOf(jerC) > 0.55 ? "#111111" : "#FFFFFF";
    const box = (mat, sx, sy, sz, x, y, z, parent) => { const m = new THREE.Mesh(G.box, mat); m.scale.set(sx, sy, sz); m.position.set(x, y, z); parent.add(m); return m; };
    const piv = (x, y, z, parent) => { const g = new THREE.Group(); g.position.set(x, y, z); parent.add(g); return g; };
    const jer = lam(jerC), pant = lam(pantC), helm = lam(helmC), sk = lam(skin), glove = lam(white ? helmC : "#E8E8E8"), shoe = lam("#151515"), mask = lam("#B8BCC4"), sock = lam(white ? WK : jerC);
    const root = new THREE.Group();
    const body = piv(0, 0.98, 0, root);
    const torso = piv(0, 0, 0, body);
    box(pant, 0.46, 0.24, 0.3, 0, 0.02, 0, torso);
    const nm = numMat(num, jerC, numFg);
    const torsoMesh = new THREE.Mesh(G.box, [jer, jer, jer, jer, nm, nm]);
    torsoMesh.scale.set(0.56, 0.56, 0.32); torsoMesh.position.set(0, 0.38, 0); torso.add(torsoMesh);
    box(jer, 0.88, 0.17, 0.44, 0, 0.64, 0, torso);
    box(lam(white ? helmC : WK), 0.9, 0.04, 0.12, 0, 0.73, 0, torso); // shoulder stripe
    box(sk, 0.14, 0.1, 0.14, 0, 0.75, 0, torso);
    const head = piv(0, 0.8, 0, torso);
    const helmet = new THREE.Mesh(G.helmet, helm); helmet.position.set(0, 0.14, 0); helmet.scale.set(1, 0.95, 1.08); head.add(helmet);
    box(lam(white ? WK : (helmC === jerC ? "#FFFFFF" : jerC)), 0.06, 0.05, 0.4, 0, 0.35, 0, head); // helmet stripe
    box(sk, 0.2, 0.16, 0.06, 0, 0.1, 0.17, head);
    box(mask, 0.24, 0.035, 0.05, 0, 0.06, 0.22, head); box(mask, 0.24, 0.035, 0.05, 0, 0.13, 0.22, head);
    const arm = (side) => {
      const a = piv(side * 0.4, 0.6, 0, torso);
      box(jer, 0.17, 0.2, 0.17, 0, -0.08, 0, a);
      box(sk, 0.14, 0.16, 0.14, 0, -0.24, 0, a);
      const f = piv(0, -0.32, 0, a);
      box(sk, 0.13, 0.28, 0.13, 0, -0.14, 0, f);
      const h = box(glove, 0.13, 0.12, 0.13, 0, -0.33, 0.01, f);
      return [a, f, h];
    };
    const [aL, fL] = arm(1), [aR, fR, hR] = arm(-1);
    const leg = (side) => {
      const l = piv(side * 0.13, 0, 0, body);
      box(pant, 0.21, 0.46, 0.23, 0, -0.22, 0, l);
      const s = piv(0, -0.45, 0, l);
      box(sock, 0.17, 0.42, 0.18, 0, -0.21, 0, s);
      box(shoe, 0.17, 0.1, 0.3, 0, -0.46, 0.05, s);
      return [l, s];
    };
    const [lL, sL] = leg(1), [lR, sR] = leg(-1);
    const shadow = new THREE.Mesh(G.blob, track(new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.22, depthWrite: false })));
    shadow.rotation.x = -Math.PI / 2;
    if (big) torso.scale.set(1.22, 1.02, 1.2);
    return { root, body, torso, head, aL, aR, fL, fR, hR, lL, lR, sL, sR, shadow, big, joints: [torso, head, aL, aR, fL, fR, lL, lR, sL, sR], yaw: 0, ph: Math.random() * 6, last: null };
  }

  function setPose(r, name, ph, k = 0) {
    for (const j of r.joints) j.rotation.set(0, 0, 0);
    r.body.rotation.set(0, 0, 0);
    r.body.position.set(0, 0.98, 0);
    let rootY = 0;
    const s = Math.sin(ph), c = Math.cos(ph);
    const runLegs = (amp = 0.95) => { r.lL.rotation.x = -amp * s; r.lR.rotation.x = amp * s; r.sL.rotation.x = 0.35 + 0.9 * Math.max(0, s); r.sR.rotation.x = 0.35 + 0.9 * Math.max(0, -s); r.body.position.y = 0.94 + 0.05 * Math.abs(c); };
    const armsDown = () => { r.aL.rotation.z = 0.14; r.aR.rotation.z = -0.14; r.fL.rotation.x = -0.25; r.fR.rotation.x = -0.25; };
    switch (name) {
      case "run":
        runLegs(); r.torso.rotation.x = 0.28;
        r.aL.rotation.x = 0.8 * s; r.aR.rotation.x = -0.8 * s; r.fL.rotation.x = -1.3; r.fR.rotation.x = -1.3; r.aL.rotation.z = 0.12; r.aR.rotation.z = -0.12;
        break;
      case "carry":
        runLegs(); r.torso.rotation.x = 0.3;
        r.aL.rotation.x = 0.8 * s; r.fL.rotation.x = -1.3; r.aL.rotation.z = 0.12;
        r.aR.rotation.x = -0.25; r.fR.rotation.x = -1.95; r.aR.rotation.z = 0.15;
        break;
      case "flail":
        r.lL.rotation.x = -0.6 * s; r.lR.rotation.x = 0.6 * s; r.sL.rotation.x = 0.8; r.sR.rotation.x = 0.8;
        r.aL.rotation.x = -2.6 + 0.6 * s; r.aR.rotation.x = -2.6 - 0.6 * s; r.aL.rotation.z = 0.6; r.aR.rotation.z = -0.6;
        r.body.rotation.x = -0.4 + 0.3 * s;
        break;
      case "ready":
        r.torso.rotation.x = 0.28; r.body.position.y = 0.9;
        r.lL.rotation.x = -0.35; r.lR.rotation.x = -0.35; r.sL.rotation.x = 0.5; r.sR.rotation.x = 0.5;
        r.aL.rotation.x = -0.45; r.aR.rotation.x = -0.45; r.fL.rotation.x = -0.7; r.fR.rotation.x = -0.7; r.aL.rotation.z = 0.2; r.aR.rotation.z = -0.2;
        r.torso.rotation.x += 0.03 * Math.sin(ph * 0.5);
        break;
      case "stand":
        armsDown(); r.torso.rotation.x = 0.03 * Math.sin(ph * 0.4); r.head.rotation.y = 0.2 * Math.sin(ph * 0.21);
        break;
      case "stance3":
      case "hike":
        r.body.position.y = 0.6; r.torso.rotation.x = 1.25;
        r.lL.rotation.x = -1.35; r.sL.rotation.x = 1.75; r.lR.rotation.x = -0.85; r.sR.rotation.x = 1.45;
        r.aR.rotation.x = -1.4; r.head.rotation.x = -0.9;
        if (name === "hike") { r.aL.rotation.x = -1.4; } else { r.aL.rotation.x = -0.75; r.fL.rotation.x = -0.9; r.aL.rotation.z = -0.15; }
        break;
      case "block":
        r.body.position.y = 0.82; r.torso.rotation.x = 0.45; r.head.rotation.x = -0.3;
        r.lL.rotation.x = -0.75 + 0.15 * s; r.sL.rotation.x = 0.9; r.lR.rotation.x = 0.15 - 0.15 * s; r.sR.rotation.x = 0.45;
        r.aL.rotation.x = -1.35; r.aR.rotation.x = -1.35; r.fL.rotation.x = -0.35 - 0.3 * Math.max(0, Math.sin(ph * 1.7)); r.fR.rotation.x = -0.35 - 0.3 * Math.max(0, -Math.sin(ph * 1.7));
        r.aL.rotation.z = -0.12; r.aR.rotation.z = 0.12;
        break;
      case "rush":
        runLegs(0.7); r.torso.rotation.x = 0.15; r.aL.rotation.x = -2.9; r.aR.rotation.x = -2.9; r.aL.rotation.z = 0.25; r.aR.rotation.z = -0.25;
        break;
      case "backpedal":
        r.body.position.y = 0.88 + 0.03 * Math.abs(c); r.torso.rotation.x = 0.32;
        r.lL.rotation.x = -0.35 - 0.45 * s; r.lR.rotation.x = -0.35 + 0.45 * s; r.sL.rotation.x = 0.6; r.sR.rotation.x = 0.6;
        r.aL.rotation.x = -0.5; r.aR.rotation.x = -0.3; r.fL.rotation.x = -1.2; r.fR.rotation.x = -1.7; r.aR.rotation.z = 0.1;
        break;
      case "throw": {
        r.lL.rotation.x = -0.55; r.sL.rotation.x = 0.2; r.lR.rotation.x = 0.3; r.sR.rotation.x = 0.3; r.body.position.y = 0.94;
        if (k < 0.55) { const u = k / 0.55; r.aR.rotation.x = -1.4 - 1.4 * u; r.aR.rotation.z = -0.3 * u; r.fR.rotation.x = -1.4; r.torso.rotation.y = -0.6 * u; r.aL.rotation.x = -1.2; r.fL.rotation.x = -0.5; }
        else { const u = (k - 0.55) / 0.45; r.aR.rotation.x = -2.8 + 1.9 * u; r.fR.rotation.x = -1.4 + 1.3 * u; r.torso.rotation.y = -0.6 + 1.1 * u; r.torso.rotation.x = 0.4 * u; r.aL.rotation.x = -1.2 + 1.2 * u; r.aL.rotation.z = 0.4 * u; }
        break;
      }
      case "handoff":
        r.torso.rotation.y = -0.4; r.torso.rotation.x = 0.2; r.aR.rotation.x = -1.0; r.aL.rotation.x = -0.9; r.fR.rotation.x = -0.5; r.fL.rotation.x = -0.5;
        r.lL.rotation.x = -0.4; r.lR.rotation.x = 0.3; r.sR.rotation.x = 0.3;
        break;
      case "catch":
        runLegs(0.6); r.aL.rotation.x = -2.85; r.aR.rotation.x = -2.85; r.aL.rotation.z = -0.2; r.aR.rotation.z = 0.2; r.fL.rotation.x = -0.3; r.fR.rotation.x = -0.3;
        rootY = 0.15;
        break;
      case "dive": {
        const u = ease(k);
        r.body.rotation.x = 1.45 * u; r.body.position.y = 0.98 - 0.72 * u + Math.sin(u * Math.PI) * 0.4;
        r.aL.rotation.x = -1.5 - 1.3 * u; r.aR.rotation.x = -1.5 - 1.3 * u; r.aL.rotation.z = 0.2; r.aR.rotation.z = -0.2;
        r.lL.rotation.x = 0.25 * u; r.lR.rotation.x = 0.05; r.sL.rotation.x = 0.3; r.sR.rotation.x = 0.6 * u;
        r.head.rotation.x = -0.9 * u;
        break;
      }
      case "flat":
        r.body.rotation.x = 1.5 * ease(k); r.body.position.y = 0.98 - 0.74 * ease(k);
        r.aL.rotation.x = -2.6; r.aR.rotation.x = -2.6; r.aL.rotation.z = 0.8; r.aR.rotation.z = -0.8; r.head.rotation.x = -0.6; r.lL.rotation.z = 0.2; r.lR.rotation.z = -0.2;
        break;
      case "flatBack": {
        const u = ease(k);
        r.body.rotation.x = -1.5 * u; r.body.position.y = 0.98 - 0.74 * u + Math.sin(u * Math.PI) * 0.25;
        r.aL.rotation.z = 0.3 + 1.0 * u; r.aR.rotation.z = -0.3 - 1.0 * u; r.aL.rotation.x = -0.6; r.aR.rotation.x = -0.6;
        r.lL.rotation.x = -0.4 * u; r.sL.rotation.x = 0.6 * u; r.lR.rotation.z = -0.15;
        break;
      }
      case "kneel":
        r.body.position.y = 0.53 + 0.02 * Math.sin(ph * 3); r.sL.rotation.x = 1.57; r.sR.rotation.x = 1.57;
        r.torso.rotation.x = 0.5 + 0.06 * Math.sin(ph * 3); r.head.rotation.x = 0.4;
        r.aL.rotation.x = -2.3; r.aR.rotation.x = -2.3; r.fL.rotation.x = -2.1; r.fR.rotation.x = -2.1; r.aL.rotation.z = -0.3; r.aR.rotation.z = 0.3;
        break;
      case "hold":
        r.body.position.y = 0.55; r.lL.rotation.x = -1.5; r.sL.rotation.x = 1.5; r.sR.rotation.x = 1.57;
        r.torso.rotation.x = 0.45; r.aR.rotation.x = -0.9; r.aL.rotation.x = -0.9; r.fR.rotation.x = -0.3; r.fL.rotation.x = -0.3;
        break;
      case "taunt":
        armsDown(); r.aR.rotation.x = -1.6 - 0.15 * Math.sin(ph * 2); r.fR.rotation.x = 0; r.aL.rotation.z = 0.75; r.fL.rotation.x = -1.6;
        r.torso.rotation.y = 0.25 * Math.sin(ph * 1.2); r.head.rotation.x = -0.15 + 0.12 * Math.sin(ph * 3); r.torso.rotation.x = -0.1;
        break;
      case "laugh":
        r.torso.rotation.x = -0.28 + 0.1 * Math.sin(ph * 5); r.head.rotation.x = -0.4;
        r.aL.rotation.x = -0.55; r.aR.rotation.x = -0.55; r.fL.rotation.x = -1.5; r.fR.rotation.x = -1.5; r.aL.rotation.z = -0.3; r.aR.rotation.z = 0.3;
        r.body.position.y = 0.98 - 0.03 * Math.abs(Math.sin(ph * 5));
        break;
      case "celebrate": {
        const j = Math.max(0, Math.sin(ph * 1.6));
        rootY = j * 0.6; r.aL.rotation.x = -2.9; r.aR.rotation.x = -2.9; r.aL.rotation.z = 0.5; r.aR.rotation.z = -0.5;
        r.lL.rotation.x = -0.6 * j; r.lR.rotation.x = -0.6 * j; r.sL.rotation.x = 1.0 * j; r.sR.rotation.x = 1.0 * j;
        break;
      }
      case "spike": {
        const u = ease(k);
        r.aR.rotation.x = -2.9 + 2.2 * u; r.aL.rotation.x = -2.2; r.aL.rotation.z = 0.5; r.torso.rotation.x = 0.55 * u; r.lL.rotation.x = -0.6; r.sR.rotation.x = 0.5;
        break;
      }
      case "kick": {
        const u = ease(k);
        r.lR.rotation.x = 0.9 - 2.7 * u; r.sR.rotation.x = u < 0.5 ? 1.2 : 1.2 * (1 - u) * 2; r.torso.rotation.x = -0.25 * u;
        r.aL.rotation.z = 0.9; r.aR.rotation.z = -0.5; r.lL.rotation.x = 0.15;
        break;
      }
      case "stiffarm": // ball tucked, off arm locked out into the defender
        runLegs(0.8); r.torso.rotation.x = 0.25; r.torso.rotation.y = 0.25;
        r.aL.rotation.x = -1.55; r.fL.rotation.x = 0; r.aL.rotation.z = -0.1;
        r.aR.rotation.x = -0.25; r.fR.rotation.x = -1.95; r.aR.rotation.z = 0.15;
        break;
      case "swat": // leaping, one hand up to knock the ball away
        r.lL.rotation.x = -0.5; r.sL.rotation.x = 0.9; r.lR.rotation.x = -0.2; r.sR.rotation.x = 0.5;
        r.aR.rotation.x = -3.0; r.fR.rotation.x = -0.1; r.aR.rotation.z = 0.15; r.aL.rotation.x = -1.6; r.fL.rotation.x = -0.4;
        r.torso.rotation.x = -0.1;
        break;
      default:
        armsDown();
    }
    return rootY;
  }

  const players = {};
  let rigKey = "";
  function buildTeams(offId, defId, awayId, cast = null) {
    const co = slotCards(props && props.teamInfo[offId]), cd = slotCards(props && props.teamInfo[defId]);
    // the cards actually in this play take the field in the slots that act it out
    if (cast && cast.off === offId && cast.def === defId) {
      for (const [k, c] of Object.entries(cast.o || {})) if (c && c.name) { for (const kk in co) if (kk !== k && co[kk] && co[kk].name === c.name) co[kk] = null; co[k] = c; }
      for (const [k, c] of Object.entries(cast.d || {})) if (c && c.name) { for (const kk in cd) if (kk !== k && cd[kk] && cd[kk].name === c.name) cd[kk] = null; cd[k] = c; }
    }
    const sig = (c) => Object.entries(c).map(([k, v]) => `${k}:${v ? v.kind + v.name : ""}`).join(",");
    const key = `${offId}|${defId}|${awayId}|${sig(co)}|${sig(cd)}|${femaleTpl ? 1 : 0}${maleTpl ? 1 : 0}${robotTpl ? 1 : 0}`;
    if (key === rigKey) return;
    rigKey = key;
    for (const k in players) { scene.remove(players[k].root); scene.remove(players[k].shadow); }
    const r = mulberry([...key].reduce((a, ch) => a * 31 + ch.charCodeAt(0), 7));
    const make = (k, kit, card, teamId) => {
      const skin = SKINS[Math.floor(r() * SKINS.length)], hair = HAIR[Math.floor(r() * HAIR.length)];
      const kind = card ? card.kind : "M";
      const fem = kind === "F", bot = kind === "BOT";
      const big = BIG.has(k) && !fem;
      const num = (card && nameNum(card.name)) || NUMS[k];
      const rig = buildRig(kit, num, big, skin);
      const tpl = fem ? femaleTpl : bot ? (robotTpl || maleTpl) : maleTpl;
      if (tpl) attachModel(rig, tpl, kit, skin, fem ? hair : [HAIR[Math.floor(r() * 3) + 1][1], "#000"], num, big, card ? backName(card.name) : "", teamId);
      const tr = card && TRAITS[card.name];
      rig.tScale = new THREE.Vector3(...((tr && tr.scale) || [1, 1, 1]));
      if (tr && tr.glow && rig.fem) {
        // Project Wiselake's glowing elbow
        const elbow = rig.fem.foreR;
        const orb = new THREE.Mesh(new THREE.SphereGeometry(0.07, 16, 12), track(new THREE.MeshBasicMaterial({ color: new THREE.Color(2.5, 6, 7), toneMapped: false })));
        track(orb.geometry);
        const halo = new THREE.Mesh(new THREE.SphereGeometry(0.16, 16, 12), track(new THREE.MeshBasicMaterial({ color: 0x7ff6ff, transparent: true, opacity: 0.18, blending: THREE.AdditiveBlending, depthWrite: false })));
        track(halo.geometry);
        const light = new THREE.PointLight(0x7ff6ff, 1.2, 3, 2);
        elbow.add(orb, halo, light);
        rig.glow = { orb, halo, light };
      }
      return rig;
    };
    for (const k of OFF_KEYS) players[k] = make(k, kitOf(offId, offId === awayId), co[k], offId);
    for (const k of DEF_KEYS) players[k] = make(k, kitOf(defId, defId === awayId), cd[k], defId);
    for (const k in players) { scene.add(players[k].root); scene.add(players[k].shadow); players[k].pos = null; }
  }

  // the ball
  const ballMat = lam("#7A3E12");
  const ball = new THREE.Group();
  const ballMesh = new THREE.Mesh(G.ball, ballMat); ballMesh.scale.set(1.35, 0.85, 0.85); ball.add(ballMesh);
  const lace = new THREE.Mesh(G.box, lam("#F2EFE2")); lace.scale.set(0.12, 0.02, 0.03); lace.position.y = 0.125; ball.add(lace);
  scene.add(ball);
  const ballShadow = new THREE.Mesh(G.blob, track(new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.3, depthWrite: false })));
  ballShadow.rotation.x = -Math.PI / 2; ballShadow.scale.setScalar(0.3); scene.add(ballShadow);

  // superstar aura + on-fire flames
  const auraMat = track(new THREE.MeshBasicMaterial({ color: 0xffd86b, transparent: true, opacity: 0.28, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }));
  const aura = new THREE.Group();
  const auraCyl = new THREE.Mesh(track(new THREE.CylinderGeometry(0.75, 0.95, 2.4, 7, 1, true)), auraMat); auraCyl.position.y = 1.2; aura.add(auraCyl);
  const auraRing = new THREE.Mesh(G.ring, track(new THREE.MeshBasicMaterial({ color: 0xffe14a, transparent: true, opacity: 0.85, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide })));
  auraRing.rotation.x = -Math.PI / 2; auraRing.position.y = 0.05; aura.add(auraRing);
  const sparks = [];
  for (let i = 0; i < 5; i++) { const sp = new THREE.Mesh(G.oct, track(new THREE.MeshBasicMaterial({ color: 0xfff3b0 }))); aura.add(sp); sparks.push(sp); }
  aura.visible = false; scene.add(aura);
  const flameMats = ["#FFD23F", "#FF7A00", "#FF3A00"].map((c) => track(new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: 0.75, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide })));
  const flames = new THREE.Group();
  const flameParts = [];
  for (let i = 0; i < 7; i++) { const f = new THREE.Mesh(G.cone, flameMats[i % 3]); const a = (i / 7) * Math.PI * 2; f.position.set(Math.cos(a) * 0.35, 0.7, Math.sin(a) * 0.35); flames.add(f); flameParts.push(f); }
  flames.visible = false; scene.add(flames);

  // the yellow penalty flag
  const flagMesh = new THREE.Mesh(G.box, lam("#FFD21F")); flagMesh.scale.set(0.34, 0.03, 0.34); flagMesh.visible = false; scene.add(flagMesh);

  /* ---------- chunky polygon explosions + particles ---------- */
  const fx = []; // live effect parts: { mesh, life, max, update(p, dt, u) }
  const basic = (color, extra = {}) => new THREE.MeshBasicMaterial({ color, transparent: true, depthWrite: false, ...extra });
  const addPart = (mesh, max, update) => { scene.add(mesh); fx.push({ mesh, life: 0, max, update }); };
  let shake = 0, excite = 0;
  function boom(pos, kind, big) {
    const S = big ? 1.7 : 1;
    const rr = Math.random;
    flashLight.position.set(pos.x, pos.y + 2, pos.z); flashLight.intensity = big ? 260 : 150;
    shake = Math.max(shake, big ? 1.1 : 0.6); excite = 1;
    // white-hot flash
    addPart(new THREE.Mesh(G.ico, basic(0xffffff, { blending: THREE.AdditiveBlending })), 0.28, (p, dt, u) => { p.mesh.scale.setScalar((1 + u * 4) * S); p.mesh.material.opacity = 1 - u; });
    // fireball chunks
    const cols = [0xfff6b0, 0xffd23f, 0xff7a00, 0xd7261e];
    for (let i = 0; i < (big ? 12 : 8); i++) {
      const m = new THREE.Mesh(G.ico, psx(new THREE.MeshBasicMaterial({ color: cols[i % 4], transparent: true, depthWrite: false })));
      const off = new THREE.Vector3((rr() - 0.5) * 2.2, rr() * 1.6, (rr() - 0.5) * 2.2).multiplyScalar(S);
      const rmax = (0.7 + rr() * 0.9) * S;
      m.position.copy(pos).add(off); m.rotation.set(rr() * 6, rr() * 6, rr() * 6);
      const c0 = new THREE.Color(cols[i % 4]), cEnd = new THREE.Color(0x2a2220);
      addPart(m, 0.9 + rr() * 0.4, (p, dt, u) => {
        const g = u < 0.2 ? ease(u / 0.2) : 1 - (u - 0.2) * 0.5;
        p.mesh.scale.setScalar(rmax * g + 0.01);
        p.mesh.position.y += dt * 1.6;
        p.mesh.material.color.copy(c0).lerp(cEnd, seg(u, 0.25, 0.8));
        p.mesh.material.opacity = 1 - seg(u, 0.55, 1);
        p.mesh.rotation.x += dt * 2;
      });
    }
    // debris shards with gravity
    const dcols = [0xfff3b0, 0xffb000, 0xff5a1f, 0x3a2a1a, 0x2fa653];
    for (let i = 0; i < (big ? 24 : 14); i++) {
      const m = new THREE.Mesh(G.tet, psx(new THREE.MeshLambertMaterial({ color: dcols[i % 5], flatShading: true, transparent: true })));
      m.scale.setScalar((0.12 + rr() * 0.22) * S);
      m.position.copy(pos);
      const a = rr() * Math.PI * 2, sp = (6 + rr() * 9) * S;
      const v = new THREE.Vector3(Math.cos(a) * sp * 0.6, (6 + rr() * 9) * Math.sqrt(S), Math.sin(a) * sp * 0.6);
      const spin = new THREE.Vector3(rr() * 12, rr() * 12, rr() * 12);
      addPart(m, 1.3 + rr() * 0.5, (p, dt, u) => {
        v.y -= 22 * dt; p.mesh.position.addScaledVector(v, dt);
        if (p.mesh.position.y < 0.05) { p.mesh.position.y = 0.05; v.y = Math.abs(v.y) * 0.35; v.x *= 0.6; v.z *= 0.6; }
        p.mesh.rotation.x += spin.x * dt; p.mesh.rotation.y += spin.y * dt;
        p.mesh.material.opacity = 1 - seg(u, 0.7, 1);
      });
    }
    // ground shock ring
    const ring = new THREE.Mesh(G.ring, basic(0xffb000, { side: THREE.DoubleSide, blending: THREE.AdditiveBlending }));
    ring.rotation.x = -Math.PI / 2; ring.position.set(pos.x, 0.08, pos.z);
    addPart(ring, 0.6, (p, dt, u) => { p.mesh.scale.setScalar((1 + u * 7) * S); p.mesh.material.opacity = 1 - u; });
    // smoke
    for (let i = 0; i < 5; i++) {
      const m = new THREE.Mesh(G.dodec, psx(new THREE.MeshLambertMaterial({ color: 0x4a4644, flatShading: true, transparent: true, depthWrite: false })));
      m.position.set(pos.x + (rr() - 0.5) * 2 * S, pos.y + 0.5, pos.z + (rr() - 0.5) * 2 * S);
      const rmax = (0.8 + rr() * 0.7) * S, delay = 0.15 + i * 0.06;
      m.scale.setScalar(0.01);
      addPart(m, 1.9, (p, dt, u) => {
        const v = seg(u, delay / 1.9, 1);
        p.mesh.scale.setScalar(0.01 + rmax * ease(Math.min(1, v * 2)));
        p.mesh.position.y += dt * 1.3;
        p.mesh.material.opacity = v > 0 ? 0.8 * (1 - v) : 0;
      });
    }
    // the word, projected to the screen
    const v = new THREE.Vector3(pos.x, pos.y + 1.5, pos.z).project(camera);
    if (v.z < 1) cb.onWord(kind, big, (v.x + 1) / 2, (1 - v.y) / 2);
    if (big) cb.onFlash();
  }
  function confetti(x, cols) {
    for (let i = 0; i < 70; i++) {
      const m = new THREE.Mesh(G.quad, new THREE.MeshBasicMaterial({ color: cols[i % cols.length], side: THREE.DoubleSide }));
      m.position.set(x + (Math.random() - 0.5) * 14, 10 + Math.random() * 8, (Math.random() - 0.5) * 18);
      const v = new THREE.Vector3((Math.random() - 0.5) * 1.5, -2 - Math.random() * 2, (Math.random() - 0.5) * 1.5), sp = Math.random() * 8;
      addPart(m, 3 + Math.random(), (p, dt) => { p.mesh.position.addScaledVector(v, dt); p.mesh.rotation.x += sp * dt; p.mesh.rotation.y += sp * 0.7 * dt; if (p.mesh.position.y < 0.05) p.mesh.position.y = 0.05; });
    }
  }
  function ember(pos) {
    const m = new THREE.Mesh(G.tet, flameMats[Math.floor(Math.random() * 3)]);
    m.scale.setScalar(0.12 + Math.random() * 0.1); m.position.copy(pos);
    const v = new THREE.Vector3((Math.random() - 0.5), 1 + Math.random(), (Math.random() - 0.5));
    addPart(m, 0.45, (p, dt) => { p.mesh.position.addScaledVector(v, dt); p.mesh.scale.multiplyScalar(1 - dt * 2.5); });
  }

  /* ---------- state ---------- */
  let props = null;
  let play = null; // { sc, plan, t0, off, def, fired:Set, ballFrom:{} }
  let reform = null; // after a play: jog back to the new formation
  let flyUntil = 0, flyStart = 0;
  let time = 0, last = performance.now();
  const camPos = new THREE.Vector3(-40, 60, 90), camLook = new THREE.Vector3(55, 0, 0);
  const tmp = new THREE.Vector3(), tmp2 = new THREE.Vector3();
  let running = true, raf = 0, visible = true, camOverride = null, forcePose = null;

  function resize() {
    const w = host.clientWidth || 640, h = host.clientHeight || 300;
    renderer.setSize(w, h, false);
    composer.setSize(w, h);
    bloom.resolution.set(w / 2, h / 2);
    camera.aspect = w / h; camera.updateProjectionMatrix();
  }
  resize();
  const ro = new ResizeObserver(resize); ro.observe(host);
  const io = new IntersectionObserver((es) => { visible = es[0].isIntersecting; }, { threshold: 0 }); io.observe(host);

  function handPos(key, out) { const r = players[key]; if (!r) return out.set(0, 1, 0); r.hR.getWorldPosition(out); return out; }
  function headPos(key, out) { const r = players[key]; if (!r) return out.set(0, 2, 0); r.head.getWorldPosition(out); return out; }

  // which slot acts out a receiver card: WR1/WR3 left, WR2/WR4 right, tight ends, backs
  const rkOf = (pos) => { const p = String(pos || ""); return /^WR[24]/.test(p) ? "wr2" : /^WR/.test(p) ? "wr1" : /^TE/.test(p) ? "te" : /^(RB|FB)/.test(p) ? "rb" : "wr1"; };
  const blkOf = (pos) => { const p = String(pos || ""); return p === "C" ? "c" : /^(LG|LT)/.test(p) ? "lg" : /^(RG|RT)/.test(p) ? "rg" : /^TE/.test(p) ? "te" : null; };
  let lastRk = "rb", lastCast = null;
  // coach-cam replay: telestrator paths for the key matchup, slow until the decisive moment
  const teleGroup = new THREE.Group(); scene.add(teleGroup);
  const teleMats = { off: track(new THREE.LineDashedMaterial({ color: 0xffe14a, dashSize: 0.9, gapSize: 0.45, depthTest: false, transparent: true })), def: track(new THREE.LineDashedMaterial({ color: 0xff4a4a, dashSize: 0.9, gapSize: 0.45, depthTest: false, transparent: true })), blk: track(new THREE.LineDashedMaterial({ color: 0x4ade80, dashSize: 0.6, gapSize: 0.4, depthTest: false, transparent: true })) };
  const teleRing = track(new THREE.RingGeometry(0.75, 0.95, 24));
  const clearTele = () => { for (const c of [...teleGroup.children]) { teleGroup.remove(c); if (c.geometry && c.geometry !== teleRing) c.geometry.dispose(); if (c.material && c.isMesh) c.material.dispose(); } };
  function buildTele(plan, roles) {
    clearTele();
    const out = [];
    for (const [kind, k] of roles) {
      const a = plan.actors[k]; if (!a) continue;
      const pts = [];
      for (let t = 0; t <= plan.end; t += 0.05) { const q = a.pos(t); pts.push(new THREE.Vector3(clampX(q.x), 0.07, q.z)); }
      // a dashed ribbon on the turf, like a telestrator pen
      const w = kind === "blk" ? 0.14 : 0.2, pos = [], idx = [];
      for (let i = 0; i < pts.length; i++) {
        const a0 = pts[Math.max(0, i - 1)], a1 = pts[Math.min(pts.length - 1, i + 1)];
        let dx = a1.x - a0.x, dz = a1.z - a0.z; const l = Math.hypot(dx, dz) || 1; dx /= l; dz /= l;
        pos.push(pts[i].x - dz * w, 0.07, pts[i].z + dx * w, pts[i].x + dz * w, 0.07, pts[i].z - dx * w);
        if (i > 0 && Math.floor(i / 3) % 2 === 0) { const b = (i - 1) * 2; idx.push(b, b + 1, b + 2, b + 1, b + 3, b + 2); } else if (i > 0) idx.push(0, 0, 0, 0, 0, 0);
      }
      const geo = new THREE.BufferGeometry(); geo.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); geo.setIndex(idx);
      const line = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color: teleMats[kind].color, transparent: true, opacity: 0.9, depthTest: false, side: THREE.DoubleSide }));
      line.renderOrder = 5; line.userData.n = idx.length; line.userData.ribbon = true;
      geo.setDrawRange(0, 0);
      teleGroup.add(line);
      const ring = new THREE.Mesh(teleRing, new THREE.MeshBasicMaterial({ color: teleMats[kind].color, transparent: true, opacity: 0.9, depthTest: false, side: THREE.DoubleSide }));
      ring.rotation.x = -Math.PI / 2; ring.renderOrder = 6; ring.userData.key = k; teleGroup.add(ring);
      out.push({ kind, key: k });
    }
    return out;
  }
  function startPlay(sc, replay = false) {
    const p = props;
    const coach = replay === "coach";
    const offId = replay && sc._off ? sc._off : (sc.off || p.possession);
    const defId = replay && sc._def ? sc._def : (sc.def || (p.teams[0] === offId ? p.teams[1] : p.teams[0]));
    sc._off = offId; sc._def = defId;
    const passy = ["pass", "incomplete", "int", "sack"].includes(sc.type) || sc.playType === "pass";
    if (!replay) {
      if (sc.chase) { sc._rk = sc.carrierKey === "rec" ? lastRk : "rb"; sc._last = Object.fromEntries(Object.keys(players).map((k) => [k, players[k].pos ? { ...players[k].pos } : null])); }
      else sc._rk = passy && sc.cast && sc.cast.sk ? rkOf(sc.cast.sk.pos) : "rb";
      // the cast: QB, the skill card (as runner or receiver), the blocker and the three defenders
      if (sc.cast) {
        const o = {}, d = {};
        if (sc.cast.qb) o.qb = sc.cast.qb;
        if (sc.cast.sk && sc._rk && !(sc.cast.sk.pos || "").startsWith("QB")) o[sc._rk] = sc.cast.sk;
        const bk = sc.cast.blk && blkOf(sc.cast.blk.pos); if (bk && !o[bk]) o[bk] = sc.cast.blk;
        const [d0, d1, d2] = sc.cast.d || [];
        const ck = { wr1: "cb1", wr2: "cb2", te: "s", rb: "lb1" }[sc._rk] || "cb1";
        if (d0) d.dl2 = d0;
        if (d1) d[passy && ck === "lb1" ? "lb2" : "lb1"] = d1;
        if (d2) d[passy ? ck : "s"] = d2;
        if (sc.picker && passy) d[ck] = sc.picker;
        sc._cast = { off: offId, def: defId, o, d };
        // who to circle in the coach-cam replay
        sc._roles = { blk: bk && o[bk] === sc.cast.blk ? bk : null, d0: d0 ? "dl2" : null, d1: d1 ? (passy && ck === "lb1" ? "lb2" : "lb1") : null, d2: d2 ? (passy ? ck : "s") : null };
      } else if (sc.chase && lastCast) sc._cast = lastCast;
      if (sc.starName && !sc.cast && sc._rk) sc._cast = { off: offId, def: defId, o: { ...((sc._cast && sc._cast.o) || {}), [sc._rk]: { name: sc.starName, kind: sc.carrierKind } }, d: (sc._cast && sc._cast.d) || {} };
    }
    if (!sc.chase) lastRk = sc._rk || lastRk;
    lastCast = sc._cast || null;
    const plan = makePlan(sc, p.mod);
    play = { sc, plan, t0: time, pt: 0, off: offId, def: defId, fired: new Set(), ballFrom: {}, replay: !!replay, coach, ended: false };
    clearTele();
    if (coach) {
      const r = sc._roles || {};
      const passy2 = sc.playType === "pass" || ["pass", "incomplete", "int"].includes(sc.type);
      const defKey = passy2 ? (r.d2 || "cb1") : (r.d0 || "dl2");
      const roles = [["off", plan.focus && plan.focus !== "ball" ? plan.focus : "rb"], ["def", defKey]];
      if (r.blk) roles.push(["blk", r.blk]);
      play.tele = buildTele(plan, roles);
    }
    reform = null;
    play.cast = sc._cast || null;
    buildTeams(offId, defId, p.teams[1], play.cast);
    for (const k in players) players[k].pos = null;
    return plan;
  }

  function frame() {
    if (!running) return;
    raf = requestAnimationFrame(frame);
    const now = performance.now();
    const dt = Math.min(0.05, (now - last) / 1000); last = now;
    if (!visible || !props) return;
    step(dt);
    composer.render();
  }

  function step(dt) {
    time += dt;
    const p = props;
    const mod = p.mod;
    const defIdNow = p.teams[0] === p.possession ? p.teams[1] : p.teams[0];
    if (play) play.pt += dt * (play.coach ? (play.pt < (play.plan.keyT ?? 0.6) + 0.1 ? 0.55 : 1.5) : 1);
    if (play && play.pt > play.plan.end) {
      if (play.plan.hold) {
        // the carrier is still loose (your chase is next): freeze on this moment
        if (!play.ended) { play.ended = true; cb.onPlayEnd(); }
      } else {
        // play over: everyone jogs back to the new line of scrimmage
        reform = { t0: time, from: Object.fromEntries(Object.keys(players).map((k) => [k, players[k].pos ? { ...players[k].pos } : null])) };
        play = null; clearTele(); cb.onTags(null);
        cb.onPlayEnd();
      }
    }
    if (!play) buildTeams(p.possession, defIdNow, p.teams[1], lastCast);
    else buildTeams(play.off, play.def, p.teams[1], play.cast);
    const offT = p.teamInfo[play ? play.off : p.possession] || {}, defT = p.teamInfo[play ? play.def : defIdNow] || {};
    setTurf({ offColor: offT.color || "#1C8A7A", offDark: offT.dark || "#0F2A0D", defColor: defT.color || "#B3202C", defDark: defT.dark || "#2A0D0D", offName: (offT.city || "HOME").toUpperCase(), defName: (defT.city || "AWAY").toUpperCase(), offId: play ? play.off : p.possession, defId: play ? play.def : defIdNow, homeId: p.teams[0], mud: !!(mod && mod.turf === "mud") });
    setJumbo(mod ? mod.name : "ALL HAIL FOOTBALL!");

    const night = !!(mod && mod.id === "moon");
    scene.background = night ? nightSky : daySky;
    scene.fog.color.setHex(night ? 0x1a1240 : 0xc8d8e8);
    stars.visible = night;
    moon.visible = night;
    hemi.intensity = night ? 0.3 : 0.55;
    sun.intensity = night ? 1.0 : 1.9;
    nitroLight.intensity = mod && mod.id === "nitro" ? 120 + 90 * Math.sin(time * 9) : 0;
    flashLight.intensity *= Math.exp(-dt * 9);
    excite *= Math.exp(-dt * 1.2);
    crowdTex.offset.y = Math.sin(time * 28) * 0.006 * (0.25 + excite * 3);
    { const ca = flashGeo.attributes.color, n = 2 + Math.floor(excite * 30); ca.array.fill(0); for (let i = 0; i < n; i++) { const j = Math.floor(Math.random() * NFL) * 3; ca.array[j] = ca.array[j + 1] = ca.array[j + 2] = 4; } ca.needsUpdate = true; }

    const t = play ? Math.min(play.pt, play.plan.end) : 0;
    const plan = play ? play.plan : null;
    const L = plan ? plan.L : p.spot;
    losLine.position.x = L;
    sun.target.position.set(L + 6, 0, 0); sun.position.set(L + 36, 62, 34);
    const fd = (plan ? (play.sc._line ?? p.line) : p.line) + TO_GAIN;
    fdLine.visible = fd < FIELD; fdLine.position.x = fd; marker.position.x = fd;

    const fmNow = formation(p.spot);
    const scale = mod && mod.scale ? mod.scale : 1;
    const floaty = !!(mod && mod.float);
    const ballInfo = plan ? plan.ball(t) : { mode: "rest", p: { x: p.spot, y: 0.13, z: 0 } };
    const holder = ballInfo.mode === "held" ? ballInfo.who : null;

    for (const k of [...OFF_KEYS, ...DEF_KEYS]) {
      const r = players[k];
      if (!r) continue;
      const isOff = OFF_KEYS.includes(k);
      let pos, pose = null, y = 0;
      if (plan) {
        const a = plan.actors[k];
        pos = a.pos(t);
        pose = a.pose ? a.pose(t) : null;
        y = a.y ? a.y(t) : 0;
      } else if (reform && reform.from[k] && time - reform.t0 < 1.1) {
        const u = ease(seg(time - reform.t0, 0.15, 1.1)), f = reform.from[k], g = fmNow[k];
        pos = P(f.x + (g.x - f.x) * u, f.z + (g.z - f.z) * u);
      } else {
        pos = fmNow[k];
        pose = OL.has(k) || DL.has(k) ? [k === "c" ? "hike" : "stance3"] : ["ready"];
      }
      pos = P(clampX(pos.x), clamp(pos.z, -HALF_W - 3, HALF_W + 3));
      const prev = r.pos || pos;
      const vx = (pos.x - prev.x) / Math.max(dt, 1e-3), vz = (pos.z - prev.z) / Math.max(dt, 1e-3);
      const speed = Math.hypot(vx, vz);
      r.pos = pos;
      r.spd = (r.spd || 0) + (speed - (r.spd || 0)) * Math.min(1, dt * 10);
      const defaultYaw = isOff ? Math.PI / 2 : -Math.PI / 2;
      const ground = pose && ["flat", "flatBack", "dive", "kneel"].includes(pose[0]);
      let targetYaw = r.spd > 1.5 && !ground ? Math.atan2(vx, vz) : (pose && ground ? r.yaw : defaultYaw);
      if (pose && pose[0] === "backpedal") targetYaw = defaultYaw;
      if (pose && ["taunt", "laugh", "celebrate", "kneel"].includes(pose[0]) && !ground) targetYaw = 0.45; // play to the camera
      if (pose && pose[0] === "kneel") targetYaw = 0.45;
      let d = targetYaw - r.yaw; while (d > Math.PI) d -= Math.PI * 2; while (d < -Math.PI) d += Math.PI * 2;
      r.yaw += d * Math.min(1, dt * (ground ? 2 : 9));
      r.ph += dt * (pose ? 4 : Math.max(2.5, r.spd * 3.2));
      if (forcePose && forcePose[k]) pose = forcePose[k];
      let name = pose ? pose[0] : r.spd > 1.3 ? (holder === k ? "carry" : "run") : (plan ? "ready" : "ready");
      if (!pose && plan && OL.has(k)) name = "block";
      const lift = setPose(r, name, r.ph, pose ? pose[1] ?? 0 : 0);
      if (r.fem) driveModel(r, name, pose ? pose[1] ?? 0 : 0, dt);
      const fl = floaty && !ground ? 0.35 + 0.25 * Math.sin(time * 2.2 + r.ph * 0.1) : 0;
      r.root.position.set(pos.x, y + lift + fl, pos.z);
      r.root.rotation.y = r.yaw;
      const ts = r.tScale || { x: 1, y: 1, z: 1 };
      r.root.scale.set(scale * ts.x, scale * ts.y, scale * ts.z);
      r.shadow.position.set(pos.x, 0.025, pos.z);
      r.shadow.scale.setScalar(scale * ts.x * (1 - Math.min(0.6, (y + lift + fl) * 0.12)));
      if (r.glow) { const pz = 1 + 0.25 * Math.sin(time * 7); r.glow.halo.scale.setScalar(pz * 1.2); r.glow.light.intensity = 1 + 0.6 * Math.sin(time * 7); }
    }
    scene.updateMatrixWorld();

    // ball
    let bp = tmp.set(0, 0, 0), spin = null;
    if (ballInfo.mode === "held") { handPos(ballInfo.who, bp); ball.quaternion.copy(players[ballInfo.who].fR.getWorldQuaternion(new THREE.Quaternion())); ball.rotateZ(Math.PI / 2); }
    else if (ballInfo.mode === "rest") { bp.set(ballInfo.p.x, ballInfo.p.y, ballInfo.p.z); ball.rotation.set(0, 0, ballInfo.upright ? Math.PI / 2 : 0); }
    else if (ballInfo.mode === "flight") {
      const key = `${ballInfo.t0}`;
      let from = ballInfo.from;
      if (ballInfo.fromHand) { if (!play.ballFrom[key]) { const h = handPos(ballInfo.fromHand, new THREE.Vector3()); play.ballFrom[key] = { x: h.x, y: h.y, z: h.z }; } from = play.ballFrom[key]; }
      let to = ballInfo.to;
      if (ballInfo.toKey) { const a = plan.actors[ballInfo.toKey].pos(ballInfo.t1); to = { x: a.x, y: 1.55 * scale, z: a.z }; }
      const u = seg(t, ballInfo.t0, ballInfo.t1);
      bp.set(from.x + (to.x - from.x) * u, from.y + (to.y - from.y) * u + ballInfo.apex * 4 * u * (1 - u), from.z + (to.z - from.z) * u);
      const u2 = Math.min(1, u + 0.02);
      tmp2.set(from.x + (to.x - from.x) * u2, from.y + (to.y - from.y) * u2 + ballInfo.apex * 4 * u2 * (1 - u2), from.z + (to.z - from.z) * u2).sub(bp);
      if (ballInfo.spiral && tmp2.lengthSq() > 1e-8) { ball.quaternion.setFromUnitVectors(new THREE.Vector3(1, 0, 0), tmp2.normalize()); ball.rotateX(time * 30); }
      else if (ballInfo.tumble) { ball.rotation.set(time * 9, time * 4, time * 13); }
      spin = true;
    }
    if (ballInfo.mode === "flight" && ballInfo.toKey === undefined && ballInfo.mode !== "held") { /* free ball */ }
    ball.position.copy(bp);
    ball.scale.setScalar(scale < 1 ? 1 : 1);
    ballShadow.position.set(bp.x, 0.03, bp.z);
    ball.visible = true;
    const fireBall = !!(mod && mod.fireBall) || p.onFire;
    if (fireBall && (spin || plan)) { if (Math.random() < 0.8) ember(bp.clone()); }
    if (fireBall && !plan && Math.random() < 0.15) ember(bp.clone());

    // telestrator: paths draw on as the replay runs; rings ride under the key players
    if (play && play.coach && play.tele) {
      const u = clamp(t / Math.max(0.1, plan.end - 0.4), 0, 1);
      const tags = [];
      for (const c of teleGroup.children) {
        if (c.userData.ribbon) c.geometry.setDrawRange(0, Math.floor((c.userData.n * u) / 6) * 6);
        else if (c.userData.key && players[c.userData.key]) { const rp = players[c.userData.key].root.position; c.position.set(rp.x, 0.08, rp.z); c.scale.setScalar(1 + 0.12 * Math.sin(time * 6)); }
      }
      for (const { kind, key } of play.tele) {
        const r = players[key]; if (!r) continue;
        const v = headPos(key, tmp2).add(new THREE.Vector3(0, 0.8, 0)).project(camera);
        if (v.z < 1) tags.push({ kind, key, x: (v.x + 1) / 2, y: (1 - v.y) / 2 });
      }
      // keep labels from stacking on top of each other when players meet
      for (let i = 1; i < tags.length; i++) for (let j = 0; j < i; j++) if (Math.abs(tags[i].x - tags[j].x) < 0.14 && Math.abs(tags[i].y - tags[j].y) < 0.045) tags[i].y = tags[j].y - 0.05;
      cb.onTags(tags);
    }
    // penalty flag in flight
    flagMesh.visible = !!(plan && plan.flag && t >= plan.flag.t0);
    if (flagMesh.visible) {
      const f = plan.flag, u = seg(t, f.t0, f.t1);
      flagMesh.position.set(f.from.x + (f.to.x - f.from.x) * u, f.from.y + (f.to.y - f.from.y) * u + 4 * u * (1 - u) * 3, f.from.z + (f.to.z - f.from.z) * u);
      if (u < 1) flagMesh.rotation.set(time * 7, time * 3, time * 5); else flagMesh.rotation.set(0, 0.6, 0);
    }
    // superstar aura + on-fire flames follow the focus player
    const focusKey = plan ? (plan.focus === "ball" ? holder : plan.focus) : null;
    aura.visible = !!(plan && plan.aura && players[plan.aura]);
    if (aura.visible) {
      const r = players[plan.aura];
      aura.position.set(r.root.position.x, r.root.position.y, r.root.position.z); aura.scale.setScalar(scale);
      auraCyl.rotation.y = time * 2; auraMat.opacity = 0.22 + 0.1 * Math.sin(time * 12);
      sparks.forEach((s, i) => { const a = time * 3 + (i / sparks.length) * Math.PI * 2; s.position.set(Math.cos(a) * 0.9, 0.4 + ((time * 0.8 + i * 0.37) % 1) * 2.2, Math.sin(a) * 0.9); s.rotation.y = time * 6; });
    }
    const fireKey = p.onFire ? (focusKey && OFF_KEYS.includes(focusKey) ? focusKey : "qb") : null;
    flames.visible = !!(fireKey && players[fireKey]);
    if (flames.visible) {
      const r = players[fireKey];
      flames.position.copy(r.root.position); flames.scale.setScalar(scale);
      flameParts.forEach((f, i) => { const s = 0.7 + 0.5 * Math.abs(Math.sin(time * 17 + i * 1.7)); f.scale.set(1, s * 1.4, 1); f.position.y = 0.6 * s + 0.3; f.rotation.y = time * 3; });
    }
    // star name callout
    if (plan && plan.aura && players[plan.aura]) {
      const v = headPos(plan.aura, tmp2).add(new THREE.Vector3(0, 0.9 * scale, 0)).project(camera);
      cb.onLabel(v.z < 1 ? { x: (v.x + 1) / 2, y: (1 - v.y) / 2 } : null);
    } else cb.onLabel(null);

    // booms
    if (plan) {
      plan.booms.forEach((b, i) => {
        if (play.fired.has(i) || t < b.t) return;
        play.fired.add(i);
        if (p.zany === false || play.coach) return; // Zany off (or the coach-cam replay): no explosions
        const at = typeof b.at === "string" ? (() => { const r = players[b.at]; return new THREE.Vector3(r.root.position.x, 0.9, r.root.position.z); })() : new THREE.Vector3(b.at.x, b.at.y, b.at.z);
        boom(at, b.kind, !!b.big);
      });
      if (plan.confettiAt != null && t >= plan.confettiAt && !play.fired.has("c")) { play.fired.add("c"); confetti(112, [offT.color || "#FFD86B", offT.color2 || "#FFFFFF", "#FFD86B", "#FFFFFF"]); }
    }
    for (let i = fx.length - 1; i >= 0; i--) {
      const e = fx[i];
      e.life += dt;
      const u = Math.min(1, e.life / e.max);
      e.update(e, dt, u);
      if (u >= 1) { scene.remove(e.mesh); if (e.mesh.material && !disposables.has(e.mesh.material)) e.mesh.material.dispose(); fx.splice(i, 1); }
    }

    // camera director
    let want, look;
    if (time < flyUntil) {
      const a = 0.9 + (time - flyStart) * 0.42;
      want = tmp.set(55 + Math.cos(a) * 66, 32 - (time - flyStart) * 2.5, Math.sin(a) * 28);
      look = tmp2.set(L, 0, 0);
    } else if (plan && plan.cam) {
      const c = plan.cam(t);
      let target;
      if (c.target === "ball") target = new THREE.Vector3(ball.position.x, Math.min(ball.position.y, 6) * 0.5, ball.position.z);
      else { const r = players[c.target]; target = new THREE.Vector3(r.root.position.x, 0.8, r.root.position.z); }
      if (c.mode === "orbit") {
        const a = 0.9 + (t - c.t0) * 0.75;
        want = tmp.set(target.x - Math.cos(a) * c.r, c.h, target.z + Math.sin(a) * c.r);
        look = tmp2.copy(target).add(new THREE.Vector3(0, 0.6, 0));
      } else {
        const zoom = 0.85 + Math.min(0.6, Math.max(0, ball.position.y - 3) * 0.05);
        want = tmp.set(target.x + c.off[0] * zoom, c.off[1] * zoom, target.z * 0.6 + c.off[2] * zoom);
        const la = c.look || [4, 0, 0];
        look = tmp2.set(target.x + la[0] * Math.sign(c.off[0] < 0 ? 1 : -1), target.y + la[1], target.z * 0.8 + la[2]);
      }
      if (play.coach) {
        // coach cam ("all-22"): high behind the offense, so the read and the lanes are visible
        const fx = players[plan.focus] ? players[plan.focus].root.position.x : L;
        const cx = Math.max(L - 2, fx - 6);
        want.set(cx - 14, 19, 1.5); look.set(cx + 8, 0, 0);
      } else if (play.replay) { want.set(look.x + 2, 3.2, look.z + 13); }
    } else {
      // pre-snap: the classic elevated broadcast angle from behind the offense, drifting gently
      want = tmp.set(L - 13, 6.4, 3.2 + Math.sin(time * 0.22) * 1.6);
      look = tmp2.set(L + 6, 0.6, 0);
    }
    const k1 = 1 - Math.exp(-dt * (time < flyUntil ? 2.2 : 4.2));
    camPos.lerp(want, k1); camLook.lerp(look, 1 - Math.exp(-dt * 5));
    shake *= Math.exp(-dt * 5);
    camera.position.copy(camPos).add(new THREE.Vector3((Math.random() - 0.5) * shake, (Math.random() - 0.5) * shake, (Math.random() - 0.5) * shake));
    camera.lookAt(camLook);
    if (camOverride) { camera.position.set(...camOverride[0]); camera.lookAt(...camOverride[1]); }
  }

  raf = requestAnimationFrame(frame);

  return {
    setProps(p) { props = p; if (!rigKey) { const def = p.teams[0] === p.possession ? p.teams[1] : p.teams[0]; buildTeams(p.possession, def, p.teams[1]); } },
    startPlay,
    teleRoles() { return (play && play.tele) || []; },
    flyover(dur = 2.6) { flyStart = time; flyUntil = time + dur; },
    // test hook: advance the clock without the RAF loop
    advance(sec, stepDt = 1 / 30) { for (let s = 0; s < sec; s += stepDt) step(stepDt); composer.render(); },
    stop() { running = false; cancelAnimationFrame(raf); },
    force(m) { forcePose = m; },
    camAt(p, l) { camOverride = p ? [p, l] : null; },
    tpls() { return [femaleTpl, maleTpl, robotTpl].map((t) => t && { helm: t.userData.helm, chestZ: t.userData.chestZ }); },
    fem() { return Object.keys(players).filter((k) => players[k].fem); },
    posOf(k) { const r = players[k]; return r ? r.root.position.toArray() : null; },
    debug() { const bad = []; scene.traverse((o) => { if (!Number.isFinite(o.position.x + o.position.y + o.position.z + o.scale.x)) bad.push(o.type + ':' + (o.geometry && o.geometry.type)); }); return { cam: camera.position.toArray(), look: camLook.toArray(), bad: bad.slice(0, 10), nbad: bad.length, light: flashLight.intensity }; },
    dispose() {
      running = false; cancelAnimationFrame(raf); ro.disconnect(); io.disconnect();
      scene.traverse((o) => { if (o.geometry && !disposables.has(o.geometry)) o.geometry.dispose(); if (o.material) { const ms = Array.isArray(o.material) ? o.material : [o.material]; ms.forEach((m) => { if (m.map) m.map.dispose(); m.dispose(); }); } });
      disposables.forEach((d) => d.dispose && d.dispose());
      composer.dispose(); envTex.dispose(); pmrem.dispose();
      renderer.dispose();
      canvas.remove();
    },
  };
}

/* ============================================================
   React wrapper — drop-in for RetroField in Mayhem '97 3D.
   ============================================================ */
const CSS3D = `
.g3-wrap { position: relative; height: clamp(280px, 46vw, 540px); border-radius: 10px; border: 3px solid #1B1B1B; overflow: hidden; background: #0a1838; box-shadow: 0 0 0 1px #FF7A0044, 0 8px 30px #00000088; }
.g3-scan { position: absolute; inset: 0; pointer-events: none; background: repeating-linear-gradient(0deg, #00000022 0 1px, transparent 1px 3px); mix-blend-mode: multiply; z-index: 2; }
.g3-vig { position: absolute; inset: 0; pointer-events: none; box-shadow: inset 0 0 60px #000000aa; z-index: 2; }
.g3-star { position: absolute; z-index: 4; transform: translate(-50%, -100%); pointer-events: none; font-family: Impact, sans-serif; letter-spacing: 1px; font-size: 13px; color: #1A1000; background: linear-gradient(180deg,#FFF3B0,#FFD86B); border: 2px solid #7A4A00; padding: 1px 8px; border-radius: 3px; white-space: nowrap; box-shadow: 0 0 12px #FFD86B; }
.g3-star::after { content: ""; position: absolute; left: 50%; bottom: -8px; transform: translateX(-50%); border: 5px solid transparent; border-top-color: #7A4A00; }
.g3-replay { position: absolute; left: 10px; top: 8px; z-index: 5; font-family: 'Courier New', monospace; font-weight: bold; font-size: 12px; color: #fff; background: #B3202C; padding: 2px 8px; animation: cbBanner .6s steps(2) infinite; }
.g3-btn { font-family: Impact, sans-serif; letter-spacing: 1.5px; font-size: 12px; color: #FFE14A; background: #1A0E08; border: 2px solid #FF7A00; border-radius: 6px; padding: 3px 10px; cursor: pointer; }
.g3-btn:disabled { opacity: .4; cursor: default; }
.g3-bug { position: absolute; left: 0; right: 0; bottom: 0; z-index: 7; display: flex; align-items: stretch; height: 30px; font-family: 'Arial Narrow', 'Roboto Condensed', Arial, sans-serif; font-weight: bold; color: #fff; background: linear-gradient(180deg,#2B3442,#141A24); border-top: 2px solid #C8102E; box-shadow: 0 -2px 10px #0008; pointer-events: none; }
.g3-bug > div { display: flex; align-items: center; gap: 6px; padding: 0 10px; border-right: 1px solid #ffffff22; white-space: nowrap; }
.g3-bug img { width: 22px; height: 22px; border-radius: 50%; border: 1px solid #fff; object-fit: cover; }
.g3-bug .tm { font-size: 13px; letter-spacing: .5px; text-transform: uppercase; }
.g3-bug .sc { font-family: Impact, 'Arial Black', sans-serif; font-size: 19px; min-width: 22px; text-align: right; }
.g3-bug .pos { width: 7px; height: 7px; border-radius: 50%; background: #FFD21F; box-shadow: 0 0 6px #FFD21F; }
.g3-bug .q { background: #C8102E; font-size: 13px; }
.g3-bug .dd { font-size: 13px; color: #FFD21F; }
.g3-bug .bo { font-size: 12px; color: #C9D3E0; flex: 1; justify-content: flex-end; border-right: 0; }
.g3-card { position: absolute; left: 10px; bottom: 40px; z-index: 7; width: min(430px, calc(100% - 20px)); font-family: 'Arial Narrow', 'Roboto Condensed', Arial, sans-serif; font-weight: bold; color: #fff; pointer-events: none; animation: g3In .28s ease-out; }
@keyframes g3In { from { transform: translateX(-30px); opacity: 0; } to { transform: none; opacity: 1; } }
.g3-card .hd { display: flex; justify-content: space-between; align-items: center; gap: 8px; background: #C8102E; padding: 2px 10px; font-size: 12px; letter-spacing: 1.2px; text-transform: uppercase; white-space: nowrap; }
.g3-card .hd > span:first-child { overflow: hidden; text-overflow: ellipsis; }
.g3-card .row { display: flex; align-items: center; gap: 8px; background: linear-gradient(180deg,#232B38ee,#121821ee); padding: 5px 10px; border-bottom: 1px solid #ffffff18; animation: g3In .25s ease-out; }
.g3-card .lbl { font-size: 10px; color: #9FB0C6; letter-spacing: 1.2px; width: 52px; flex-shrink: 0; }
.g3-die { display: inline-flex; align-items: center; justify-content: center; min-width: 30px; height: 26px; padding: 0 4px; border-radius: 5px; font-family: Impact, 'Arial Black', sans-serif; font-size: 17px; box-shadow: inset 0 -3px 0 #0005, 0 1px 3px #000; }
.g3-die small { font-family: Arial, sans-serif; font-size: 8px; margin-right: 3px; opacity: .85; }
.g3-card .side { display: flex; align-items: center; gap: 5px; font-size: 13px; }
.g3-card .side img { width: 20px; height: 20px; border-radius: 50%; border: 1px solid #fff; object-fit: cover; }
.g3-card .tot { font-family: Impact, 'Arial Black', sans-serif; font-size: 20px; }
.g3-card .win { color: #4ADE80; } .g3-card .lose { color: #8A97A8; }
.g3-card .vd { margin-left: auto; font-size: 12px; padding: 2px 7px; border-radius: 3px; letter-spacing: .5px; }
.g3-card .mean { font-size: 13px; letter-spacing: .4px; }
.g3-card .res { display: flex; align-items: center; gap: 10px; padding: 6px 10px; background: linear-gradient(90deg,#FFD21F,#F2B705); color: #111; font-size: 15px; letter-spacing: .4px; text-transform: uppercase; animation: g3In .25s ease-out; }
.g3-card .res.bad { background: linear-gradient(90deg,#3A0D12,#7A1119); color: #fff; }
.g3-card .res .yd { font-family: Impact, 'Arial Black', sans-serif; font-size: 22px; margin-left: auto; white-space: nowrap; text-transform: none; }
.g3-tag { position: absolute; z-index: 6; transform: translate(-50%, -100%); pointer-events: none; font-family: 'Arial Narrow', Arial, sans-serif; font-weight: bold; font-size: 11px; color: #111; padding: 1px 6px; border-radius: 3px; white-space: nowrap; box-shadow: 0 1px 4px #000a; display: none; }
.g3-why { position: absolute; right: 10px; top: 10px; z-index: 7; width: min(380px, calc(100% - 20px)); font-family: 'Arial Narrow', 'Roboto Condensed', Arial, sans-serif; font-weight: bold; color: #fff; pointer-events: none; animation: g3In .3s ease-out; }
.g3-why .hd { background: #0E7490; padding: 3px 10px; font-size: 13px; letter-spacing: 2px; display: flex; justify-content: space-between; }
.g3-why .ln { background: linear-gradient(180deg,#1B2430f0,#0F151Df0); padding: 6px 10px; font-size: 13px; line-height: 1.3; border-bottom: 1px solid #ffffff14; }
.g3-why .ln b { color: #FFE14A; font-weight: bold; }
.g3-why .chips { display: flex; flex-wrap: wrap; gap: 4px; margin-top: 4px; }
.g3-why .chip { font-size: 11px; padding: 1px 6px; border-radius: 3px; background: #ffffff14; border-left: 3px solid #4ADE80; }
.g3-why .chip.d { border-left-color: #FF4A4A; }
.g3-why .tip { background: #FFE14A; color: #111; padding: 6px 10px; font-size: 13px; }
.g3-3d { font-size: 13px; color: #fff; background: #B3202C; border: 1px solid #FFE14A; padding: 0 6px; margin-left: 6px; font-style: normal; -webkit-text-stroke: 0; text-shadow: none; vertical-align: middle; }
`;

/* ---------- broadcast graphics: what the dice said ---------- */
const DIE_C = { OSD: ["#F2EFE2", "#1B2A1B"], DSD: ["#B3202C", "#FFFFFF"], POD: ["#1D4ED8", "#FFFFFF"], ROD: ["#EA580C", "#FFFFFF"], DOD: ["#7A1119", "#FFD86B"], CATCH: ["#15803D", "#FFFFFF"], PEN: ["#E6C229", "#3A2E03"], DUEL: ["#6D28D9", "#FFFFFF"], CHASE: ["#0E7490", "#FFFFFF"], TAKE: ["#111111", "#FFD86B"] };
const ORD = ["1ST", "2ND", "3RD", "4TH"];
const subNum = (sub) => { const m = String(sub || "").match(/-?\d+/); return m ? Number(m[0]) : null; };
function dieMeaning(d, sc) {
  const pass = sc.playType === "pass" || ["pass", "incomplete", "int", "sack"].includes(sc.type);
  const v = d.v;
  switch (d.k) {
    case "ROD": return sc.chase ? (v === 1 ? "DRAGGED DOWN" : "BREAKS FREE") : ["FUMBLE CHECK", "SHORT GAIN", "BROKEN TACKLE", "LONG GAIN", "STIFF-ARM", "SHORT GAIN", "LONG GAIN", "HURDLE"][v - 1];
    case "POD": return ["PICK CHANCE", "ON TARGET", "ON TARGET", "ON TARGET", "ON TARGET · STIFF-ARM", "CONTESTED BALL", "ON TARGET · SPECTACULAR", "ON TARGET · HURDLE"][v - 1];
    case "DOD": return [pass ? "SACK" : "TACKLE FOR LOSS", "STUFFED", "TAKEAWAY CHANCE", pass ? "STRIP SACK" : "STUFFED", "DRAGGED DOWN -3", "STUFFED"][v - 1];
    case "CATCH": { const n = subNum(d.sub); return n == null ? "" : v <= n ? `NEEDED ${n} OR LESS · CAUGHT` : `NEEDED ${n} OR LESS · INCOMPLETE`; }
    case "PEN": return "YELLOW d20 MATCHES A FLAG NUMBER";
    case "DUEL": { const n = subNum(d.sub); return n == null ? "CONTESTED" : v > n ? `RECEIVER ${v} vs ${n} · WINS IT` : `DEFENDER ${n} vs ${v} · WINS IT`; }
    case "CHASE": { const n = subNum(d.sub); return n == null ? "PURSUIT" : v > n ? `${v} vs ${n} · ESCAPES` : `${v} vs ${n} · CAUGHT`; }
    default: return "";
  }
}
const Die = ({ k, v, label }) => { const c = DIE_C[k] || ["#333", "#fff"]; return <span className="g3-die" style={{ background: c[0], color: c[1] }}><small>{label || k}</small>{v}</span>; };
const ballOn = (spot) => (spot === 55 ? "MIDFIELD" : spot < 55 ? `OWN ${spot}` : `OPP ${FIELD - spot}`);
function resultText(sc) {
  if (sc.td) return `TOUCHDOWN${sc.pts ? ` · +${sc.pts}` : ""}`;
  if (sc.label) return sc.endLabel ? `${sc.label} · ${sc.endLabel}` : sc.label;
  return { run: "RUN", pass: "COMPLETE", incomplete: "INCOMPLETE", int: "INTERCEPTED", sack: "SACK", fumble: "FUMBLE", kick: sc.good ? "IT'S GOOD" : "NO GOOD", td: "TOUCHDOWN" }[sc.type] || "";
}
function gainText(sc) {
  if (sc.res === "fg" || sc.type === "kick" || sc.res === "int" || sc.res === "fumble" || (sc.res === "stripsack" && sc.lost) || sc.chaseFumble || sc.fumble) return sc.td || sc.type === "kick" ? "" : "TURNOVER";
  if (sc.td) return "";
  const g = sc.gain;
  if (g == null) return "";
  if (g === 0) return "NO GAIN";
  return `${g > 0 ? "+" : ""}${g}m`;
}
const badRes = new Set(["inc", "skyinc", "droppedpick", "breakup", "int", "fumble", "sack", "stripsack", "scramble", "stuff", "tfl", "batted", "tackle"]);
function BroadcastCard({ sc, stage, teamInfo, logo }) {
  if (!sc) return null;
  const offT = teamInfo[sc._off || sc.off] || {};
  const offId = sc._off || sc.off, defId = sc._def || sc.def;
  const kick = sc.type === "kick";
  const head = sc.res === "flag" ? "PENALTY" : sc.chase ? (sc.res === "slide" ? "THE CHASE · YOUR CALL" : "THE CHASE · PURSUIT ROLL") : kick ? "FIELD GOAL TRY" : sc.playType === "run" ? "RUN PLAY" : sc.playType === "pass" ? `PASS PLAY · ${["10m", "20m", "20m+"][sc.depth ?? 0] || ""}` : "PLAY";
  const who = sc.starName ? sc.starName.toUpperCase() : "";
  const outcome = (sc.dice || []).filter((d) => d.k !== "OSD" && d.k !== "DSD");
  const sn = sc.snap;
  const bad = (sc.td ? false : badRes.has(sc.res) || sc.chaseFumble || sc.fumble || (sc.res === "fg" && !sc.good) || (sc.res === "flag" && sc.flagSide === "off"));
  const pending = sc.pending && !sc.td;
  return (
    <div className="g3-card" key={sc.id}>
      <div className="hd"><span>{head}{who ? <span style={{ opacity: 0.8, marginLeft: 8 }}>{who}</span> : null}</span>
        {stage >= 1 && sn && <span className="vd" style={{ background: sn.win ? "#15803D" : "#3A0D12", margin: 0, padding: "0 6px" }}>{sn.win ? `OFFENSE WINS SNAP +${sn.o - sn.d}` : `DEFENSE WINS SNAP +${sn.d - sn.o}`}</span>}</div>
      {stage >= 1 && sn && (
        <div className="row">
          <span className="lbl">SNAP<br />ROLL</span>
          <span className={`side ${sn.win ? "win" : "lose"}`}>
            <img src={logo(offId)} alt="" title={offT.city} /><span style={{ fontSize: 10 }}>OFF</span>
            <Die k="OSD" v={sn.o - sn.oB} /><span style={{ fontSize: 11 }}>+{sn.oB}</span><span className="tot">{sn.o}</span>
          </span>
          <span style={{ color: "#9FB0C6", fontSize: 11 }}>vs</span>
          <span className={`side ${!sn.win ? "win" : "lose"}`}>
            <span className="tot">{sn.d}</span><Die k="DSD" v={sn.d - sn.dB} /><span style={{ fontSize: 11 }}>+{sn.dB}</span>
            <span style={{ fontSize: 10 }}>DEF</span><img src={logo(defId)} alt="" />
          </span>
        </div>
      )}
      {stage >= 2 && outcome.filter((d) => !d.chase && d.k !== "CHASE").map((d, i) => (
        <div className="row" key={i}>
          <span className="lbl">{d.k === "PEN" ? "PENALTY" : d.k === "CHASE" ? "PURSUIT" : d.k === "DUEL" ? "JUMP BALL" : "OUTCOME"}<br />DIE</span>
          <Die k={d.k} v={d.v} label={d.k === "PEN" ? "d20" : d.k} />
          <span className="mean">{dieMeaning(d, sc)}</span>
        </div>
      ))}
      {stage >= 2 && outcome.some((d) => d.chase || d.k === "CHASE") && (
        <div className="row" style={{ flexWrap: "wrap" }}>
          <span className="lbl">CHASE<br />ROLLS</span>
          {outcome.filter((d) => d.chase || d.k === "CHASE").map((d, i) => (
            <span key={i} style={{ display: "inline-flex", alignItems: "center", gap: 3 }} title={dieMeaning({ ...d }, { ...sc, chase: true })}>
              <Die k={d.k} v={d.v} label={d.k === "CHASE" ? "RUN" : "ROD"} />
              <span style={{ fontSize: 10, color: d.k === "CHASE" ? (d.v > subNum(d.sub) ? "#4ADE80" : "#FF8A7A") : (d.v === 1 ? "#FF8A7A" : "#4ADE80") }}>{d.k === "CHASE" ? `vs ${subNum(d.sub)}` : d.v === 1 ? "DOWN" : "FREE"}</span>
            </span>
          ))}
        </div>
      )}
      {stage >= 2 && sc.tk && (
        <div className="row">
          <span className="lbl">TAKEAWAY<br />ROLL</span>
          <Die k="TAKE" v={sc.tk.dr} label="DEF" /><span style={{ fontSize: 11, color: "#9FB0C6" }}>vs</span><Die k="TAKE" v={sc.tk.or} label="OFF" />
          <span className="mean" style={{ color: sc.tk.taken ? "#FF8A7A" : "#4ADE80" }}>{sc.tk.taken ? "DEFENSE WINS BY 25+ · TURNOVER" : "NOT BY 25 · OFFENSE KEEPS IT"}</span>
        </div>
      )}
      {stage >= 2 && kick && sc.odds != null && (
        <div className="row"><span className="lbl">KICK</span><span className="mean">{sc.dist}m ATTEMPT · {sc.odds}% TO MAKE</span></div>
      )}
      {stage >= 3 && (
        <div className={`res ${bad ? "bad" : ""}`}>
          <span>{pending ? `${resultText(sc)} · STILL LOOSE!` : resultText(sc)}</span>
          <span className="yd">{gainText(sc)}</span>
        </div>
      )}
    </div>
  );
}

/* ---------- coach-cam replay: why the call won (the read, the cards, the die) ---------- */
const TELE_C = { off: "#FFE14A", def: "#FF6B6B", blk: "#4ADE80" };
function whyOf(sc, teamInfo) {
  const offT = teamInfo[sc._off || sc.off] || {}, defT = teamInfo[sc._def || sc.def] || {};
  const sn = sc.snap;
  const offWon = !!sc.td || (sn ? sn.win && !badRes.has(sc.res) : !badRes.has(sc.res));
  const call = sc.playType === "run" ? "RUN" : sc.playType === "pass" ? `PASS ${["10m", "20m", "20m+"][sc.depth ?? 0] || ""}`.trim() : null;
  const lines = [];
  if (sc.aiGuess && call) {
    const fooled = !call.startsWith(sc.aiGuess);
    lines.push(fooled
      ? <>The machine read <b>{sc.aiGuess}</b> and built its wall to stop it. You called <b>{call}</b>: its three cards were picked for the wrong play.</>
      : <>The machine read <b>{sc.aiGuess}</b> and you called <b>{call}</b>: its wall was built for exactly this.</>);
  } else if (call && sc.playerOff === false) {
    lines.push(<>{offT.city || "The offense"} called <b>{call}</b> against the wall you built.</>);
  }
  const cards = sc.cast || {};
  const offCards = [cards.blk, cards.qb, cards.sk].filter(Boolean), defCards = (cards.d || []).filter(Boolean);
  if (sn) {
    lines.push(<>
      Snap roll <b>{sn.o}–{sn.d}</b>: {offT.city} cards added <b>+{sn.oB}</b>, {defT.city} cards <b>+{sn.dB}</b>.
      <div className="chips">
        {offCards.map((c, i) => <span key={"o" + i} className="chip">{c.pos} {c.name}{c.diff != null ? ` +${c.diff}` : ""}</span>)}
        {defCards.map((c, i) => <span key={"d" + i} className="chip d">{c.pos} {c.name}{c.diff != null ? ` +${c.diff}` : ""}</span>)}
      </div>
    </>);
  }
  const main = (sc.dice || []).find((d) => ["ROD", "POD", "DOD", "CATCH", "PEN"].includes(d.k) && !d.chase);
  if (main) {
    const mean = dieMeaning(main, sc), res = resultText(sc), gn = gainText(sc);
    const extra = res && !res.startsWith(mean) && !mean.includes(res) ? res : "";
    lines.push(<>Then the <b>{main.k === "PEN" ? "yellow d20" : main.k} {main.v}</b> came up: {mean.toLowerCase()}{extra ? ` · ${extra.toLowerCase()}` : ""}{gn ? <> → <b>{gn}</b></> : null}.</>);
  }
  let tip;
  if (sc.res === "flag") tip = "Flags come from the yellow d20 matching a penalty number. No card can stop it.";
  else if (!sn) tip = sc.chase ? "Every step of the chase is a new roll, and pursuit gets tougher each time. Going down safe keeps the meters you have." : "The dice and the cards decided this one before anyone was hit.";
  else if (sn.win && sn.o - sn.d >= 25) tip = "A snap won by 25 or more breaks the play open: an automatic catch on passes, a pancake block on runs.";
  else if (sn.win) tip = "Winning the snap is what earned the outcome die. The cards did the work before anyone made contact.";
  else tip = `Lost the snap by ${sn.d - sn.o}, so the defense rolled its die. A bigger differential in your weakest slot closes that gap.`;
  return { title: offWon ? "WHY IT WORKED" : "HOW THE DEFENSE WON", lines, tip };
}

export default function Field3D({ spot, line, possession, teams, anim, mod = null, modKey = 0, onFire = false, teamInfo = {}, fallback = null, zany = true, score = null, qtr = 1, ot = false, down = 1, phase = "" }) {
  const hostRef = useRef(null);
  const wrapRef = useRef(null);
  const engineRef = useRef(null);
  const labelRef = useRef(null);
  const lastAnimRef = useRef(null);
  const timersRef = useRef([]);
  const [failed, setFailed] = useState(false);
  const [banner, setBanner] = useState(null);
  const [words, setWords] = useState([]);
  const [flashKey, setFlashKey] = useState(0);
  const [starName, setStarName] = useState(null);
  const [replaying, setReplaying] = useState(false);
  const [modBanner, setModBanner] = useState(null);
  const [lastPlay, setLastPlay] = useState(null);
  const [bc, setBc] = useState(null); // { sc, stage }
  const [coach, setCoach] = useState(null); // the play being explained in the coach-cam replay
  const tagRefs = useRef([]);
  const coachRef = useRef(null);
  const autoRef = useRef(null), runPlayRef = useRef(null);

  useEffect(() => {
    const s = document.createElement("style"); s.textContent = CSS3D; document.head.appendChild(s);
    return () => s.remove();
  }, []);

  // engine lifetime
  useEffect(() => {
    let eng;
    try {
      eng = buildEngine(hostRef.current, {
        onWord: (kind, big, x, y) => {
          const id = Math.random();
          setWords((w) => [...w, { id, kind, big, x, y }]);
          setTimeout(() => setWords((w) => w.filter((e) => e.id !== id)), 1000);
        },
        onFlash: () => setFlashKey((k) => k + 1),
        onLabel: (pos) => {
          const el = labelRef.current; if (!el) return;
          if (!pos) { el.style.display = "none"; return; }
          el.style.display = "block"; el.style.left = `${pos.x * 100}%`; el.style.top = `${pos.y * 100}%`;
        },
        onPlayEnd: () => {
          setReplaying(false); setStarName(null);
          const c = coachRef.current;
          if (c) { coachRef.current = null; timersRef.current.push(setTimeout(() => setCoach((cur) => (cur === c ? null : cur)), 2600)); }
          else if (autoRef.current) { const a = autoRef.current; autoRef.current = null; timersRef.current.push(setTimeout(() => runPlayRef.current && runPlayRef.current(a, "coach"), 900)); }
        },
        onTags: (tags) => {
          const els = tagRefs.current;
          for (let i = 0; i < 3; i++) {
            const el = els[i]; if (!el) continue;
            const tg = tags && tags[i];
            if (!tg) { el.style.display = "none"; continue; }
            el.style.display = "block"; el.style.left = `${tg.x * 100}%`; el.style.top = `${tg.y * 100}%`;
            el.style.background = TELE_C[tg.kind]; el.dataset.key = tg.key;
          }
        },
      });
    } catch (e) {
      console.warn("Mayhem '97 3D: WebGL unavailable, using the sprite field.", e);
      queueMicrotask(() => setFailed(true));
      return undefined;
    }
    engineRef.current = eng;
    window.__G3 = eng; // handy for testing in the console
    eng.flyover(3);
    return () => { eng.dispose(); engineRef.current = null; timersRef.current.forEach(clearTimeout); };
  }, []);

  useEffect(() => {
    if (engineRef.current) engineRef.current.setProps({ spot, line, possession, teams, mod, onFire, teamInfo, zany });
  });

  const runPlay = (a, replay) => {
    const eng = engineRef.current; if (!eng) return;
    timersRef.current.forEach(clearTimeout); timersRef.current = [];
    const sc = replay ? a : { ...a, _line: line };
    const plan = eng.startPlay(sc, replay);
    setReplaying(!!replay);
    setBanner(null);
    const isCoach = replay === "coach";
    coachRef.current = isCoach ? sc : null;
    setCoach(isCoach ? sc : null);
    if (isCoach) {
      // tag text: the card each circled player represents
      const cast = sc._cast || { o: {}, d: {} };
      (eng.teleRoles ? eng.teleRoles() : []).forEach((r, i) => { const el = tagRefs.current[i]; if (!el) return; const c = (r.kind === "def" ? cast.d : cast.o)[r.key]; el.textContent = c ? `${c.name}${c.diff != null ? `  +${c.diff}` : ""}` : r.key.toUpperCase(); });
      setBc(null);
    } else autoRef.current = null;
    // the big ones (scores, turnovers, sacks, breakaways) get the coach-cam replay automatically
    if (!replay) {
      const big = sc.td || ["int", "fumble", "stripsack", "sack"].includes(sc.res) || sc.chaseFumble || (sc.gain || 0) >= 15;
      autoRef.current = big && !plan.hold ? sc : null;
    }
    setStarName(plan.aura && !isCoach ? (a.starName || "SUPERSTAR") : null);
    if (!isCoach) plan.banners.forEach((b) => {
      timersRef.current.push(setTimeout(() => setBanner({ ...b, key: Math.random() }), b.t * 1000));
      timersRef.current.push(setTimeout(() => setBanner((cur) => (cur && cur.text === b.text ? null : cur)), (b.until ?? plan.end) * 1000));
    });
    if (!replay) setLastPlay(sc);
    runPlayRef.current = runPlay;
    // broadcast card: snap roll now, the outcome die a beat later, the result at the decisive moment
    if (!replay) {
      setBc({ sc, stage: 1 });
      const st = (n, ms) => timersRef.current.push(setTimeout(() => setBc((b) => (b && b.sc === sc ? { ...b, stage: Math.max(b.stage, n) } : b)), ms));
      const hasSnap = !!sc.snap;
      st(2, hasSnap ? 650 : 50);
      st(3, Math.max(hasSnap ? 1300 : 600, ((plan.keyT ?? 0.6) + 0.15) * 1000));
      if (!plan.hold) timersRef.current.push(setTimeout(() => setBc((b) => (b && b.sc === sc ? null : b)), (plan.end + 3.2) * 1000));
    }
  };

  // a new play from the game engine
  useEffect(() => {
    if (!anim || anim.id === lastAnimRef.current) return;
    const fresh = !lastAnimRef.current ? Date.now() - anim.id < 4000 : true;
    lastAnimRef.current = anim.id;
    if (fresh && engineRef.current) runPlay(anim, false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [anim]);

  // a new drive modifier: stadium flyover + banner
  useEffect(() => {
    if (!modKey || !mod) return;
    if (engineRef.current) engineRef.current.flyover(2.6);
    const m = { ...mod, key: modKey };
    const t0 = setTimeout(() => setModBanner(m), 0);
    const t = setTimeout(() => setModBanner(null), 2600);
    return () => { clearTimeout(t0); clearTimeout(t); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [modKey]);

  const logoSrc = (id) => LOGO_URL(id);
  if (failed) return fallback;
  const offT = teamInfo[possession] || {};

  return (
    <div style={{ margin: "8px 0 12px" }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8, flexWrap: "wrap", marginBottom: 6, fontFamily: "Impact, sans-serif", letterSpacing: 2 }}>
        <span className="gd-logo">MAYHEM '97</span>
        {mod && <span className="gd-modpill" title={mod.desc}>{mod.icon} {mod.name}<span style={{ fontFamily: "Courier New, monospace", fontSize: 10, letterSpacing: 0, color: "#FFE9B0", marginLeft: 8 }}>{mod.desc}</span></span>}
        {onFire && <span className="gd-onfire">🔥 ON FIRE</span>}
        <span style={{ display: "flex", gap: 6 }}>
          <button className="g3-btn" disabled={!lastPlay || replaying} onClick={() => lastPlay && runPlay(lastPlay, "coach")} title="Coach-cam replay: the read, the cards and the die that decided the last play">🎓 WHY IT WORKED</button>
          <button className="g3-btn" disabled={!lastPlay || replaying} onClick={() => lastPlay && runPlay(lastPlay, true)} title="Watch the last play again from the sideline">↺ REPLAY</button>
        </span>
      </div>
      <div ref={wrapRef} className="g3-wrap">
        <div ref={hostRef} style={{ position: "absolute", inset: 0 }} />
        {replaying && <div className="g3-replay">{coach ? "● COACH CAM" : "● REPLAY"}</div>}
        {[0, 1, 2].map((i) => <div key={i} ref={(el) => { tagRefs.current[i] = el; }} className="g3-tag" />)}
        {coach && (() => { const w = whyOf(coach, teamInfo); return (
          <div className="g3-why" key={coach.id}>
            <div className="hd"><span>🎓 {w.title}</span><span style={{ fontSize: 10, opacity: 0.8 }}>COACH CAM</span></div>
            {w.lines.map((l, i) => <div key={i} className="ln">{l}</div>)}
            <div className="tip">{w.tip}</div>
          </div>
        ); })()}
        <div ref={labelRef} className="g3-star" style={{ display: "none" }}>★ {starName || "SUPERSTAR"}</div>
        {words.map((w) => (
          <div key={w.id} style={{ position: "absolute", left: `${Math.max(12, Math.min(88, w.x * 100))}%`, top: `${Math.max(22, Math.min(85, w.y * 100))}%`, width: 0, height: 0, zIndex: 6, pointerEvents: "none" }}>
            <div className="gd-word" style={{ fontSize: w.big ? 34 : 24 }}>{BOOM_WORDS[w.kind] || "BOOM!"}</div>
          </div>
        ))}
        {flashKey > 0 && <div key={`fl-${flashKey}`} className="gd-screenflash" />}
        {modBanner && (
          <div key={modBanner.key} className="gd-modbanner">
            <div style={{ fontSize: 12, letterSpacing: 6, color: "#FFE9B0" }}>🎰 MAYHEM MODIFIER</div>
            <div style={{ fontSize: 34, letterSpacing: 3 }}>{modBanner.icon} {modBanner.name}</div>
            <div style={{ fontFamily: "Courier New, monospace", fontSize: 12, color: "#FFF", letterSpacing: 0 }}>{modBanner.desc}</div>
          </div>
        )}
        <BroadcastCard sc={bc && bc.sc} stage={bc ? bc.stage : 0} teamInfo={teamInfo} logo={logoSrc} />
        {(() => {
          const [h, a] = teams || [];
          const hT = teamInfo[h] || {}, aT = teamInfo[a] || {};
          const toGo = Math.max(0, TO_GAIN - (spot - line));
          const goal = spot + toGo >= FIELD;
          return (
            <div className="g3-bug">
              {[[h, hT], [a, aT]].map(([id, t]) => (
                <div key={id} style={{ background: `linear-gradient(180deg, ${t.color || "#333"}cc, ${t.dark || "#111"}ee)` }}>
                  <img src={logoSrc(id)} alt="" />
                  <span className="tm">{(t.city || id || "").slice(0, 13)}</span>
                  <span className="sc">{score ? score[id] ?? 0 : 0}</span>
                  <span className="pos" style={{ visibility: possession === id ? "visible" : "hidden" }} />
                </div>
              ))}
              <div className="q">{ot ? "OT" : `Q${Math.min(4, qtr)}`}</div>
              <div className="dd">{phase === "driveOver" ? "DRIVE OVER" : phase === "pat" ? "EXTRA POINT" : `${ORD[Math.min(4, down) - 1] || "1ST"} & ${goal ? "GOAL" : toGo}`}</div>
              {onFire && <div style={{ color: "#FF7A00" }}>🔥 ON FIRE</div>}
              <div className="bo">BALL ON {ballOn(spot)}</div>
            </div>
          );
        })()}
        {banner && (
          <div key={banner.key} className="cb-banner" style={{ position: "absolute", left: 0, right: 0, top: "30%", textAlign: "center", zIndex: 5,
            fontFamily: "Impact, sans-serif", fontStyle: "italic", fontSize: "clamp(26px, 5vw, 44px)", letterSpacing: 3,
            color: banner.bad ? "#FF6B4A" : "#FFE28A", WebkitTextStroke: "1px #000",
            textShadow: "3px 3px 0 #000, -2px -2px 0 #000, 2px -2px 0 #000, -2px 2px 0 #000, 0 0 18px #000", pointerEvents: "none" }}>
            {banner.text}
          </div>
        )}
      </div>
      <div style={{ display: "flex", justifyContent: "space-between", fontSize: 9, color: "#8FA08F", marginTop: 2, fontFamily: "Courier New, monospace" }}>
        <span>◄ OWN GOAL</span><span>{offT.glyph} BALL AT {spot}m · {FIELD - spot} TO PAY DIRT ⟶</span><span>END ZONE ►</span>
      </div>
    </div>
  );
}
