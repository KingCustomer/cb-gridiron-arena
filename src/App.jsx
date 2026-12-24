import React, { useState, useRef, useEffect, lazy, Suspense } from "react";
// Mayhem '97 3D: low-poly PS1-style field, loaded only when that mode is played
const Field3D = lazy(() => import("./Field3D.jsx"));

/* ============================================================
   INFINITE GRIDIRON: THE ARENA (formerly CB Gridiron Arena) — v4.1
   Lives at /arena/; the Infinite Gridiron homepage is the site root.
   Rebrand: Infinite Gridiron name, crowned-infinity art, gold/emerald palette.
   Gameplay, rosters and engine untouched from v3.
   Authored fresh in-session. Full Players-sheet rosters for the
   4 playable teams; green-highlighted players = SUPERSTARS.
   3-card commit & reveal · dice tray · Help menu · Coming Soon.
   Rules: Rookie Edition reconciled · V6 engine constants.
   ============================================================ */

const d = (n) => 1 + Math.floor(Math.random() * n);
const d100 = () => d(100);
const OFF_EDGE = 10, TAKEAWAY_MARGIN = 25, PURSUIT = 6, FIELD = 110, TO_GAIN = 10, STACK_CAP = 60; // v3.1: cap raised 40->60 (6,000-game sim: lets superstar differentials breathe; Haves now favored 55-75%, all matchups upsettable)
/* ---------- MAYHEM '97 (explosions + weird modifiers) ----------
   Only active on the /gameday/ page (App variant="mayhem"). In the classic
   Arena GD stays null and none of these hooks change anything. */
let GD = null; // the active drive modifier
const gdGain = (x) => (GD && GD.gainMul ? Math.max(1, Math.round(x * GD.gainMul)) : x);
const MAYHEM_MODS = [
  { id: "turbo", icon: "👟", name: "TURBO CLEATS", desc: "Every gain is multiplied by 1.5.", gainMul: 1.5 },
  { id: "mud", icon: "🌧️", name: "MUD BOWL", desc: "Gains shrink 40%, but tacklers slip too (pursuit -3).", gainMul: 0.6, pursuit: -3, turf: "mud" },
  { id: "nitro", icon: "🧨", name: "NITRO BLITZ", desc: "Defense +15 at the snap. Sacks detonate.", dB: 15 },
  { id: "fireball", icon: "🔥", name: "FIREBALL", desc: "Offense +10 at the snap. The ball is on fire. Literally.", oB: 10, fireBall: true },
  { id: "moon", icon: "🌙", name: "LOW GRAVITY", desc: "Passes are 15% easier to catch. Everybody floats.", compl: 15, float: true },
  { id: "giant", icon: "🗿", name: "GIANT MODE", desc: "Huge players. Offense +5, but pursuit +3.", oB: 5, pursuit: 3, scale: 1.35 },
  { id: "shrink", icon: "🔬", name: "SHRINK RAY", desc: "Tiny players. Pursuit can't lay a finger on them.", pursuit: -99, scale: 0.68 },
  { id: "potato", icon: "🥔", name: "HOT POTATO", desc: "Turnovers need only a 12-point edge (normally 25).", takeaway: -13 },
  { id: "mines", icon: "💣", name: "LANDMINE TURF", desc: "Any gain can hit a mine and launch the carrier +10m.", landmine: true },
];
const OPEN_RECEIVER = 5, BURN_MARGIN = 25; // v3.1 sim tuning: +5 to completions; snap won by 25+ = coverage BURNED, auto-catch

/* ---------- portraits & flavor ---------- */
const POS_EMOJI = { QB1: "🎯", QB2: "🧠", RB1: "🏃", RB2: "🏃", WR1: "🙌", WR2: "👐", WR3: "👐", WR4: "👐", TE1: "🪝", TE2: "🪝", FB1: "🐗", FB2: "🐗", LT: "🧱", LG: "🧱", C: "🧱", RG: "🧱", RT: "🧱", DE: "🦈", NT: "🗿", ILB: "🐺", OLB: "⚡", CB1: "🦊", CB2: "🦊", CB3: "🦊", CB4: "🦊", SS: "🔨", FS: "🦅" };
const portrait = (card, teamId) => {
  if (/^S[. ]/.test(card.name)) return "🤖";
  if (card.name.includes("Jemineye")) return "👯‍♀️";
  if (/^R\./.test(card.name) || /^(WR|TE|LB|Back|Safety|Guard|Tackle|Center|Nose Tackle|End) \d+/.test(card.name)) return "⚒️";
  if (teamId === "assam" && card.pos === "RB1") return "🐍";
  return POS_EMOJI[card.pos] || "🏈";
};
const FLAVOR = {
  "Bud Grimsby": "Has never heard of the sideline. Refuses to learn.",
  "Cassandra Jemineye": "Sees the whole field. Also sees your browser history.",
  "Helga Jemineye": "The other twin. Somehow ALSO the better one.",
  "Saxby Lawless": "One more ring. Then he'll stop. He will not stop.",
  "Sample Wong": "Employee #00001. The Lake calls it; the sky delivers it. (Project Wiselake sends its regards.)",
  "R.Lenin IV": "Redistributes the ball. Occasionally to the other team.",
  "Hardeep Tanaka": "Refused the field goal. Became a hymn.",
  "WR 919": "His name is a number. His routes are poetry.",
  "WR 884": "Not to be confused with WR 883. HE knows what he did.",
  "Lawrence Awl": "The Simulacra's invoice for touching their quarterback.",
  "Deacon Patel": "The Creeping Death's collections department.",
  "Tremendous Ben": "The name is a legal ruling. The nose tackle is a fact.",
  "Hercule Breadsalt": "Solves exactly one mystery: where the QB went.",
  "Leopold Haystacks": "Needles fear him.",
  "Tackle 909": "Union-certified pancake artist.",
  "Center 434": "Snaps the ball. Snaps expectations.",
  "Sreedevi Ganga": "The river takes what the river wants.",
  "Timothy Bentley": "Reads quarterbacks like overdue library books.",
  "Elliot Eagan": "Makes the catch, then audits the coverage.",
  "Limsong": "Sings cadence. Opponents wish he'd lip-sync.",
  "Pu Hoontrakul": "A pass rush with vowels and consequences.",
  "Sumatra Lamsam": "DE2 only because bureaucracy fears poetry.",
  "Anubis Re": "Judges your soul, then lowers his shoulder.",
  "Hannibal Babafemi": "Crossed the line, then moved it backward.",
  "Ibrahim Imhotep": "Ancient architecture, modern pocket collapse.",
  "Emerson Tynes": "Occupies two gaps and one philosophical crisis.",
  "Everett Gold": "Has a motor, a mortgage, and no chill.",
  "Keith Stump": "Short range, long memory.",
  "Rodney Page": "Turns the corner like he wrote it.",
  "Rory Orr": "Pass rush by name, recurring symptom by nature.",
  "Ingmar Stork": "Delivers bad news in the secondary.",
  "S.Freddy Frawley": "Pulls so fast the defense files a missing-person report.",
  "S.Jarold Klim": "Finds the ball with the weary certainty of a landlord.",
  "S.Solomon Moss": "Makes catches that feel legally inadmissible.",
  "S.Vladimir Markov": "When he pass-blocks, time becomes a managed service.",
  "DeAngelo Bell": "Arrives before the pass. Raises rent when he gets there.",
  "Maria Dos Santos": "Covers receivers so closely they start sharing memories.",
  "Ozcoc Tupac": "Plays linebacker like the empire still has receipts.",
  "Smoke Monkey": "You saw him? That was his decoy.",
  "Ralph Poole": "Left tackle. Right answer.",
  "Robert T. Bruce": "Snaps with honor. Blocks with historical resentment.",
  "S.Gerson Rice": "Every route has footnotes. All of them say 'open.'",
  "Stanley Quim": "A guard in the classical sense: immovable, irritated, underpaid.",
  "Sunil Lazenby": "Blocks like a gentleman. Hits like the apology got lost.",
  "Blackburn Fitzpatrick": "Throws lasers, apologizes to none of the furniture.",
  "E.G. Shapiro": "QB2 on paper. Plaintiff in every comeback.",
  "Julek Wroclaw": "A nose tackle with pierogi gravity.",
  "Keyshawn Mingo": "Always open, especially when covered.",
  "Mukesh Singh": "Reads the run, the pass, and your weak excuses.",
  "El Oso": "Spanish for bear. Football for problem.",
  "Hidalgo Villa": "QB2, revolution pending.",
  "Luz Fuentes": "Sees the ball first. Lets the receiver know eventually.",
  "Pancho Sepulveda": "Runs like someone stole his cape.",
  "Quinterrius Durie": "Protects the blind side and several family secrets.",
  "Guard 756": "Not a name. More of a warning label.",
  "R.Raul Martinez- Wang": "Hyphenated name. Unhyphenated violence.",
  "Ekaterina Romanov": "Threads needles like the monarchy depends on it.",
  "Lev Ivanov": "Blocks, releases, and makes linebackers reconsider night school.",
  "Semyon Prostakov": "Never blitzes. Still appears in your backfield.",
  "Vadim Nikolaev": "Blocks like winter has a deadline.",
  "Vasily Molotov": "Coverage so sticky it comes with a warning label.",
  "Ashok Ghandi": "Runs through contact, peacefully in theory.",
  "Babu Kohli": "CB2 with CB1 self-esteem.",
  "Srinivasa Bose": "Does the math mid-play. Still rounds up to touchdown.",
  "Gustav Schmitz": "Right guard. Wrong person to annoy.",
  "Isaac Shurmur": "Snaps quietly, ruins loudly.",
  "Jörn Fuchs": "The umlaut does half the blocking.",
  "Peters Huber": "Island corner. No ferry service.",
  "Shuji Kimura": "Runs through creases accountants would miss.",
  "Cerberus": "Three heads. One blocking assignment. Somehow a committee.",
  "Mr. Rose": "Smells sweet until the safety wakes up sideways.",
  "Mr. Zeus": "Brings thunder, lightning, and a very specific HR complaint.",
  "Tall Fellow": "Scouting report: tall. Counterpoint: extremely tall.",
  "The Larch": "A tree with a depth chart.",
  "Eleanor Motch": "Protects the edge and several nearby neighborhoods.",
  "Lucien LaFlamme": "Burns routes down so receivers can start over.",
  "Omar Mung": "Fullback body. Running back feet. Insurance adjuster smile.",
  "Remy LeFleur": "Pancakes politely. Canada notices.",
  "Charlemagne Arceneaux-Wang": "Conquered twelve meters and one human resources department.",
  "Napolean Bonaparte": "Short king. Long drives. Bad history with winter games.",
  "Yves Dauphin": "Royal nose tackle. Peasant work ethic.",
  "Carlo Bianco": "Blitzes with the elegance of a thrown piano.",
  "Lawson Taylorous": "Runs the defense like it owes him rent.",
  "Maximiliano Sforza": "A Renaissance man, assuming the Renaissance had roughing calls.",
  "Ottavio Izzo": "The second linebacker, because apparently one problem wasn't enough.",
  "Primo Ventura": "Centers the ball and, briefly, society.",
  "Dang-Quang Phan": "A tight end with airport-security hands.",
  "Jimmy Lo": "Keeps it low. Except the interception totals, sadly.",
  "Van-Lang Vo": "Nose tackle. Cultural landmark. Very poor detour.",
  "Conrad Atwater": "Safety by position. Public hazard by practice.",
  "Mick Christmas": "Comes once a year. The sack count says otherwise.",
  "Rocky Cosby": "The offense is calm because he has made panic illegal.",
  "Ronin Nixon": "A tight end wandering alone through your zone coverage.",
  "S.Randy Rice": "The S stands for 'somehow,' as in somehow open again.",
  "Early Boolgoo": "Arrives early, leaves cleat marks.",
  "Hieronymous Baldwin": "WR3, patron saint of busted coverage.",
  "Jack-Jack Jadira": "Double the name. Half the quarterback.",
  "Neville Namatjira": "Backup quarterback, starting-level optimism.",
  "Otis McMath": "Calculates pursuit angles with his forehead.",
  "Bostwick Bykov": "Runs downhill like gravity signed a sponsorship deal.",
  "Gorky Gusev": "Centers the line and lowers the room temperature.",
  "Ibroxhim Csonka": "Fullback: the last honest job in a dishonest sport.",
  "Mansur Morris": "Designed to scramble. Emotionally, also yes.",
  "Sultan Orozov": "Rules the deep middle by decree and mild contempt.",
  "Daisuke Koizumi": "Open by profession. Dramatic by hobby.",
  "Hanzo Takahashi": "The pass rush appears, bows, and ruins dinner.",
  "Kenji Raiden": "Thunder in the middle. Weather delay optional.",
  "Masafumi Hana": "Blooms late. Lands early.",
  "Ryuzo Nishioka": "Tackles with the warm bedside manner of a tax audit.",
  "Bola Nkemediche": "Keeps the pocket clean by making everyone else leave.",
  "Fausto Amaral": "Catches everything except accountability.",
  "Medard Meir": "Sets the edge, then questions why there was ever an edge.",
  "Tommy Nakamura": "TE2, which in this league means 'surprise felony receiver.'",
  "Wing-Fu Chin": "A tight end with soft hands and litigation energy.",
  "Bill Taft": "A presidential body type with cabinet-level disruption.",
  "Chuck Maplethorpe": "The center of gravity and several bad conversations.",
  "Geronimo Goyathlay": "Comes downhill like history has unfinished business.",
  "Teddy Roosevelt": "Speaks softly. Carries twelve audibles and a grudge.",
};
const FLAVOR_POOL = {
  QB: ["Throws darts. Occasionally at teammates.", "Reads defenses like a menu.", "Audibles in cursive.", "The pocket is a state of mind. He is the landlord."],
  RB: ["Legs powered by pure spite.", "Contact is a suggestion.", "Runs angry. Files the paperwork later.", "The stiff-arm has its own agent."],
  WR: ["One foot down is ALL feet down.", "Catches things. Feelings, mostly.", "Separation is a lifestyle.", "Drops? Never been introduced."],
  TE: ["A wall that runs routes.", "Blocks, catches, apologizes for neither.", "Half tackle, half poem.", "Seam routes and steamrolls, in that order."],
  FB: ["The tip of the spear. Also the spear.", "His hobbies include: forward.", "Job description: doorway remover.", "Leads the way. The way apologizes."],
  OL: ["The pancake breakfast is self-serve.", "Paid by the bruise.", "Holding is such a strong word.", "Moves people for a living. No boxes required."],
  D: ["Files tackles under 'correspondence.'", "The end zone is a members-only club. He checks IDs.", "Runs a toll booth at the line of scrimmage.", "Interceptions are just aggressive borrowing.", "Tackling is a love language.", "Personal space enforcement, meters 0 through 110."],
};
const famOf = (pos) => pos.startsWith("QB") ? "QB" : pos.startsWith("RB") ? "RB" : pos.startsWith("WR") ? "WR" : pos.startsWith("TE") ? "TE" : pos.startsWith("FB") ? "FB" : ["LT", "LG", "C", "RG", "RT"].includes(pos) ? "OL" : "D";
const flavorOf = (c) => FLAVOR[c.name] || FLAVOR_POOL[famOf(c.pos)][c.name.length % FLAVOR_POOL[famOf(c.pos)].length];
const rarity = (c) => c.elite
  ? { label: "⭐ SUPERSTAR", frame: "linear-gradient(135deg,#3DDC84,#0E8A4A,#B7F5D0,#FFD86B)", glow: "#3DDC84" }
  : c.diff >= 25 ? { label: "LEGENDARY", frame: "linear-gradient(135deg,#FFB347,#FF6B1A,#FFD700)", glow: "#FF9C33" }
  : c.diff >= 15 ? { label: "RARE", frame: "linear-gradient(135deg,#F5D06A,#B8860B,#F5E5A0)", glow: "#E3B23C" }
  : c.diff >= 10 ? { label: "UNCOMMON", frame: "linear-gradient(135deg,#C0C8D0,#7E8B99,#DDE4EA)", glow: "#9FB2C4" }
  : { label: "COMMON", frame: "linear-gradient(135deg,#8A7B63,#5E523F,#A79878)", glow: "#8A7B63" };

/* ---------------- TEAM DATA (full Players-sheet rosters; elite = green) ---------------- */
const TEAMS = {
  estes: {
    id: "estes", city: "Estes Park", name: "Simulacra", conf: "THE HAVES · Prime",
    color: "#30D12B", color2: "#8E7CC3", dark: "#0F2A0D", glyph: "◈", logo: "/logos/ESTES.jpg", logoImg: false,
    ovr: 92, identity: "Clone-perfect precision. Elite twins at QB.",
    tendency: { run: 0.45, deep: 0.4 },
    offense: [
      { pos: "QB1", slot: "QB", name: "Cassandra Jemineye", kind: "F", diff: 30, pct: [91, 72, 60], ab: { deadEye: 10 }, elite: true },
      { pos: "QB2", slot: "QB", name: "Helga Jemineye", kind: "F", diff: 27, pct: [88, 70, 58], ab: { osrRun: 8 }, elite: true },
      { pos: "RB1", slot: "SKL", name: "S.Finley Allen", kind: "SIM", diff: 15, pct: [48, 40, 18], ab: {  } },
      { pos: "WR1", slot: "SKL", name: "S.Solomon Moss", kind: "SIM", diff: 20, pct: [88, 77, 66], ab: { osrPass: 9 }, elite: true },
      { pos: "WR2", slot: "SKL", name: "Xi Zhou Liu", kind: "M", diff: 9, pct: [76, 80, 74], ab: { dsrPen: 6 } },
      { pos: "WR3", slot: "SKL", name: "Grisham Locke", kind: "M", diff: 11, pct: [83, 74, 53], ab: {  } },
      { pos: "WR4", slot: "SKL", name: "S.Avery Broom", kind: "SIM", diff: 14, pct: [85, 62, 60], ab: {  } },
      { pos: "TE1", slot: "SKL", name: "S.Ingmar Shockey", kind: "SIM", diff: 18, pct: [63, 70, 80], ab: { dsrPen: 4 } },
      { pos: "TE2", slot: "SKL", name: "Cenk Suleiman", kind: "M", diff: 18, pct: [67, 72, 75], ab: { dsrPen: 3 } },
      { pos: "FB1", slot: "BLK", name: "Green Grange", kind: "M", diff: 8, pct: [22, 18, 15], ab: { osrRun: 3 } },
      { pos: "LT", slot: "BLK", name: "S.Vladimir Markov", kind: "SIM", diff: 24, pct: null, ab: { osrPass: 10 }, elite: true },
      { pos: "LG", slot: "BLK", name: "S.Freddy Frawley", kind: "SIM", diff: 22, pct: null, ab: { osrRun: 8 }, elite: true },
      { pos: "C", slot: "BLK", name: "S.Roy Canasta", kind: "SIM", diff: 17, pct: null, ab: {  } },
      { pos: "RG", slot: "BLK", name: "Jimmy Stanback", kind: "M", diff: 8, pct: null, ab: { osrPass: 6 } },
      { pos: "RT", slot: "BLK", name: "S.Ronald Crump", kind: "SIM", diff: 18, pct: null, ab: { osrPass: 6 } },
    ],
    defense: [
      { pos: "DE1", slot: "LINE", name: "Lawrence Awl", kind: "M", diff: 27, ab: { sackB: 8 }, elite: true },
      { pos: "DE2", slot: "LINE", name: "Björn Mikkelson", kind: "M", diff: 8, ab: { sackB: 4 } },
      { pos: "NT1", slot: "LINE", name: "S.Albin Nowak", kind: "SIM", diff: 8, ab: { dsrRun: 4 } },
      { pos: "NT2", slot: "LINE", name: "Clennell Washington", kind: "M", diff: 12, ab: {  } },
      { pos: "ILB1", slot: "LB", name: "Terrence Fillian", kind: "M", diff: 16, ab: { dsrRun: 3 } },
      { pos: "ILB2", slot: "LB", name: "S.Jarold Klim", kind: "SIM", diff: 22, ab: { dsrRun: 6 }, elite: true },
      { pos: "OLB1", slot: "LB", name: "S.Mitchell Towers", kind: "SIM", diff: 17, ab: { sackB: 4 } },
      { pos: "OLB2", slot: "LB", name: "S.Wendell Knort", kind: "SIM", diff: 15, ab: {  } },
      { pos: "CB1", slot: "DB", name: "S.Wes Allen", kind: "SIM", diff: 15, ab: { dsrPass: 3 } },
      { pos: "CB2", slot: "DB", name: "S. Eric Hopkins", kind: "SIM", diff: 16, ab: {  } },
      { pos: "CB3", slot: "DB", name: "S.Nolan Boykin", kind: "SIM", diff: 13, ab: { osrPass: 6 } },
      { pos: "CB4", slot: "DB", name: "S.Jaylen Maragos", kind: "SIM", diff: 11, ab: {  } },
      { pos: "SS1", slot: "DB", name: "Ingmar Stork", kind: "M", diff: 24, ab: { intB: 6 }, elite: true },
      { pos: "SS2", slot: "DB", name: "S.Vaughn Wyatt", kind: "SIM", diff: 9, ab: { dsrRun: 3 } },
      { pos: "FS1", slot: "DB", name: "S.Merton Reedis", kind: "SIM", diff: 6, ab: { dsrPass: 3 } },
    ],
  },
  london: {
    id: "london", city: "London", name: "Amplified Gentry", conf: "THE HAVES · Nova",
    color: "#1F3A93", color2: "#E3B23C", dark: "#0E1B3A", glyph: "🎩", logo: "/logos/LONDON.jpg", logoImg: false,
    ovr: 87, identity: "Old money, new arms. Saxby hunts one last title.",
    tendency: { run: 0.5, deep: 0.5 },
    offense: [
      { pos: "QB1", slot: "QB", name: "Saxby Lawless", kind: "M", diff: 26, pct: [84, 80, 73], ab: { osrPass: 4 }, elite: true },
      { pos: "QB2", slot: "QB", name: "Orkis Fung-Yick", kind: "M", diff: 20, pct: [92, 34, 15], ab: { osrRun: 10 } },
      { pos: "RB1", slot: "SKL", name: "Boris Talc", kind: "M", diff: 10, pct: [30, 60, 73], ab: { osr11: 6 } },
      { pos: "WR1", slot: "SKL", name: "S.Gerson Rice", kind: "SIM", diff: 22, pct: [90, 80, 76], ab: { osrPass: 9 }, elite: true },
      { pos: "WR2", slot: "SKL", name: "Gwendolin Jones", kind: "F", diff: 11, pct: [40, 62, 75], ab: { osr11: 6 } },
      { pos: "TE1", slot: "SKL", name: "Sunil Lazenby", kind: "M", diff: 24, pct: [50, 69, 83], ab: { dsrPen: 4 }, elite: true },
      { pos: "TE2", slot: "SKL", name: "S.Ditka Winslow", kind: "SIM", diff: 8, pct: [60, 68, 77], ab: {  } },
      { pos: "FB1", slot: "BLK", name: "George Causeway", kind: "M", diff: 10, pct: [25, 14, 11], ab: { osrRun: 3 } },
      { pos: "LT", slot: "BLK", name: "Ralph Poole", kind: "M", diff: 22, pct: null, ab: { osrPass: 10 }, elite: true },
      { pos: "LG", slot: "BLK", name: "Stanley Quim", kind: "M", diff: 22, pct: null, ab: { osrRun: 6 }, elite: true },
      { pos: "C", slot: "BLK", name: "Robert T. Bruce", kind: "M", diff: 23, pct: null, ab: { osrRun: 8 }, elite: true },
      { pos: "RG", slot: "BLK", name: "Duke York", kind: "M", diff: 10, pct: null, ab: { osrPass: 6 } },
      { pos: "RT", slot: "BLK", name: "Earl Hastings", kind: "M", diff: 15, pct: null, ab: { osrPass: 6 } },
    ],
    defense: [
      { pos: "DE1", slot: "LINE", name: "Hercule Breadsalt", kind: "M", diff: 25, ab: { sackB: 8 }, elite: true },
      { pos: "DE2", slot: "LINE", name: "Leopold Haystacks", kind: "M", diff: 23, ab: { sackB: 6 }, elite: true },
      { pos: "NT1", slot: "LINE", name: "Tremendous Ben", kind: "M", diff: 24, ab: { dsrRun: 8 }, elite: true },
      { pos: "NT2", slot: "LINE", name: "Arjun Srinigar", kind: "M", diff: 15, ab: { dsrRun: 4 } },
      { pos: "ILB1", slot: "LB", name: "Nigel Pickwick", kind: "M", diff: 13, ab: {  } },
      { pos: "ILB2", slot: "LB", name: "Chester Fields", kind: "M", diff: 17, ab: {  } },
      { pos: "OLB1", slot: "LB", name: "Bill Burns", kind: "M", diff: 17, ab: { sackB: 4 } },
      { pos: "OLB2", slot: "LB", name: "Ernest Mobley", kind: "M", diff: 9, ab: {  } },
      { pos: "CB1", slot: "DB", name: "Lorenzo Talib", kind: "M", diff: 8, ab: { osrPass: 6 } },
      { pos: "CB2", slot: "DB", name: "Chris Roby", kind: "M", diff: 9, ab: { osrPass: 6 } },
      { pos: "CB3", slot: "DB", name: "Josh Webster", kind: "M", diff: 7, ab: { osrPass: 6 } },
      { pos: "CB4", slot: "DB", name: "Shiloh Ward", kind: "M", diff: 12, ab: {  } },
      { pos: "SS1", slot: "DB", name: "Jason Braxton", kind: "M", diff: 13, ab: {  } },
      { pos: "FS1", slot: "DB", name: "Timothy Bentley", kind: "M", diff: 22, ab: { intB: 8 }, elite: true },
    ],
  },
  miami: {
    id: "miami", city: "Miami", name: "United Workers Party", conf: "THE HAVE NOTS · Plebian",
    color: "#B3202C", color2: "#E3B23C", dark: "#33090D", glyph: "☭", logo: "/logos/MIAMI.jpg", logoImg: false,
    ovr: 90, identity: "Seize the meters of production.",
    tendency: { run: 0.4, deep: 0.25 },
    offense: [
      { pos: "QB1", slot: "QB", name: "Sample Wong", kind: "M", diff: 33, pct: [44, 66, 82], ab: { skyDrop: true }, elite: true },
      { pos: "QB2", slot: "QB", name: "R.Lenin IV", kind: "BOT", diff: 17, pct: [70, 35, 22], ab: { quick: true } },
      { pos: "RB1", slot: "SKL", name: "R.Vittorio Bevelacqua", kind: "BOT", diff: 13, pct: [11, 20, 45], ab: { osr11: 5 } },
      { pos: "WR1", slot: "SKL", name: "WR 919", kind: "BOT", diff: 10, pct: [22, 54, 70], ab: { osrPass: 7 } },
      { pos: "WR2", slot: "SKL", name: "WR 884", kind: "BOT", diff: 7, pct: [28, 40, 60], ab: { dsrPen: 3 } },
      { pos: "WR3", slot: "SKL", name: "WR 327", kind: "BOT", diff: 12, pct: [56, 52, 30], ab: { dsrPen: 3 } },
      { pos: "TE1", slot: "SKL", name: "TE 427", kind: "BOT", diff: 8, pct: [18, 50, 60], ab: { dsrPen: 3 } },
      { pos: "TE2", slot: "SKL", name: "R.Vincent Hoxha", kind: "BOT", diff: 14, pct: [53, 55, 66], ab: {  } },
      { pos: "FB1", slot: "BLK", name: "R.Pavel Tong", kind: "BOT", diff: 18, pct: [17, 17, 6], ab: { osrRun: 3 } },
      { pos: "LT", slot: "BLK", name: "Tackle 909", kind: "BOT", diff: 23, pct: null, ab: { osrPass: 8 }, elite: true },
      { pos: "LG", slot: "BLK", name: "Guard 756", kind: "BOT", diff: 22, pct: null, ab: { osrRun: 8 }, elite: true },
      { pos: "C", slot: "BLK", name: "Center 434", kind: "BOT", diff: 22, pct: null, ab: { osrRun: 6 }, elite: true },
      { pos: "RG", slot: "BLK", name: "Guard 732", kind: "BOT", diff: 16, pct: null, ab: { osrPass: 6 } },
      { pos: "RT", slot: "BLK", name: "Tackle 287", kind: "BOT", diff: 13, pct: null, ab: {  } },
    ],
    defense: [
      { pos: "DE1", slot: "LINE", name: "End 997", kind: "BOT", diff: 11, ab: { sackB: 4 } },
      { pos: "DE2", slot: "LINE", name: "R.Clark Stumpf", kind: "BOT", diff: 15, ab: { sackB: 4 } },
      { pos: "NT1", slot: "LINE", name: "Nose Tackle 290", kind: "BOT", diff: 16, ab: { dsrRun: 4 } },
      { pos: "NT2", slot: "LINE", name: "Nose Tackle 087", kind: "BOT", diff: 10, ab: { dsrRun: 4 } },
      { pos: "ILB1", slot: "LB", name: "LB 653", kind: "BOT", diff: 7, ab: {  } },
      { pos: "ILB2", slot: "LB", name: "LB 770", kind: "BOT", diff: 11, ab: { dsrRun: 3 } },
      { pos: "OLB1", slot: "LB", name: "R.Enver Castro", kind: "BOT", diff: 10, ab: { sackB: 4 } },
      { pos: "OLB2", slot: "LB", name: "LB 448", kind: "BOT", diff: 16, ab: { sackB: 4 } },
      { pos: "CB1", slot: "DB", name: "Back 909", kind: "BOT", diff: 16, ab: { osrPass: 6 } },
      { pos: "CB2", slot: "DB", name: "Back 720", kind: "BOT", diff: 17, ab: { osrPass: 6 } },
      { pos: "CB3", slot: "DB", name: "R.Jefferson Jackson", kind: "BOT", diff: 16, ab: {  } },
      { pos: "SS1", slot: "DB", name: "R.Raul Martinez- Wang", kind: "BOT", diff: 23, ab: { intB: 8 }, elite: true },
      { pos: "SS2", slot: "DB", name: "Safety 652", kind: "BOT", diff: 10, ab: {  } },
      { pos: "FS1", slot: "DB", name: "Safety 872", kind: "BOT", diff: 9, ab: {  } },
    ],
  },
  assam: {
    id: "assam", city: "Assam", name: "Creeping Death", conf: "THE HAVE NOTS · Prole",
    color: "#FA0807", color2: "#9BB53C", dark: "#2B0404", glyph: "☠", logo: "/logos/ASSAM.jpg", logoImg: false,
    ovr: 92, identity: "The serpent runs. Grimsby wears the 99.",
    tendency: { run: 0.72, deep: 0.15 },
    offense: [
      { pos: "QB1", slot: "QB", name: "Iqbal Kohli", kind: "M", diff: 15, pct: [65, 43, 28], ab: { quick: true } },
      { pos: "QB2", slot: "QB", name: "Junichiro Sato", kind: "M", diff: 13, pct: [40, 22, 16], ab: { dsrPen: 3 } },
      { pos: "RB1", slot: "SKL", name: "Bud Grimsby", kind: "M", diff: 33, pct: [59, 40, 20], ab: { osr11: 8 }, elite: true },
      { pos: "WR1", slot: "SKL", name: "Hardeep Tanaka", kind: "M", diff: 14, pct: [84, 65, 43], ab: { osrPass: 6 } },
      { pos: "WR2", slot: "SKL", name: "Martin Castillo", kind: "M", diff: 9, pct: [31, 43, 65], ab: {  } },
      { pos: "WR3", slot: "SKL", name: "Tijo Thanantavali", kind: "M", diff: 10, pct: [56, 42, 35], ab: { dsrRun: 6 } },
      { pos: "TE1", slot: "SKL", name: "Praxad Mbatha", kind: "F", diff: 12, pct: [58, 68, 77], ab: { dsrPen: 3 } },
      { pos: "TE2", slot: "SKL", name: "Farbod Gul", kind: "M", diff: 7, pct: [52, 64, 65], ab: {  } },
      { pos: "FB1", slot: "BLK", name: "Ashok Basu", kind: "M", diff: 6, pct: [10, 15, 28], ab: {  } },
      { pos: "FB2", slot: "BLK", name: "Dalbir Huq", kind: "M", diff: 8, pct: [19, 14, 10], ab: {  } },
      { pos: "LT", slot: "BLK", name: "Morton Diehl", kind: "M", diff: 10, pct: null, ab: { osrPass: 8 } },
      { pos: "LG", slot: "BLK", name: "Randall Bohr", kind: "M", diff: 8, pct: null, ab: {  } },
      { pos: "C", slot: "BLK", name: "Mardell Sweeney", kind: "M", diff: 12, pct: null, ab: { osrRun: 8 } },
      { pos: "RG", slot: "BLK", name: "Ming Zhou-Lou", kind: "M", diff: 9, pct: null, ab: {  } },
      { pos: "RT", slot: "BLK", name: "Orkis Steptoe", kind: "M", diff: 8, pct: null, ab: { osrRun: 4 } },
    ],
    defense: [
      { pos: "DE1", slot: "LINE", name: "Deacon Patel", kind: "M", diff: 24, ab: { sackB: 8 }, elite: true },
      { pos: "DE2", slot: "LINE", name: "Manmohan B.B.", kind: "M", diff: 10, ab: {  } },
      { pos: "NT1", slot: "LINE", name: "Rohit Sambal", kind: "M", diff: 10, ab: { dsrRun: 8 } },
      { pos: "NT2", slot: "LINE", name: "Goro Kuniyoshi", kind: "M", diff: 14, ab: { dsrRun: 6 } },
      { pos: "ILB1", slot: "LB", name: "Lukasz Tomacek", kind: "M", diff: 10, ab: { sackB: 8 } },
      { pos: "ILB2", slot: "LB", name: "Sanjay Singh", kind: "M", diff: 11, ab: { dsrPass: 4 } },
      { pos: "OLB1", slot: "LB", name: "Dalbir Singh", kind: "M", diff: 9, ab: { sackB: 6 } },
      { pos: "OLB2", slot: "LB", name: "Aung Robik", kind: "M", diff: 8, ab: { dsrRun: 4 } },
      { pos: "CB1", slot: "DB", name: "Sirhan Sharma", kind: "M", diff: 10, ab: { dsrPass: 2 } },
      { pos: "CB2", slot: "DB", name: "Mo Cid", kind: "M", diff: 9, ab: { dsrPass: 2 } },
      { pos: "CB3", slot: "DB", name: "Cam Huk", kind: "M", diff: 4, ab: {  } },
      { pos: "SS1", slot: "DB", name: "Sreedevi Ganga", kind: "F", diff: 22, ab: { intB: 8 }, elite: true },
      { pos: "FS1", slot: "DB", name: "Ana Gautami", kind: "F", diff: 7, ab: { intB: 4 } },
    ],
  },
  la: {
    id: "la", city: "Los Angeles", name: "Firm of Pheir, Payne & Suffering", conf: "THE HAVES · Prime",
    color: "#C9A227", color2: "#D9D9D9", dark: "#3A2F0A", glyph: "⚖️", logo: "/logos/LA.jpg", logoImg: false,
    ovr: 90, identity: "Objection sustained. Blitz overruled. They bill by the sack.",
    tendency: { run: 0.45, deep: 0.3 },
    offense: [
      { pos: "QB1", slot: "QB", name: "Blackburn Fitzpatrick", kind: "M", diff: 28, pct: [86, 63, 50], ab: { deadEye: 9 }, elite: true },
      { pos: "QB2", slot: "QB", name: "E.G. Shapiro", kind: "M", diff: 19, pct: [83, 58, 44], ab: { osrPass: 7 }, elite: true },
      { pos: "RB1", slot: "SKL", name: "Kingdom Foxx", kind: "M", diff: 19, pct: [52, 42, 20], ab: {  } },
      { pos: "WR1", slot: "SKL", name: "Keyshawn Mingo", kind: "M", diff: 26, pct: [88, 77, 66], ab: { osrPass: 9 }, elite: true },
      { pos: "WR2", slot: "SKL", name: "Othello Dior", kind: "M", diff: 17, pct: [80, 72, 55], ab: {  } },
      { pos: "WR3", slot: "SKL", name: "Demetrius Shaw", kind: "M", diff: 13, pct: [78, 66, 48], ab: {  } },
      { pos: "TE1", slot: "SKL", name: "Orville Skinner", kind: "M", diff: 17, pct: [66, 72, 74], ab: {  } },
      { pos: "TE2", slot: "SKL", name: "Wang Hongwen", kind: "M", diff: 13, pct: [62, 66, 68], ab: {  } },
      { pos: "FB1", slot: "BLK", name: "Walt Wyman", kind: "M", diff: 10, pct: null, ab: {  } },
      { pos: "LT", slot: "BLK", name: "Clarence Timmons", kind: "M", diff: 19, pct: null, ab: {  } },
      { pos: "LG", slot: "BLK", name: "Mykal Willis", kind: "M", diff: 16, pct: null, ab: {  } },
      { pos: "C", slot: "BLK", name: "Bjorn Braun", kind: "M", diff: 14, pct: null, ab: {  } },
      { pos: "RG", slot: "BLK", name: "Roger Saw", kind: "M", diff: 14, pct: null, ab: {  } },
      { pos: "RT", slot: "BLK", name: "Omar Chancellor", kind: "M", diff: 17, pct: null, ab: {  } },
    ],
    defense: [
      { pos: "DE1", slot: "LINE", name: "Declan White", kind: "M", diff: 21, ab: {  } },
      { pos: "DE2", slot: "LINE", name: "Kingsley Turk", kind: "M", diff: 14, ab: {  } },
      { pos: "NT1", slot: "LINE", name: "Julek Wroclaw", kind: "M", diff: 21, ab: { sackB: 1 }, elite: true },
      { pos: "NT2", slot: "LINE", name: "Feodor Timshel", kind: "M", diff: 12, ab: {  } },
      { pos: "ILB1", slot: "LB", name: "Mukesh Singh", kind: "M", diff: 24, ab: { dsrRun: 9 }, elite: true },
      { pos: "ILB2", slot: "LB", name: "Arthur Trowel", kind: "M", diff: 15, ab: {  } },
      { pos: "OLB1", slot: "LB", name: "Corey Tyler", kind: "M", diff: 12, ab: {  } },
      { pos: "OLB2", slot: "LB", name: "Woody Wells", kind: "M", diff: 11, ab: {  } },
      { pos: "CB1", slot: "DB", name: "Corey Trevathan", kind: "M", diff: 19, ab: {  } },
      { pos: "CB2", slot: "DB", name: "Kyle Lattimer", kind: "M", diff: 15, ab: {  } },
      { pos: "CB3", slot: "DB", name: "DeMarcus Jamb", kind: "M", diff: 12, ab: {  } },
      { pos: "CB4", slot: "DB", name: "Andre Clady", kind: "M", diff: 10, ab: {  } },
      { pos: "SS1", slot: "DB", name: "Marcellus Reid", kind: "M", diff: 17, ab: {  } },
      { pos: "FS1", slot: "DB", name: "Edwin Kotch", kind: "M", diff: 17, ab: {  } },
    ],
  },
  rome: {
    id: "rome", city: "Rome", name: "The Roman Legion", conf: "THE HAVES · Prime",
    color: "#8E1B1B", color2: "#D9D9D9", dark: "#2A0808", glyph: "🏛️", logo: "/logos/ROME.jpg", logoImg: false,
    ovr: 88, identity: "All roads lead to fourth-and-inches.",
    tendency: { run: 0.55, deep: 0.25 },
    offense: [
      { pos: "QB1", slot: "QB", name: "Nero", kind: "M", diff: 23, pct: [85, 62, 48], ab: {  } },
      { pos: "QB2", slot: "QB", name: "M.A. Commodus", kind: "M", diff: 14, pct: [82, 56, 42], ab: {  } },
      { pos: "RB1", slot: "SKL", name: "Festus-Santino Axius", kind: "M", diff: 18, pct: [52, 42, 20], ab: {  } },
      { pos: "WR1", slot: "SKL", name: "Sergius Pallus", kind: "M", diff: 21, pct: [88, 77, 66], ab: {  } },
      { pos: "WR2", slot: "SKL", name: "Vivaldo Conti", kind: "M", diff: 16, pct: [80, 72, 55], ab: {  } },
      { pos: "WR3", slot: "SKL", name: "Roberto Stangellini", kind: "M", diff: 13, pct: [78, 66, 48], ab: {  } },
      { pos: "TE1", slot: "SKL", name: "Balbinus Clovius", kind: "M", diff: 17, pct: [66, 72, 74], ab: {  } },
      { pos: "TE2", slot: "SKL", name: "Martina Valentino", kind: "M", diff: 13, pct: [62, 66, 68], ab: {  } },
      { pos: "FB1", slot: "BLK", name: "Nerva Sotoportego", kind: "M", diff: 10, pct: null, ab: {  } },
      { pos: "LT", slot: "BLK", name: "Alvaro Caruso", kind: "M", diff: 18, pct: null, ab: {  } },
      { pos: "LG", slot: "BLK", name: "Mauro Deluca", kind: "M", diff: 15, pct: null, ab: {  } },
      { pos: "C", slot: "BLK", name: "Primo Ventura", kind: "M", diff: 18, pct: null, ab: { osrPass: 7 }, elite: true },
      { pos: "RG", slot: "BLK", name: "Telemaco Palumbo", kind: "M", diff: 14, pct: null, ab: {  } },
      { pos: "RT", slot: "BLK", name: "Ovidio D'Agostino", kind: "M", diff: 16, pct: null, ab: {  } },
    ],
    defense: [
      { pos: "DE1", slot: "LINE", name: "Maximiliano Sforza", kind: "M", diff: 24, ab: { sackB: 8 }, elite: true },
      { pos: "NT1", slot: "LINE", name: "Mario Stromboli", kind: "M", diff: 16, ab: {  } },
      { pos: "NT2", slot: "LINE", name: "Alfonso Napolitano", kind: "M", diff: 12, ab: {  } },
      { pos: "ILB1", slot: "LB", name: "Lawson Taylorous", kind: "M", diff: 23, ab: { dsrRun: 8 }, elite: true },
      { pos: "ILB2", slot: "LB", name: "Ottavio Izzo", kind: "M", diff: 19, ab: { dsrRun: 7 }, elite: true },
      { pos: "OLB1", slot: "LB", name: "Carlo Bianco", kind: "M", diff: 16, ab: { dsrRun: 7 }, elite: true },
      { pos: "OLB2", slot: "LB", name: "Donny Ambrose", kind: "M", diff: 10, ab: {  } },
      { pos: "CB1", slot: "DB", name: "Trajan Apuzzo", kind: "M", diff: 18, ab: {  } },
      { pos: "CB2", slot: "DB", name: "Leandro Belifiore", kind: "M", diff: 15, ab: {  } },
      { pos: "CB3", slot: "DB", name: "Italo Lanza", kind: "M", diff: 12, ab: {  } },
      { pos: "CB4", slot: "DB", name: "Piero Zattale", kind: "M", diff: 10, ab: {  } },
      { pos: "SS1", slot: "DB", name: "Ugo Longo", kind: "M", diff: 17, ab: {  } },
      { pos: "FS1", slot: "DB", name: "Sisto Fiore", kind: "M", diff: 16, ab: {  } },
    ],
  },
  un: {
    id: "un", city: "United Nations", name: "Global Alliance", conf: "THE HAVES · Prime",
    color: "#3B7DD8", color2: "#D9D9D9", dark: "#0E2545", glyph: "🌐", logo: "/logos/UN.jpg", logoImg: false,
    ovr: 90, identity: "27 nations. One playbook. Endless subcommittees.",
    tendency: { run: 0.5, deep: 0.28 },
    offense: [
      { pos: "QB1", slot: "QB", name: "Bola Nkemediche", kind: "M", diff: 28, pct: [86, 63, 50], ab: { deadEye: 9 }, elite: true },
      { pos: "QB2", slot: "QB", name: "Atiqtalik Yazzie", kind: "M", diff: 15, pct: [83, 58, 44], ab: {  } },
      { pos: "RB1", slot: "SKL", name: "Miguel Rosales", kind: "M", diff: 19, pct: [52, 42, 20], ab: {  } },
      { pos: "WR1", slot: "SKL", name: "Fausto Amaral", kind: "M", diff: 26, pct: [88, 77, 66], ab: { osrPass: 9 }, elite: true },
      { pos: "WR2", slot: "SKL", name: "Pavel Tarng", kind: "M", diff: 17, pct: [80, 72, 55], ab: {  } },
      { pos: "WR3", slot: "SKL", name: "Maxwell Reedus", kind: "M", diff: 13, pct: [78, 66, 48], ab: {  } },
      { pos: "TE1", slot: "SKL", name: "Wing-Fu Chin", kind: "M", diff: 21, pct: [66, 72, 74], ab: { osrPass: 8 }, elite: true },
      { pos: "TE2", slot: "SKL", name: "Tommy Nakamura", kind: "M", diff: 17, pct: [62, 66, 68], ab: { osrPass: 7 }, elite: true },
      { pos: "FB1", slot: "BLK", name: "Gautam Dutt", kind: "M", diff: 10, pct: null, ab: {  } },
      { pos: "LT", slot: "BLK", name: "Oshimane Okereke", kind: "M", diff: 19, pct: null, ab: {  } },
      { pos: "LG", slot: "BLK", name: "Muntu Bantha", kind: "M", diff: 16, pct: null, ab: {  } },
      { pos: "C", slot: "BLK", name: "Israel La'akea", kind: "M", diff: 14, pct: null, ab: {  } },
      { pos: "RG", slot: "BLK", name: "Solosolo Māhoe", kind: "M", diff: 14, pct: null, ab: {  } },
      { pos: "RT", slot: "BLK", name: "Abdul Esfahani", kind: "M", diff: 17, pct: null, ab: {  } },
    ],
    defense: [
      { pos: "DE1", slot: "LINE", name: "Medard Meir", kind: "M", diff: 25, ab: { sackB: 1 }, elite: true },
      { pos: "DE2", slot: "LINE", name: "Olaf Swennson", kind: "M", diff: 14, ab: {  } },
      { pos: "NT1", slot: "LINE", name: "Gorm Eriksson", kind: "M", diff: 17, ab: {  } },
      { pos: "NT2", slot: "LINE", name: "Monkbhat Huuchid", kind: "M", diff: 12, ab: {  } },
      { pos: "ILB1", slot: "LB", name: "Anatoli Confetti", kind: "M", diff: 20, ab: {  } },
      { pos: "ILB2", slot: "LB", name: "Fritz Lindemann", kind: "M", diff: 15, ab: {  } },
      { pos: "OLB1", slot: "LB", name: "Torvald Miku", kind: "M", diff: 12, ab: {  } },
      { pos: "OLB2", slot: "LB", name: "Baldar Grels", kind: "M", diff: 11, ab: {  } },
      { pos: "CB1", slot: "DB", name: "Zoltan Biev", kind: "M", diff: 19, ab: {  } },
      { pos: "CB2", slot: "DB", name: "Greko Smoot", kind: "M", diff: 15, ab: {  } },
      { pos: "CB3", slot: "DB", name: "Timo Nygren", kind: "M", diff: 12, ab: {  } },
      { pos: "CB4", slot: "DB", name: "Samuel Bibi", kind: "M", diff: 10, ab: {  } },
      { pos: "SS1", slot: "DB", name: "Ygor Klim", kind: "M", diff: 17, ab: {  } },
      { pos: "FS1", slot: "DB", name: "Gretel Gul", kind: "F", diff: 17, ab: {  } },
    ],
  },
  dc: {
    id: "dc", city: "Washington DC", name: "Old Glory", conf: "THE HAVES · Nova",
    color: "#1F3A93", color2: "#D9D9D9", dark: "#0A1330", glyph: "⭐", logo: "/logos/DC.jpg", logoImg: false,
    ovr: 80, identity: "Filibusters the clock. Vetoes your screen game.",
    tendency: { run: 0.5, deep: 0.28 },
    offense: [
      { pos: "QB1", slot: "QB", name: "Teddy Roosevelt", kind: "M", diff: 21, pct: [81, 54, 40], ab: { deadEye: 9 }, elite: true },
      { pos: "QB2", slot: "QB", name: "Tasquantum Lightfoot", kind: "M", diff: 11, pct: [78, 48, 33], ab: {  } },
      { pos: "RB1", slot: "SKL", name: "Purcell Gonzalez", kind: "M", diff: 14, pct: [52, 42, 20], ab: {  } },
      { pos: "WR1", slot: "SKL", name: "Woodrow Wilson", kind: "M", diff: 16, pct: [88, 77, 66], ab: {  } },
      { pos: "WR2", slot: "SKL", name: "Cleetus McCoy", kind: "M", diff: 12, pct: [80, 72, 55], ab: {  } },
      { pos: "WR3", slot: "SKL", name: "Allan Crom", kind: "M", diff: 9, pct: [78, 66, 48], ab: {  } },
      { pos: "TE1", slot: "SKL", name: "Abe Lincoln", kind: "M", diff: 12, pct: [66, 72, 74], ab: {  } },
      { pos: "TE2", slot: "SKL", name: "Tecumseh Thorpe", kind: "M", diff: 9, pct: [62, 66, 68], ab: {  } },
      { pos: "FB1", slot: "BLK", name: "Orland Tarver", kind: "M", diff: 7, pct: null, ab: {  } },
      { pos: "LT", slot: "BLK", name: "Ricky Solder", kind: "M", diff: 14, pct: null, ab: {  } },
      { pos: "LG", slot: "BLK", name: "Alex Walsh", kind: "M", diff: 11, pct: null, ab: {  } },
      { pos: "C", slot: "BLK", name: "Chuck Maplethorpe", kind: "M", diff: 14, pct: null, ab: { osrPass: 6 }, elite: true },
      { pos: "RG", slot: "BLK", name: "Tyler Pierce", kind: "M", diff: 10, pct: null, ab: {  } },
      { pos: "RT", slot: "BLK", name: "Zachary Harrison", kind: "M", diff: 12, pct: null, ab: {  } },
    ],
    defense: [
      { pos: "DE1", slot: "LINE", name: "Santiago Soto", kind: "M", diff: 15, ab: {  } },
      { pos: "DE2", slot: "LINE", name: "Lamarr Washington", kind: "M", diff: 10, ab: {  } },
      { pos: "NT1", slot: "LINE", name: "Bill Taft", kind: "M", diff: 16, ab: { sackB: 1 }, elite: true },
      { pos: "NT2", slot: "LINE", name: "Weston Boothe", kind: "M", diff: 9, ab: {  } },
      { pos: "ILB1", slot: "LB", name: "King Rucker", kind: "M", diff: 14, ab: {  } },
      { pos: "ILB2", slot: "LB", name: "Cassius Del Mar", kind: "M", diff: 11, ab: {  } },
      { pos: "OLB1", slot: "LB", name: "Marty Burris", kind: "M", diff: 9, ab: {  } },
      { pos: "OLB2", slot: "LB", name: "Syndey Burns", kind: "M", diff: 7, ab: {  } },
      { pos: "CB1", slot: "DB", name: "Weeping Crow", kind: "M", diff: 14, ab: {  } },
      { pos: "CB2", slot: "DB", name: "Mister Loeffler", kind: "M", diff: 11, ab: {  } },
      { pos: "CB3", slot: "DB", name: "Harley Hart", kind: "M", diff: 8, ab: {  } },
      { pos: "CB4", slot: "DB", name: "Wendell Cunningham", kind: "M", diff: 7, ab: {  } },
      { pos: "SS1", slot: "DB", name: "Geronimo Goyathlay", kind: "M", diff: 16, ab: { intB: 7 }, elite: true },
      { pos: "FS1", slot: "DB", name: "Casper Blackwood", kind: "M", diff: 12, ab: {  } },
    ],
  },
  tokyo: {
    id: "tokyo", city: "Tokyo", name: "TASC Masters", conf: "THE HAVES · Nova",
    color: "#D92B7A", color2: "#D9D9D9", dark: "#3A0A20", glyph: "⛩️", logo: "/logos/TOKYO.jpg", logoImg: false,
    ovr: 84, identity: "The playbook is 900 pages. They memorized 901.",
    tendency: { run: 0.45, deep: 0.3 },
    offense: [
      { pos: "QB1", slot: "QB", name: "Inejiro Tokugawa", kind: "M", diff: 20, pct: [83, 58, 44], ab: {  } },
      { pos: "QB2", slot: "QB", name: "Susumu Nobunaga", kind: "M", diff: 12, pct: [80, 52, 37], ab: {  } },
      { pos: "RB1", slot: "SKL", name: "Hideki Otani", kind: "M", diff: 16, pct: [52, 42, 20], ab: {  } },
      { pos: "WR1", slot: "SKL", name: "Daisuke Koizumi", kind: "M", diff: 22, pct: [88, 77, 66], ab: { osrPass: 9 }, elite: true },
      { pos: "WR2", slot: "SKL", name: "Gento Watanabe", kind: "M", diff: 14, pct: [80, 72, 55], ab: {  } },
      { pos: "WR3", slot: "SKL", name: "Satoshi Ginoza", kind: "M", diff: 11, pct: [78, 66, 48], ab: {  } },
      { pos: "TE1", slot: "SKL", name: "Masato Noda", kind: "M", diff: 14, pct: [66, 72, 74], ab: {  } },
      { pos: "TE2", slot: "SKL", name: "Hiro Tojo", kind: "M", diff: 11, pct: [62, 66, 68], ab: {  } },
      { pos: "FB1", slot: "BLK", name: "Endo Hachimura", kind: "M", diff: 8, pct: null, ab: {  } },
      { pos: "LT", slot: "BLK", name: "Cedric Croston", kind: "M", diff: 16, pct: null, ab: {  } },
      { pos: "LG", slot: "BLK", name: "Marcus Ghoulston", kind: "M", diff: 13, pct: null, ab: {  } },
      { pos: "C", slot: "BLK", name: "Eero Koski", kind: "M", diff: 12, pct: null, ab: {  } },
      { pos: "RG", slot: "BLK", name: "Masayoshi Okamoto", kind: "M", diff: 12, pct: null, ab: {  } },
      { pos: "RT", slot: "BLK", name: "Tyrod Seltzer-Coe", kind: "M", diff: 14, pct: null, ab: {  } },
    ],
    defense: [
      { pos: "DE1", slot: "LINE", name: "Jiro Midori", kind: "M", diff: 17, ab: {  } },
      { pos: "DE2", slot: "LINE", name: "Hanzo Takahashi", kind: "M", diff: 16, ab: { sackB: 1 }, elite: true },
      { pos: "NT1", slot: "LINE", name: "Kenji Raiden", kind: "M", diff: 18, ab: { sackB: 1 }, elite: true },
      { pos: "NT2", slot: "LINE", name: "Masafumi Hana", kind: "M", diff: 14, ab: { sackB: 1 }, elite: true },
      { pos: "ILB1", slot: "LB", name: "Ryuzo Nishioka", kind: "M", diff: 20, ab: { dsrRun: 8 }, elite: true },
      { pos: "ILB2", slot: "LB", name: "Toru Fukudome", kind: "M", diff: 13, ab: {  } },
      { pos: "OLB1", slot: "LB", name: "Yofuo Aki", kind: "M", diff: 10, ab: {  } },
      { pos: "OLB2", slot: "LB", name: "Shinji Yamada", kind: "M", diff: 9, ab: {  } },
      { pos: "CB1", slot: "DB", name: "Natsume Ando", kind: "F", diff: 16, ab: {  } },
      { pos: "CB2", slot: "DB", name: "Eric Tolzien", kind: "M", diff: 13, ab: {  } },
      { pos: "CB3", slot: "DB", name: "Sato Hanabusa", kind: "M", diff: 10, ab: {  } },
      { pos: "CB4", slot: "DB", name: "Funa Iwamoto", kind: "M", diff: 8, ab: {  } },
      { pos: "SS1", slot: "DB", name: "Ieyasu Ishii", kind: "M", diff: 14, ab: {  } },
      { pos: "FS1", slot: "DB", name: "Sanjiro Fujimoto", kind: "M", diff: 14, ab: {  } },
    ],
  },
  inca: {
    id: "inca", city: "Inca", name: "Obsidian Pumas", conf: "THE HAVES · Nova",
    color: "#3C2A4D", color2: "#D9D9D9", dark: "#150E1C", glyph: "🐆", logo: "/logos/INCA.jpg", logoImg: false,
    ovr: 86, identity: "Altitude-born. Your lungs tap out in the second quarter.",
    tendency: { run: 0.55, deep: 0.25 },
    offense: [
      { pos: "QB1", slot: "QB", name: "Atoc Nyunyuma", kind: "M", diff: 21, pct: [84, 60, 46], ab: {  } },
      { pos: "QB2", slot: "QB", name: "Stanis Kowalski", kind: "M", diff: 13, pct: [81, 54, 40], ab: {  } },
      { pos: "RB1", slot: "SKL", name: "Smoke Monkey", kind: "M", diff: 21, pct: [52, 42, 20], ab: { osrRun: 8 }, elite: true },
      { pos: "WR1", slot: "SKL", name: "Gordon Ilyapa", kind: "M", diff: 19, pct: [88, 77, 66], ab: {  } },
      { pos: "WR2", slot: "SKL", name: "Myra Supay", kind: "F", diff: 15, pct: [80, 72, 55], ab: {  } },
      { pos: "WR3", slot: "SKL", name: "Abel Paricia", kind: "M", diff: 12, pct: [78, 66, 48], ab: {  } },
      { pos: "TE1", slot: "SKL", name: "Nina Quilla", kind: "M", diff: 15, pct: [66, 72, 74], ab: {  } },
      { pos: "TE2", slot: "SKL", name: "Jorge Axomamma", kind: "M", diff: 12, pct: [62, 66, 68], ab: {  } },
      { pos: "FB1", slot: "BLK", name: "Marcos Gonzalez", kind: "M", diff: 9, pct: null, ab: {  } },
      { pos: "LT", slot: "BLK", name: "Domingo Santana", kind: "M", diff: 17, pct: null, ab: {  } },
      { pos: "LG", slot: "BLK", name: "Marcelo Copacati", kind: "M", diff: 14, pct: null, ab: {  } },
      { pos: "C", slot: "BLK", name: "Herbert Huanca", kind: "M", diff: 13, pct: null, ab: {  } },
      { pos: "RG", slot: "BLK", name: "Norberto Slim", kind: "M", diff: 13, pct: null, ab: {  } },
      { pos: "RT", slot: "BLK", name: "Honore Cuca", kind: "M", diff: 15, pct: null, ab: {  } },
    ],
    defense: [
      { pos: "DE1", slot: "LINE", name: "DeAngelo Bell", kind: "M", diff: 22, ab: { sackB: 8 }, elite: true },
      { pos: "NT1", slot: "LINE", name: "Sergio Mantequilla", kind: "M", diff: 15, ab: {  } },
      { pos: "NT2", slot: "LINE", name: "Luyes Luyes", kind: "M", diff: 11, ab: {  } },
      { pos: "ILB1", slot: "LB", name: "Ozcoc Tupac", kind: "M", diff: 21, ab: { dsrRun: 8 }, elite: true },
      { pos: "ILB2", slot: "LB", name: "Cayo-Topa Marquez", kind: "M", diff: 13, ab: {  } },
      { pos: "OLB1", slot: "LB", name: "Yasiel Colòn", kind: "M", diff: 11, ab: {  } },
      { pos: "OLB2", slot: "LB", name: "Huachuri Del Mar", kind: "M", diff: 9, ab: {  } },
      { pos: "CB1", slot: "DB", name: "Maria Dos Santos", kind: "M", diff: 21, ab: { intB: 8 }, elite: true },
      { pos: "CB2", slot: "DB", name: "Zope Nusta", kind: "M", diff: 13, ab: {  } },
      { pos: "CB3", slot: "DB", name: "Karl Kline", kind: "M", diff: 10, ab: {  } },
      { pos: "CB4", slot: "DB", name: "Quilaco Auqui", kind: "M", diff: 9, ab: {  } },
      { pos: "SS1", slot: "DB", name: "Chunchos Coya", kind: "M", diff: 15, ab: {  } },
      { pos: "FS1", slot: "DB", name: "Quizo Yupanqui", kind: "M", diff: 15, ab: {  } },
    ],
  },
  sf: {
    id: "sf", city: "San Francisco", name: "Mitsune-Gumi Ronin", conf: "THE HAVES · Alpha",
    color: "#B34700", color2: "#D9D9D9", dark: "#331400", glyph: "🏯", logo: "/logos/SF.jpg", logoImg: false,
    ovr: 86, identity: "Masterless. Merciless. Meticulous about gap discipline.",
    tendency: { run: 0.4, deep: 0.33 },
    offense: [
      { pos: "QB1", slot: "QB", name: "Rocky Cosby", kind: "M", diff: 25, pct: [84, 60, 46], ab: { deadEye: 9 }, elite: true },
      { pos: "QB2", slot: "QB", name: "Masato Funaki", kind: "M", diff: 13, pct: [81, 54, 40], ab: {  } },
      { pos: "RB1", slot: "SKL", name: "Frank Montana", kind: "M", diff: 17, pct: [52, 42, 20], ab: {  } },
      { pos: "WR1", slot: "SKL", name: "S.Randy Rice", kind: "M", diff: 23, pct: [88, 77, 66], ab: { osrPass: 8 }, elite: true },
      { pos: "WR2", slot: "SKL", name: "Owen Bolden", kind: "M", diff: 15, pct: [80, 72, 55], ab: {  } },
      { pos: "WR3", slot: "SKL", name: "Brock Norwood", kind: "M", diff: 12, pct: [78, 66, 48], ab: {  } },
      { pos: "TE1", slot: "SKL", name: "Ronin Nixon", kind: "M", diff: 19, pct: [66, 72, 74], ab: { osrPass: 7 }, elite: true },
      { pos: "TE2", slot: "SKL", name: "Virgil Swank", kind: "M", diff: 12, pct: [62, 66, 68], ab: {  } },
      { pos: "FB1", slot: "BLK", name: "Earl Monroe", kind: "M", diff: 9, pct: null, ab: {  } },
      { pos: "LT", slot: "BLK", name: "John Cross", kind: "M", diff: 17, pct: null, ab: {  } },
      { pos: "LG", slot: "BLK", name: "Randy Ayers", kind: "M", diff: 14, pct: null, ab: {  } },
      { pos: "C", slot: "BLK", name: "Bubba Cooper", kind: "M", diff: 13, pct: null, ab: {  } },
      { pos: "RG", slot: "BLK", name: "Kerwin Lum", kind: "M", diff: 13, pct: null, ab: {  } },
      { pos: "RT", slot: "BLK", name: "Guy Lott", kind: "M", diff: 15, pct: null, ab: {  } },
    ],
    defense: [
      { pos: "DE1", slot: "LINE", name: "Mick Christmas", kind: "M", diff: 22, ab: { sackB: 1 }, elite: true },
      { pos: "DE2", slot: "LINE", name: "Jerry Mix", kind: "M", diff: 13, ab: {  } },
      { pos: "NT1", slot: "LINE", name: "Ezekiel Huston", kind: "M", diff: 15, ab: {  } },
      { pos: "NT2", slot: "LINE", name: "Worrell Smith", kind: "M", diff: 11, ab: {  } },
      { pos: "ILB1", slot: "LB", name: "Lyndale Hamm", kind: "M", diff: 17, ab: {  } },
      { pos: "ILB2", slot: "LB", name: "Wilbur Thompson", kind: "M", diff: 13, ab: {  } },
      { pos: "OLB1", slot: "LB", name: "Vincent Spain", kind: "M", diff: 11, ab: {  } },
      { pos: "OLB2", slot: "LB", name: "Karl Swanson", kind: "M", diff: 9, ab: {  } },
      { pos: "CB1", slot: "DB", name: "Benson Chow", kind: "M", diff: 17, ab: {  } },
      { pos: "CB2", slot: "DB", name: "Mansoor Timany", kind: "M", diff: 13, ab: {  } },
      { pos: "CB3", slot: "DB", name: "Stanley Lal", kind: "M", diff: 10, ab: {  } },
      { pos: "SS1", slot: "DB", name: "Conrad Atwater", kind: "M", diff: 19, ab: { intB: 7 }, elite: true },
      { pos: "FS1", slot: "DB", name: "Clarence Fujimoto", kind: "M", diff: 15, ab: {  } },
    ],
  },
  cairo: {
    id: "cairo", city: "Cairo", name: "Twice-Risen Pharaohs", conf: "THE HAVES · Alpha",
    color: "#C9A227", color2: "#D9D9D9", dark: "#3A2F0A", glyph: "☥", logo: "/logos/CAIRO.jpg", logoImg: false,
    ovr: 90, identity: "Died twice. Punted never.",
    tendency: { run: 0.7, deep: 0.17 },
    offense: [
      { pos: "QB1", slot: "QB", name: "Rameses Al-Masri", kind: "M", diff: 24, pct: [86, 63, 50], ab: {  } },
      { pos: "QB2", slot: "QB", name: "Hassan Latakia", kind: "M", diff: 15, pct: [83, 58, 44], ab: {  } },
      { pos: "FB1", slot: "SKL", name: "Anubis Re", kind: "M", diff: 23, pct: [52, 42, 20], ab: { canonball: 1 }, elite: true },
      { pos: "WR1", slot: "SKL", name: "Ali", kind: "M", diff: 22, pct: [88, 77, 66], ab: {  } },
      { pos: "WR2", slot: "SKL", name: "Isis Abrax", kind: "M", diff: 17, pct: [80, 72, 55], ab: {  } },
      { pos: "WR3", slot: "SKL", name: "Seth Musa", kind: "M", diff: 13, pct: [78, 66, 48], ab: {  } },
      { pos: "TE1", slot: "SKL", name: "Ammon Bast", kind: "M", diff: 17, pct: [66, 72, 74], ab: {  } },
      { pos: "TE2", slot: "SKL", name: "Babu Oba", kind: "M", diff: 13, pct: [62, 66, 68], ab: {  } },
      { pos: "RB1", slot: "SKL", name: "Mustafa Ebo", kind: "M", diff: 16, pct: [58, 46, 24], ab: { osr11: 6 } },
      { pos: "LT", slot: "BLK", name: "Abolfazil Atum", kind: "M", diff: 19, pct: null, ab: {  } },
      { pos: "LG", slot: "BLK", name: "Henry Lo", kind: "M", diff: 16, pct: null, ab: {  } },
      { pos: "C", slot: "BLK", name: "Nigel Carberry", kind: "M", diff: 14, pct: null, ab: {  } },
      { pos: "RG", slot: "BLK", name: "Udo Mir", kind: "M", diff: 14, pct: null, ab: {  } },
      { pos: "RT", slot: "BLK", name: "Teimuraz Gagam", kind: "M", diff: 17, pct: null, ab: {  } },
    ],
    defense: [
      { pos: "DE1", slot: "LINE", name: "Hannibal Babafemi", kind: "M", diff: 25, ab: { sackB: 8 }, elite: true },
      { pos: "DE2", slot: "LINE", name: "Simeon Kloot", kind: "M", diff: 14, ab: {  } },
      { pos: "NT1", slot: "LINE", name: "Ibrahim Imhotep", kind: "M", diff: 21, ab: { sackB: 1 }, elite: true },
      { pos: "NT2", slot: "LINE", name: "Shailash Ibn-Mohammed", kind: "M", diff: 12, ab: {  } },
      { pos: "ILB1", slot: "LB", name: "Emir Ibn-Farsi", kind: "M", diff: 20, ab: {  } },
      { pos: "ILB2", slot: "LB", name: "Troy Dye", kind: "M", diff: 15, ab: {  } },
      { pos: "OLB1", slot: "LB", name: "Easton St. Laurent", kind: "M", diff: 12, ab: {  } },
      { pos: "OLB2", slot: "LB", name: "Parvez Khan", kind: "M", diff: 11, ab: {  } },
      { pos: "CB1", slot: "DB", name: "Rakeem DeJardin", kind: "M", diff: 19, ab: {  } },
      { pos: "CB2", slot: "DB", name: "Romond Macron", kind: "M", diff: 15, ab: {  } },
      { pos: "CB3", slot: "DB", name: "Sean McTavish", kind: "M", diff: 12, ab: {  } },
      { pos: "SS1", slot: "DB", name: "Karl Hapsburg", kind: "M", diff: 17, ab: {  } },
      { pos: "FS1", slot: "DB", name: "Eliphaz Nasser", kind: "M", diff: 17, ab: {  } },
    ],
  },
  sydney: {
    id: "sydney", city: "Sydney", name: "Copper Locusts", conf: "THE HAVES · Alpha",
    color: "#B87333", color2: "#D9D9D9", dark: "#331A0A", glyph: "🦗", logo: "/logos/SYDNEY.jpg", logoImg: false,
    ovr: 83, identity: "A plague with a two-minute drill.",
    tendency: { run: 0.5, deep: 0.28 },
    offense: [
      { pos: "QB1", slot: "QB", name: "Stanley Livingston", kind: "M", diff: 19, pct: [82, 57, 43], ab: {  } },
      { pos: "QB2", slot: "QB", name: "Neville Namatjira", kind: "M", diff: 16, pct: [79, 51, 36], ab: { osrPass: 7 }, elite: true },
      { pos: "RB1", slot: "SKL", name: "Early Boolgoo", kind: "M", diff: 19, pct: [52, 42, 20], ab: { osrRun: 7 }, elite: true },
      { pos: "WR1", slot: "SKL", name: "Bruce Largent", kind: "M", diff: 17, pct: [88, 77, 66], ab: {  } },
      { pos: "WR2", slot: "SKL", name: "Charlie Castor", kind: "M", diff: 13, pct: [80, 72, 55], ab: {  } },
      { pos: "WR3", slot: "SKL", name: "Hieronymous Baldwin", kind: "M", diff: 14, pct: [78, 66, 48], ab: { osrPass: 6 }, elite: true },
      { pos: "TE1", slot: "SKL", name: "Byron Warner", kind: "M", diff: 14, pct: [66, 72, 74], ab: {  } },
      { pos: "TE2", slot: "SKL", name: "Neddy Doss", kind: "M", diff: 10, pct: [62, 66, 68], ab: {  } },
      { pos: "FB1", slot: "BLK", name: "Samson Djaru", kind: "M", diff: 8, pct: null, ab: {  } },
      { pos: "LT", slot: "BLK", name: "Keith Nash", kind: "M", diff: 15, pct: null, ab: {  } },
      { pos: "LG", slot: "BLK", name: "Ashleigh Jones", kind: "M", diff: 13, pct: null, ab: {  } },
      { pos: "C", slot: "BLK", name: "Gouda Ithu", kind: "M", diff: 11, pct: null, ab: {  } },
      { pos: "RG", slot: "BLK", name: "Glenn Powers", kind: "M", diff: 11, pct: null, ab: {  } },
      { pos: "RT", slot: "BLK", name: "Billy Munson", kind: "M", diff: 13, pct: null, ab: {  } },
    ],
    defense: [
      { pos: "DE1", slot: "LINE", name: "Jack-Jack Jadira", kind: "M", diff: 20, ab: { sackB: 8 }, elite: true },
      { pos: "DE2", slot: "LINE", name: "Lewis Mitchum", kind: "M", diff: 11, ab: {  } },
      { pos: "NT1", slot: "LINE", name: "Tom Howard", kind: "M", diff: 13, ab: {  } },
      { pos: "NT2", slot: "LINE", name: "Otis McMath", kind: "M", diff: 14, ab: { sackB: 1 }, elite: true },
      { pos: "ILB1", slot: "LB", name: "Cedric Ghoulsby", kind: "M", diff: 16, ab: {  } },
      { pos: "ILB2", slot: "LB", name: "Elijah Selters", kind: "M", diff: 12, ab: {  } },
      { pos: "OLB1", slot: "LB", name: "Bruno Ott", kind: "M", diff: 10, ab: {  } },
      { pos: "OLB2", slot: "LB", name: "LaMichael Yanda", kind: "M", diff: 8, ab: {  } },
      { pos: "CB1", slot: "DB", name: "Leveon Swell", kind: "M", diff: 15, ab: {  } },
      { pos: "CB2", slot: "DB", name: "Roger Fitzgerald", kind: "M", diff: 12, ab: {  } },
      { pos: "CB3", slot: "DB", name: "Wallis Kelly", kind: "M", diff: 10, ab: {  } },
      { pos: "CB4", slot: "DB", name: "Preston Ngarkat", kind: "M", diff: 8, ab: {  } },
      { pos: "SS1", slot: "DB", name: "Sekope Timani", kind: "M", diff: 14, ab: {  } },
      { pos: "FS1", slot: "DB", name: "Rory Phipps", kind: "M", diff: 13, ab: {  } },
    ],
  },
  paris: {
    id: "paris", city: "Paris", name: "Reign of Terror", conf: "THE HAVES · Alpha",
    color: "#4B1E6B", color2: "#D9D9D9", dark: "#160A20", glyph: "⚜️", logo: "/logos/PARIS.jpg", logoImg: false,
    ovr: 80, identity: "The committee has voted. It's a blitz.",
    tendency: { run: 0.25, deep: 0.41 },
    offense: [
      { pos: "QB1", slot: "QB", name: "Napolean Bonaparte", kind: "M", diff: 21, pct: [81, 54, 40], ab: { deadEye: 9 }, elite: true },
      { pos: "QB2", slot: "QB", name: "Joachim Murat", kind: "M", diff: 11, pct: [78, 48, 33], ab: {  } },
      { pos: "RB1", slot: "SKL", name: "Charlemagne Arceneaux-Wang", kind: "M", diff: 18, pct: [52, 42, 20], ab: { osrRun: 7 }, elite: true },
      { pos: "WR1", slot: "SKL", name: "Legedu Tsotsi", kind: "M", diff: 16, pct: [88, 77, 66], ab: {  } },
      { pos: "WR2", slot: "SKL", name: "Guillame Tussaud", kind: "M", diff: 12, pct: [80, 72, 55], ab: {  } },
      { pos: "WR3", slot: "SKL", name: "Toulouse Martel", kind: "M", diff: 9, pct: [78, 66, 48], ab: {  } },
      { pos: "TE1", slot: "SKL", name: "Pierre Cong-Diep", kind: "M", diff: 12, pct: [66, 72, 74], ab: {  } },
      { pos: "TE2", slot: "SKL", name: "Armand St. Michel", kind: "M", diff: 9, pct: [62, 66, 68], ab: {  } },
      { pos: "FB1", slot: "BLK", name: "Lydell Fontain", kind: "M", diff: 7, pct: null, ab: {  } },
      { pos: "LT", slot: "BLK", name: "Jacques C'est-Bonn", kind: "M", diff: 14, pct: null, ab: {  } },
      { pos: "LG", slot: "BLK", name: "Raphael Toulin", kind: "M", diff: 11, pct: null, ab: {  } },
      { pos: "C", slot: "BLK", name: "Hugo Loire", kind: "M", diff: 10, pct: null, ab: {  } },
      { pos: "RG", slot: "BLK", name: "Sacha Perault", kind: "M", diff: 10, pct: null, ab: {  } },
      { pos: "RT", slot: "BLK", name: "Enzo Bisset", kind: "M", diff: 12, pct: null, ab: {  } },
    ],
    defense: [
      { pos: "DE1", slot: "LINE", name: "Étienne de Vignolles", kind: "M", diff: 15, ab: {  } },
      { pos: "DE2", slot: "LINE", name: "Mboye Sartre", kind: "M", diff: 10, ab: {  } },
      { pos: "NT1", slot: "LINE", name: "Yves Dauphin", kind: "M", diff: 16, ab: { sackB: 1 }, elite: true },
      { pos: "NT2", slot: "LINE", name: "Louis Bédard", kind: "M", diff: 9, ab: {  } },
      { pos: "ILB1", slot: "LB", name: "Rene Cote-L’Enfant", kind: "M", diff: 14, ab: {  } },
      { pos: "ILB2", slot: "LB", name: "Sherderius Caver", kind: "M", diff: 11, ab: {  } },
      { pos: "OLB1", slot: "LB", name: "Renaud Le Boef", kind: "M", diff: 9, ab: {  } },
      { pos: "OLB2", slot: "LB", name: "Chukwe Nkoro", kind: "M", diff: 7, ab: {  } },
      { pos: "CB1", slot: "DB", name: "Hervey Côté", kind: "M", diff: 14, ab: {  } },
      { pos: "CB2", slot: "DB", name: "Ja'Gred DeCloux", kind: "M", diff: 11, ab: {  } },
      { pos: "CB3", slot: "DB", name: "Monty St. Croix", kind: "M", diff: 8, ab: {  } },
      { pos: "SS1", slot: "DB", name: "Jeanne D'Arc", kind: "F", diff: 12, ab: {  } },
      { pos: "SS2", slot: "DB", name: "Levesque DuBois", kind: "M", diff: 9, ab: {  } },
      { pos: "FS1", slot: "DB", name: "Fred Chagnon", kind: "M", diff: 12, ab: {  } },
    ],
  },
  munich: {
    id: "munich", city: "Munich", name: "Teutonic Machine", conf: "THE HAVE NOTS · Hoi Polloi",
    color: "#4A4A4A", color2: "#D9D9D9", dark: "#151515", glyph: "⚙️", logo: "/logos/MUNICH.jpg", logoImg: false,
    ovr: 79, identity: "Precision-engineered. Some assembly of the secondary required.",
    tendency: { run: 0.45, deep: 0.3 },
    offense: [
      { pos: "QB1", slot: "QB", name: "Rudolph Vogelsong", kind: "M", diff: 17, pct: [80, 53, 38], ab: {  } },
      { pos: "QB2", slot: "QB", name: "Til Durndl", kind: "M", diff: 11, pct: [77, 47, 32], ab: {  } },
      { pos: "RB1", slot: "SKL", name: "Shuji Kimura", kind: "M", diff: 18, pct: [52, 42, 20], ab: { osrPass: 9 }, elite: true },
      { pos: "WR1", slot: "SKL", name: "Sterling Kessler", kind: "M", diff: 16, pct: [88, 77, 66], ab: {  } },
      { pos: "WR2", slot: "SKL", name: "Fritz Daimler", kind: "M", diff: 12, pct: [80, 72, 55], ab: {  } },
      { pos: "WR3", slot: "SKL", name: "Detlef Lange", kind: "M", diff: 9, pct: [78, 66, 48], ab: {  } },
      { pos: "TE1", slot: "SKL", name: "Lindsay Tomlin", kind: "M", diff: 12, pct: [66, 72, 74], ab: {  } },
      { pos: "TE2", slot: "SKL", name: "Ludwig Kuhn", kind: "M", diff: 9, pct: [62, 66, 68], ab: {  } },
      { pos: "FB1", slot: "BLK", name: "Kurleigh Glass", kind: "M", diff: 7, pct: null, ab: {  } },
      { pos: "LT", slot: "BLK", name: "Gunnar Kaiser", kind: "M", diff: 14, pct: null, ab: {  } },
      { pos: "LG", slot: "BLK", name: "Hartmut Berger", kind: "M", diff: 11, pct: null, ab: {  } },
      { pos: "C", slot: "BLK", name: "Isaac Shurmur", kind: "M", diff: 14, pct: null, ab: { osrPass: 6 }, elite: true },
      { pos: "RG", slot: "BLK", name: "Gustav Schmitz", kind: "M", diff: 14, pct: null, ab: { osrPass: 6 }, elite: true },
      { pos: "RT", slot: "BLK", name: "Jörn Fuchs", kind: "M", diff: 16, pct: null, ab: { osrPass: 7 }, elite: true },
    ],
    defense: [
      { pos: "DE1", slot: "LINE", name: "Cloyce Dietrich", kind: "M", diff: 15, ab: {  } },
      { pos: "DE2", slot: "LINE", name: "Eberhard Richter", kind: "M", diff: 10, ab: {  } },
      { pos: "NT1", slot: "LINE", name: "Reinhardt Tannenbaum", kind: "M", diff: 12, ab: {  } },
      { pos: "NT2", slot: "LINE", name: "Krispus Munt", kind: "M", diff: 9, ab: {  } },
      { pos: "ILB1", slot: "LB", name: "Albrecht Krüger", kind: "M", diff: 14, ab: {  } },
      { pos: "ILB2", slot: "LB", name: "Engel Stein", kind: "M", diff: 11, ab: {  } },
      { pos: "OLB1", slot: "LB", name: "Arnold Pfeiffer", kind: "M", diff: 9, ab: {  } },
      { pos: "OLB2", slot: "LB", name: "Otto Sommer", kind: "M", diff: 7, ab: {  } },
      { pos: "CB1", slot: "DB", name: "Peters Huber", kind: "M", diff: 18, ab: { intB: 7 }, elite: true },
      { pos: "CB2", slot: "DB", name: "Lorenz Winkler", kind: "M", diff: 11, ab: {  } },
      { pos: "CB3", slot: "DB", name: "Trudy Ott", kind: "M", diff: 8, ab: {  } },
      { pos: "CB4", slot: "DB", name: "Simon Brandt", kind: "M", diff: 7, ab: {  } },
      { pos: "SS1", slot: "DB", name: "Felix Von Koln", kind: "M", diff: 12, ab: {  } },
      { pos: "FS1", slot: "DB", name: "Florian Krausse", kind: "M", diff: 12, ab: {  } },
    ],
  },
  saigon: {
    id: "saigon", city: "Saigon", name: "Amalgamated Clanship", conf: "THE HAVE NOTS · Hoi Polloi",
    color: "#C0392B", color2: "#D9D9D9", dark: "#360F0A", glyph: "🐉", logo: "/logos/SAIGON.jpg", logoImg: false,
    ovr: 82, identity: "Twelve cousins, one huddle, zero secrets.",
    tendency: { run: 0.45, deep: 0.3 },
    offense: [
      { pos: "QB1", slot: "QB", name: "Jimmy Lo", kind: "M", diff: 23, pct: [82, 56, 42], ab: { deadEye: 9 }, elite: true },
      { pos: "QB2", slot: "QB", name: "Pham Nguyen", kind: "M", diff: 12, pct: [79, 50, 35], ab: {  } },
      { pos: "RB1", slot: "SKL", name: "Minh-Quan Vu", kind: "M", diff: 15, pct: [52, 42, 20], ab: {  } },
      { pos: "WR1", slot: "SKL", name: "Xao Vu Xa", kind: "M", diff: 17, pct: [88, 77, 66], ab: {  } },
      { pos: "WR2", slot: "SKL", name: "Van Vien Nguyen", kind: "M", diff: 13, pct: [80, 72, 55], ab: {  } },
      { pos: "WR3", slot: "SKL", name: "Harold Reynolds", kind: "M", diff: 10, pct: [78, 66, 48], ab: {  } },
      { pos: "TE1", slot: "SKL", name: "Dang-Quang Phan", kind: "M", diff: 18, pct: [66, 72, 74], ab: { osrPass: 7 }, elite: true },
      { pos: "TE2", slot: "SKL", name: "Thinh Duong", kind: "M", diff: 10, pct: [62, 66, 68], ab: {  } },
      { pos: "FB1", slot: "BLK", name: "Chi Dan Nguyen", kind: "M", diff: 8, pct: null, ab: {  } },
      { pos: "LT", slot: "BLK", name: "Gus Branch", kind: "M", diff: 15, pct: null, ab: {  } },
      { pos: "LG", slot: "BLK", name: "Clarence Diehl", kind: "M", diff: 13, pct: null, ab: {  } },
      { pos: "C", slot: "BLK", name: "Ryan Boothe", kind: "M", diff: 11, pct: null, ab: {  } },
      { pos: "RG", slot: "BLK", name: "Brandon Mills", kind: "M", diff: 11, pct: null, ab: {  } },
      { pos: "RT", slot: "BLK", name: "Kevin Baker", kind: "M", diff: 13, pct: null, ab: {  } },
    ],
    defense: [
      { pos: "DE1", slot: "LINE", name: "Marshall Railsback", kind: "M", diff: 16, ab: {  } },
      { pos: "DE2", slot: "LINE", name: "Johnny Van", kind: "M", diff: 11, ab: {  } },
      { pos: "NT1", slot: "LINE", name: "Van-Lang Vo", kind: "M", diff: 17, ab: { sackB: 1 }, elite: true },
      { pos: "NT2", slot: "LINE", name: "Paul Tuttle", kind: "M", diff: 10, ab: {  } },
      { pos: "ILB1", slot: "LB", name: "Quoc Bui", kind: "M", diff: 16, ab: {  } },
      { pos: "ILB2", slot: "LB", name: "Minh Phuc Nguyen", kind: "M", diff: 12, ab: {  } },
      { pos: "OLB1", slot: "LB", name: "Noah Mitchell", kind: "M", diff: 10, ab: {  } },
      { pos: "OLB2", slot: "LB", name: "Aroldis Guzman", kind: "M", diff: 8, ab: {  } },
      { pos: "CB1", slot: "DB", name: "Luong Dang", kind: "M", diff: 15, ab: {  } },
      { pos: "CB2", slot: "DB", name: "Duc Giang Nguyen", kind: "M", diff: 12, ab: {  } },
      { pos: "CB3", slot: "DB", name: "Leonard Cox", kind: "M", diff: 10, ab: {  } },
      { pos: "CB4", slot: "DB", name: "Floyd Gathers", kind: "M", diff: 8, ab: {  } },
      { pos: "SS1", slot: "DB", name: "Pin Dinh", kind: "M", diff: 14, ab: {  } },
      { pos: "FS1", slot: "DB", name: "Nhat-Vu Ngo", kind: "M", diff: 13, ab: {  } },
    ],
  },
  bangkok: {
    id: "bangkok", city: "Bangkok", name: "Royal Mass Hysteria", conf: "THE HAVE NOTS · Hoi Polloi",
    color: "#7A1FA2", color2: "#D9D9D9", dark: "#220A2E", glyph: "🐘", logo: "/logos/BANGKOK.jpg", logoImg: false,
    ovr: 80, identity: "The crowd never stops. Neither does the motion shift.",
    tendency: { run: 0.35, deep: 0.36 },
    offense: [
      { pos: "QB1", slot: "QB", name: "Limsong", kind: "M", diff: 21, pct: [81, 54, 40], ab: { deadEye: 9 }, elite: true },
      { pos: "QB2", slot: "QB", name: "Isinthon Jitjang", kind: "M", diff: 11, pct: [78, 48, 33], ab: {  } },
      { pos: "RB1", slot: "SKL", name: "Tong Suprija", kind: "M", diff: 14, pct: [52, 42, 20], ab: {  } },
      { pos: "WR1", slot: "SKL", name: "Elliot Eagan", kind: "M", diff: 20, pct: [88, 77, 66], ab: { osrPass: 8 }, elite: true },
      { pos: "WR2", slot: "SKL", name: "Sarawong Bidaya", kind: "M", diff: 12, pct: [80, 72, 55], ab: {  } },
      { pos: "WR3", slot: "SKL", name: "Noklek Pramoj", kind: "M", diff: 9, pct: [78, 66, 48], ab: {  } },
      { pos: "TE1", slot: "SKL", name: "Poon Serawongchai", kind: "M", diff: 12, pct: [66, 72, 74], ab: {  } },
      { pos: "TE2", slot: "SKL", name: "Mok Khadpo", kind: "M", diff: 9, pct: [62, 66, 68], ab: {  } },
      { pos: "FB1", slot: "BLK", name: "Nopjira Ongkara", kind: "M", diff: 7, pct: null, ab: {  } },
      { pos: "LT", slot: "BLK", name: "Ngam Jaidee", kind: "M", diff: 14, pct: null, ab: {  } },
      { pos: "LG", slot: "BLK", name: "Braxton Crofts", kind: "M", diff: 11, pct: null, ab: {  } },
      { pos: "C", slot: "BLK", name: "Suda Kessawai", kind: "M", diff: 10, pct: null, ab: {  } },
      { pos: "RG", slot: "BLK", name: "Kyle Pronger", kind: "M", diff: 10, pct: null, ab: {  } },
      { pos: "RT", slot: "BLK", name: "Sujin Plaphol", kind: "M", diff: 12, pct: null, ab: {  } },
    ],
    defense: [
      { pos: "DE1", slot: "LINE", name: "Pu Hoontrakul", kind: "M", diff: 19, ab: { sackB: 1 }, elite: true },
      { pos: "DE2", slot: "LINE", name: "Sumatra Lamsam", kind: "M", diff: 14, ab: { sackB: 1 }, elite: true },
      { pos: "NT1", slot: "LINE", name: "Pibil Disatha", kind: "M", diff: 12, ab: {  } },
      { pos: "NT2", slot: "LINE", name: "Loomis Brent", kind: "M", diff: 9, ab: {  } },
      { pos: "ILB1", slot: "LB", name: "Thomas Barr", kind: "M", diff: 14, ab: {  } },
      { pos: "ILB2", slot: "LB", name: "Hiran Duchanee", kind: "M", diff: 11, ab: {  } },
      { pos: "OLB1", slot: "LB", name: "Matt Van Elm", kind: "M", diff: 9, ab: {  } },
      { pos: "OLB2", slot: "LB", name: "Grigorio Zacateca", kind: "M", diff: 7, ab: {  } },
      { pos: "CB1", slot: "DB", name: "Zack Mueller", kind: "M", diff: 14, ab: {  } },
      { pos: "CB2", slot: "DB", name: "Ira Clasp", kind: "M", diff: 11, ab: {  } },
      { pos: "CB3", slot: "DB", name: "Mo Dinh", kind: "M", diff: 8, ab: {  } },
      { pos: "CB4", slot: "DB", name: "Kusa Somboon", kind: "M", diff: 7, ab: {  } },
      { pos: "SS1", slot: "DB", name: "Thamrong Cheosakul", kind: "M", diff: 12, ab: {  } },
      { pos: "FS1", slot: "DB", name: "Bryce Collier", kind: "M", diff: 12, ab: {  } },
    ],
  },
  tashkent: {
    id: "tashkent", city: "Tashkent", name: "Miasmatic Plague", conf: "THE HAVE NOTS · Hoi Polloi",
    color: "#5B7F2B", color2: "#D9D9D9", dark: "#1A250C", glyph: "☣️", logo: "/logos/TASHKENT.jpg", logoImg: false,
    ovr: 91, identity: "The ground game is airborne. Cover your mouth.",
    tendency: { run: 0.65, deep: 0.19 },
    offense: [
      { pos: "QB1", slot: "QB", name: "Mansur Morris", kind: "M", diff: 29, pct: [87, 64, 51], ab: { osrRun: 8 }, elite: true },
      { pos: "QB2", slot: "QB", name: "Farbod Warfield", kind: "M", diff: 16, pct: [83, 59, 45], ab: {  } },
      { pos: "RB1", slot: "SKL", name: "Bostwick Bykov", kind: "M", diff: 24, pct: [52, 42, 20], ab: { osrRun: 9 }, elite: true },
      { pos: "WR1", slot: "SKL", name: "Marcel Crusan", kind: "M", diff: 23, pct: [88, 77, 66], ab: {  } },
      { pos: "WR2", slot: "SKL", name: "Rustam Sadykov", kind: "M", diff: 18, pct: [80, 72, 55], ab: {  } },
      { pos: "WR3", slot: "SKL", name: "Kiril Mengiz", kind: "M", diff: 14, pct: [78, 66, 48], ab: {  } },
      { pos: "TE1", slot: "SKL", name: "Muazzam", kind: "M", diff: 18, pct: [66, 72, 74], ab: {  } },
      { pos: "TE2", slot: "SKL", name: "Mahmud Drozdov", kind: "M", diff: 14, pct: [62, 66, 68], ab: {  } },
      { pos: "FB1", slot: "BLK", name: "Ibroxhim Csonka", kind: "M", diff: 14, pct: null, ab: { osrPass: 6 }, elite: true },
      { pos: "LT", slot: "BLK", name: "Lyndon Swann", kind: "M", diff: 20, pct: null, ab: {  } },
      { pos: "LG", slot: "BLK", name: "Costas Papadopolous", kind: "M", diff: 16, pct: null, ab: {  } },
      { pos: "C", slot: "BLK", name: "Gorky Gusev", kind: "M", diff: 19, pct: null, ab: { osrPass: 7 }, elite: true },
      { pos: "RG", slot: "BLK", name: "Karl Straussman", kind: "M", diff: 15, pct: null, ab: {  } },
      { pos: "RT", slot: "BLK", name: "Reginald Kamenev", kind: "M", diff: 18, pct: null, ab: {  } },
    ],
    defense: [
      { pos: "DE1", slot: "LINE", name: "Chingiz Akayev", kind: "M", diff: 22, ab: {  } },
      { pos: "DE2", slot: "LINE", name: "Nurbek Beg", kind: "M", diff: 15, ab: {  } },
      { pos: "NT1", slot: "LINE", name: "Antonin Alexeev", kind: "M", diff: 18, ab: {  } },
      { pos: "NT2", slot: "LINE", name: "Hubert Winkler", kind: "M", diff: 13, ab: {  } },
      { pos: "ILB1", slot: "LB", name: "Bolot Mamytov", kind: "M", diff: 20, ab: {  } },
      { pos: "ILB2", slot: "LB", name: "Devin Kunstler", kind: "M", diff: 16, ab: {  } },
      { pos: "OLB1", slot: "LB", name: "Michael Wimbush", kind: "M", diff: 13, ab: {  } },
      { pos: "OLB2", slot: "LB", name: "Eddie Fant", kind: "M", diff: 11, ab: {  } },
      { pos: "CB1", slot: "DB", name: "Preston Hamms", kind: "M", diff: 20, ab: {  } },
      { pos: "CB2", slot: "DB", name: "Suleimon Plisk", kind: "M", diff: 16, ab: {  } },
      { pos: "CB3", slot: "DB", name: "Timurbek Kasymov", kind: "M", diff: 12, ab: {  } },
      { pos: "CB4", slot: "DB", name: "Gopal Atta", kind: "M", diff: 10, ab: {  } },
      { pos: "SS1", slot: "DB", name: "Sultan Orozov", kind: "M", diff: 22, ab: { intB: 8 }, elite: true },
      { pos: "FS1", slot: "DB", name: "Yajub Alimov", kind: "M", diff: 18, ab: {  } },
    ],
  },
  mumbai: {
    id: "mumbai", city: "Mumbai", name: "Federation of Scientists", conf: "THE HAVE NOTS · Plebian",
    color: "#0E7490", color2: "#D9D9D9", dark: "#04222B", glyph: "⚛️", logo: "/logos/MUMBAI.jpg", logoImg: false,
    ovr: 83, identity: "Peer-reviewed play-action. The results replicate.",
    tendency: { run: 0.35, deep: 0.36 },
    offense: [
      { pos: "QB1", slot: "QB", name: "Srinivasa Bose", kind: "M", diff: 23, pct: [82, 57, 43], ab: { deadEye: 9 }, elite: true },
      { pos: "QB2", slot: "QB", name: "Satnam Virk", kind: "M", diff: 12, pct: [79, 51, 36], ab: {  } },
      { pos: "RB1", slot: "SKL", name: "Ashok Ghandi", kind: "M", diff: 19, pct: [52, 42, 20], ab: { osrRun: 7 }, elite: true },
      { pos: "WR1", slot: "SKL", name: "Gilgit Ramayya", kind: "M", diff: 17, pct: [88, 77, 66], ab: {  } },
      { pos: "WR2", slot: "SKL", name: "Ishant Kahn", kind: "M", diff: 13, pct: [80, 72, 55], ab: {  } },
      { pos: "WR3", slot: "SKL", name: "Varsha Dum", kind: "M", diff: 10, pct: [78, 66, 48], ab: {  } },
      { pos: "FB1", slot: "BLK", name: "Reza Khan", kind: "M", diff: 8, pct: null, ab: {  } },
      { pos: "LT", slot: "BLK", name: "Utkarsh Iqbal", kind: "M", diff: 15, pct: null, ab: {  } },
      { pos: "LG", slot: "BLK", name: "Sunjit Das", kind: "M", diff: 13, pct: null, ab: {  } },
      { pos: "C", slot: "BLK", name: "Harmit Bhatt", kind: "M", diff: 11, pct: null, ab: {  } },
      { pos: "RG", slot: "BLK", name: "Upender Aurobindo", kind: "M", diff: 11, pct: null, ab: {  } },
      { pos: "RT", slot: "BLK", name: "Terrell Mitchum", kind: "M", diff: 13, pct: null, ab: {  } },
    ],
    defense: [
      { pos: "DE1", slot: "LINE", name: "Harjinder O", kind: "M", diff: 16, ab: {  } },
      { pos: "DE2", slot: "LINE", name: "Naresh Arshdeep", kind: "M", diff: 11, ab: {  } },
      { pos: "NT1", slot: "LINE", name: "Gajraj Dev", kind: "M", diff: 13, ab: {  } },
      { pos: "NT2", slot: "LINE", name: "Suraj Joydeep", kind: "M", diff: 10, ab: {  } },
      { pos: "ILB1", slot: "LB", name: "Anoop Dharma", kind: "M", diff: 16, ab: {  } },
      { pos: "ILB2", slot: "LB", name: "Indirpreet Ghosh", kind: "M", diff: 12, ab: {  } },
      { pos: "OLB1", slot: "LB", name: "Shad Yadav", kind: "M", diff: 10, ab: {  } },
      { pos: "OLB2", slot: "LB", name: "Manvinder Joshi", kind: "M", diff: 8, ab: {  } },
      { pos: "CB1", slot: "DB", name: "Anil Bosle", kind: "M", diff: 15, ab: {  } },
      { pos: "CB2", slot: "DB", name: "Babu Kohli", kind: "M", diff: 16, ab: { intB: 7 }, elite: true },
      { pos: "CB3", slot: "DB", name: "Rohit Patel", kind: "M", diff: 10, ab: {  } },
      { pos: "SS1", slot: "DB", name: "Puinit Agarwal", kind: "M", diff: 14, ab: {  } },
      { pos: "FS1", slot: "DB", name: "Rajvir Arora", kind: "M", diff: 13, ab: {  } },
    ],
  },
  chicago: {
    id: "chicago", city: "Chicago", name: "Organized Labor", conf: "THE HAVE NOTS · Plebian",
    color: "#8A4B08", color2: "#D9D9D9", dark: "#291602", glyph: "⚒️", logo: "/logos/CHICAGO.jpg", logoImg: false,
    ovr: 87, identity: "The pass rush is unionized. Overtime rates apply.",
    tendency: { run: 0.6, deep: 0.22 },
    offense: [
      { pos: "QB1", slot: "QB", name: "Quintavious Lawler", kind: "M", diff: 22, pct: [85, 61, 47], ab: {  } },
      { pos: "QB2", slot: "QB", name: "Brandon McQuarters", kind: "M", diff: 14, pct: [81, 55, 41], ab: {  } },
      { pos: "RB1", slot: "SKL", name: "Rodney Page", kind: "M", diff: 22, pct: [52, 42, 20], ab: { osrRun: 8 }, elite: true },
      { pos: "WR1", slot: "SKL", name: "Dick McMahon", kind: "M", diff: 20, pct: [88, 77, 66], ab: {  } },
      { pos: "WR2", slot: "SKL", name: "Mike Snead", kind: "M", diff: 15, pct: [80, 72, 55], ab: {  } },
      { pos: "WR3", slot: "SKL", name: "Carlos Peña", kind: "M", diff: 12, pct: [78, 66, 48], ab: {  } },
      { pos: "TE1", slot: "SKL", name: "Chuck Bucks", kind: "M", diff: 16, pct: [66, 72, 74], ab: {  } },
      { pos: "TE2", slot: "SKL", name: "Robert Losman", kind: "M", diff: 12, pct: [62, 66, 68], ab: {  } },
      { pos: "FB1", slot: "BLK", name: "Brick O'Leary", kind: "M", diff: 9, pct: null, ab: {  } },
      { pos: "LT", slot: "BLK", name: "Isaac Times", kind: "M", diff: 18, pct: null, ab: {  } },
      { pos: "LG", slot: "BLK", name: "Saul Oshea", kind: "M", diff: 15, pct: null, ab: {  } },
      { pos: "C", slot: "BLK", name: "Stavros Ypremian", kind: "M", diff: 13, pct: null, ab: {  } },
      { pos: "RG", slot: "BLK", name: "Trevor Lyle", kind: "M", diff: 13, pct: null, ab: {  } },
      { pos: "RT", slot: "BLK", name: "Philip Doggett", kind: "M", diff: 15, pct: null, ab: {  } },
    ],
    defense: [
      { pos: "DE1", slot: "LINE", name: "Everett Gold", kind: "M", diff: 23, ab: { sackB: 8 }, elite: true },
      { pos: "DE2", slot: "LINE", name: "Rory Orr", kind: "M", diff: 17, ab: { sackB: 1 }, elite: true },
      { pos: "NT1", slot: "LINE", name: "Emerson Tynes", kind: "M", diff: 19, ab: { sackB: 1 }, elite: true },
      { pos: "NT2", slot: "LINE", name: "Ricardo Tyson", kind: "M", diff: 11, ab: {  } },
      { pos: "ILB1", slot: "LB", name: "Reginald Howzer", kind: "M", diff: 18, ab: {  } },
      { pos: "ILB2", slot: "LB", name: "Olan Loomis", kind: "M", diff: 14, ab: {  } },
      { pos: "OLB1", slot: "LB", name: "Keith Stump", kind: "M", diff: 15, ab: { dsrRun: 6 }, elite: true },
      { pos: "OLB2", slot: "LB", name: "Jim Cork", kind: "M", diff: 10, ab: {  } },
      { pos: "CB1", slot: "DB", name: "Orville Hilliard", kind: "M", diff: 18, ab: {  } },
      { pos: "CB2", slot: "DB", name: "Jason Greene", kind: "M", diff: 14, ab: {  } },
      { pos: "CB3", slot: "DB", name: "Dexter Spellman", kind: "M", diff: 11, ab: {  } },
      { pos: "CB4", slot: "DB", name: "John St. Claire", kind: "M", diff: 9, ab: {  } },
      { pos: "SS1", slot: "DB", name: "Wallis Overbay", kind: "M", diff: 16, ab: {  } },
      { pos: "FS1", slot: "DB", name: "Antoine Steele", kind: "M", diff: 15, ab: {  } },
    ],
  },
  mexico: {
    id: "mexico", city: "Mexico City", name: "V2 Immortals", conf: "THE HAVE NOTS · Plebian",
    color: "#0F7B4A", color2: "#D9D9D9", dark: "#052316", glyph: "💀", logo: "/logos/MEXICO.jpg", logoImg: false,
    ovr: 89, identity: "They've died before. It didn't take.",
    tendency: { run: 0.4, deep: 0.33 },
    offense: [
      { pos: "QB1", slot: "QB", name: "Sancho Zapata", kind: "M", diff: 23, pct: [86, 63, 49], ab: {  } },
      { pos: "QB2", slot: "QB", name: "Hidalgo Villa", kind: "M", diff: 18, pct: [82, 57, 43], ab: { osrPass: 7 }, elite: true },
      { pos: "RB1", slot: "SKL", name: "Pancho Sepulveda", kind: "M", diff: 22, pct: [52, 42, 20], ab: { osrPass: 9 }, elite: true },
      { pos: "WR1", slot: "SKL", name: "Leonel De La Cruz", kind: "M", diff: 21, pct: [88, 77, 66], ab: {  } },
      { pos: "WR2", slot: "SKL", name: "Ramon Arcega", kind: "M", diff: 16, pct: [80, 72, 55], ab: {  } },
      { pos: "WR3", slot: "SKL", name: "Tito Mora", kind: "M", diff: 13, pct: [78, 66, 48], ab: {  } },
      { pos: "TE1", slot: "SKL", name: "Cortez Villapiano", kind: "M", diff: 17, pct: [66, 72, 74], ab: {  } },
      { pos: "TE2", slot: "SKL", name: "Antonio Cooper", kind: "M", diff: 13, pct: [62, 66, 68], ab: {  } },
      { pos: "FB1", slot: "BLK", name: "Diego Montoya", kind: "M", diff: 10, pct: null, ab: {  } },
      { pos: "LT", slot: "BLK", name: "Quinterrius Durie", kind: "M", diff: 22, pct: null, ab: { osrPass: 7 }, elite: true },
      { pos: "LG", slot: "BLK", name: "Esteban Luper", kind: "M", diff: 15, pct: null, ab: {  } },
      { pos: "C", slot: "BLK", name: "Gonzalo Lopez", kind: "M", diff: 14, pct: null, ab: {  } },
      { pos: "RG", slot: "BLK", name: "Tobit Levenson", kind: "M", diff: 14, pct: null, ab: {  } },
      { pos: "RT", slot: "BLK", name: "Cruz Aguila", kind: "M", diff: 16, pct: null, ab: {  } },
    ],
    defense: [
      { pos: "DE1", slot: "LINE", name: "Vicente Paz", kind: "M", diff: 20, ab: {  } },
      { pos: "DE2", slot: "LINE", name: "Octavio Guerra", kind: "M", diff: 14, ab: {  } },
      { pos: "NT1", slot: "LINE", name: "El Oso", kind: "M", diff: 20, ab: { bearhug: 1 }, elite: true },
      { pos: "NT2", slot: "LINE", name: "Carlos Trujillo", kind: "M", diff: 12, ab: {  } },
      { pos: "ILB1", slot: "LB", name: "Jorge Trigueros", kind: "M", diff: 19, ab: {  } },
      { pos: "ILB2", slot: "LB", name: "Ricardo Gallo", kind: "M", diff: 15, ab: {  } },
      { pos: "OLB1", slot: "LB", name: "Andres Fajardo", kind: "M", diff: 12, ab: {  } },
      { pos: "OLB2", slot: "LB", name: "Lance Epps", kind: "M", diff: 10, ab: {  } },
      { pos: "CB1", slot: "DB", name: "Luz Fuentes", kind: "F", diff: 22, ab: { intB: 9 }, elite: true },
      { pos: "CB2", slot: "DB", name: "Fabian Fantuz", kind: "M", diff: 15, ab: {  } },
      { pos: "CB3", slot: "DB", name: "Cody Fera", kind: "M", diff: 12, ab: {  } },
      { pos: "CB4", slot: "DB", name: "Antonio Maldito", kind: "M", diff: 10, ab: {  } },
      { pos: "SS1", slot: "DB", name: "Cid Quixote", kind: "M", diff: 17, ab: {  } },
      { pos: "FS1", slot: "DB", name: "Enrique Fox", kind: "M", diff: 16, ab: {  } },
    ],
  },
  ny: {
    id: "ny", city: "New York", name: "Illuminati", conf: "THE HAVE NOTS · Prole",
    color: "#101010", color2: "#D9D9D9", dark: "#000000", glyph: "👁️", logo: "/logos/NY.jpg", logoImg: false,
    ovr: 80, identity: "The route tree is a pyramid. Wake up, sheeple.",
    tendency: { run: 0.35, deep: 0.36 },
    offense: [
      { pos: "QB1", slot: "QB", name: "Tall Fellow", kind: "M", diff: 21, pct: [81, 54, 40], ab: { deadEye: 9 }, elite: true },
      { pos: "QB2", slot: "QB", name: "Mr. Cardholder", kind: "M", diff: 11, pct: [78, 48, 33], ab: {  } },
      { pos: "RB1", slot: "SKL", name: "The Larch", kind: "M", diff: 18, pct: [52, 42, 20], ab: { osrRun: 7 }, elite: true },
      { pos: "WR1", slot: "SKL", name: "Mr. Rose", kind: "M", diff: 20, pct: [88, 77, 66], ab: { quick: 1 }, elite: true },
      { pos: "WR2", slot: "SKL", name: "Mr. Peony", kind: "M", diff: 12, pct: [80, 72, 55], ab: {  } },
      { pos: "WR3", slot: "SKL", name: "Mr. Daffodil", kind: "M", diff: 9, pct: [78, 66, 48], ab: {  } },
      { pos: "TE1", slot: "SKL", name: "John Doe", kind: "M", diff: 12, pct: [66, 72, 74], ab: {  } },
      { pos: "TE2", slot: "SKL", name: "Mr. Nametag", kind: "M", diff: 9, pct: [62, 66, 68], ab: {  } },
      { pos: "FB1", slot: "BLK", name: "Cerberus", kind: "M", diff: 11, pct: null, ab: { osrRun: 4 }, elite: true },
      { pos: "LT", slot: "BLK", name: "Mr. Amythest", kind: "M", diff: 14, pct: null, ab: {  } },
      { pos: "LG", slot: "BLK", name: "Mr. Opal", kind: "M", diff: 11, pct: null, ab: {  } },
      { pos: "C", slot: "BLK", name: "Mr. Lapis", kind: "M", diff: 10, pct: null, ab: {  } },
      { pos: "RG", slot: "BLK", name: "Mr. Quartz", kind: "M", diff: 10, pct: null, ab: {  } },
      { pos: "RT", slot: "BLK", name: "Mr. Granite", kind: "M", diff: 12, pct: null, ab: {  } },
    ],
    defense: [
      { pos: "DE1", slot: "LINE", name: "Mr. Kraken", kind: "M", diff: 15, ab: {  } },
      { pos: "DE2", slot: "LINE", name: "St. George", kind: "M", diff: 10, ab: {  } },
      { pos: "NT1", slot: "LINE", name: "Mr. Zeus", kind: "M", diff: 16, ab: { sackB: 1 }, elite: true },
      { pos: "NT2", slot: "LINE", name: "Mr. Haphestos", kind: "M", diff: 9, ab: {  } },
      { pos: "ILB1", slot: "LB", name: "Mr. Medusa", kind: "M", diff: 14, ab: {  } },
      { pos: "ILB2", slot: "LB", name: "Mr. Cygnus", kind: "M", diff: 11, ab: {  } },
      { pos: "OLB1", slot: "LB", name: "Mr. Saturn", kind: "M", diff: 9, ab: {  } },
      { pos: "CB1", slot: "DB", name: "Ms. Minerva", kind: "F", diff: 14, ab: {  } },
      { pos: "CB2", slot: "DB", name: "Ms. Hera", kind: "F", diff: 11, ab: {  } },
      { pos: "CB3", slot: "DB", name: "Ms. Persephone", kind: "F", diff: 8, ab: {  } },
      { pos: "CB4", slot: "DB", name: "Ms. Athena", kind: "F", diff: 7, ab: {  } },
      { pos: "SS1", slot: "DB", name: "Mr. Minotaur", kind: "M", diff: 12, ab: {  } },
      { pos: "FS1", slot: "DB", name: "Mr. Susano'o", kind: "M", diff: 12, ab: {  } },
    ],
  },
  ottowa: {
    id: "ottowa", city: "Ottawa", name: "Iron Maples", conf: "THE HAVE NOTS · Prole",
    color: "#A61C1C", color2: "#D9D9D9", dark: "#300808", glyph: "🍁", logo: "/logos/OTTOWA.jpg", logoImg: false,
    ovr: 88, identity: "Polite until the whistle. The whistle is a suggestion.",
    tendency: { run: 0.45, deep: 0.3 },
    offense: [
      { pos: "QB1", slot: "QB", name: "Linus Fouts", kind: "M", diff: 23, pct: [85, 62, 48], ab: {  } },
      { pos: "QB2", slot: "QB", name: "Cornelius Patch", kind: "M", diff: 14, pct: [82, 56, 42], ab: {  } },
      { pos: "RB1", slot: "SKL", name: "Louis De La Croix", kind: "M", diff: 18, pct: [52, 42, 20], ab: {  } },
      { pos: "WR1", slot: "SKL", name: "R.J. McMichael", kind: "M", diff: 21, pct: [88, 77, 66], ab: {  } },
      { pos: "WR2", slot: "SKL", name: "Brayden Hill", kind: "M", diff: 16, pct: [80, 72, 55], ab: {  } },
      { pos: "WR3", slot: "SKL", name: "Cameron Lye", kind: "M", diff: 13, pct: [78, 66, 48], ab: {  } },
      { pos: "TE1", slot: "SKL", name: "Marcus Stave", kind: "M", diff: 17, pct: [66, 72, 74], ab: {  } },
      { pos: "FB1", slot: "BLK", name: "Omar Mung", kind: "M", diff: 14, pct: null, ab: { osrRun: 4 }, elite: true },
      { pos: "LT", slot: "BLK", name: "Eleanor Motch", kind: "M", diff: 22, pct: null, ab: { osrPass: 8 }, elite: true },
      { pos: "LG", slot: "BLK", name: "Remy LeFleur", kind: "M", diff: 19, pct: null, ab: { osrRun: 4 }, elite: true },
      { pos: "C", slot: "BLK", name: "Boodro Brown", kind: "M", diff: 14, pct: null, ab: {  } },
      { pos: "RG", slot: "BLK", name: "Wes Webb", kind: "M", diff: 14, pct: null, ab: {  } },
      { pos: "RT", slot: "BLK", name: "Marvin Harper", kind: "M", diff: 16, pct: null, ab: {  } },
    ],
    defense: [
      { pos: "DE1", slot: "LINE", name: "Kenny Edmonds", kind: "M", diff: 20, ab: {  } },
      { pos: "DE2", slot: "LINE", name: "Gary White", kind: "M", diff: 14, ab: {  } },
      { pos: "NT1", slot: "LINE", name: "Dennis Beauchamp", kind: "M", diff: 16, ab: {  } },
      { pos: "NT2", slot: "LINE", name: "Frank Chateau", kind: "M", diff: 12, ab: {  } },
      { pos: "ILB1", slot: "LB", name: "Hal Horton", kind: "M", diff: 19, ab: {  } },
      { pos: "ILB2", slot: "LB", name: "Ralph Burson", kind: "M", diff: 15, ab: {  } },
      { pos: "OLB1", slot: "LB", name: "Walter McLaren", kind: "M", diff: 12, ab: {  } },
      { pos: "OLB2", slot: "LB", name: "P.T. Thrush", kind: "M", diff: 10, ab: {  } },
      { pos: "CB1", slot: "DB", name: "Lucien LaFlamme", kind: "M", diff: 22, ab: { intB: 9 }, elite: true },
      { pos: "CB2", slot: "DB", name: "Olivier Theroux", kind: "M", diff: 15, ab: {  } },
      { pos: "CB3", slot: "DB", name: "Carles DuPlessy", kind: "M", diff: 12, ab: {  } },
      { pos: "CB4", slot: "DB", name: "Herman Duquesne", kind: "M", diff: 10, ab: {  } },
      { pos: "SS1", slot: "DB", name: "Clovis Gagnon", kind: "M", diff: 17, ab: {  } },
      { pos: "FS1", slot: "DB", name: "Logan Cote", kind: "M", diff: 16, ab: {  } },
    ],
  },
  moscow: {
    id: "moscow", city: "Moscow", name: "Atomic Energy Federation", conf: "THE HAVE NOTS · Prole",
    color: "#B8860B", color2: "#D9D9D9", dark: "#111111", glyph: "☢️", logo: "/logos/MOSCOW.jpg", logoImg: false,
    ovr: 75, identity: "Half-life of a lead: two drives.",
    tendency: { run: 0.5, deep: 0.28 },
    offense: [
      { pos: "QB1", slot: "QB", name: "Feodor Stalin", kind: "M", diff: 14, pct: [78, 49, 34], ab: {  } },
      { pos: "QB2", slot: "QB", name: "Ekaterina Romanov", kind: "F", diff: 13, pct: [75, 44, 28], ab: { thread: 1 }, elite: true },
      { pos: "RB1", slot: "SKL", name: "Oleg Zolotov", kind: "M", diff: 11, pct: [52, 42, 20], ab: {  } },
      { pos: "WR1", slot: "SKL", name: "Anatoli Orlov", kind: "M", diff: 13, pct: [88, 77, 66], ab: {  } },
      { pos: "WR2", slot: "SKL", name: "Pyotor Biandov", kind: "M", diff: 10, pct: [80, 72, 55], ab: {  } },
      { pos: "WR3", slot: "SKL", name: "Arseni Sokolov", kind: "M", diff: 8, pct: [78, 66, 48], ab: {  } },
      { pos: "TE1", slot: "SKL", name: "Lev Ivanov", kind: "M", diff: 14, pct: [66, 72, 74], ab: { blockGo: 1 }, elite: true },
      { pos: "TE2", slot: "SKL", name: "Spiridon Chernov", kind: "M", diff: 8, pct: [62, 66, 68], ab: {  } },
      { pos: "FB1", slot: "BLK", name: "Nikita Sorokin", kind: "M", diff: 6, pct: null, ab: {  } },
      { pos: "LT", slot: "BLK", name: "Vadim Nikolaev", kind: "M", diff: 15, pct: null, ab: { osrPass: 8 }, elite: true },
      { pos: "LG", slot: "BLK", name: "Jamari Glenn", kind: "M", diff: 9, pct: null, ab: {  } },
      { pos: "C", slot: "BLK", name: "Timofei Plotnikov", kind: "M", diff: 8, pct: null, ab: {  } },
      { pos: "RG", slot: "BLK", name: "Vaslav Plotnikov", kind: "M", diff: 8, pct: null, ab: {  } },
      { pos: "RT", slot: "BLK", name: "Ruslan Morozov", kind: "M", diff: 10, pct: null, ab: {  } },
    ],
    defense: [
      { pos: "DE1", slot: "LINE", name: "Sasha Gorky", kind: "M", diff: 12, ab: {  } },
      { pos: "DE2", slot: "LINE", name: "Kiril Drozdov", kind: "M", diff: 8, ab: {  } },
      { pos: "NT1", slot: "LINE", name: "Ivan 'The Terror'", kind: "M", diff: 10, ab: {  } },
      { pos: "NT2", slot: "LINE", name: "Mikhail Nym", kind: "M", diff: 7, ab: {  } },
      { pos: "ILB1", slot: "LB", name: "Semyon Prostakov", kind: "M", diff: 15, ab: { dsrRun: 4 }, elite: true },
      { pos: "ILB2", slot: "LB", name: "Fyodor Lagunov", kind: "M", diff: 9, ab: {  } },
      { pos: "OLB1", slot: "LB", name: "Eitan Popov", kind: "M", diff: 7, ab: {  } },
      { pos: "OLB2", slot: "LB", name: "Artur Sobolev", kind: "M", diff: 6, ab: {  } },
      { pos: "CB1", slot: "DB", name: "Leonid Rasputin", kind: "M", diff: 11, ab: {  } },
      { pos: "CB2", slot: "DB", name: "Kazimir Golubev", kind: "M", diff: 9, ab: {  } },
      { pos: "CB3", slot: "DB", name: "Foka Kozlov", kind: "M", diff: 7, ab: {  } },
      { pos: "SS1", slot: "DB", name: "Vasily Molotov", kind: "M", diff: 14, ab: { dsrPass: 4 }, elite: true },
      { pos: "FS1", slot: "DB", name: "Nikolai Medvedev", kind: "M", diff: 10, ab: {  } },
    ],
  },
};

const CHITS = [
  { id: 8, name: "Jets", desc: "WR1: +10 extra meters on won 1:1s", tag: "jets" },
  { id: 12, name: "Trough O' Chowder", desc: "Your D-Line +10 all game", tag: "trough" },
  { id: 13, name: "Can O' Chowder", desc: "Your QB1 +10 all game", tag: "can" },
  { id: 14, name: "Keg O' Chowder", desc: "Your O-Line +10 all game", tag: "keg" },
  { id: 15, name: "Weaver", desc: "Pass completions +10", tag: "weaver" },
  { id: 16, name: "Dozer", desc: "Your FB +20 on runs", tag: "dozer" },
  { id: 19, name: "Golden Toe", desc: "All kicks good (no clutch bonus)", tag: "toe" },
];

const METER_WHEEL = [10, 15, 20, 25, 30, 35, 40, 45, 50, 55, 60, 65, 70, 75, 90];
const YARD_WHEEL = [25, 30, 30, 35, 35, 40, 40, 45, 10, 105];

/* ---- The 20 franchises still in the tunnel (names/logos from CB_Assets; stars = green rows) ---- */
const COMING_SOON = []; // all teams activated

function contest(oB, dB) { let o, dv, ro, rd; do { ro = d100(); rd = d100(); o = ro + oB; dv = rd + dB; } while (o === dv); return { win: o > dv, o, d: dv, ro, rd }; }
function takeaway(dB, oB) { const dr = d100() + dB, or = d100() + oB; return { taken: dr - or >= TAKEAWAY_MARGIN + (GD ? GD.takeaway || 0 : 0), dr, or }; }
const shortGain = () => gdGain(d(10)), longGain = () => gdGain(d(10) + d(10));

/* ============ DICE ============ */
const DIE_STYLE = {
  OSD: { bg: "#F2EFE2", fg: "#1B2A1B", edge: "#B9B4A2", shape: "d100", label: "OSD" },
  DSD: { bg: "#B3202C", fg: "#FFF", edge: "#7A1119", shape: "d100", label: "DSD" },
  POD: { bg: "#1D4ED8", fg: "#FFF", edge: "#0F2E8F", shape: "d8", label: "POD" },
  ROD: { bg: "#EA580C", fg: "#FFF", edge: "#9A3806", shape: "d8", label: "ROD" },
  DOD: { bg: "#7A1119", fg: "#FFD86B", edge: "#4A0A0F", shape: "d6", label: "DOD" },
  CATCH: { bg: "#15803D", fg: "#FFF", edge: "#0B4A22", shape: "d100", label: "CATCH" },
  PEN: { bg: "#E6C229", fg: "#3A2E03", edge: "#A8890F", shape: "d20", label: "PENALTY d20" },
};
function Die({ kind, val, sub, i = 0 }) {
  const s = DIE_STYLE[kind] || DIE_STYLE.OSD;
  const sz = 46, diamond = s.shape === "d8" || s.shape === "d20";
  return (
    <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 3, minWidth: sz + 14 }}>
      <div className="cb-die" style={{ width: sz, height: sz, animationDelay: `${i * 0.12}s` }}>
        <div style={{
          width: "100%", height: "100%",
          background: `linear-gradient(155deg, ${s.bg}, ${s.edge})`,
          border: `2px solid ${s.edge}`, borderRadius: s.shape === "d100" ? "50%" : 8,
          transform: diamond ? "rotate(45deg) scale(.82)" : "none",
          display: "flex", alignItems: "center", justifyContent: "center",
          boxShadow: "0 4px 10px #000A, inset 0 2px 3px #FFFFFF44",
        }}>
          <span style={{ transform: diamond ? "rotate(-45deg)" : "none", fontFamily: "Impact, sans-serif", fontSize: 19, color: s.fg, textShadow: "0 1px 1px #0007" }}>{val}</span>
        </div>
      </div>
      <div style={{ fontFamily: "Courier New, monospace", fontSize: 8, letterSpacing: 1, color: "#8FA08F" }}>{s.label}{sub ? ` ${sub}` : ""}</div>
    </div>
  );
}
function DiceTray({ dice }) {
  if (!dice || !dice.length) return null;
  return (
    <div style={{ display: "flex", justifyContent: "center", alignItems: "flex-start", gap: 10, marginTop: 12, padding: "10px 12px", background: "#00000055", border: "1px dashed #2C5A44", borderRadius: 10, flexWrap: "wrap" }}>
      {dice.map((d0, i) => <Die key={i} kind={d0.k} val={d0.v} sub={d0.sub} i={i} />)}
    </div>
  );
}

/* ============ CARD ============ */
/* ============================================================
   INFINITE GRIDIRON · 32-BIT TEAM SPRITES (v5)
   Replaces the old 8-frame stick-figure atlas with Patrick's
   "Customer Buttcheeks: Gridiron League — 32-bit sprites" sheet.
   Atlas: /sprites/team-sprites.webp — 2 cols (HOME, AWAY) x 24 rows,
   176px cells, feet anchored at the bottom. Team row order matches
   the sheet (LA, Rome, UN, Estes, DC, London, ...).
   One pose per kit, so motion (run bob, throw wind-up, catch hop,
   idle breathing) is done with CSS transforms on that pose.
   The player's team wears HOME, the machine wears AWAY (white).
   ============================================================ */
const CB_TEAM_SPRITE_SHEET = `${import.meta.env.BASE_URL}sprites/team-sprites.webp`;
const CB_ACTION_ATLAS = {
  frameW: 98, frameH: 98, // legacy box size (keeps card/field layout identical)
  cell: 176, cols: 2, rows: 24,
};

const CB_TEAM_ACTION_ROWS = {
  la: 0, rome: 1, un: 2, estes: 3,
  dc: 4, london: 5, inca: 6, tokyo: 7,
  sf: 8, paris: 9, cairo: 10, sydney: 11,
  munich: 12, bangkok: 13, tashkent: 14, saigon: 15,
  mumbai: 16, miami: 17, mexico: 18, chicago: 19,
  assam: 20, moscow: 21, ottowa: 22, ny: 23,
  // Friendly aliases.
  ottawa: 22, chicagoland: 19, mexico_city: 18, mexicocity: 18, sfk: 8,
};

// Which team wears the AWAY (white) kit. Set by <App> each render.
let CB_AWAY_TEAM = null;
const kitFor = (teamId) => (teamId && teamId === CB_AWAY_TEAM ? 1 : 0);

function actionForCard(card) {
  if (!card || !card.pos) return "idle";
  if (String(card.pos).startsWith("QB")) return "throw";
  if (String(card.pos).startsWith("WR") || String(card.pos).startsWith("TE")) return "catch";
  if (String(card.pos).startsWith("RB") || String(card.pos).startsWith("FB")) return "run";
  return "idle";
}

function TeamActionSprite({ teamId, card, action, kit, size = 1, animate = false, speed = 450, className = "", style = {} }) {
  const key = String(teamId || "la").toLowerCase();
  const row = CB_TEAM_ACTION_ROWS[key];
  if (row == null) {
    return <Crest t={TEAMS[key] || TEAMS.la} size={40 * size} />;
  }
  const selectedAction = action || actionForCard(card);
  const col = kit == null ? kitFor(key) : kit;
  const box = CB_ACTION_ATLAS.frameW * 0.72 * size;
  const s = box / CB_ACTION_ATLAS.cell;
  const motion = animate ? `cb-spr-${selectedAction}` : "cb-spr-idle";
  const dur = selectedAction === "run" ? Math.max(0.16, speed / 1000) * 2 : selectedAction === "throw" ? 0.9 : selectedAction === "catch" ? 0.8 : 2.4;
  return (
    <span
      aria-hidden="true"
      title={`${key} ${col ? "away" : "home"} ${selectedAction}`}
      className={`cb-action-sprite ${className}`}
      style={{
        display: "inline-block", position: "relative",
        width: box, height: box, pointerEvents: "none",
        filter: "drop-shadow(0 3px 4px #00000088)",
        ...style,
      }}
    >
      <span className={motion} style={{
        position: "absolute", inset: 0, transformOrigin: "50% 92%",
        animationDuration: `${dur}s`,
        backgroundImage: `url(${CB_TEAM_SPRITE_SHEET})`,
        backgroundRepeat: "no-repeat",
        backgroundSize: `${CB_ACTION_ATLAS.cell * CB_ACTION_ATLAS.cols * s}px ${CB_ACTION_ATLAS.cell * CB_ACTION_ATLAS.rows * s}px`,
        backgroundPosition: `-${col * CB_ACTION_ATLAS.cell * s}px -${row * CB_ACTION_ATLAS.cell * s}px`,
      }} />
    </span>
  );
}

function ArenaCard({ card, teamId, size = 1, faceDown, slam, dimmed, chosen, onClick, roleTag }) {
  const t = TEAMS[teamId];
  if (faceDown) {
    return (
      <div style={{ width: 150 * size, height: 214 * size, borderRadius: 12 * size, flexShrink: 0, background: `repeating-linear-gradient(45deg, ${t.dark}, ${t.dark} 8px, #0A0F0B 8px, #0A0F0B 16px)`, border: `3px solid ${t.color2}`, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", boxShadow: "0 6px 16px rgba(0,0,0,.6)" }}>
        <div style={{ fontSize: 34 * size, color: t.color2 }}>{t.glyph}</div>
        <div style={{ fontFamily: "Impact, sans-serif", fontSize: 11 * size, letterSpacing: 2, color: t.color2, marginTop: 6 }}>COMMITTED</div>
        <div style={{ fontSize: 7 * size, color: "#8FA08F", marginTop: 4, fontFamily: "Courier New, monospace" }}>PROPERTY OF THE STORE</div>
      </div>
    );
  }
  const r = rarity(card);
  const W = 150 * size, H = 214 * size;
  return (
    <div onClick={onClick} className={slam ? "cb-slam" : ""} style={{
      width: W, height: H, borderRadius: 12 * size, flexShrink: 0, cursor: onClick ? "pointer" : "default",
      padding: 3, background: r.frame, position: "relative",
      boxShadow: chosen ? `0 0 24px ${r.glow}, 0 0 6px #fff` : card.elite ? `0 0 14px ${r.glow}88` : "0 6px 16px rgba(0,0,0,.55)",
      transform: chosen ? "translateY(-8px) scale(1.03)" : dimmed ? "scale(.97)" : "none",
      opacity: dimmed ? 0.5 : 1, transition: "all .18s",
    }}>
      <div style={{ width: "100%", height: "100%", borderRadius: 9 * size, overflow: "hidden", background: `linear-gradient(175deg, ${t.dark}, #090D0A)`, display: "flex", flexDirection: "column" }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", padding: `${4 * size}px ${7 * size}px`, background: `linear-gradient(90deg, ${t.color}, ${t.dark})` }}>
          <span style={{ fontFamily: "Impact, sans-serif", fontSize: 11 * size, color: "#fff", letterSpacing: 1 }}>{card.pos}</span>
          <span style={{ fontFamily: "Impact, sans-serif", fontSize: 15 * size, color: "#FFE28A", textShadow: "0 1px 0 #000" }}>+{card.diff}</span>
        </div>
        <div style={{ height: 72 * size, background: `radial-gradient(circle at 50% 35%, ${t.color}66, ${t.dark} 75%)`, display: "flex", alignItems: "center", justifyContent: "center", position: "relative", borderBottom: `2px solid ${card.elite ? "#3DDC84" : t.color2}88` }}>
          <TeamActionSprite teamId={teamId} card={card} size={size} animate />
          <div style={{ position: "absolute", bottom: 3, right: 6, fontSize: 12 * size, color: t.color2, opacity: 0.8 }}>{t.glyph}</div>
          {roleTag && <div style={{ position: "absolute", top: 3, left: 5, fontSize: 7.5 * size, fontFamily: "Impact, sans-serif", letterSpacing: 1, background: "#000A", color: "#FFE28A", padding: "2px 5px", borderRadius: 4 }}>{roleTag}</div>}
          {card.kind && <div title={{ M: "Male", F: "Female", BOT: "Robot", SIM: "Simulacrum" }[card.kind]} style={{ position: "absolute", top: 3, right: 4, width: 15 * size, height: 15 * size, borderRadius: "50%", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 9.5 * size, background: { M: "#3E6D8E", F: "#B03A6E", BOT: "#5A5F66", SIM: "#6C4FA0" }[card.kind], color: "#fff", border: "1px solid #ffffff55", fontFamily: "Verdana, sans-serif" }}>{{ M: "♂", F: "♀", BOT: "⚙", SIM: "◈" }[card.kind]}</div>}
          {card.elite && <div style={{ position: "absolute", bottom: 0, left: 0, right: 0, background: "linear-gradient(90deg,#0E8A4Acc,#3DDC84cc,#0E8A4Acc)", textAlign: "center", fontFamily: "Impact, sans-serif", fontSize: 8 * size, letterSpacing: 2, color: "#04220F", padding: "1px 0" }}>⭐ SUPERSTAR</div>}
        </div>
        <div style={{ padding: `${4 * size}px ${7 * size}px 0`, fontSize: 10.5 * size, fontWeight: "bold", color: "#F2EFE2", fontFamily: "Verdana, sans-serif", lineHeight: 1.15, minHeight: 24 * size }}>{card.name}</div>
        {card.pct ? (
          <div style={{ display: "flex", gap: 3, padding: `${3 * size}px ${6 * size}px` }}>
            {["10", "20", "20+"].map((lb, i) => (
              <div key={lb} style={{ flex: 1, textAlign: "center", background: "#00000066", borderRadius: 4, padding: `${2 * size}px 0`, border: "1px solid #ffffff18" }}>
                <span style={{ fontSize: 7 * size, color: "#8FA08F" }}>{lb} </span>
                <span style={{ fontSize: 9.5 * size, color: "#FFE28A", fontFamily: "Impact, sans-serif" }}>{card.pct[i]}%</span>
              </div>
            ))}
          </div>
        ) : <div style={{ height: 6 * size }} />}
        <div style={{ padding: `${2 * size}px ${7 * size}px`, fontSize: 7.5 * size, color: "#AFBBA9", fontStyle: "italic", lineHeight: 1.3, flex: 1, fontFamily: "Georgia, serif" }}>{flavorOf(card)}</div>
        <div style={{ padding: `0 ${7 * size}px ${4 * size}px`, fontSize: 6.5 * size, letterSpacing: 1.5, color: r.glow, fontFamily: "Impact, sans-serif" }}>{r.label}</div>
      </div>
    </div>
  );
}

function Btn({ children, onClick, big, small, disabled, gold }) {
  return (
    <button onClick={onClick} disabled={disabled} className="cb-btn" style={{
      fontFamily: "Impact, sans-serif", letterSpacing: 1.5,
      fontSize: big ? 19 : small ? 11 : 14,
      padding: big ? "14px 30px" : small ? "5px 10px" : "10px 18px",
      background: disabled ? "linear-gradient(180deg,#3a3a3a,#262626)" : gold ? "linear-gradient(180deg,#FFD86B,#C89019)" : "linear-gradient(180deg,#3C9663,#1E5236)",
      color: disabled ? "#777" : gold ? "#3A2703" : "#F6F3E6",
      border: `2px solid ${disabled ? "#444" : gold ? "#FFEBAE" : "#7ACB98"}`,
      borderRadius: 10, cursor: disabled ? "not-allowed" : "pointer",
      boxShadow: disabled ? "none" : gold ? "0 4px 0 #7A5608, 0 6px 14px #0008" : "0 4px 0 #0D2B1C, 0 6px 14px #0008",
      textShadow: gold ? "0 1px 0 #FFEFC0" : "0 1px 2px #000",
    }}>{children}</button>
  );
}

/* ============ HELP MENU (self-contained; drop anywhere) ============ */
const HELP_SECTIONS = [
  { id: "goal", label: "The Goal", body: [
    ["b", "Score more points than the machine across 4 quarters."],
    ["p", "Each team gets a set number of drives per quarter (2 in Quick, 4 in Full Rules). A drive starts where the Meter Wheel says, and you get 4 downs to gain 10 meters at a time, all the way to the end zone — 110 meters of trouble."],
    ["p", "Touchdowns are 6 points — but 8 on the last drive of the first half and a mighty 10 on the last drive of the game. Field goals are 3 (5 in the clutch). Miss a kick and the enemy gets a free ROUGE point, and they will not be gracious about it."],
  ]},
  { id: "cards", label: "Your 3 Cards", body: [
    ["p", "UNIQUE PLAYERS exist: Miami's Sample Wong does not throw — Project Wiselake, the brain in the lake, DROPS the ball out of the sky. His passes cannot be intercepted on the outcome die, defenders can't read the trajectory, and his deep ball (82%) is the finest in the league. His short game is, charitably, experimental."],
    ["p", "The corner badge tells you WHO is under the helmet: ♂ male, ♀ female, ⚙ Robot, ◈ Simulacrum. Men, women, robots, and simulacra are ALL eligible — it is the law of the league."],
    ["b", "Every snap, both sides secretly commit exactly three cards."],
    ["p", "ON OFFENSE: a Blocker (any lineman or fullback) + a Quarterback + a Skill player (QB, RB, WR, or TE — your ball carrier or target). Then call your play: RUN, or PASS at 10m / 20m / 20+ depth."],
    ["p", "ON DEFENSE: a Lineman (DE/NT) + a Linebacker (OLB/ILB) + a Back (CB/SS/FS). Guess run and stack the box — or guess wrong and watch the highlight from the ground."],
    ["p", "⭐ Green-framed SUPERSTARS are your elites — the biggest differentials and signature abilities. The machine studies your habits, so don't get predictable."],
  ]},
  { id: "dice", label: "The Dice", body: [
    ["p", "YOU roll your own dice: after the snap, tap your glowing die — the white OSD on offense, the red DSD on defense — and tap your outcome dice too (orange RUN, blue PASS, green CATCH on offense; the dark-red DEFENSE die when you hold the wall). The machine rolls its dice itself, instantly, because it is a machine."],
    ["p", "THE YELLOW d20: before kickoff each coach rolls a yellow d20 to set their secret PENALTY NUMBER. Every snap, both sidelines roll yellow d20s — if either lands on either number, laundry flies: offense flags kill the play and cost meters; defense flags hand over free meters (Pass Interference is an automatic first down)."],
    ["b", "SNAP! Both trios flip face-up and the dice decide."],
    ["p", "WHITE d100 (OSD) + your cards' differentials + a +10 offense edge, versus the RED d100 (DSD) + their differentials. Highest total wins the down."],
    ["p", "Offense wins a RUN → the ORANGE d8 (ROD) says how: short gains, long gains, broken tackles, hurdles — or a fumble scare on a 1. Offense wins a PASS → the BLUE d8 (POD) rules the sky (1 risks a pick, 6 is a contested ball), then the GREEN catch roll must land under your receiver's depth percentage."],
    ["p", "Defense wins → the dark-red d6 (DOD): sacks, stuffs, strip sacks, and takeaway chances."],
    ["p", "THE TAKEAWAY CHECK: every interception, fumble, or strip only counts if the defense wins one more contest by 25 OR MORE. Turnovers are earned, not gifted."],
  ]},
  { id: "chase", label: "The Chase", body: [
    ["b", "Gained yards and still standing? Push your luck."],
    ["p", "Each extra step is a fresh contest — but the pursuit gets +6 stronger every time (+6, +12, +18…). Break away for a house call, or get chopped down and maybe stripped on the first big hit. GO DOWN SAFE is always allowed. Cowardice is legal; it is merely remembered."],
  ]},
  { id: "kicks", label: "Kicks & The Hero Rule", body: [
    ["b", "4th down: GO, KICK, or PUNT."],
    ["p", "Field goals get harder with distance; a miss hands over a ROUGE point plus the ball. Punts spin the Yardage Wheel twice (beware the SHANK; pray for the COFFIN CORNER)."],
    ["p", "THE HERO RULE: a field goal may NOT take the lead or break a tie on the final drive of the game or overtime. Want to win at the end? Score a touchdown like a hero. Kicking one while already ahead is just showing off, and showing off is allowed."],
  ]},
  { id: "mayhem", label: "Mayhem '97", body: [
    ["b", "Mayhem '97 is the game: every rule above, played out in 3D, plus as much chaos as you choose."],
    ["p", "Each drive spins a MODIFIER: Turbo Cleats (gains x1.5), Mud Bowl (gains -40%, pursuit -3), Nitro Blitz (defense +15), Fireball (offense +10), Low Gravity (+15% catch), Giant Mode (offense +5, pursuit +3), Shrink Ray (no pursuit), Hot Potato (turnovers at a 12-point edge), Landmine Turf (gains can launch you +10m)."],
    ["p", "Win three snaps in a row and your team is ON FIRE: +5 at every snap until you lose one."],
    ["p", "Sacks, fumbles, picks, pancakes, landmines and touchdowns all explode. That part is not optional."],
    ["p", "ZANY is your choice, made on the chit screen before kickoff: RANDOMIZE (a random modifier every drive, take what you get), PICK MY ZANY (only the modifiers you light up), or NO ZANY (no modifiers, no explosions). Star traits stay either way: Sample Wong's elbow glows, Tremendous Ben is enormous, Tall Fellow is extremely tall, and Miami fields its robots."],
  ]},
  { id: "chits", label: "Chits & Winning", body: [
    ["b", "Chits are one-use power-ups — and the stakes."],
    ["p", "Before kickoff, each side stakes up to 3 chits. The winner takes every chit staked or used. That is the law of the Store. Chowder buffs your lines, Weaver sharpens your passes, Golden Toe makes every kick true (but forfeits clutch kick bonuses — the Toe is reliable, not dramatic)."],
    ["p", "Tie at the end? OVERTIME: alternating possessions from the enemy 35 until somebody blinks. There must be a winner. That is also the law."],
  ]},
];
function HelpFab() {
  const [open, setOpen] = useState(false);
  const [tab, setTab] = useState("goal");
  return (
    <>
      <a href="https://a.co/d/0c1A8XNp" target="_blank" rel="noopener noreferrer" aria-label="Buy the book" style={{
        position: "fixed", bottom: 24, right: 82, zIndex: 60, textDecoration: "none",
        display: "flex", alignItems: "center", gap: 7, padding: "9px 14px 9px 11px", borderRadius: 24,
        background: "linear-gradient(180deg,#FFD86B,#C89019)", border: "2px solid #FFEBAE",
        boxShadow: "0 4px 0 #7A5608, 0 8px 20px #000A",
      }} className="cb-bookfab">
        <span style={{ fontSize: 18, lineHeight: 1 }}>📖</span>
        <span style={{ fontFamily: "Impact, sans-serif", fontSize: 13, letterSpacing: 1, color: "#3A2703", textShadow: "0 1px 0 #FFEFC0", whiteSpace: "nowrap" }}>BUY THE BOOK!</span>
      </a>
      <button onClick={() => setOpen(true)} aria-label="How to play" style={{
        position: "fixed", bottom: 18, right: 18, zIndex: 60, width: 52, height: 52, borderRadius: "50%",
        background: "linear-gradient(180deg,#FFD86B,#C89019)", border: "2px solid #FFEBAE",
        fontFamily: "Georgia, serif", fontSize: 26, fontWeight: "bold", color: "#3A2703",
        boxShadow: "0 4px 0 #7A5608, 0 8px 20px #000A", cursor: "pointer",
      }}>?</button>
      {open && (
        <div onClick={() => setOpen(false)} style={{ position: "fixed", inset: 0, zIndex: 61, background: "#000B", display: "flex", alignItems: "center", justifyContent: "center", padding: 16 }}>
          <div onClick={(e) => e.stopPropagation()} style={{ width: "100%", maxWidth: 640, maxHeight: "84vh", display: "flex", flexDirection: "column", background: "linear-gradient(180deg,#10231A,#0A130D)", border: "2px solid #C89019", borderRadius: 16, overflow: "hidden", boxShadow: "0 20px 60px #000" }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", padding: "12px 16px", background: "linear-gradient(90deg,#14532D,#0A130D)", borderBottom: "1px solid #C89019" }}>
              <div style={{ fontFamily: "Impact, sans-serif", letterSpacing: 2, fontSize: 17, color: "#FFD86B" }}>🏈 HOW TO PLAY</div>
              <button onClick={() => setOpen(false)} style={{ background: "none", border: "1px solid #7ACB98", color: "#F6F3E6", borderRadius: 8, padding: "4px 10px", cursor: "pointer", fontFamily: "Impact, sans-serif" }}>CLOSE</button>
            </div>
            <div style={{ display: "flex", gap: 6, padding: "10px 14px", flexWrap: "wrap", borderBottom: "1px solid #2C5A44" }}>
              {HELP_SECTIONS.map((s) => (
                <button key={s.id} onClick={() => setTab(s.id)} style={{
                  fontFamily: "Impact, sans-serif", fontSize: 11, letterSpacing: 1, padding: "5px 10px", borderRadius: 8, cursor: "pointer",
                  background: tab === s.id ? "linear-gradient(180deg,#FFD86B,#C89019)" : "#0E1A13",
                  color: tab === s.id ? "#3A2703" : "#B9C4B4", border: `1px solid ${tab === s.id ? "#FFEBAE" : "#2C5A44"}`,
                }}>{s.label}</button>
              ))}
            </div>
            <div style={{ overflowY: "auto", padding: "14px 18px", fontFamily: "Verdana, sans-serif" }}>
              {HELP_SECTIONS.find((s) => s.id === tab).body.map(([kind, text], i) => (
                <p key={i} style={{ fontSize: kind === "b" ? 14 : 12.5, fontWeight: kind === "b" ? "bold" : "normal", color: kind === "b" ? "#FFD86B" : "#D8D3C2", lineHeight: 1.65, margin: "0 0 10px" }}>{text}</p>
              ))}
              <p style={{ fontSize: 10, color: "#5E7263", fontFamily: "Courier New, monospace", marginTop: 14 }}>Rules: CB Rookie Edition (reconciled). No game may be decided by a cowardly kick.</p>
            </div>
          </div>
        </div>
      )}
    </>
  );
}

/* ---------- BRAND ART (public/infinite-gridiron-hero.jpg) ---------- */
const HERO_ART = `${import.meta.env.BASE_URL}infinite-gridiron-hero.jpg`;

/* ---------- YOUR TEAM LOGOS GO HERE ----------
   Two ways to show real team logos instead of glyphs:
   A) IN THIS ARTIFACT: convert a logo to base64 (search "png to base64"),
      then paste it below as  estes: "data:image/png;base64,AAAA...",
   B) ON THE PC BUILD: put the .jpg/.png files in public/logos/ and set
      logoImg: true on the team (paths are already wired, e.g. /logos/ESTES.jpg).
   Crests everywhere (scoreboard, select, coming-soon) update automatically. */
const TEAM_LOGO_OVERRIDES = {
  estes: "data:image/jpeg;base64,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",
  london: "data:image/jpeg;base64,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",
  miami: "data:image/jpeg;base64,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",
  assam: "data:image/jpeg;base64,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",
  LA: "data:image/jpeg;base64,/9j/4AAQSkZJRgABAQAAAQABAAD/2wBDAAkGBwgHBgkIBwgKCgkLDRYPDQwMDRsUFRAWIB0iIiAdHx8kKDQsJCYxJx8fLT0tMTU3Ojo6Iys/RD84QzQ5Ojf/2wBDAQoKCg0MDRoPDxo3JR8lNzc3Nzc3Nzc3Nzc3Nzc3Nzc3Nzc3Nzc3Nzc3Nzc3Nzc3Nzc3Nzc3Nzc3Nzc3Nzc3Nzf/wAARCABgAGADASIAAhEBAxEB/8QAHwAAAQUBAQEBAQEAAAAAAAAAAAECAwQFBgcICQoL/8QAtRAAAgEDAwIEAwUFBAQAAAF9AQIDAAQRBRIhMUEGE1FhByJxFDKBkaEII0KxwRVS0fAkM2JyggkKFhcYGRolJicoKSo0NTY3ODk6Q0RFRkdISUpTVFVWV1hZWmNkZWZnaGlqc3R1dnd4eXqDhIWGh4iJipKTlJWWl5iZmqKjpKWmp6ipqrKztLW2t7i5usLDxMXGx8jJytLT1NXW19jZ2uHi4+Tl5ufo6erx8vP09fb3+Pn6/8QAHwEAAwEBAQEBAQEBAQAAAAAAAAECAwQFBgcICQoL/8QAtREAAgECBAQDBAcFBAQAAQJ3AAECAxEEBSExBhJBUQdhcRMiMoEIFEKRobHBCSMzUvAVYnLRChYkNOEl8RcYGRomJygpKjU2Nzg5OkNERUZHSElKU1RVVldYWVpjZGVmZ2hpanN0dXZ3eHl6goOEhYaHiImKkpOUlZaXmJmaoqOkpaanqKmqsrO0tba3uLm6wsPExcbHyMnK0tPU1dbX2Nna4uPk5ebn6Onq8vP09fb3+Pn6/9oADAMBAAIRAxEAPwCnRRRQMKKKWgBKKz11e3N29syTI6IzEuuM7eoXn5j9KjTxBYOsZUzfO4UDyjn+Hn6fMv50AalFY/8AwkNs0iGMMLf955krqRtCgcgd85xVy31WyuXijimzJKm9F2kHHvxx0NAFyioDe2onaA3EYlXG5S3TPTPv7VPQAUUUUAFRz+b5L/Zwhl2nYHzgn3xUlFAHLtq+oXlrAmnbmusF5wFBKtkjbjoADjrzg1p6RZXVtdXs0zEJM2VR33nOTzn07AelaUUUcKbIkVF9FGKfQBirodpbGO4uLgo0Ts3mDagy3UEnPHaqd3p+jRIZVvIhBCpbyY5VLthR0O7OflGPpWvrUYuLQ2xOA/zMfQAj+pFQ6lDA2h3jm3hWQW8gbEajDAEHt6igRBHBoFxaoQ1uiSISFNxgqGwSPvcdBVy1061+1JexTyTFFKxnzQyqMYIGOv4mo7CGBdFtHFvCZGgjC5jU5YgAdvU1LosYt7QWw6R8qT3Uk/1zQMqR6fNZO6xxLcwzXZuG5w2cZUHPHBHX9Kihmv21WdLi5EO6VlhQnhUXnO3GGDA9c8Gt+mSwxTBRNGrhTkBhnFAElJS0lABRRRQAUUUUAYmqavaWclwl2ZY5G2qmYmwVBByD065/KkuL+C+0vVZLQSmFrd2DtGVG7aQQM9egNal/dwWVv510WEe4Lwhbk+w+lc9reupdW7W1jMqRyIVkaWCTOCMYAC/rQIvRX8Fhp2lyXYlWFYFbesZYbtoABx06k0aVq9peSW6WnmyOAyyYiYAKcnJPTrj86paLryW1utvfzK6RoFjaKCTOAMYIK/rW/p99b38LSWhYorbTuQrz9DQBZooooGFFFFABRRRQAUUUUAIw3KynIBBHBxXE3vlW1zcRL9qYRSSICbt+dse6u3rhdX/5CF9/13n/APRBoESWYiuLyCBjdKJZEQkXb8bo91dsowoGScDHJrh9JBOq2WB0uIv/AESK7igAooooGFFFFABRRijFAAKKKKACuJvoXudYuYIsb5LqZFycDJhwK7aq1tYxW09zMpLNcSeY24D5TjHFAEOj6cthACc+dIkfm/NkblUDir9FFABRRRQAUUUUAFFFFABRRRQAUUUUAFFFFABRRRQACiiigD//2Q==",
  Rome: "data:image/jpeg;base64,/9j/4AAQSkZJRgABAQAAAQABAAD/2wBDAAkGBwgHBgkIBwgKCgkLDRYPDQwMDRsUFRAWIB0iIiAdHx8kKDQsJCYxJx8fLT0tMTU3Ojo6Iys/RD84QzQ5Ojf/2wBDAQoKCg0MDRoPDxo3JR8lNzc3Nzc3Nzc3Nzc3Nzc3Nzc3Nzc3Nzc3Nzc3Nzc3Nzc3Nzc3Nzc3Nzc3Nzc3Nzc3Nzf/wAARCABgAGADASIAAhEBAxEB/8QAHwAAAQUBAQEBAQEAAAAAAAAAAAECAwQFBgcICQoL/8QAtRAAAgEDAwIEAwUFBAQAAAF9AQIDAAQRBRIhMUEGE1FhByJxFDKBkaEII0KxwRVS0fAkM2JyggkKFhcYGRolJicoKSo0NTY3ODk6Q0RFRkdISUpTVFVWV1hZWmNkZWZnaGlqc3R1dnd4eXqDhIWGh4iJipKTlJWWl5iZmqKjpKWmp6ipqrKztLW2t7i5usLDxMXGx8jJytLT1NXW19jZ2uHi4+Tl5ufo6erx8vP09fb3+Pn6/8QAHwEAAwEBAQEBAQEBAQAAAAAAAAECAwQFBgcICQoL/8QAtREAAgECBAQDBAcFBAQAAQJ3AAECAxEEBSExBhJBUQdhcRMiMoEIFEKRobHBCSMzUvAVYnLRChYkNOEl8RcYGRomJygpKjU2Nzg5OkNERUZHSElKU1RVVldYWVpjZGVmZ2hpanN0dXZ3eHl6goOEhYaHiImKkpOUlZaXmJmaoqOkpaanqKmqsrO0tba3uLm6wsPExcbHyMnK0tPU1dbX2Nna4uPk5ebn6Onq8vP09fb3+Pn6/9oADAMBAAIRAxEAPwDz6iiiuE+sCiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKUgjGQRnpSUAFFFFABRRRQAUUUUAFWNPlhhvYZLlS0St82BkjjqB3x1/Cq9PhkMT7gqtwQQ4yDkVMldNCext2MM8N/blrlbi3eKfyplYkH5DnOeQQcZB6VFatBNbAttmubS1lk3kcMcrtBz97bkn/wDVVKDUJbdk8pIwqB9qEEjLjDHr1xxVaCV4JBJE21hkevHQg+oxWPspPV/1v/mTysvaOzXWpQ21wzSRTtskDHPBHX2I659q0dNBNvppLiRUS4LQdTOob7oHQ8f/AFqzbe6s0hcGCWG4II8yFwQQeow33fqKg+3TKlqse2M2rFomX7wJOeT9aU4Sm9NP+Gf+YnFsrUVJcSmeZ5SiIXYsVQYUE+g7VHXQjQKKKKYBRRRQAVqabbNcWEhhtoprgXMaoHA5BVsjr7CsurMd0I7CS3CsHaZJRIGxtKgj+v6VnUTa0FK9tC5cW9rGt/d2w8yCO4ENurZI5BOT64A4z+NQWsa3kF2GVVlhhMyuoAyFIyDj2P6U651IXDTF4cLcBWnUN1kH8a+hOTke5qutwsUEsVuGBmXa7sRnbnOBj1IGfpURUra76EpOxbvrWN4LOeBFjDDypgvQOoBLfipz+BpNSt4zqiRW8QSNoo3CqOxQMfx61C18RFdQxpiKcqcMclSoxkfUEj6Glu7yOdiwjdW8hIQdwP3QAT07gURjNP8AryBJi6xAsVykkUXlRXESypHjGzPBX8GBqjVmS5WSwhtmQl4pGZXz/C2Mrj6jP4mq1aQTUbMpbBRRRVjCiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKAP/9k=",
  "The UN": "data:image/jpeg;base64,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",
  DC: "data:image/jpeg;base64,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",
  "Incan Empire": "data:image/jpeg;base64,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",
  Cairo: "data:image/jpeg;base64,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",
  Paris: "data:image/jpeg;base64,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",
  Munich: "data:image/jpeg;base64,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",
  Saigon: "data:image/jpeg;base64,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",
  Bangkok: "data:image/jpeg;base64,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",
  Mumbai: "data:image/jpeg;base64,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",
  Chicagoland: "data:image/jpeg;base64,/9j/4AAQSkZJRgABAQAAAQABAAD/2wBDAAkGBwgHBgkIBwgKCgkLDRYPDQwMDRsUFRAWIB0iIiAdHx8kKDQsJCYxJx8fLT0tMTU3Ojo6Iys/RD84QzQ5Ojf/2wBDAQoKCg0MDRoPDxo3JR8lNzc3Nzc3Nzc3Nzc3Nzc3Nzc3Nzc3Nzc3Nzc3Nzc3Nzc3Nzc3Nzc3Nzc3Nzc3Nzc3Nzf/wAARCABgAGADASIAAhEBAxEB/8QAHwAAAQUBAQEBAQEAAAAAAAAAAAECAwQFBgcICQoL/8QAtRAAAgEDAwIEAwUFBAQAAAF9AQIDAAQRBRIhMUEGE1FhByJxFDKBkaEII0KxwRVS0fAkM2JyggkKFhcYGRolJicoKSo0NTY3ODk6Q0RFRkdISUpTVFVWV1hZWmNkZWZnaGlqc3R1dnd4eXqDhIWGh4iJipKTlJWWl5iZmqKjpKWmp6ipqrKztLW2t7i5usLDxMXGx8jJytLT1NXW19jZ2uHi4+Tl5ufo6erx8vP09fb3+Pn6/8QAHwEAAwEBAQEBAQEBAQAAAAAAAAECAwQFBgcICQoL/8QAtREAAgECBAQDBAcFBAQAAQJ3AAECAxEEBSExBhJBUQdhcRMiMoEIFEKRobHBCSMzUvAVYnLRChYkNOEl8RcYGRomJygpKjU2Nzg5OkNERUZHSElKU1RVVldYWVpjZGVmZ2hpanN0dXZ3eHl6goOEhYaHiImKkpOUlZaXmJmaoqOkpaanqKmqsrO0tba3uLm6wsPExcbHyMnK0tPU1dbX2Nna4uPk5ebn6Onq8vP09fb3+Pn6/9oADAMBAAIRAxEAPwD3GiiigAooooAKKKKACiiigAooooAKKKKACiiigApGYKpZiAAMkntQxCqWYgAckmvA/iV8QLnxFeSaNokpTS1O15FOPtB7knsnoO/U9hXdgMBUxlRxi7RWrb2SE3slq2d54n+LWhaPI9vYB9TuV4PksBGD7v3/AABrh7n4y+I7hj9h06yiTsDG8h/PI/lXJ2Om2duAZXjll9yMD6CtESxDAV0HYAEV01MdluFfJQoOq19qV0vkrf5Hv4bh2rVjzV6qh5LV/PX/ADNu2+MviO3YfbtOspU7gRvGfzyf5V3Hhj4taFrEiW9+G0y5bgecwMZPs/b8QK8sMsRHMiEHjlhWde6bZ3ALRPHFJ6qRg/UUU8fluKfJXoOk39qN2vmrf5hieHatOPNQqqXk9H8tf8j6kVgyhlIIIyCO9LXgXw1+IFz4dvY9G1yYvpjNtSRmz9mJ6EH+56jt1Fe+KQyhlIIPIIrmx+AqYOolJ3i9U1s0eAnuno0LRRRXCMKKKKAPPvjT4hfR/DAsrZytzqLGLIPIjA+c/jkD8TXm3ga/g07QNUgune3mndHXNqZfPj2ONg7dWU89Ovar/wAersyeK7K2bPlw2atj3Zmz+gFckNetgABDKAPpX1cKWKo5ZThhqPO5+9J9rNWOjA0MJXnJ4mryWtbz7nq154s0CW7LxM6AsNrfZX+Rsz/P0zwXQ+2eOlQQeItAWKFZLqSS4S5lnMw09oxvdZE3YAOOqn9euQMZfCGrsu4C2/1HnEGbp0+U8deR7c9ahPhrUtzKPszOlm106LNkoAFOwjH3sMMdjzzxXgrEYm1lS/8AJker/Z+U/wDQR+H/AADoU8TaAI1jEshBuZW3NZMMFhL+8IC45DqOBn24puj+IPDVha6VDcM8xs7RbZ8WbgE5iYsOOcMrHmsR/CuqRFBN9njDmMKzSnB3sqr0HcsBTk8JanJN5Mclm0hj3geacEbygAO3GSw/xxQ8VirfwtP8S8/8w/s/Kf8AoI/D/gGf8RdUs9W0TSodP8yaa35k/wBHZfKXy0BGSB/ErHivQPgt4hfWPDBsrly1zpzCLJPJjI+Q/hgj8BXjTa7b8q0MvoRxXWfAW7Mfiu9tlz5c9mzY91ZcfoTXuujiauWVIYmjyclpRe97t3PLx1DCUZxeGq89738ux73RRRXypzBRRRQB4J8erQx+K7K5bPlzWarn3Vmz+hFciNBgIBE74PsK9o+NPh59Y8MC9tkLXGnMZcAcmMj5x+GAfwNeBLqV4ihVuHCqMAV9lhFjsbgKSwNVQcLqV+vbo+h0YKtgqE5fW6bmna1unfqj00eMNWAUYtSBEI2zEfn6ZJ+bvtAI6U5PGeqrGi+XZErGIyzQklhgA/xcZ2jp+FefaJe3FzrNhBcTsYZbmNJATjKlgDz9K9ZsPCunFT9qj/eDU5/kNwcm3BkWMYBzjIQg9/WvDxuV5hhLKpVjr2X/ANqerHH5LLahL+v+3jHHjLVvMjd0s5PK2hA0RwArbl/i7EVFaeKr6z8v7Pb2S+VCIUyjkKofevBfqCevfvmuij8NaEvDgFRfMm77UTxlv3fXsoBx1968u8Zyvpnie/tLCV0tY3HlLv3YBUHr+NTg8uzHFzdOFVLS+q0/LzCWPyWOroP+v+3iJtCh5Zp39ScCut+AtoZPFd7crny4LNlz7sy4/QGvPG1K8dSrTuVYYIr3z4LeHn0fwwb25Qrc6iwlwRyIwPkH45J/EV72KWPwWAqrHVVNzso26d+i6HlY2tgq84fVKbile9+vbqz0KiiivjTnCiiigBGAZSrAEHgg14H8Svh/c+Hb2TWdDiL6YzFnRRk2xPUEf3PQ9uhr32kZQylWAIIwQe9d2Ax88HNtK8Xo09mhNapp2aPlyx1O0uAFlVIpPQgYP0NaQVCMhVI9QK9R8T/CXQtYke4sC+mXLcnyVBjJ907fgRXD3Pwa8R27H7DqNlKnY+Y8Z/LB/nXRUy/LcU+ehXdNv7Mk2l6P/hz6DDcR1aceWvTUvNafhb/IxSkajJVQOvQVnX2qWluCsSpLJ6AcD6murtvg14juG/07UbKJO58x5D+WB/Ou38MfCXQtHkS4vy+p3K8jzlAjB9k7/iTRTy/LcK+evXdT+7FNX9X/AMMGJ4jq1I8tCmo+b1/C3+Zwnw1+H9z4jvY9Z1yIppisGRGGDckdAB/c9T36CvfFUKoVQAAMADtQqhVCqAABgAdqWufH4+eMmm1aK0SWyR8+k7tt3b3CiiiuEYUUUUAFFFFABRRRQAUUUUAFFFFABRRRQB//2Q==",
  "Mexico City": "data:image/jpeg;base64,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",
  NY: "data:image/jpeg;base64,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",
  Ottawa: "data:image/jpeg;base64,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",
  Moscow: "data:image/jpeg;base64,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",
  Tokyo: "data:image/jpeg;base64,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",
  "San Fu-Kuo": "data:image/jpeg;base64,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",
  Sydney: "data:image/jpeg;base64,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",
  Tashkent: "data:image/jpeg;base64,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",
};
function OvrBadge({ ovr }) {
  if (!ovr) return null;
  const tier = ovr >= 90
    ? { ring: "#FFD700", grad: "linear-gradient(150deg,#FFF3B0,#FFD700 45%,#B8860B)", ink: "#3A2703", label: "GOLD" }
    : ovr >= 80
    ? { ring: "#E8E8F0", grad: "linear-gradient(150deg,#FFFFFF,#C9CDD6 45%,#8E96A3)", ink: "#23262B", label: "SILVER" }
    : ovr >= 70
    ? { ring: "#D89058", grad: "linear-gradient(150deg,#F0C9A8,#C87F3F 45%,#8A4E1E)", ink: "#2E1503", label: "BRONZE" }
    : { ring: "#7A8578", grad: "linear-gradient(150deg,#9AA598,#6A756A 45%,#454E45)", ink: "#101410", label: "IRON" };
  return (
    <span title={`Overall ${ovr} — ${tier.label}`} style={{
      width: 30, height: 30, borderRadius: "50%", background: tier.grad,
      border: `2px solid ${tier.ring}`, boxShadow: `0 0 8px ${tier.ring}88, inset 0 1px 2px #FFFFFF88, inset 0 -2px 3px #00000055`,
      display: "inline-flex", flexDirection: "column", alignItems: "center", justifyContent: "center", lineHeight: 1, flexShrink: 0,
    }}>
      <span style={{ fontFamily: "Impact, sans-serif", fontSize: 13, color: tier.ink, textShadow: "0 1px 0 #FFFFFF66" }}>{ovr}</span>
      <span style={{ fontSize: 5, letterSpacing: 1, color: tier.ink, fontFamily: "Verdana, sans-serif", fontWeight: "bold" }}>OVR</span>
    </span>
  );
}
function Crest({ t, size = 32 }) {
  const ov = TEAM_LOGO_OVERRIDES[t.id] || TEAM_LOGO_OVERRIDES[t.city];
  if (ov) return <img src={ov} alt={t.city} style={{ width: "100%", height: "100%", objectFit: "contain" }} />;
  if (t.logoImg && t.logo) return <img src={t.logo} alt={t.city} style={{ width: "100%", height: "100%", objectFit: "contain" }} />;
  return <span style={{ fontSize: size, filter: "drop-shadow(0 3px 3px #000)" }}>{t.glyph}</span>;
}

const CSS = `
@keyframes cbSlam { 0% { transform: scale(1.6) rotate(-4deg); opacity: 0; } 60% { transform: scale(.96) rotate(1deg); opacity: 1; } 100% { transform: scale(1) rotate(0); } }
.cb-slam { animation: cbSlam .45s cubic-bezier(.2,1.4,.4,1); }
@keyframes cbTumble { 0% { transform: rotate(-200deg) scale(.15); opacity: 0; } 70% { transform: rotate(14deg) scale(1.15); opacity: 1; } 100% { transform: rotate(0) scale(1); } }
.cb-die { animation: cbTumble .55s cubic-bezier(.2,1.3,.4,1) both; }
@keyframes cbBeg { 0%,100% { transform: scale(1); box-shadow: 0 0 12px #FFD86B66; } 50% { transform: scale(1.08); box-shadow: 0 0 30px #FFD86BEE; } }
.cb-tapdie { animation: cbBeg 1.1s infinite; cursor: pointer; }
.cb-bookfab { transition: transform .15s ease, filter .15s ease; }
.cb-bookfab:hover { transform: translateY(-2px); filter: brightness(1.1); }
.cb-bookfab:active { transform: translateY(2px); box-shadow: none !important; }
@keyframes cbBloom { 0% { text-shadow: 0 0 20px currentColor, 0 0 40px currentColor; filter: brightness(2.1); } 60% { text-shadow: 0 0 12px currentColor; filter: brightness(1.4); } 100% { text-shadow: 0 0 7px currentColor; filter: brightness(1); } }
.cb-bloom { animation: cbBloom 1.1s ease-out; }
@keyframes cbBanner { 0%,100% { opacity: 1; } 50% { opacity: .25; } }
.cb-banner { animation: cbBanner .5s steps(2) infinite; }
@keyframes cbShake { 0%,100% { transform: translate(0,0); } 20% { transform: translate(-4px,2px); } 40% { transform: translate(4px,-2px); } 60% { transform: translate(-3px,-2px); } 80% { transform: translate(3px,2px); } }
.cb-shake { animation: cbShake .38s linear 2; }
@keyframes cbConfetti { 0% { transform: translateY(0) rotate(0); opacity: 1; } 100% { transform: translateY(200px) rotate(540deg); opacity: .2; } }
.cb-confetti { animation: cbConfetti 1.15s ease-in forwards; }
@keyframes cbSparkle { 0% { opacity: 0; transform: scale(.4); } 40% { opacity: 1; transform: scale(1.25); } 100% { opacity: 0; transform: scale(.6) translateY(-8px); } }
.cb-sparkle { animation: cbSparkle .9s ease-out infinite; }
@keyframes cbSpiral { from { filter: brightness(1); } 50% { filter: brightness(1.35); } to { filter: brightness(1); } }
.cb-spiral { animation: cbSpiral .22s linear infinite; }
@keyframes cbTrailFade { 0% { opacity: .95; } 65% { opacity: .85; } 100% { opacity: 0; } }
.cb-trail { animation: cbTrailFade 1.8s ease-out forwards; }
@keyframes cbHop { 0% { transform: translate(-50%,-50%) scale(1); } 35% { transform: translate(-50%,-62%) scale(1.18); } 100% { transform: translate(-50%,-50%) scale(1); } }
.cb-hop { animation: cbHop .55s ease; transform: translate(-50%,-50%); }
.cb-btn:hover:not(:disabled) { filter: brightness(1.12); transform: translateY(-1px); }
.cb-btn:active:not(:disabled) { transform: translateY(2px); box-shadow: none !important; }
@keyframes cbPulse { 0%,100% { box-shadow: 0 0 14px #E3B23C55; } 50% { box-shadow: 0 0 30px #E3B23CBB; } }
.cb-pulse { animation: cbPulse 1.6s infinite; }
@keyframes cbSprIdle { 0%,100% { transform: translateY(0) scaleY(1); } 50% { transform: translateY(-1px) scaleY(1.025); } }
.cb-spr-idle { animation: cbSprIdle 2.4s ease-in-out infinite; }
@keyframes cbSprRun { 0% { transform: translateY(0) rotate(4deg) scaleY(.97); } 25% { transform: translateY(-9%) rotate(7deg) scaleY(1.03); } 50% { transform: translateY(0) rotate(4deg) scaleY(.97); } 75% { transform: translateY(-7%) rotate(1deg) scaleY(1.02); } 100% { transform: translateY(0) rotate(4deg) scaleY(.97); } }
.cb-spr-run { animation: cbSprRun .32s linear infinite; }
@keyframes cbSprThrow { 0% { transform: rotate(0); } 35% { transform: rotate(-12deg) translateX(-6%); } 55% { transform: rotate(10deg) translateX(5%) scale(1.04); } 100% { transform: rotate(0); } }
.cb-spr-throw { animation: cbSprThrow .9s cubic-bezier(.3,.1,.3,1) infinite; }
@keyframes cbSprCatch { 0%,100% { transform: translateY(0) scale(1); } 40% { transform: translateY(-16%) scale(1.05) rotate(-4deg); } 60% { transform: translateY(-14%) scale(1.05) rotate(-2deg); } }
.cb-spr-catch { animation: cbSprCatch .8s ease-in-out infinite; }
/* ---- MAYHEM '97 ---- */
.gd-flash { position: absolute; left: 0; top: 0; border-radius: 50%; background: radial-gradient(circle, #FFFFFF 0%, #FFF6C0 35%, #FFD23F00 70%); transform: translate(-50%,-50%) scale(.2); animation: gdFlash .35s ease-out forwards; mix-blend-mode: screen; }
@keyframes gdFlash { 0% { transform: translate(-50%,-50%) scale(.2); opacity: 1; } 100% { transform: translate(-50%,-50%) scale(7); opacity: 0; } }
.gd-fireball { position: absolute; left: 0; top: 0; border-radius: 50%; background: radial-gradient(circle, #FFFDE8 0%, #FFD23F 22%, #FF7A00 48%, #D7261E 68%, #5A0A0A00 76%); transform: translate(-50%,-50%) scale(0); animation: gdFire .8s cubic-bezier(.1,.8,.3,1) forwards; filter: blur(.4px); }
@keyframes gdFire { 0% { transform: translate(-50%,-50%) scale(0); opacity: 1; } 30% { transform: translate(-50%,-50%) scale(2.6); opacity: 1; } 70% { transform: translate(-50%,-62%) scale(3.1); opacity: .75; } 100% { transform: translate(-50%,-75%) scale(3.4); opacity: 0; } }
.gd-ring { position: absolute; left: 0; top: 0; border-radius: 50%; border: 4px solid #FFB000; box-shadow: 0 0 12px #FF7A00; transform: translate(-50%,-50%) scale(.3); animation: gdRing .6s ease-out forwards; }
@keyframes gdRing { 0% { transform: translate(-50%,-50%) scale(.3); opacity: 1; } 100% { transform: translate(-50%,-50%) scale(6) scaleY(.6); opacity: 0; border-width: 1px; } }
.gd-debris { position: absolute; left: 0; top: 0; animation: gdDebris .9s cubic-bezier(.15,.7,.4,1) forwards; box-shadow: 0 0 3px #000; }
@keyframes gdDebris { 0% { transform: translate(0,0) rotate(0); opacity: 1; } 70% { opacity: 1; } 100% { transform: translate(var(--dx), calc(var(--dy) + 60px)) rotate(400deg); opacity: 0; } }
.gd-smoke { position: absolute; left: 0; top: 0; border-radius: 50%; background: radial-gradient(circle, #6E6A66cc, #3A363300 70%); transform: translate(-50%,-50%) scale(.4); animation: gdSmoke 1.4s ease-out forwards; opacity: 0; }
@keyframes gdSmoke { 0% { opacity: 0; transform: translate(-50%,-50%) scale(.4); } 20% { opacity: .9; } 100% { opacity: 0; transform: translate(calc(-50% + var(--sx)), -190%) scale(2.6); } }
.gd-word { position: absolute; left: 0; top: -40px; transform: translate(-50%,-50%) rotate(-8deg) scale(0); font-family: Impact, sans-serif; letter-spacing: 2px; color: #FFE14A; white-space: nowrap; -webkit-text-stroke: 2px #7A1000; text-shadow: 3px 3px 0 #7A1000, 0 0 18px #FF7A00; animation: gdWord .9s cubic-bezier(.2,1.6,.4,1) forwards; }
@keyframes gdWord { 0% { transform: translate(-50%,-50%) rotate(-8deg) scale(0); opacity: 1; } 25% { transform: translate(-50%,-50%) rotate(-8deg) scale(1.35); } 45% { transform: translate(-50%,-50%) rotate(-5deg) scale(1); } 85% { opacity: 1; } 100% { transform: translate(-50%,-90%) rotate(-5deg) scale(1.05); opacity: 0; } }
.gd-screenflash { position: absolute; inset: 0; background: #FFF4D0; z-index: 7; pointer-events: none; animation: gdScreen .28s ease-out forwards; }
@keyframes gdScreen { 0% { opacity: .85; } 100% { opacity: 0; } }
.gd-float { animation: gdFloat 1.6s ease-in-out infinite; }
@keyframes gdFloat { 0%,100% { translate: 0 0; } 50% { translate: 0 -14px; } }
.gd-fire::before { content: ""; position: absolute; left: 12%; right: 12%; bottom: 4%; height: 70%; border-radius: 50% 50% 30% 30%; background: radial-gradient(ellipse at 50% 90%, #FFD23Fcc, #FF5A1F88 45%, transparent 72%); filter: blur(3px); animation: gdFlicker .18s steps(2) infinite; z-index: -1; }
.gd-fire { filter: drop-shadow(0 0 6px #FF7A00) drop-shadow(0 0 12px #FF3A00); }
@keyframes gdFlicker { 0% { transform: scaleY(1); opacity: .9; } 100% { transform: scaleY(1.18) translateY(-3px); opacity: 1; } }
.gd-fireball-ball { background: radial-gradient(circle, #FFF6B0, #FFB000 50%, #FF4A00) !important; box-shadow: 0 0 6px #FF7A00, 0 0 14px #FF3A00, -10px 0 12px #FF7A0099, -20px 0 16px #FF3A0055; }
.gd-logo { font-size: 20px; color: #FFE14A; -webkit-text-stroke: 1px #7A1000; text-shadow: 2px 2px 0 #7A1000, 0 0 14px #FF7A00AA; font-style: italic; }
.gd-modpill { font-size: 13px; color: #fff; padding: 4px 12px; border-radius: 20px; background: linear-gradient(90deg,#B3202C,#FF7A00); border: 2px solid #FFE14A; box-shadow: 0 0 12px #FF7A0088; animation: cbPulse 1.6s infinite; }
.gd-onfire { font-size: 15px; color: #FFE14A; text-shadow: 0 0 8px #FF3A00; animation: gdFlicker .3s steps(2) infinite alternate; }
.gd-nitro { box-shadow: inset 0 0 0 3px #FF3A00, inset 0 0 30px #FF3A0066; animation: cbBanner .6s steps(2) infinite; }
.gd-modbanner { position: absolute; left: 50%; top: 50%; z-index: 8; text-align: center; font-family: Impact, sans-serif; color: #FFE14A; padding: 10px 26px; background: linear-gradient(90deg, #00000000, #7A1000ee 15%, #B3202Cee 50%, #7A1000ee 85%, #00000000); -webkit-text-stroke: 1px #3A0000; text-shadow: 2px 2px 0 #3A0000; animation: gdBanner 2.6s cubic-bezier(.2,.9,.3,1) forwards; white-space: nowrap; }
@keyframes gdBanner { 0% { transform: translate(150%,-50%) skewX(-20deg); } 14% { transform: translate(-50%,-50%) skewX(-8deg); } 20% { transform: translate(-50%,-50%) skewX(0) scale(1.06); } 82% { transform: translate(-50%,-50%) scale(1); opacity: 1; } 100% { transform: translate(-250%,-50%) skewX(-20deg); opacity: 0; } }
@media (prefers-reduced-motion: reduce) { .gd-float, .gd-nitro, .gd-onfire, .gd-modpill { animation: none; } }
@media (prefers-reduced-motion: reduce) { .cb-spr-idle, .cb-spr-run, .cb-spr-throw, .cb-spr-catch { animation: none; } }
@media (prefers-reduced-motion: reduce) { .cb-slam, .cb-pulse, .cb-die, .cb-banner, .cb-shake, .cb-confetti, .cb-sparkle, .cb-spiral, .cb-bloom { animation: none; } }
`;

/* ============================ APP ============================ */
export default function App({ variant = "classic" }) {
  const GD3D = variant === "mayhem3d"; // Mayhem '97 rules + the 3D polygon field
  const MAYHEM = variant === "mayhem" || GD3D;
  const [screen, setScreen] = useState("title");
  const [playerTeam, setPlayerTeam] = useState(null);
  const [aiTeam, setAiTeam] = useState(null);
  const [mode, setMode] = useState("quick");
  const [staked, setStaked] = useState([]);
  // ZANY: random modifier each drive (take what you get), only the ones you pick, or none at all
  const [zany, setZany] = useState({ mode: "random", picks: MAYHEM_MODS.map((m) => m.id) });
  const [aiStaked, setAiStaked] = useState([]);
  const [g, setG] = useState(null);
  const [sel, setSel] = useState({});
  const [expandedSlot, setExpandedSlot] = useState(null);
  const logRef = useRef(null);
  useEffect(() => { const s = document.createElement("style"); s.textContent = CSS; document.head.appendChild(s); return () => s.remove(); }, []);

  CB_AWAY_TEAM = aiTeam; // machine wears the white AWAY kit
  GD = MAYHEM && g && g.mod ? g.mod : null;
  const drivesPerQtr = mode === "quick" ? 2 : 4;
  const T = (id) => TEAMS[id];

  function newGame() {
    const first = Math.random() < 0.5 ? playerTeam : aiTeam;
    setG({
      score: { [playerTeam]: 0, [aiTeam]: 0 }, qtr: 1, driveNum: 1, halfDrive: 0,
      possession: first, other: first === playerTeam ? aiTeam : playerTeam,
      spot: 0, line: 0, down: 1, phase: "penroll",
      penNums: {}, sctx: null,
      reveal: null, aiCommit: null, chase: null,
      chits: { [playerTeam]: [...staked], [aiTeam]: [...aiStaked] }, usedChits: [],
      ot: false, otPoss: 0, playerRuns: 1, playerPasses: 1,
      mod: null, modKey: 0, streak: {},
      driveReason: null, driveOpts: null,
      log: [{ t: "sys", m: `COIN FLIP — ${T(first).city} receives. The machine is already studying your habits.` }],
      stats: { plays: 0, tds: 0, tos: 0,
        passAtt: 0, passComp: 0, passYds: 0, passTD: 0, incompletions: 0,
        wrYds: 0, yac: 0, rbYds: 0, sacksTaken: 0, intThrown: 0 },
    });
    setSel({}); setExpandedSlot(null);
    setScreen("game");
  }

  if (screen === "title") return <><Title mayhem={MAYHEM} gd3d={GD3D} onPlay={() => setScreen("select")} /><HelpFab /></>;
  if (screen === "select") return <><Select {...{ playerTeam, setPlayerTeam, aiTeam, setAiTeam, mode, setMode }} onNext={() => { const pool = CHITS.map((c) => c.tag); const ai = []; while (ai.length < 2) { const p = pool[Math.floor(Math.random() * pool.length)]; if (!ai.includes(p)) ai.push(p); } setAiStaked(ai); setScreen("stake"); }} /><HelpFab /></>;
  if (screen === "stake") return <><Stake {...{ staked, setStaked, aiTeam }} zany={MAYHEM ? zany : null} setZany={setZany} onStart={newGame} /><HelpFab /></>;
  if (screen === "final") return <><Final {...{ g, playerTeam, aiTeam }} onAgain={() => { setStaked([]); setScreen("select"); }} /><HelpFab /></>;

  const isPlayerOff = g.possession === playerTeam;
  const offT = T(g.possession), defT = T(g.other);
  const log = (m, t = "play") => g.log.unshift({ t, m });
  const hasChit = (team, tag) => g.chits[team].includes(tag);
  const markUsed = (team, tag) => { if (!g.usedChits.find((u) => u.team === team && u.tag === tag)) g.usedChits.push({ team, tag }); };
  const push = () => setG({ ...g });
  // every field animation carries the dice that decided it, so the 3D field can act out
  // exactly that result and the broadcast graphics can show the rolls
  const cardLite = (c) => (c ? { name: c.name, kind: c.kind, pos: c.pos, diff: c.diff } : null);
  const setAnim = (type, extra = {}) => {
    const rv = g.reveal;
    g.fieldAnim = {
      id: Date.now() + Math.random(), ts: Date.now(), type, from: g.spot, to: g.spot,
      off: g.possession, def: g.other, down: g.down, toGo: Math.max(0, TO_GAIN - (g.spot - g.line)),
      dice: rv && rv.dice ? rv.dice.map((x) => ({ ...x })) : [],
      snap: rv && rv.rolls ? { ...rv.rolls, oB: rv.oB, dB: rv.dB } : null,
      playType: rv && rv.play ? rv.play.type : null, depth: rv && rv.play ? rv.play.depth ?? null : null,
      playerOff: isPlayerOff, aiGuess: isPlayerOff && g.aiCommit ? g.aiCommit.guess || null : null,
      cast: rv && rv.offTrio ? { blk: cardLite(rv.offTrio[0]), qb: cardLite(rv.offTrio[1]), sk: cardLite(rv.offTrio[2]), d: (rv.defTrio || []).map(cardLite) } : null,
      ...extra,
    };
  };
  const animFresh = () => g.fieldAnim && Date.now() - (g.fieldAnim.ts || 0) < 40;

  /* ---------- slots (slot field on every card) ---------- */
  const offSlots = (t) => ({
    BLOCKER: t.offense.filter((c) => c.slot === "BLK"),
    QB: t.offense.filter((c) => c.slot === "QB"),
    SKILL: t.offense.filter((c) => c.slot === "SKL" || c.slot === "QB"),
  });
  const defSlots = (t) => ({
    LINE: t.defense.filter((c) => c.slot === "LINE"),
    BACKER: t.defense.filter((c) => c.slot === "LB"),
    BACK: t.defense.filter((c) => c.slot === "DB"),
  });

  function offBonus(trio, play) {
    const [blk, qb, sk] = trio;
    let add = blk.diff + qb.diff + (sk === qb ? 0 : sk.diff);
    if (play.type === "run") add += (sk.ab.osrRun || 0) + (blk.ab.osrRun || 0);
    else add += (qb.ab.osrPass || 0) + (blk.ab.osrPass || 0) + (sk.ab.osrPass || 0);
    // NEW · Block And Go — TE credited +10 osrPass when deployed in the blocker slot
    if (blk.ab.blockGo) add += 10;
    if (hasChit(g.possession, "keg") && blk.slot === "BLK" && !blk.pos.startsWith("FB")) { add += 10; markUsed(g.possession, "keg"); }
    if (hasChit(g.possession, "can") && (qb.pos === "QB1" || sk.pos === "QB1")) { add += 10; markUsed(g.possession, "can"); }
    if (hasChit(g.possession, "dozer") && play.type === "run" && sk.pos.startsWith("FB")) { add += 20; markUsed(g.possession, "dozer"); }
    return OFF_EDGE + Math.min(STACK_CAP, add);
  }
  function defBonus(trio, play, offTrio) {
    let add = trio.reduce((s, c) => s + c.diff, 0);
    const orbital = play.type === "pass" && offTrio[1].ab.skyDrop; // WISELAKE UPLINK: you cannot read a ball that comes from space
    trio.forEach((c) => { add += play.type === "run" ? (c.ab.dsrRun || 0) : (orbital ? 0 : (c.ab.dsrPass || 0)); });
    offTrio.forEach((c) => { add -= c.ab.dsrPen || 0; });
    if (play.type === "pass") add -= offTrio[1].ab.deadEye || 0;
    // NEW · Thread The Needle — 1st-half passer halves DB (CB/SS/FS) contribution
    if (play.type === "pass" && offTrio[1].ab.thread && g.qtr <= 2 && !g.ot) {
      trio.forEach((c) => { if (c.slot === "DB") add -= Math.floor(c.diff / 2); });
    }
    // NEW · Bearhug — El Oso in the wall shaves the run
    if (play.type === "run") trio.forEach((c) => { if (c.ab.bearhug) add -= 4; });
    if (hasChit(g.other, "trough")) { add += 10; markUsed(g.other, "trough"); }
    return Math.min(STACK_CAP, add);
  }

  /* ---------- AI ---------- */
  function aiPickDef() {
    const s = defSlots(defT);
    const runProb = g.playerRuns / (g.playerRuns + g.playerPasses);
    const expectRun = Math.random() < runProb;
    const by = (arr, key) => [...arr].sort((a, b) => (b.diff + (b.ab[key] || 0) * 1.5) - (a.diff + (a.ab[key] || 0) * 1.5))[0];
    return { trio: [by(s.LINE, expectRun ? "dsrRun" : "sackB"), by(s.BACKER, expectRun ? "dsrRun" : "dsrPass"), by(s.BACK, expectRun ? "dsrRun" : "dsrPass")], guess: expectRun ? "RUN" : "PASS" };
  }
  function aiPickOff() {
    const t = offT, s = offSlots(t);
    const run = Math.random() < t.tendency.run;
    const qbs = [...s.QB].sort((a, b) => b.diff - a.diff);
    const qb = qbs[Math.random() < 0.78 ? 0 : Math.min(1, qbs.length - 1)];
    let sk, play;
    if (run) {
      sk = t.offense.find((c) => c.pos === "RB1") || s.SKILL.find((c) => c.slot === "SKL");
      play = { type: "run" };
    } else {
      const depth = Math.random() < t.tendency.deep ? (Math.random() < 0.5 ? 2 : 1) : 0;
      const recvs = s.SKILL.filter((c) => c !== qb && c.pct);
      const top = [...recvs].sort((a, b) => b.pct[depth] - a.pct[depth]);
      sk = top[Math.floor(Math.random() * Math.min(3, top.length))] || recvs[0];
      play = { type: "pass", depth, target: sk };
    }
    const blk = [...s.BLOCKER].sort((a, b) => (b.diff + (play.type === "run" ? (b.ab.osrRun || 0) : (b.ab.osrPass || 0))) - (a.diff + (play.type === "run" ? (a.ab.osrRun || 0) : (a.ab.osrPass || 0))))[0];
    return { trio: [blk, qb, sk], play };
  }

  /* ---------- resolve: v3.1 tap-to-roll state machine ----------
     beginSnap: penalty d20 check -> reveal cards -> player TAPS their own
     percentile die (OSD on offense / DSD on defense); AI die auto-rolls.
     Outcome dice (ROD/POD/CATCH offense-owned, DOD defense-owned) are tapped
     when yours, auto-rolled when the machine's. */
  function beginSnap(offTrio, play, defTrio) {
    g.stats.plays++;
    if (isPlayerOff) { play.type === "run" ? g.playerRuns++ : g.playerPasses++; }
    // --- yellow d20 penalty check (both sidelines roll every snap) ---
    const yo = d(20), yd = d(20);
    const nums = [g.penNums[playerTeam], g.penNums[aiTeam]];
    let oB = offBonus(offTrio, play), dB = defBonus(defTrio, play, offTrio);
    if (GD) { oB += GD.oB || 0; dB += GD.dB || 0; }
    if (MAYHEM && (g.streak[g.possession] || 0) >= 3) oB += 5; // ON FIRE
    g.reveal = { offTrio, defTrio, play, rolls: null, oB, dB, dice: [] };
    if (nums.includes(yo)) {
      g.reveal.dice.push({ k: "PEN", v: yo, sub: "OFF FLAG" });
      const k = d(3);
      const pen = k === 1 ? ["False Start", -5] : k === 2 ? ["Holding", -10] : ["Pass Interference", -15];
      log(`FLAG! Yellow d20 lands ${yo} — ${pen[0]} on ${offT.city}, ${pen[1]}m. The play is dead. The crowd boos in cursive.`, "flag");
      setAnim("flag", { res: "flag", label: `${pen[0].toUpperCase()} · OFFENSE`, gain: pen[1], flagSide: "off", flagKind: k });
      advanceDown(pen[1]); push(); return;
    }
    if (nums.includes(yd)) {
      g.reveal.dice.push({ k: "PEN", v: yd, sub: "DEF FLAG" });
      const k = d(3);
      const pen = k === 1 ? ["Offside", 5, false] : k === 2 ? ["Holding", 10, false] : ["Pass Interference", 15, true];
      log(`FLAG! Yellow d20 lands ${yd} — ${pen[0]} on ${defT.city}, +${pen[1]}m free${pen[2] ? " and an AUTOMATIC FIRST DOWN" : ""}.`, "flag");
      setAnim("flag", { res: "flag", label: `${pen[0].toUpperCase()} · DEFENSE${pen[2] ? " · AUTO 1ST DOWN" : ""}`, gain: pen[1], flagSide: "def", flagKind: k });
      if (pen[2]) { g.spot = Math.min(FIELD - 1, g.spot + pen[1]); g.down = 1; g.line = g.spot; g.phase = "postReveal"; push(); return; }
      advanceDown(pen[1]); push(); return;
    }
    g.sctx = { offTrio, play, defTrio, oB, dB, stage: "SNAP" };
    g.phase = "tapRoll";
  }
  const dieOwnedByPlayer = (stage) => {
    if (stage === "SNAP") return true; // you always hold a percentile die at the snap
    if (stage === "DOD") return !isPlayerOff;
    return isPlayerOff; // ROD / POD / CATCH belong to the offense
  };
  const stageDieKind = (stage) => stage === "SNAP" ? (isPlayerOff ? "OSD" : "DSD") : stage;
  function tapRoll() {
    const s = g.sctx; if (!s) return;
    if (s.stage === "SNAP") {
      let ro = d100(), rd = d100();
      while (ro + s.oB === rd + s.dB) { ro = d100(); rd = d100(); }
      s.ro = ro; s.rd = rd; s.o = ro + s.oB; s.d = rd + s.dB; s.win = s.o > s.d;
      g.reveal.rolls = { win: s.win, o: s.o, d: s.d };
      if (MAYHEM) {
        const k = g.possession, prev = g.streak[k] || 0;
        g.streak[k] = s.win ? prev + 1 : 0;
        if (s.win && prev + 1 === 3) log(`🔥 ${offT.city.toUpperCase()} IS ON FIRE! +5 at the snap until they cool off.`, "score");
        if (!s.win && prev >= 3) log(`🧯 ${offT.city} has been extinguished.`, "bad2");
      }
      g.reveal.dice.push({ k: "OSD", v: ro, sub: `+${s.oB}` }, { k: "DSD", v: rd, sub: `+${s.dB}` });
      log(s.win ? `Snap won ${s.o}–${s.d} — the play is ALIVE!` : `Snap lost ${s.o}–${s.d} — the wall answers.`, s.win ? "good" : "bad2");
      s.stage = s.win ? (s.play.type === "run" ? "ROD" : "POD") : "DOD";
      if (!dieOwnedByPlayer(s.stage)) { autoOutcome(); return; }
      return; // wait for next tap
    }
    rollOutcome(s.stage);
  }
  function autoOutcome() { rollOutcome(g.sctx.stage); }
  function rollOutcome(stage) {
    const s = g.sctx;
    if (stage === "ROD") { s.rod = d(8); g.reveal.dice.push({ k: "ROD", v: s.rod }); finishSnap(); return; }
    if (stage === "POD") { s.pod = d(8); g.reveal.dice.push({ k: "POD", v: s.pod }); afterPod(); return; }
    if (stage === "DOD") { s.dd = d(6); g.reveal.dice.push({ k: "DOD", v: s.dd }); finishSnap(); return; }
    if (stage === "CATCH") { s.cr = d100(); g.reveal.dice.push({ k: "CATCH", v: s.cr, sub: `vs ${s.compl}%` }); finishSnap(); return; }
  }
  function afterPod() {
    const s = g.sctx;
    const { offTrio, play } = s; const qb = offTrio[1], sk = offTrio[2];
    const primaryDef = play.type === "run" ? s.defTrio[0] : s.defTrio[2];
    if (s.pod === 1 && qb.ab.skyDrop) {
      log(`POD 1 — but this ball came from ORBIT. It simply thuds down out of the sky, unpickable, five meters from anyone. The Lake recalibrates. Incomplete.`, "play");
      setAnim("incomplete", { to: Math.min(FIELD, g.spot + 14), sky: true, res: "skyinc", label: "FROM ORBIT · UNCATCHABLE · INCOMPLETE", gain: 0 });
      g.sctx = null; advanceDown(0); return;
    }
    if (s.pod === 1) {
      const tk = takeaway(primaryDef.diff + (primaryDef.ab.intB || 0), qb.diff);
      if (tk.taken) { g.stats.tos++; if (isPlayerOff) g.stats.intThrown++, g.stats.passAtt++; log(`POD 1 — INTERCEPTED by ${primaryDef.name}! ${qb.name} would like a word with his arm.`, "bad"); setAnim("int", { to: Math.min(FIELD, g.spot + 14), res: "int", label: `INTERCEPTED BY ${primaryDef.name.toUpperCase()}`, tk: { dr: tk.dr, or: tk.or, taken: true }, picker: cardLite(primaryDef) }); g.sctx = null; endDrive("int"); return; }
      log(`The ball hangs… and DROPS. ${primaryDef.name} will see that one at 3 a.m. Incomplete.`, "play");
      setAnim("incomplete", { to: Math.min(FIELD, g.spot + 14), res: "droppedpick", label: `${primaryDef.name.toUpperCase()} DROPS THE PICK · INCOMPLETE`, tk: { dr: tk.dr, or: tk.or, taken: false }, gain: 0, picker: cardLite(primaryDef) });
      if (isPlayerOff) g.stats.incompletions++, g.stats.passAtt++;
      g.sctx = null; advanceDown(0); return;
    }
    if (s.pod === 6) {
      const c2 = contest(s.oB, s.dB);
      g.reveal.dice.push({ k: "DUEL", v: c2.o, sub: `vs ${c2.d}` });
      if (!c2.win) { log(`CONTESTED BALL — broken up (${c2.o} vs ${c2.d})! Both players file complaints.`, "play"); setAnim("incomplete", { to: Math.min(FIELD, g.spot + 14), res: "breakup", label: "CONTESTED BALL · BROKEN UP", gain: 0, duel: { o: c2.o, d: c2.d } }); g.sctx = null; advanceDown(0); return; }
      log(`CONTESTED BALL — ${sk.name} RIPS IT AWAY (${c2.o} vs ${c2.d})!`, "good");
      s.contested = { o: c2.o, d: c2.d };
    }
    let compl = (sk.pct ? sk.pct[play.depth] : 30) + OPEN_RECEIVER + (GD ? GD.compl || 0 : 0);
    if (hasChit(g.possession, "weaver")) { compl += 10; markUsed(g.possession, "weaver"); }
    if ((s.o - s.d) >= BURN_MARGIN) {
      log(`COVERAGE BURNED (won by ${s.o - s.d})! ${sk.name} is ALONE out there. Automatic catch.`, "good");
      compl = 999;
    }
    s.compl = compl; s.stage = "CATCH";
    if (!dieOwnedByPlayer("CATCH")) { autoOutcome(); }
  }
  function finishSnap() {
    const s = g.sctx; g.sctx = null;
    const { offTrio, play, defTrio } = s;
    const [blk, qb, sk] = offTrio;
    const primaryDef = play.type === "run" ? defTrio[0] : defTrio[2];
    if (s.win) {
      if (play.type === "run") {
        const rod = s.rod;
        if (rod === 1) {
          const tk = takeaway(primaryDef.diff + (primaryDef.ab.intB || 0), sk.diff);
          if (tk.taken) { g.stats.tos++; log(`ROD 1 — FUMBLE! ${defT.city} rips it out (${tk.dr} vs ${tk.or})! The crowd makes a sound like a kettle.`, "bad"); setAnim("fumble", { res: "fumble", label: `FUMBLE · ${defT.city.toUpperCase()} BALL`, tk: { dr: tk.dr, or: tk.or, taken: true } }); endDrive("fumble"); return; }
          log(`Fumble scare — ${sk.name} hugs the ball like it owes him money. No gain.`, "play");
          setAnim("run", { res: "scare", label: "FUMBLE SCARE · HELD ON · NO GAIN", gain: 0, tk: { dr: tk.dr, or: tk.or, taken: false }, starName: sk.name, carrierKind: sk.kind });
          advanceDown(0); return;
        }
        let gain = [0, 0, shortGain(), shortGain(), longGain(), shortGain(), shortGain(), longGain(), longGain()][rod];
        const note = ["", "", "short gain", "BROKEN TACKLE", "LONG GAIN", "STIFF-ARM", "short gain", "LONG GAIN", "HURDLE"][rod];
        let quick = false;
        if (sk.ab.quick && (rod === 2 || rod === 6)) { const ex = shortGain(); gain += ex; quick = true; log(`QUICK! Bonus burst +${ex}m.`, "good"); }
        if (isPlayerOff && sk.pos && sk.pos.startsWith("RB")) g.stats.rbYds += gain;
        log(`${sk.name} behind ${blk.name} — ${note}, +${gain}m!`, "good");
        let mine = false;
        if (GD && GD.landmine && d(6) >= 5) { gain += 10; mine = true; log(`💣 LANDMINE! The turf detonates under ${sk.name}. Blasted +10m downfield!`, "good"); }
        setAnim("run", { from: g.spot, to: Math.min(FIELD, g.spot + gain), margin: s.o - s.d, star: !!sk.elite, starName: sk.name, carrierKind: sk.kind, boom: mine ? "mine" : null,
          res: "run", move: ["", "", "short", "broken", "long", "stiff", "short", "long", "hurdle"][rod], quick, gain, label: `${note.toUpperCase()}${quick ? " + QUICK BURST" : ""}${mine ? " + LANDMINE" : ""}` });
        startChase(sk, gain, "run");
      } else {
        const pod = s.pod, compl = s.compl, cr = s.cr;
        if (cr > compl) { if (isPlayerOff) g.stats.incompletions++, g.stats.passAtt++; log(`${qb.name} → ${sk.name} (${["10m", "20m", "20+m"][play.depth]}): ${cr} vs ${compl}% — INCOMPLETE. The ball had other plans.`, "play"); setAnim("incomplete", { to: Math.min(FIELD, g.spot + 14), res: "inc", label: `CATCH ROLL ${cr} vs ${compl}% · INCOMPLETE`, gain: 0, starName: sk.name, carrierKind: sk.kind }); advanceDown(0); return; }
        let gain = play.depth === 0 ? shortGain() : play.depth === 1 ? longGain() : longGain() + 10;
        const bonus = pod === 5 ? " STIFF-ARM!" : pod === 7 ? " SPECTACULAR CATCH!" : pod === 8 ? " HURDLE!" : "";
        log(`${qb.name} → ${sk.name}: ${cr} vs ${compl}% — CAUGHT, +${gain}m!${bonus}`, "good");
        let mine = false;
        if (GD && GD.landmine && d(6) >= 5) { gain += 10; mine = true; log(`💣 LANDMINE! ${sk.name} steps on one after the catch. Launched +10m!`, "good"); }
        setAnim("pass", { from: g.spot, to: Math.min(FIELD, g.spot + gain), margin: s.o - s.d, star: !!sk.elite, starName: sk.name, carrierKind: sk.kind, burned: compl > 100, sky: !!qb.ab.skyDrop, boom: mine ? "mine" : null,
          res: "catch", move: s.contested ? "contested" : pod === 5 ? "stiff" : pod === 7 ? "spectacular" : pod === 8 ? "hurdle" : "", gain,
          label: `${compl > 100 ? "COVERAGE BURNED · AUTOMATIC CATCH" : `CATCH ROLL ${cr} vs ${compl}% · CAUGHT`}${s.contested ? " · CONTESTED" : ""}${bonus ? " ·" + bonus.replace("!", "") : ""}${mine ? " · LANDMINE" : ""}` });
        if (hasChit(g.possession, "jets") && sk.pos === "WR1") { gain += 10; markUsed(g.possession, "jets"); log("JETS! +10 bonus meters. He left a vapor trail.", "good"); }
        if (isPlayerOff) {
          g.stats.passAtt++; g.stats.passComp++; g.stats.passYds += gain;
          if (sk.pos && sk.pos.startsWith("WR")) g.stats.wrYds += gain;
        }
        startChase(sk, gain, "pass");
      }
    } else {
      const dd = s.dd;
      if (dd === 1) { const loss = play.type === "pass" ? d(10) + (primaryDef.ab.sackB ? 2 : 0) : 5; if (isPlayerOff && play.type === "pass") g.stats.sacksTaken++, g.stats.passAtt++; log(play.type === "pass" ? `SACK! ${defTrio[0].name} arrives with paperwork. -${loss}m.` : `Swallowed in the backfield. -5m.`, "bad2");
        if (play.type === "pass") setAnim("sack", { margin: s.d - s.o, res: "sack", label: `SACKED BY ${defTrio[0].name.toUpperCase()}`, gain: -loss, to: Math.max(1, g.spot - loss) });
        else setAnim("run", { res: "tfl", label: "SWALLOWED IN THE BACKFIELD", gain: -5, to: Math.max(1, g.spot - 5), starName: sk.name, carrierKind: sk.kind });
        advanceDown(-loss); return; }
      if (dd === 2 || dd === 6) { log(`STUFFED at the line. The wall files this under 'correspondence.'`, "bad2"); setAnim(play.type === "pass" ? "pass" : "run", { res: "stuff", label: play.type === "pass" ? "CHECKDOWN STUFFED · NO GAIN" : "STUFFED AT THE LINE · NO GAIN", gain: 0, starName: sk.name, carrierKind: sk.kind }); advanceDown(0); return; }
      if (dd === 3) {
        const tk = takeaway(s.dB + (primaryDef.ab.intB || 0), s.oB - OFF_EDGE);
        if (tk.taken) { g.stats.tos++; if (isPlayerOff && play.type === "pass") g.stats.intThrown++, g.stats.passAtt++; log(`TAKEAWAY! ${primaryDef.name} ${play.type === "pass" ? "INTERCEPTS" : "FORCES THE FUMBLE"} (${tk.dr} vs ${tk.or})! The Dragonfly saw it coming.`, "bad"); setAnim(play.type === "pass" ? "int" : "fumble", { to: Math.min(FIELD, g.spot + 10), res: play.type === "pass" ? "int" : "fumble", label: play.type === "pass" ? `INTERCEPTED BY ${primaryDef.name.toUpperCase()}` : `FORCED FUMBLE · ${defT.city.toUpperCase()} BALL`, tk: { dr: tk.dr, or: tk.or, taken: true }, picker: cardLite(primaryDef) }); endDrive("int"); return; }
        log(`Takeaway chance — batted down (${tk.dr} vs ${tk.or}). Merely a stop.`, "bad2");
        setAnim(play.type === "pass" ? "incomplete" : "run", { res: play.type === "pass" ? "batted" : "stuff", strip: play.type !== "pass", label: play.type === "pass" ? "BATTED DOWN AT THE LINE" : "STRIP ATTEMPT · HELD ON · NO GAIN", gain: 0, tk: { dr: tk.dr, or: tk.or, taken: false }, starName: sk.name, carrierKind: sk.kind });
        advanceDown(0); return;
      }
      if (dd === 4) {
        if (play.type === "pass") {
          const loc = -d(10);
          const tk = takeaway(s.dB, s.oB - OFF_EDGE);
          if (tk.taken) { g.stats.tos++; log(`STRIP SACK! ${defT.city} recovers at ${loc}m! Somebody alert the hymnal.`, "bad"); setAnim("sack", { res: "stripsack", lost: true, label: `STRIP SACK · ${defT.city.toUpperCase()} RECOVERS`, gain: loc, tk: { dr: tk.dr, or: tk.or, taken: true } }); endDrive("fumble", { move: loc }); return; }
          log(`STRIP SACK — scramble! Offense falls on it at ${loc}m. Everyone screams appropriately.`, "bad2"); setAnim("sack", { res: "stripsack", lost: false, label: "STRIP SACK · OFFENSE FALLS ON IT", gain: loc, to: Math.max(1, g.spot + loc), tk: { dr: tk.dr, or: tk.or, taken: false } }); advanceDown(loc); return;
        }
        log(`Stuffed on the run. Nothing there but regret.`, "bad2"); setAnim("run", { res: "stuff", label: "STUFFED · NO GAIN", gain: 0, starName: sk.name, carrierKind: sk.kind }); advanceDown(0); return;
      }
      log(`Dragged down for -3m by ${defTrio[1].name}.`, "bad2");
      setAnim(play.type === "pass" ? "sack" : "run", { res: play.type === "pass" ? "scramble" : "tfl", label: `DRAGGED DOWN BY ${defTrio[1].name.toUpperCase()}`, gain: -3, to: Math.max(1, g.spot - 3), starName: sk.name, carrierKind: sk.kind });
      advanceDown(-3); return;
    }
  }

  /* ---------- chase ---------- */
  function startChase(carrier, gain, kind) {
    g.chase = { carrier, gain, steps: 0, kind: kind || null, baseGain: gain, breaks: 0, base: g.fieldAnim };
    if (g.spot + gain >= FIELD) { finishChase(true); return; }
    if (isPlayerOff) { if (g.fieldAnim) g.fieldAnim.pending = true; g.phase = "chase"; return; }
    let alive = true;
    while (alive && g.spot + g.chase.gain < FIELD && g.chase.steps < 6) {
      if (PURSUIT * (g.chase.steps + 1) > 14 && Math.random() < 0.6) break;
      alive = chaseStep();
      if (alive === null) return;
    }
    if (g.chase) finishChase(g.spot + g.chase.gain >= FIELD);
  }
  function chaseStep() {
    const ch = g.chase; ch.steps++;
    const defd = defT.defense[Math.floor(Math.random() * defT.defense.length)];
    // NEW · CANONBALL — carrier bowls over the wall, every pursuer is -8 in the 1:1
    const canon = ch.carrier.ab.canonball ? 8 : 0;
    const pursuit = Math.max(0, PURSUIT + (GD ? GD.pursuit || 0 : 0));
    const c = contest(ch.carrier.diff + (ch.carrier.ab.osr11 || 0) + OFF_EDGE / 2, defd.diff + pursuit * ch.steps - canon);
    if (canon && ch.steps === 1) log(`CANONBALL! ${ch.carrier.name} lowers the shoulder — the whole pursuit gives way.`, "good");
    if (!c.win) {
      if (ch.steps === 1 && d(6) === 3) {
        const tk = takeaway(defd.diff + (defd.ab.intB || 0), ch.carrier.diff);
        if (tk.taken) { g.stats.tos++; log(`BIG HIT by ${defd.name} — FORCED FUMBLE, ${defT.city} ball!`, "bad"); chaseAnim("tackle", { fumble: true, label: `BIG HIT BY ${defd.name.toUpperCase()} · FORCED FUMBLE`, pursuit: c, tk: { dr: tk.dr, or: tk.or, taken: true }, tackler: cardLite(defd) }); g.spot = Math.min(FIELD - 1, g.spot + ch.gain); endDrive("fumble"); return null; }
        log(`${defd.name} goes for the strip — ${ch.carrier.name} holds on! Down after +${ch.gain}m.`, "play");
        chaseAnim("tackle", { strip: true, label: `STRIP ATTEMPT BY ${defd.name.toUpperCase()} · HELD ON`, pursuit: c, tk: { dr: tk.dr, or: tk.or, taken: false }, tackler: cardLite(defd) });
      } else { log(`${defd.name} drags him down (pursuit +${pursuit * ch.steps}). Total +${ch.gain}m.`, "play"); chaseAnim("tackle", { label: `TACKLED BY ${defd.name.toUpperCase()}`, pursuit: c, tackler: cardLite(defd) }); }
      finishChase(false); return false;
    }
    const rod = d(8);
    if (rod === 1) { log(`${ch.carrier.name} dragged down mid-juke. +${ch.gain}m total.`, "play"); chaseAnim("tackle", { label: "DRAGGED DOWN MID-JUKE", pursuit: c, rod: 1, tackler: cardLite(defd) }); finishChase(false); return false; }
    const extra = [0, 0, shortGain(), shortGain() + 2, longGain(), shortGain(), shortGain(), longGain(), longGain()][rod];
    ch.gain += extra;
    if (isPlayerOff && extra > 0) {
      if (ch.kind === "pass") { g.stats.yac += extra; g.stats.passYds += extra; if (ch.carrier.pos && ch.carrier.pos.startsWith("WR")) g.stats.wrYds += extra; }
      else if (ch.kind === "run" && ch.carrier.pos && ch.carrier.pos.startsWith("RB")) g.stats.rbYds += extra;
    }
    log(`${ch.carrier.name} BREAKS FREE (+${extra}m)!${FIELD - g.spot - ch.gain > 0 ? ` ${FIELD - g.spot - ch.gain}m to glory…` : ""}`, "good");
    ch.breaks++;
    chaseAnim("breakfree", { from: Math.max(1, g.spot + ch.gain - extra), to: Math.min(FIELD, g.spot + ch.gain), extra, pursuit: c, rod, tackler: cardLite(defd), label: "BREAKS FREE", pending: true });
    if (g.spot + ch.gain >= FIELD) { finishChase(true); return null; }
    return true;
  }
  // the chase on the field: step by step when it's your ball, one combined play for the machine
  function chaseAnim(res, extra) {
    const ch = g.chase; if (!ch) return;
    const c = ch.carrier;
    const pursuitDie = extra.pursuit ? { k: "CHASE", v: extra.pursuit.o, sub: `vs ${extra.pursuit.d}` } : null;
    if (isPlayerOff) {
      const dice = [pursuitDie, extra.rod ? { k: "ROD", v: extra.rod } : null].filter(Boolean);
      g.fieldAnim = { id: Date.now() + Math.random(), ts: Date.now(), type: "run", res, from: extra.from ?? g.spot + ch.gain, to: extra.to ?? g.spot + ch.gain,
        off: g.possession, def: g.other, starName: c.name, carrierKind: c.kind, chase: true, carrierKey: ch.kind === "pass" ? "rec" : "rb", dice,
        cast: ch.base && ch.base.cast, gain: extra.extra ?? 0, ...extra };
      if (g.fieldAnim.from === g.fieldAnim.to && res === "breakfree") g.fieldAnim.from = g.fieldAnim.to - 1;
    } else if (ch.base) {
      // fold the machine's whole chase into the one play: more meters, broken tackles, how it ends
      ch.base.to = Math.min(FIELD, ch.base.from + ch.gain);
      ch.base.gain = ch.gain; ch.base.breaks = ch.breaks;
      if (pursuitDie) ch.base.dice = [...(ch.base.dice || []), pursuitDie];
      if (extra.rod) ch.base.dice = [...ch.base.dice, { k: "ROD", v: extra.rod, chase: true }];
      if (res === "tackle") { ch.base.endLabel = extra.label; if (extra.fumble) ch.base.chaseFumble = true; if (extra.strip) ch.base.chaseStrip = true; }
      if (ch.base.baseLabel == null) ch.base.baseLabel = ch.base.label || "";
      ch.base.label = ch.base.baseLabel + (ch.breaks ? ` · ${ch.breaks} BROKEN TACKLE${ch.breaks > 1 ? "S" : ""}` : "");
    }
  }
  function finishChase(td) {
    if (!g.chase) return;
    if (td && isPlayerOff && g.chase.kind === "pass") g.stats.passTD++;
    g.spot = Math.min(FIELD, Math.max(1, g.spot + g.chase.gain));
    g.chase = null;
    if (td || g.spot >= FIELD) { scoreTD(); return; }
    advanceDown(0, true);
  }

  const lastHalf = () => g.qtr === 2 && g.driveNum === drivesPerQtr;
  const lastGame = () => g.qtr === 4 && g.driveNum === drivesPerQtr;

  function scoreTD() {
    g.stats.tds++;
    let pts = 6;
    if (!g.ot && lastHalf()) pts = 8;
    if (!g.ot && lastGame()) pts = 10;
    g.score[g.possession] += pts;
    log(`TOUCHDOWN ${offT.city.toUpperCase()}! ${pts} POINTS${pts > 6 ? " — CLUTCH!" : ""} Lavish celebrations are encouraged and, in fact, occurring.`, "score");
    if (animFresh() && ["run", "pass"].includes(g.fieldAnim.type)) Object.assign(g.fieldAnim, { td: true, to: FIELD, pts, pending: false });
    else setAnim("td", { from: Math.max(1, g.spot - 14), to: FIELD - 3, star: true, res: "td", pts });
    g.phase = "pat"; g.reveal = null;
    if (!isPlayerOff) { const diff = g.score[g.other] - g.score[g.possession]; doPAT(Math.abs(diff) === 2 || Math.random() < 0.12 ? 2 : 1); }
  }
  function doPAT(kind) {
    if (kind === 1) {
      const good = hasChit(g.possession, "toe") ? (markUsed(g.possession, "toe"), true) : Math.random() < 0.85;
      good ? (g.score[g.possession] += 1, log("Extra point is GOOD.", "score")) : log("XP is WIDE. The kicker eats the Staff Meal tonight.", "bad2");
    } else {
      Math.random() < 0.45 ? (g.score[g.possession] += 2, log("TWO-POINT CONVERSION — GOOD!", "score")) : log("Two-point try FAILS. Bold. Wrong, but bold.", "bad2");
    }
    endDrive("td");
  }

  function advanceDown(delta, fromChase = false) {
    g.spot = Math.max(1, Math.min(FIELD - 1, g.spot + delta));
    if (g.spot <= 1 && delta < 0) { g.score[g.other] += 2; log(`SAFETY! ${defT.city} scores 2! Cha-Ching!`, "score"); endDrive("safety"); return; }
    if (g.spot - g.line >= TO_GAIN) { g.down = 1; g.line = g.spot; log(`FIRST DOWN ${offT.city}!`, "sys"); }
    else g.down += 1;
    if (g.down > 4) { log(`TURNOVER ON DOWNS at ${g.spot}m. The dice giveth…`, "bad2"); endDrive("downs"); return; }
    g.phase = "postReveal";
  }
  function endDrive(reason, opts = {}) { g.driveReason = reason; g.driveOpts = opts; g.phase = "driveOver"; g.chase = null; }

  function heroBlocks() {
    const lead = g.score[g.possession] - g.score[g.other];
    return (lastGame() || g.ot) && lead <= 0 && lead + 3 > 0;
  }
  function tryFG() {
    const dist = FIELD - g.spot;
    let make = Math.max(0.2, 0.9 - 0.012 * dist);
    if (hasChit(g.possession, "toe")) { make = 1; markUsed(g.possession, "toe"); }
    if (Math.random() < make) {
      const pts = !g.ot && lastGame() && !hasChit(g.possession, "toe") ? 5 : 3;
      g.score[g.possession] += pts;
      log(`FIELD GOAL (${dist}m) is GOOD — ${pts} points${pts === 5 ? ", CLUTCH KICK!" : "."}`, "score");
      setAnim("kick", { good: true, res: "fg", label: `${dist}m FIELD GOAL · GOOD · +${pts}`, dist, odds: Math.round(make * 100) });
      endDrive("fg");
    } else { g.score[g.other] += 1; log(`The ${dist}m kick sails wide — ROUGE! One free, humiliating point for ${defT.city}.`, "bad"); setAnim("kick", { good: false, res: "fg", label: `${dist}m FIELD GOAL · WIDE · ROUGE +1 ${defT.city.toUpperCase()}`, dist, odds: Math.round(make * 100) }); endDrive("fgmiss"); }
  }
  function tryPunt() {
    const s1 = YARD_WHEEL[Math.floor(Math.random() * 10)], s2 = YARD_WHEEL[Math.floor(Math.random() * 10)];
    let dist, note = "";
    if (s1 === 105 || s2 === 105) { note = " COFFIN CORNER!"; dist = FIELD - 5 - g.spot; }
    else { dist = s1 + s2; if (s1 === 10 || s2 === 10) note = " (a light SHANK)"; }
    log(`PUNT — wheel spins ${s1 === 105 ? "CC" : s1} + ${s2 === 105 ? "CC" : s2}: ${Math.max(10, dist)}m.${note}`, "play");
    endDrive("punt", { puntTo: Math.min(FIELD - 5, g.spot + Math.max(10, dist)) });
  }

  function nextDrive() {
    if (g.ot) {
      g.otPoss++;
      if (g.otPoss % 2 === 0 && g.score[playerTeam] !== g.score[aiTeam]) { setScreen("final"); return; }
      if (g.otPoss % 2 === 0) log("— Still tied. ANOTHER OT. Ad infinitum. —", "sys");
      [g.possession, g.other] = [g.other, g.possession];
      g.down = 1; g.spot = 75; g.line = 75; g.reveal = null;
      startSnapPhase(); return;
    }
    [g.possession, g.other] = [g.other, g.possession];
    if (g.halfDrive === 1) { g.halfDrive = 0; g.driveNum++; } else g.halfDrive = 1;
    if (g.driveNum > drivesPerQtr) {
      g.driveNum = 1; g.qtr++;
      if (g.qtr === 5) {
        if (g.score[playerTeam] !== g.score[aiTeam]) { setScreen("final"); return; }
        g.ot = true; log("— TIED! OVERTIME. There must be a winner. That is the law. —", "sys");
        g.spot = 75; g.line = 75; g.down = 1; g.reveal = null; startSnapPhase(); return;
      }
      log(`— END OF QUARTER ${g.qtr - 1} —`, "sys");
    }
    g.down = 1; g.reveal = null;
    const r = g.driveReason;
    if (r === "punt" && g.driveOpts && g.driveOpts.puntTo) { const sp = Math.max(5, Math.min(90, FIELD - g.driveOpts.puntTo)); g.spot = sp; g.line = sp; log(`${T(g.possession).city} fields the punt at ${sp}m.`, "sys"); startSnapPhase(); return; }
    if (["int", "fumble", "downs"].includes(r)) { const sp = Math.max(5, Math.min(95, FIELD - g.spot)); g.spot = sp; g.line = sp; log(`${T(g.possession).city} takes over at ${sp}m.`, "sys"); startSnapPhase(); return; }
    g.phase = "spin";
  }
  function spinWheel() {
    const idx = Math.floor(Math.random() * METER_WHEEL.length);
    g.spot = METER_WHEEL[idx]; g.line = g.spot; g.down = 1;
    log(`METER WHEEL: ${offT.city} starts at ${g.spot}m${idx === 14 ? " — LUCKY BOUNCE! The wheel loves you today." : ""}. Drive ${g.driveNum}, Q${g.qtr}${g.ot ? " OT" : ""}.`, "sys");
    if (MAYHEM && zany.mode === "off") { g.mod = null; GD = null; }
    else if (MAYHEM) {
      const allowed = zany.mode === "pick" ? MAYHEM_MODS.filter((m) => zany.picks.includes(m.id)) : MAYHEM_MODS;
      const pool = allowed.length > 1 ? allowed.filter((m) => !g.mod || m.id !== g.mod.id) : allowed;
      const m = pool[Math.floor(Math.random() * pool.length)];
      g.mod = m; GD = m; g.modKey = (g.modKey || 0) + 1;
      log(`🎰 MAYHEM MODIFIER: ${m.icon} ${m.name} — ${m.desc}`, "flag");
    }
    startSnapPhase();
  }
  function startSnapPhase() {
    setSel({}); setExpandedSlot(null);
    const isPO = g.possession === playerTeam;
    if (isPO) { g.aiCommit = aiPickDef(); g.phase = "commitOff"; }
    else {
      if (g.down === 4) {
        const dist = FIELD - g.spot;
        if (dist <= 35 && !heroBlocks() && Math.random() < 0.65) { tryFG(); return; }
        if (dist > 55 && Math.random() < 0.7) { tryPunt(); return; }
      }
      g.aiCommit = aiPickOff(); g.phase = "commitDef";
    }
  }

  const act = (fn) => (...a) => { fn(...a); push(); };
  const snapReady = g.phase === "commitOff"
    ? sel.BLOCKER && sel.QB && sel.SKILL && (sel.play?.type === "run" || (sel.play?.type === "pass" && sel.play.depth != null))
    : g.phase === "commitDef" ? sel.LINE && sel.BACKER && sel.BACK : false;

  function doSnap() {
    if (g.phase === "commitOff") {
      const trio = [sel.BLOCKER, sel.QB, sel.SKILL];
      const play = sel.play.type === "run" ? { type: "run" } : { type: "pass", depth: sel.play.depth, target: sel.SKILL };
      log(`${offT.city} lines up… the machine reveals its ${g.aiCommit.guess}-stopping look!`, "sys");
      beginSnap(trio, play, g.aiCommit.trio);
    } else {
      const defTrio = [sel.LINE, sel.BACKER, sel.BACK];
      const { trio, play } = g.aiCommit;
      log(`${offT.city} declares ${play.type === "run" ? "a RUN" : `a PASS (${["10m", "20m", "20+m"][play.depth]})`} — cards on the table!`, "sys");
      beginSnap(trio, play, defTrio);
    }
    push();
  }
  function afterReveal() {
    g.reveal = null;
    if (g.phase === "postReveal") {
      if (isPlayerOff && g.down === 4) g.phase = "fourth";
      else startSnapPhase();
    }
    push();
  }

  /* ---------- render ---------- */
  const pT = T(playerTeam), aT = T(aiTeam);
  const trioSlots = isPlayerOff ? offSlots(offT) : defSlots(defT);
  const slotOrder = isPlayerOff ? ["BLOCKER", "QB", "SKILL"] : ["LINE", "BACKER", "BACK"];
  const slotLabels = isPlayerOff ? { BLOCKER: "BLOCKER (OL/FB)", QB: "QUARTERBACK", SKILL: "SKILL (QB/RB/WR/TE)" } : { LINE: "LINEMAN (DE/NT)", BACKER: "LINEBACKER (OLB/ILB)", BACK: "BACK (CB/SS/FS)" };

  return (
    <div style={{ minHeight: "100vh", background: "radial-gradient(ellipse at 50% -10%, #17402C 0%, #0B1F16 45%, #050D08 100%)", color: "#E9E4D3", fontFamily: "Verdana, sans-serif", padding: "10px 12px 30px" }}>
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", background: "linear-gradient(180deg,#0C1810,#070D09)", border: "2px solid #C89019", borderRadius: 14, padding: "8px 16px", boxShadow: "inset 0 0 24px #000, 0 4px 18px #0009" }}>
        <ScoreCell t={pT} s={g.score[playerTeam]} poss={g.possession === playerTeam} label="YOU" />
        <div style={{ textAlign: "center" }}>
          <div style={{ fontFamily: "Impact, sans-serif", fontSize: 16, letterSpacing: 3, color: "#FFD86B" }}>{g.ot ? "☠ OVERTIME ☠" : `QUARTER ${g.qtr}`}</div>
          <div style={{ fontFamily: "Courier New, monospace", fontSize: 12, color: "#8FA08F" }}>DRIVE {g.driveNum}/{drivesPerQtr} · DOWN {g.down} · {Math.max(0, TO_GAIN - (g.spot - g.line))} TO GO</div>
          {(lastHalf() || lastGame()) && !g.ot && <div style={{ fontSize: 11, color: "#FFD86B", fontFamily: "Courier New, monospace" }} className="cb-pulse">★ CLUTCH DRIVE — BONUS SCORING ★</div>}
        </div>
        <ScoreCell t={aT} s={g.score[aiTeam]} poss={g.possession === aiTeam} right label="THE MACHINE" />
      </div>

      {/* 2151 BROADCAST — full-width strip under the scoreboard */}
      <div style={{ marginTop: 10, background: "#0A120D", border: "1px solid #2C5A44", borderRadius: 14, padding: "10px 14px" }}>
        <div style={{ fontFamily: "Impact, sans-serif", letterSpacing: 2, fontSize: 15, color: "#FFD86B", marginBottom: 6 }}>{"📡"} 2151 BROADCAST</div>
        <div ref={logRef} style={{ overflowY: "auto", maxHeight: 128, fontFamily: "Courier New, monospace", fontSize: 13.5, lineHeight: 1.5 }}>
          {g.log.map((e, i) => (
            <div key={i} className={(e.t === "score" || e.t === "good") && i === 0 ? "cb-bloom" : ""} style={{
              padding: "4px 8px", borderRadius: 4, marginBottom: 3,
              color: e.t === "score" ? "#FFD86B" : e.t === "bad" ? "#FF8A70" : e.t === "bad2" ? "#D6A15E" : e.t === "good" ? "#9BD53C" : e.t === "flag" ? "#FFD34D" : "#B9C4B4",
              textShadow: (e.t === "score" || e.t === "good") ? "0 0 7px currentColor" : "none",
              background: e.t === "score" ? "#3A2E0E" : e.t === "bad" ? "#3A160E" : "transparent",
              opacity: i === 0 ? 1 : 0.85,
            }}>{e.m}</div>
          ))}
        </div>
      </div>

      {(() => {
        const retro = <RetroField spot={g.spot} line={g.line} possession={g.possession} teams={[playerTeam, aiTeam]} anim={g.fieldAnim}
          mayhem={MAYHEM} mod={g.mod} modKey={g.modKey} onFire={MAYHEM && (g.streak[g.possession] || 0) >= 3} />;
        if (!GD3D) return retro;
        return (
          <Suspense fallback={retro}>
            <Field3D spot={g.spot} line={g.line} possession={g.possession} teams={[playerTeam, aiTeam]} anim={g.fieldAnim}
              score={g.score} qtr={g.qtr} ot={!!g.ot} down={g.down} phase={g.phase}
              mod={g.mod} modKey={g.modKey} onFire={(g.streak[g.possession] || 0) >= 3} teamInfo={TEAMS} fallback={retro} zany={zany.mode !== "off"} />
          </Suspense>
        );
      })()}

      <div style={{ display: "flex", gap: 12, flexWrap: "wrap" }}>
        <div style={{ flex: "1 1 560px", minWidth: 340 }}>
          <div style={{ background: "linear-gradient(180deg,#0F1D14,#0A130D)", border: "1px solid #2C5A44", borderRadius: 14, padding: 14, minHeight: 330 }}>
            {g.reveal ? (
              <div>
                <div style={{ textAlign: "center", fontFamily: "Impact, sans-serif", letterSpacing: 2, fontSize: 15, color: "#FFD86B", marginBottom: 10 }}>
                  {g.reveal.play.type === "run" ? "RUN PLAY" : `PASS — ${["10m", "20m", "20+m"][g.reveal.play.depth]}`} · CARDS REVEALED
                </div>
                <div style={{ display: "flex", justifyContent: "center", gap: 8, flexWrap: "wrap", alignItems: "center" }}>
                  {g.reveal.offTrio.map((c, i) => <ArenaCard key={"o" + i} card={c} teamId={g.possession} size={0.85} slam roleTag={["BLOCKER", "QB", "SKILL"][i]} chosen={g.reveal.rolls ? g.reveal.rolls.win : false} />)}
                  <div style={{ textAlign: "center", minWidth: 96 }}>
                    <div style={{ fontFamily: "Impact, sans-serif", fontSize: 30, color: !g.reveal.rolls ? "#5E7263" : g.reveal.rolls.win ? "#9BD53C" : "#FF8A70", textShadow: "0 2px 0 #000" }}>{g.reveal.rolls ? g.reveal.rolls.o : "—"}</div>
                    <div style={{ fontSize: 11, color: "#8FA08F", fontFamily: "Courier New, monospace" }}>total</div>
                    <div style={{ fontFamily: "Impact, sans-serif", fontSize: 18, color: "#FFD86B", margin: "2px 0" }}>⚔</div>
                    <div style={{ fontFamily: "Impact, sans-serif", fontSize: 30, color: !g.reveal.rolls ? "#5E7263" : !g.reveal.rolls.win ? "#9BD53C" : "#FF8A70", textShadow: "0 2px 0 #000" }}>{g.reveal.rolls ? g.reveal.rolls.d : "—"}</div>
                    <div style={{ fontSize: 9, color: "#8FA08F", fontFamily: "Courier New, monospace" }}>total</div>
                  </div>
                  {g.reveal.defTrio.map((c, i) => <ArenaCard key={"d" + i} card={c} teamId={g.possession === playerTeam ? aiTeam : playerTeam} size={0.85} slam roleTag={["LINE", "LB", "DB"][i]} chosen={g.reveal.rolls ? !g.reveal.rolls.win : false} />)}
                </div>
                <DiceTray dice={g.reveal.dice} />
              </div>
            ) : g.phase === "commitOff" || g.phase === "commitDef" ? (
              <div>
                <div style={{ textAlign: "center", fontFamily: "Impact, sans-serif", letterSpacing: 2, fontSize: 15, color: "#FFD86B", marginBottom: 6 }}>
                  {g.phase === "commitOff" ? "BUILD YOUR ATTACK — PICK 3 CARDS" : "BUILD YOUR WALL — PICK 3 CARDS"}
                </div>
                <div style={{ textAlign: "center", fontSize: 12, color: "#8FA08F", fontFamily: "Courier New, monospace", marginBottom: 12 }}>
                  {g.phase === "commitOff" ? `${defT.city} has committed its 3 defenders… face down. Rude.` : `${offT.city} has committed its attack… face down. Typical.`}
                </div>

                {/* THREE SLOTS — tap to expand & pick, mirroring the opponent's 3-card layout */}
                <div style={{ display: "flex", justifyContent: "center", gap: 10, marginBottom: 10, flexWrap: "wrap" }}>
                  {slotOrder.map((slot) => {
                    const picked = sel[slot];
                    const isOpen = expandedSlot === slot;
                    const shortLabel = { BLOCKER: "BLOCKER", QB: "QB", SKILL: "SKILL", LINE: "LINEMAN", BACKER: "LINEBACKER", BACK: "BACK" }[slot];
                    return (
                      <div key={slot} onClick={() => setExpandedSlot(isOpen ? null : slot)}
                        style={{ cursor: "pointer", width: 128, height: 182, borderRadius: 12, flexShrink: 0, position: "relative",
                          transition: "all .18s", transform: isOpen ? "translateY(-4px)" : "none" }}>
                        {picked ? (
                          <div style={{ transform: "scale(0.82)", transformOrigin: "top center" }}>
                            <ArenaCard card={picked} teamId={isPlayerOff ? g.possession : g.other} size={1} roleTag={shortLabel}
                              chosen={isOpen} />
                          </div>
                        ) : (
                          <div style={{ width: "100%", height: "100%", borderRadius: 12, border: `3px dashed ${isOpen ? "#FFD86B" : "#2C5A44"}`,
                            background: isOpen ? "#122017" : "#0C160F", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center",
                            boxShadow: isOpen ? "0 0 18px #FFD86B55" : "none" }}>
                            <div style={{ fontSize: 30, color: isOpen ? "#FFD86B" : "#3C6B50" }}>{isOpen ? "▾" : "＋"}</div>
                            <div style={{ fontFamily: "Impact, sans-serif", fontSize: 13, letterSpacing: 1, color: isOpen ? "#FFD86B" : "#6C8574", marginTop: 6 }}>{shortLabel}</div>
                            <div style={{ fontFamily: "Courier New, monospace", fontSize: 9, color: "#5E7263", marginTop: 4 }}>{isOpen ? "PICKING…" : "TAP TO PICK"}</div>
                          </div>
                        )}
                        {picked && <div style={{ position: "absolute", top: -6, right: -6, background: "#0E8A4A", color: "#fff", borderRadius: "50%", width: 22, height: 22, display: "flex", alignItems: "center", justifyContent: "center", fontSize: 13, border: "2px solid #04220F" }}>✓</div>}
                      </div>
                    );
                  })}
                </div>

                {/* EXPANDED PICKER — shows available cards for the open slot */}
                {expandedSlot && (
                  <div style={{ background: "#0C160F", border: "1px solid #2C5A44", borderRadius: 12, padding: "10px 10px 6px", marginBottom: 10 }}>
                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 6 }}>
                      <div style={{ fontFamily: "Courier New, monospace", fontSize: 12, letterSpacing: 1, color: "#FFD86B" }}>
                        {slotLabels[expandedSlot]} {sel[expandedSlot] ? `— ${sel[expandedSlot].name} ✓` : "— choose one:"}
                      </div>
                      <span onClick={() => setExpandedSlot(null)} style={{ cursor: "pointer", fontFamily: "Courier New, monospace", fontSize: 11, color: "#8FA08F" }}>close ✕</span>
                    </div>
                    <div style={{ display: "flex", gap: 6, overflowX: "auto", paddingBottom: 4 }}>
                      {trioSlots[expandedSlot].map((c) => {
                        const takenElsewhere = slotOrder.some((s2) => s2 !== expandedSlot && sel[s2] === c);
                        return <ArenaCard key={c.name + expandedSlot} card={c} teamId={isPlayerOff ? g.possession : g.other} size={0.7}
                          chosen={sel[expandedSlot] === c} dimmed={takenElsewhere}
                          onClick={() => { if (!takenElsewhere) { setSel({ ...sel, [expandedSlot]: sel[expandedSlot] === c ? null : c }); setExpandedSlot(null); } }} />;
                      })}
                    </div>
                  </div>
                )}

                {g.phase === "commitOff" && (
                  <div style={{ display: "flex", gap: 6, flexWrap: "wrap", alignItems: "center", marginTop: 4 }}>
                    <span style={{ fontFamily: "Courier New, monospace", fontSize: 12, color: "#FFD86B" }}>PLAY CALL:</span>
                    <Btn small onClick={() => setSel({ ...sel, play: { type: "run" } })} gold={sel.play?.type === "run"}>RUN</Btn>
                    {[0, 1, 2].map((dp) => (
                      <Btn key={dp} small gold={sel.play?.type === "pass" && sel.play.depth === dp}
                        onClick={() => setSel({ ...sel, play: { type: "pass", depth: dp } })}>
                        PASS {["10m", "20m", "20+"][dp]}{sel.SKILL?.pct ? ` (${sel.SKILL.pct[dp]}%)` : ""}
                      </Btn>
                    ))}
                  </div>
                )}
              </div>
            ) : (
              <div style={{ textAlign: "center", padding: "60px 0", color: "#5E7263", fontFamily: "Courier New, monospace", fontSize: 14 }}>
                {g.phase === "spin" ? "The Meter Wheel awaits its spin…" : "The table is being cleared…"}
              </div>
            )}
          </div>

          <div style={{ marginTop: 10, background: "#0E1A13", border: "1px solid #2C5A44", borderRadius: 14, padding: 12, textAlign: "center" }}>
            {g.phase === "penroll" && (
              <div>
                <div style={{ fontFamily: "Courier New, monospace", fontSize: 11, color: "#FFD86B", marginBottom: 8 }}>
                  {g.penNums[playerTeam] == null
                    ? "BEFORE KICKOFF: roll the yellow d20 to set YOUR Penalty Number. Any snap where a sideline d20 hits either number = FLAG."
                    : `YOUR PENALTY NUMBER: ${g.penNums[playerTeam]} — the machine has rolled its own, in secret, smugly.`}
                </div>
                {g.penNums[playerTeam] == null ? (
                  <div className="cb-tapdie" onClick={act(() => {
                    g.penNums[playerTeam] = d(20);
                    g.penNums[aiTeam] = d(20);
                    log(`${TEAMS[playerTeam].city} rolls the yellow d20… PENALTY NUMBER ${g.penNums[playerTeam]}. The machine rolls in secret.`, "flag");
                  })} style={{ display: "inline-block" }}>
                    <Die kind="PEN" val="?" sub="TAP TO ROLL" />
                  </div>
                ) : (
                  <Btn big gold onClick={act(() => { g.phase = "spin"; })}>TO THE METER WHEEL ➤</Btn>
                )}
              </div>
            )}
            {g.phase === "tapRoll" && g.sctx && (
              <div>
                <div style={{ fontFamily: "Courier New, monospace", fontSize: 11, color: "#FFD86B", marginBottom: 8 }}>
                  {g.sctx.stage === "SNAP"
                    ? `THE BALL IS SNAPPED — tap YOUR ${isPlayerOff ? "WHITE OSD" : "RED DSD"} to roll the 1:1!`
                    : `YOUR OUTCOME DIE — tap the ${g.sctx.stage === "ROD" ? "ORANGE RUN die" : g.sctx.stage === "POD" ? "BLUE PASS die" : g.sctx.stage === "CATCH" ? "GREEN CATCH die" : "DARK-RED DEFENSE die"}!`}
                </div>
                <div className="cb-tapdie" onClick={act(tapRoll)} style={{ display: "inline-block" }}>
                  <Die kind={stageDieKind(g.sctx.stage)} val="?" sub="TAP TO ROLL" />
                </div>
              </div>
            )}
            {g.phase === "spin" && <Btn big gold onClick={act(spinWheel)}>{"🎡"} SPIN THE METER WHEEL</Btn>}
            {(g.phase === "commitOff" || g.phase === "commitDef") && (
              <Btn big gold disabled={!snapReady} onClick={act(doSnap)}>{snapReady ? "🏈 SNAP — REVEAL THE CARDS!" : "PICK YOUR 3 CARDS" + (g.phase === "commitOff" ? " + PLAY CALL" : "")}</Btn>
            )}
            {g.phase === "postReveal" && <Btn big onClick={act(afterReveal)}>CONTINUE ➤</Btn>}
            {g.phase === "chase" && g.chase && (
              <div>
                <div style={{ fontFamily: "Courier New, monospace", fontSize: 11, color: "#FFD86B", marginBottom: 8 }}>
                  {g.chase.carrier.name} IS LOOSE — +{g.chase.gain}m! NEXT STEP: PURSUIT +{PURSUIT * (g.chase.steps + 1)}
                </div>
                <div style={{ display: "flex", gap: 10, justifyContent: "center" }}>
                  <Btn gold onClick={act(() => { chaseStep(); })}>{"🔥"} PUSH UPFIELD</Btn>
                  <Btn onClick={act(() => { chaseAnim("slide", { label: "GOES DOWN SAFE" }); finishChase(false); })}>{"🛡"} GO DOWN SAFE</Btn>
                </div>
              </div>
            )}
            {g.phase === "fourth" && (
              <div>
                <div style={{ fontFamily: "Courier New, monospace", fontSize: 13, color: "#FFD86B", marginBottom: 8 }}>4TH DOWN — {FIELD - g.spot}m TO THE END ZONE</div>
                <div style={{ display: "flex", gap: 10, justifyContent: "center", flexWrap: "wrap" }}>
                  <Btn onClick={act(() => startSnapPhase())}>GO FOR IT</Btn>
                  <Btn onClick={act(tryFG)} disabled={heroBlocks()}>{heroBlocks() ? "FG — HERO RULE!" : `FIELD GOAL (~${Math.round(Math.max(20, 90 - 1.2 * (FIELD - g.spot)))}%)`}</Btn>
                  <Btn onClick={act(tryPunt)}>PUNT</Btn>
                </div>
              </div>
            )}
            {g.phase === "pat" && isPlayerOff && (
              <div style={{ display: "flex", gap: 10, justifyContent: "center" }}>
                <Btn onClick={act(() => doPAT(1))}>KICK XP (+1, 85%)</Btn>
                <Btn gold onClick={act(() => doPAT(2))}>2-POINT TRY (+2, 45%)</Btn>
              </div>
            )}
            {g.phase === "driveOver" && <Btn big onClick={act(nextDrive)}>NEXT DRIVE ➤</Btn>}
          </div>
        </div>

        <div style={{ flex: "1 1 300px", minWidth: 280 }}>
          <StatsPanel g={g} pT={pT} aT={aT} playerTeam={playerTeam} aiTeam={aiTeam} drivesPerQtr={drivesPerQtr} />
        </div>
      </div>
      <HelpFab />
    </div>
  );

  function ScoreCell({ t, s, poss, right, label }) {
    return (
      <div style={{ display: "flex", alignItems: "center", gap: 10, flexDirection: right ? "row-reverse" : "row" }}>
        <div style={{ width: 44, height: 44, borderRadius: 10, background: `linear-gradient(160deg, ${t.color}, ${t.dark})`, display: "flex", alignItems: "center", justifyContent: "center", fontSize: 24, color: "#fff", border: `2px solid ${t.color2}`, boxShadow: poss ? `0 0 14px ${t.color}` : "none", overflow: "hidden" }}><Crest t={t} size={24} /></div>
        <div style={{ textAlign: right ? "right" : "left" }}>
          <div style={{ fontSize: 10, color: "#8FA08F", fontFamily: "Courier New, monospace", letterSpacing: 1 }}>{label}</div>
          <div style={{ fontFamily: "Impact, sans-serif", fontSize: 15, letterSpacing: 1, color: poss ? "#FFD86B" : "#E9E4D3" }}>{t.city.toUpperCase()} {poss ? "●" : ""}</div>
          <div style={{ fontFamily: "Impact, sans-serif", fontSize: 38, color: "#FFD86B", lineHeight: 1, textShadow: "0 2px 0 #3A2E0E" }}>{s}</div>
        </div>
      </div>
    );
  }
}


/* ================= RETRO FIELD v2 — original 16-bit-style sprites =================
   Tecmo-Bowl-inspired, original pixel art tinted by team hex colors. 3v3 on field.
   Choreography reflects the cards' outcome: distance-scaled runs, QB dropbacks,
   routes, pursuit, pancakes, dizzy-star sacks, pick-six returns, confetti TDs,
   superstar sparkle trails, burned-coverage separation, and screen shake. */

/* ============================================================
   16-POSE ANIMATED FIELD SPRITES (v5.1)
   From Patrick's 16-pose retro sheet, recolored into every team's
   home and away kit: /sprites/team-anim.webp, 16 cols x 48 rows of
   96px frames. Row = team index * 2 + (0 home | 1 away), same team
   order as CB_TEAM_ACTION_ROWS. Frames: 0-5 run cycle, 6 set,
   7 wind-up, 8 release, 9 follow-through, 10 reach, 11 catch,
   12 secure, 13 hit, 14 falling, 15 down.
   ============================================================ */
const CB_ANIM_SHEET = `${import.meta.env.BASE_URL}sprites/team-anim.webp`;
// Reaction sheet (v5.2): 20 cols x 48 rows, same rows/kits. Frames: 0-3 laugh,
// 4-7 taunt (point, flex, beckon, arms wide), 8-11 cry (ends kneeling),
// 12-15 score (high-step, ball up, spike, jump), 16-19 sack (hit, helmet off, stars, flat).
const CB_REACT_SHEET = `${import.meta.env.BASE_URL}sprites/team-react.webp`;
const CB_ANIM = {
  cell: 96, cols: 16, rows: 48,
  actions: {
    run: { f: [0, 1, 2, 3, 4, 5], ms: 85, loop: true },
    throw: { f: [6, 7, 8, 9], ms: 110, loop: false },
    catch: { f: [10, 11, 12], ms: 130, loop: false },
    tackle: { f: [13, 14, 15], ms: 150, loop: false },
    reach: { f: [10], ms: 1000, loop: false },
    idle: { f: [6], ms: 1000, loop: false },
    laugh: { f: [0, 1, 2, 3, 2, 3], ms: 140, loop: true, sheet: "react" },
    taunt: { f: [4, 5, 6, 7], ms: 260, loop: true, sheet: "react" },
    cry: { f: [8, 9, 10, 11], ms: 230, loop: false, sheet: "react" },
    score: { f: [12, 13, 14, 15], ms: 230, loop: false, sheet: "react" },
    sack: { f: [16, 17, 18, 19], ms: 200, loop: false, sheet: "react" },
  },
};
function TeamAnimSprite({ teamId, action = "idle", size = 1 }) {
  const key = String(teamId || "la").toLowerCase();
  const row = CB_TEAM_ACTION_ROWS[key];
  const spec = CB_ANIM.actions[action] || CB_ANIM.actions.idle;
  const [i, setI] = useState(0);
  useEffect(() => {
    if (spec.f.length < 2) return;
    const id = setInterval(() => setI((n) => (spec.loop ? n + 1 : Math.min(n + 1, spec.f.length - 1))), spec.ms);
    return () => clearInterval(id);
  }, [spec]);
  if (row == null) return <TeamActionSprite teamId={teamId} action={action} size={size} />;
  const frame = spec.f[i % spec.f.length];
  const sheetRow = row * 2 + kitFor(key);
  const box = CB_ACTION_ATLAS.frameW * 0.72 * size;
  const s = box / CB_ANIM.cell;
  const react = spec.sheet === "react";
  return (
    <span aria-hidden="true" className={action === "idle" ? "cb-spr-idle" : ""} style={{
      display: "inline-block", width: box, height: box, pointerEvents: "none", transformOrigin: "50% 92%",
      backgroundImage: `url(${react ? CB_REACT_SHEET : CB_ANIM_SHEET})`, backgroundRepeat: "no-repeat",
      backgroundSize: `${CB_ANIM.cell * (react ? 20 : CB_ANIM.cols) * s}px ${CB_ANIM.cell * CB_ANIM.rows * s}px`,
      backgroundPosition: `-${frame * CB_ANIM.cell * s}px -${sheetRow * CB_ANIM.cell * s}px`,
      filter: "contrast(1.05) saturate(1.08) drop-shadow(0 3px 4px #00000088)",
    }} />
  );
}

function FieldSprite({ team, action = "run", animate = false, facing = 1, flat = false, react = null, style = {}, dur = 0.5, size = 1.3, fx = "" }) {
  const w = CB_ACTION_ATLAS.frameW * 0.72 * size, h = CB_ACTION_ATLAS.frameH * 0.72 * size;
  return (
    <div className={fx} style={{ position: "absolute", width: w, height: h, marginTop: (1.3 - size) * CB_ACTION_ATLAS.frameH * 0.72, transition: `left ${dur}s cubic-bezier(.3,.9,.4,1), top .35s ease, width .4s, height .4s`, ...style }}>
      <div style={{ position: "absolute", left: "10%", right: "10%", bottom: -2, height: 7, borderRadius: "50%", background: "radial-gradient(ellipse, #000000A0, transparent 68%)" }} />
      {flat && !react && <div style={{ position: "absolute", top: -12, left: 10, fontSize: 12, color: "#FFE28A", textShadow: "0 1px 0 #000", zIndex: 2 }}>✶✶</div>}
      <div style={{ transform: `scaleX(${facing})`, transition: "transform .25s ease", width: w, height: h }}>
        {(() => {
          const a = react || (flat ? "tackle" : !animate ? (action === "catch" ? "reach" : "idle") : action);
          return <TeamAnimSprite key={a} teamId={team} action={a} size={size} />;
        })()}
      </div>
    </div>
  );
}

/* ---------- MAYHEM '97 explosion: flash, fireball, shock ring, debris, smoke ---------- */
const BOOM_WORDS = { mine: "KABOOM!", sack: "BOOM!", fumble: "KRAKK!", int: "PICK-SPLOSION!", td: "KA-BLAMMO!", pancake: "WHAM!", kick: "BOOM!", nitro: "BLAMMO!" };
function Explosion({ left, top, kind = "sack", big = false }) {
  const n = big ? 22 : 14;
  const sz = big ? 1.5 : 1;
  return (
    <div style={{ position: "absolute", left, top, width: 0, height: 0, zIndex: 6, pointerEvents: "none" }}>
      <div className="gd-flash" style={{ width: 40 * sz, height: 40 * sz }} />
      <div className="gd-fireball" style={{ width: 46 * sz, height: 46 * sz }} />
      <div className="gd-ring" style={{ width: 30 * sz, height: 30 * sz }} />
      {Array.from({ length: n }).map((_, i) => {
        const a = (i / n) * Math.PI * 2 + (i % 3) * 0.3;
        const r = (60 + (i * 37) % 70) * sz;
        return <span key={i} className="gd-debris" style={{ "--dx": `${Math.cos(a) * r}px`, "--dy": `${Math.sin(a) * r * 0.7 - 30}px`, background: ["#FFF3B0", "#FFB000", "#FF5A1F", "#3A2A1A", "#2FA653"][i % 5], animationDelay: `${(i % 4) * 0.02}s`, width: 4 + (i % 3) * 2, height: 4 + (i % 3) * 2 }} />;
      })}
      {[0, 1, 2, 3].map((i) => <span key={"s" + i} className="gd-smoke" style={{ "--sx": `${(i - 1.5) * 22 * sz}px`, animationDelay: `${0.15 + i * 0.08}s`, width: 26 * sz, height: 26 * sz }} />)}
      <div className="gd-word" style={{ fontSize: big ? 30 : 22 }}>{BOOM_WORDS[kind] || "BOOM!"}</div>
    </div>
  );
}

function RetroField({ spot, line, possession, teams, anim, mayhem = false, mod = null, modKey = 0, onFire = false }) {
  const offT = TEAMS[possession];
  const defId = teams[0] === possession ? teams[1] : teams[0];
  const defT = TEAMS[defId];
  const pc = (m) => Math.max(1, Math.min(99, (m / FIELD) * 100));
  const [scene, setScene] = useState(null);
  const animRef = useRef(null);
  useEffect(() => {
    if (!anim || anim.id === animRef.current) return;
    animRef.current = anim.id;
    setScene({ ...anim, step: 0 });
    const ts = [setTimeout(() => setScene((sc) => sc && { ...sc, step: 1 }), 380),
                setTimeout(() => setScene((sc) => sc && { ...sc, step: 2 }), 950),
                setTimeout(() => setScene((sc) => sc && { ...sc, step: 3 }), 1650),
                setTimeout(() => setScene(null), 3300)];
    return () => ts.forEach(clearTimeout);
  }, [anim]);

  const [bannerDone, setBannerDone] = useState(0);
  useEffect(() => {
    if (!mayhem || !modKey) return;
    const t = setTimeout(() => setBannerDone(modKey), 2600);
    return () => clearTimeout(t);
  }, [mayhem, modKey]);
  const modBanner = mayhem && mod && modKey && bannerDone !== modKey ? { ...mod, key: modKey } : null;
  const spr = 1.3 * (mayhem && mod && mod.scale ? mod.scale : 1);
  const floaty = mayhem && mod && mod.float ? "gd-float" : "";

  const losPct = pc(spot), fdPct = pc(line + TO_GAIN);
  const sc = scene, st = sc ? sc.step : -1;
  const fromPct = sc ? pc(sc.from ?? spot) : losPct;
  const toPct = sc ? pc(sc.to ?? spot) : losPct;
  const dist = Math.abs(toPct - fromPct);
  const runDur = Math.max(0.45, Math.min(1.25, dist * 0.02 + 0.3));
  const T = sc ? sc.type : null;
  const moving = T === "run" || T === "td";
  const passing = T === "pass" || T === "incomplete" || T === "int";
  const sacked = T === "sack";
  const fumb = T === "fumble";
  const pancake = T === "run" && sc && (sc.margin || 0) >= 25;
  const burned = sc && sc.burned;

  // --- choreography positions ---
  const qbBase = Math.max(losPct - 6, 1);
  const qbPct = passing || sacked ? (st >= 0 ? Math.max(qbBase - 3, 1) : qbBase) : qbBase; // dropback
  const routePct = passing ? (st === 0 ? Math.min(fromPct + dist * 0.55 + 4, 97) : toPct) : null; // receiver route
  const carrierPct = moving ? (st === 0 ? fromPct : toPct)
    : T === "pass" ? (st <= 1 ? routePct : Math.min(toPct + 3, 98))
    : passing ? routePct
    : losPct;
  // ball
  const sky = sc && sc.sky;
  const ballLeft = T === "kick" ? (st === 0 ? losPct : 96)
    : sky && passing ? toPct
    : passing ? (st === 0 ? qbPct + 2 : toPct)
    : (carrierPct ?? losPct);
  const ballTop = T === "kick" ? (st === 0 ? 101 : sc.good ? 13 : 0)
    : sky && passing ? (st === 0 ? -23 : st === 1 ? 57 : T === "incomplete" ? 172 : 114)
    : passing ? (st === 0 ? 94 : st === 1 ? 39 : T === "incomplete" ? 172 : T === "int" ? 127 : 114)
    : fumb ? (st === 0 ? 109 : st === 1 ? 44 : 159)
    : 114;
  // defenders: pursuit tracks the action
  const dlPct = sacked && st >= 1 ? qbPct + 1 : Math.min(losPct + 3, 96);
  const lbPct = moving && st >= 1 ? Math.max(toPct - 6, 3) : Math.min(losPct + 8, 97);
  const dbBase = Math.min(losPct + 14, 97);
  const dbPct = T === "int" && st >= 2 ? Math.max(toPct - 14, 2)
    : passing ? (burned ? Math.min(toPct + 11, 98) : st >= 1 ? toPct + 2 : dbBase)
    : moving && st >= 1 ? Math.max(toPct - 3, 4) : dbBase;
  const shake = (sacked || fumb) && st >= 1;

  const banner = sc && st >= 1 ? ({
    run: pancake && st >= 1 ? "PANCAKE!" : null,
    pass: sc.sky && st === 1 ? "FROM THE SKY!" : burned && st === 1 ? "BURNED!" : null,
    incomplete: st >= 2 ? "INCOMPLETE!" : null,
    sack: "SACK!", int: st >= 2 ? "PICKED OFF!" : null, fumble: "FUMBLE!",
    td: st >= 2 ? "TOUCHDOWN!" : null,
    kick: sc.good ? "IT'S GOOD!" : "WIDE LEFT!",
  })[T] : null;

  // Reactions (v5.2): who laughs, taunts, cries, celebrates or gets sacked
  const R = {};
  if (sc) {
    if (T === "td" && st >= 2) { R.car = "score"; R.ol = "taunt"; R.dl = "cry"; R.lb = "cry"; R.db = "cry"; }
    if (sacked) { if (st >= 1) R.qb = "sack"; if (st >= 2) R.dl = "taunt"; if (st >= 3) R.lb = "laugh"; }
    if (T === "int") { if (st >= 2) R.qb = "cry"; if (st >= 3) R.db = "laugh"; }
    if (fumb && st >= 2) { R.car = "cry"; R.dl = "taunt"; R.lb = "laugh"; }
    if (T === "incomplete" && st >= 2) R.db = "taunt";
    if ((T === "run" || T === "pass") && st >= 3) R.car = pancake || burned || sc.star ? "taunt" : "laugh";
    if (pancake && st >= 3) R.ol = "taunt";
  }

  // MAYHEM '97: every big hit explodes
  const booms = [];
  if (mayhem && sc) {
    if (sacked && st >= 1) booms.push({ kind: mod && mod.dB ? "nitro" : "sack", left: `${qbPct}%`, top: 120, big: !!(mod && mod.dB) });
    if (fumb && st >= 1) booms.push({ kind: "fumble", left: `${carrierPct ?? losPct}%`, top: 140 });
    if (T === "int" && st >= 2) booms.push({ kind: "int", left: `${toPct}%`, top: 150 });
    if (pancake && st >= 1) booms.push({ kind: "pancake", left: `${dlPct}%`, top: 110 });
    if (sc.boom === "mine" && st >= 1) booms.push({ kind: "mine", left: `${fromPct + 2}%`, top: 150, big: true });
    if (T === "td" && st >= 2) { booms.push({ kind: "td", left: "86%", top: 110, big: true }); booms.push({ kind: "kick", left: "74%", top: 60 }); }
    if (T === "kick" && sc.good && st >= 1) booms.push({ kind: "kick", left: "96%", top: 40 });
  }
  booms.forEach((b) => { const v = parseFloat(b.left); if (!Number.isNaN(v)) b.left = `${Math.max(9, Math.min(88, v))}%`; });
  const mayhemShake = mayhem && booms.length > 0;
  const fireBall = mayhem && ((mod && mod.fireBall) || onFire);

  return (
    <div style={{ margin: "8px 0 12px", perspective: mayhem ? 760 : undefined }}>
      {mayhem && (
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 6, fontFamily: "Impact, sans-serif", letterSpacing: 2 }}>
          <span className="gd-logo">MAYHEM '97</span>
          {mod && <span className="gd-modpill" title={mod.desc}>{mod.icon} {mod.name}<span style={{ fontFamily: "Courier New, monospace", fontSize: 10, letterSpacing: 0, color: "#FFE9B0", marginLeft: 8 }}>{mod.desc}</span></span>}
          {onFire && <span className="gd-onfire">🔥 ON FIRE</span>}
        </div>
      )}
      <div className={(shake || mayhemShake) ? "cb-shake" : ""} style={{ transform: mayhem ? "rotateX(18deg)" : undefined, transformOrigin: "50% 100%", position: "relative", height: mayhem ? 250 : 221, borderRadius: 10, border: "3px solid #1B1B1B", overflow: "hidden", imageRendering: "pixelated", background: "#249039" }}>
        {/* arcade crowd band */}
        <div style={{ position: "absolute", left: 0, right: 0, top: 0, height: 16, background: "repeating-linear-gradient(90deg,#3A2E52 0 3px,#52341E 3px 6px,#24425A 6px 9px,#5A2430 9px 12px,#2E4A28 12px 15px)", borderBottom: "3px solid #101010", filter: "saturate(.8)" }} />
        <div style={{ position: "absolute", left: 0, right: 0, top: 4, height: 3, background: "repeating-linear-gradient(90deg,#E8D8A0 0 2px, transparent 2px 7px)", opacity: .5 }} />
        {/* high-contrast checkered turf */}
        <div style={{ position: "absolute", left: 0, right: 0, top: 16, bottom: 0,
          background: "repeating-linear-gradient(90deg,#2FA653 0,#2FA653 4.545%,#1E7C3B 4.545%,#1E7C3B 9.09%)" }} />
        <div style={{ position: "absolute", left: 0, right: 0, top: 16, bottom: 0,
          background: "repeating-linear-gradient(0deg, transparent 0 12px, #00000022 12px 24px)" }} />
        {/* bold chalk lines + 5m ticks */}
        <div style={{ position: "absolute", left: 0, right: 0, top: 16, bottom: 0, background: "repeating-linear-gradient(90deg, transparent 0, transparent calc(9.09% - 2px), #FFFFFF calc(9.09% - 2px), #FFFFFF 9.09%)", opacity: .92 }} />
        <div style={{ position: "absolute", left: 0, right: 0, top: "52%", height: 3, background: "repeating-linear-gradient(90deg, #FFFFFF88 0 4px, transparent 4px calc(4.545% + 0px))" }} />
        {/* sideline framing */}
        <div style={{ position: "absolute", left: 0, right: 0, top: 16, height: 3, background: "#FFFFFF", opacity: .9 }} />
        <div style={{ position: "absolute", left: 0, right: 0, bottom: 0, height: 3, background: "#FFFFFF", opacity: .9 }} />
        <div style={{ position: "absolute", left: 0, top: 16, bottom: 0, width: "5%", background: `repeating-linear-gradient(45deg, ${offT.color} 0 6px, ${offT.dark} 6px 12px)`, borderRight: "3px solid #FFFFFF", boxShadow: "inset -4px 0 8px #00000066" }} />
        <div style={{ position: "absolute", right: 0, top: 16, bottom: 0, width: "5%", background: `repeating-linear-gradient(45deg, ${defT.color} 0 6px, ${defT.dark} 6px 12px)`, borderLeft: "3px solid #FFFFFF", boxShadow: "inset 4px 0 8px #00000066" }} />
        <div style={{ position: "absolute", left: `${losPct}%`, top: 16, bottom: 0, width: 3, background: "#5EC3E8", boxShadow: "0 0 0 1px #00000066, 0 0 8px #5EC3E877" }} />
        <div style={{ position: "absolute", left: `${fdPct}%`, top: 16, bottom: 0, width: 3, background: "#FFD86B", boxShadow: "0 0 0 1px #00000066, 0 0 10px #FFD86B" }} />
        {mayhem && mod && mod.turf === "mud" && <div style={{ position: "absolute", left: 0, right: 0, top: 16, bottom: 0, background: "radial-gradient(ellipse at 40% 60%, #6B4A2Acc, #4A3420aa 60%, #3A2A1A88)", mixBlendMode: "multiply" }} />}
        {mayhem && mod && mod.id === "moon" && <div style={{ position: "absolute", inset: 0, background: "linear-gradient(180deg,#1A1440aa,transparent 60%)", pointerEvents: "none" }} />}
        {mayhem && mod && mod.id === "nitro" && <div className="gd-nitro" style={{ position: "absolute", inset: 0, pointerEvents: "none" }} />}

        {/* DEFENSE 3 */}
        <FieldSprite react={R.dl} size={spr} fx={floaty} team={defId} facing={-1} dur={0.45} action="run"
          animate={!!((sacked && st >= 1) || (sc && sc.type === "run" && st >= 1 && !pancake))}
          frameIdx={0}
          flat={(fumb && st >= 2) || (pancake && st >= 1)}
          style={{ left: `calc(${sacked && st >= 1 ? qbPct + 2 : dlPct}% - 46px)`, top: 76 }} />
        <FieldSprite react={R.lb} size={spr} fx={floaty} team={defId} facing={-1} dur={runDur} action="run"
          animate={!!(moving && st >= 1)} frameIdx={0}
          style={{ left: `calc(${lbPct}% - 46px)`, top: 30 }} />
        <FieldSprite react={R.db} size={spr} fx={floaty} team={defId} facing={-1} dur={runDur}
          action={T === "int" && st >= 1 ? (st === 1 ? "catch" : "run") : passing && st >= 1 && !burned ? "catch" : "run"}
          animate={!!((T === "int" && st >= 2) || (moving && st >= 1))}
          frameIdx={passing && st >= 1 && !burned ? 1 : 0}
          style={{ left: `calc(${dbPct}% - 46px)`, top: 122 }} />

        {/* OFFENSE 3 */}
        <FieldSprite react={R.ol} size={spr} fx={floaty} team={possession} facing={1} dur={0.4} action="run"
          animate={!!sc} frameIdx={0} flat={sacked && st >= 1}
          style={{ left: `calc(${Math.max(losPct - 2, 2) + (sc && st >= 0 ? 1 : 0)}% - 46px)`, top: 76 }} />
        <FieldSprite react={R.qb} size={spr} fx={floaty} team={possession} facing={1} dur={0.4}
          action={passing && st === 0 ? "throw" : "run"} animate={!!(passing && st === 0)}
          frameIdx={0} flat={sacked && st >= 2}
          style={{ left: `calc(${sacked && st >= 2 ? Math.max(qbPct - (sc.margin >= 25 ? 4 : 1), 1) : qbPct}% - 46px)`, top: 86 }} />
        <FieldSprite react={R.car} size={spr} fx={`${floaty} ${mayhem && onFire ? "gd-fire" : ""}`} team={possession} facing={T === "int" && st >= 2 ? -1 : 1} dur={runDur}
          action={passing && st === 1 ? "catch" : T === "td" && st >= 2 ? "catch" : "run"}
          animate={!!(moving || (T === "pass" && st >= 2) || (T === "td" && st >= 2) || (passing && st === 1))}
          frameIdx={0}
          style={{ left: `calc(${carrierPct ?? losPct}% - 46px)`, top: T === "td" && st >= 2 ? 52 : 114 }} />

        {/* superstar sparkle trail */}
        {sc && sc.star && st >= 1 && [7, 13, 19].map((off, i) => (
          <span key={i} className="cb-sparkle" style={{ position: "absolute", left: `calc(${Math.max((carrierPct ?? losPct) - off * 0.9, 1)}% - 4px)`, top: 120 + (i % 2) * 18, color: "#FFD86B", fontSize: 12 + i * 2, animationDelay: `${i * 0.12}s`, textShadow: "0 0 6px #FFD86B" }}>✦</span>
        ))}

        {/* THE BALL */}
        <div style={{ position: "absolute", left: `calc(${ballLeft}% - 5px)`, top: ballTop,
          width: 10, height: 7, borderRadius: "50%", background: "#8B4513", border: "1px solid #4A2508", zIndex: 3,
          transition: `left ${passing || T === "kick" ? 0.55 : runDur}s ${st === 1 ? "cubic-bezier(.2,.7,.5,1)" : "cubic-bezier(.5,0,.8,.4)"}, top .5s ${st === 1 ? "cubic-bezier(.2,-0.6,.6,1)" : "ease-in"}` }}
          className={`${T === "kick" || (passing && st === 1) ? "cb-spiral" : ""} ${fireBall ? "gd-fireball-ball" : ""}`}>
          <div style={{ position: "absolute", left: 2, top: 2, width: 5, height: 1, background: "#F2EFE2" }} />
        </div>

        {booms.map((b, i) => <Explosion key={`${sc.id}-${b.kind}-${i}`} {...b} />)}
        {mayhemShake && <div key={`fl-${sc.id}-${st}`} className="gd-screenflash" />}
        {modBanner && (
          <div key={modBanner.key} className="gd-modbanner">
            <div style={{ fontSize: 12, letterSpacing: 6, color: "#FFE9B0" }}>🎰 MAYHEM MODIFIER</div>
            <div style={{ fontSize: 34, letterSpacing: 3 }}>{modBanner.icon} {modBanner.name}</div>
            <div style={{ fontFamily: "Courier New, monospace", fontSize: 12, color: "#FFF", letterSpacing: 0 }}>{modBanner.desc}</div>
          </div>
        )}
        {/* TD confetti */}
        {T === "td" && st >= 2 && Array.from({ length: 12 }).map((_, i) => (
          <div key={i} className="cb-confetti" style={{ position: "absolute", left: `${70 + (i * 17) % 28}%`, top: -6,
            width: 5, height: 5, background: i % 3 === 0 ? offT.color : i % 3 === 1 ? offT.color2 : "#FFD86B",
            animationDelay: `${(i % 6) * 0.13}s` }} />
        ))}

        {banner && (
          <div className="cb-banner" style={{ position: "absolute", left: 0, right: 0, top: 80, textAlign: "center", zIndex: 5,
            fontFamily: "'Courier New', monospace", fontWeight: "bold", fontSize: 26, letterSpacing: 4,
            color: ["TOUCHDOWN!", "IT'S GOOD!", "PANCAKE!", "BURNED!"].includes(banner) ? "#FFE28A" : "#FF6B4A",
            textShadow: "2px 2px 0 #000, -2px -2px 0 #000, 2px -2px 0 #000, -2px 2px 0 #000, 0 0 14px #000" }}>
            {banner}
          </div>
        )}
      </div>
      <div style={{ display: "flex", justifyContent: "space-between", fontSize: 9, color: "#8FA08F", marginTop: 2, fontFamily: "Courier New, monospace" }}>
        <span>◄ OWN GOAL</span><span>{offT.glyph} BALL AT {spot}m · {FIELD - spot} TO PAY DIRT ⟶</span><span>END ZONE ►</span>
      </div>
    </div>
  );
}


function StatsPanel({ g, pT, aT, playerTeam, aiTeam, drivesPerQtr }) {
  const runs = g.playerRuns - 1, passes = g.playerPasses - 1; // seeded at 1
  const callTotal = Math.max(1, runs + passes);
  const runPct = Math.round((runs / callTotal) * 100);
  const toGo = Math.max(0, TO_GAIN - (g.spot - g.line));
  const st = g.stats;
  const tdRate = st.passAtt ? Math.round((st.passTD / st.passAtt) * 100) : 0;
  const incRate = st.passAtt ? Math.round((st.incompletions / st.passAtt) * 100) : 0;
  const row = (label, val, color) => (
    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", padding: "5px 0", borderBottom: "1px solid #ffffff10" }}>
      <span style={{ fontFamily: "Courier New, monospace", fontSize: 12, color: "#8FA08F", letterSpacing: 1 }}>{label}</span>
      <span style={{ fontFamily: "Impact, sans-serif", fontSize: 18, color: color || "#F2EFE2" }}>{val}</span>
    </div>
  );
  return (
    <div style={{ background: "#0A120D", border: "1px solid #2C5A44", borderRadius: 14, padding: 14, minHeight: 330, display: "flex", flexDirection: "column", gap: 4 }}>
      <div style={{ fontFamily: "Impact, sans-serif", letterSpacing: 2, fontSize: 15, color: "#FFD86B", marginBottom: 6, display: "flex", alignItems: "center", gap: 8 }}>
        <span>📊</span> PLAYER STATS
      </div>

      {/* scoreline */}
      <div style={{ display: "flex", justifyContent: "space-between", background: "#0E1A13", borderRadius: 10, padding: "8px 12px", marginBottom: 6, border: "1px solid #2C5A44" }}>
        <div style={{ textAlign: "center", flex: 1 }}>
          <div style={{ fontFamily: "Courier New, monospace", fontSize: 10, color: "#8FA08F", letterSpacing: 1 }}>{pT.city.toUpperCase()}</div>
          <div style={{ fontFamily: "Impact, sans-serif", fontSize: 30, color: g.possession === playerTeam ? "#FFD86B" : "#E9E4D3" }}>{g.score[playerTeam]}</div>
        </div>
        <div style={{ alignSelf: "center", fontFamily: "Impact, sans-serif", fontSize: 14, color: "#5E7263" }}>vs</div>
        <div style={{ textAlign: "center", flex: 1 }}>
          <div style={{ fontFamily: "Courier New, monospace", fontSize: 10, color: "#8FA08F", letterSpacing: 1 }}>{aT.city.toUpperCase()}</div>
          <div style={{ fontFamily: "Impact, sans-serif", fontSize: 30, color: g.possession === aiTeam ? "#FFD86B" : "#E9E4D3" }}>{g.score[aiTeam]}</div>
        </div>
      </div>

      {/* game situation */}
      <div style={{ fontFamily: "Courier New, monospace", fontSize: 10, color: "#FFD86B", letterSpacing: 1, marginTop: 2, marginBottom: 2 }}>SITUATION</div>
      {row(g.ot ? "OVERTIME" : "QUARTER", g.ot ? "☠" : g.qtr, "#FFD86B")}
      {row("DRIVE", `${g.driveNum}/${drivesPerQtr}`)}
      {row("DOWN", g.down)}
      {row("YARDS TO GO", `${toGo}m`)}
      {row("BALL ON", `${g.spot}m`)}
      {row("POSSESSION", g.possession === playerTeam ? "YOU ●" : "MACHINE", g.possession === playerTeam ? "#9BD53C" : "#FF8A70")}

      {/* box score */}
      <div style={{ fontFamily: "Courier New, monospace", fontSize: 10, color: "#FFD86B", letterSpacing: 1, marginTop: 8, marginBottom: 2 }}>BOX SCORE</div>
      {row("PLAYS RUN", g.stats.plays)}
      {row("TOUCHDOWNS", g.stats.tds, "#9BD53C")}
      {row("TURNOVERS", g.stats.tos, g.stats.tos > 0 ? "#FF8A70" : "#F2EFE2")}

      {/* play-calling tendency */}
      <div style={{ fontFamily: "Courier New, monospace", fontSize: 10, color: "#FFD86B", letterSpacing: 1, marginTop: 8, marginBottom: 4 }}>YOUR TENDENCY</div>
      <div style={{ display: "flex", height: 20, borderRadius: 6, overflow: "hidden", border: "1px solid #2C5A44" }}>
        <div style={{ width: `${runPct}%`, background: "linear-gradient(90deg,#3C9663,#2A6B45)", display: "flex", alignItems: "center", justifyContent: "center", fontFamily: "Impact, sans-serif", fontSize: 10, color: "#F6F3E6" }}>{runPct >= 18 ? `RUN ${runPct}%` : ""}</div>
        <div style={{ flex: 1, background: "linear-gradient(90deg,#2E5A8E,#1E3E63)", display: "flex", alignItems: "center", justifyContent: "center", fontFamily: "Impact, sans-serif", fontSize: 10, color: "#F6F3E6" }}>{100 - runPct >= 18 ? `PASS ${100 - runPct}%` : ""}</div>
      </div>
      <div style={{ fontFamily: "Courier New, monospace", fontSize: 9, color: "#5E7263", marginTop: 4 }}>{runs + passes} offensive calls tracked · the Machine reads this.</div>

      {/* individual stat lines */}
      <div style={{ fontFamily: "Courier New, monospace", fontSize: 10, color: "#FFD86B", letterSpacing: 1, marginTop: 10, marginBottom: 2 }}>INDIVIDUAL STATS</div>
      {row("WR YARDS", `${st.wrYds}m`, "#7FC7F0")}
      {row("WR YAC", `${st.yac}m`, "#7FC7F0")}
      {row("RB YARDS", `${st.rbYds}m`, "#9BD53C")}
      {row("SACKS TAKEN", st.sacksTaken, st.sacksTaken > 0 ? "#FF8A70" : "#F2EFE2")}
      {row("INTs THROWN", st.intThrown, st.intThrown > 0 ? "#FF8A70" : "#F2EFE2")}
      {row("PASS TD / INC", `${st.passTD} / ${st.incompletions}`)}
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", padding: "5px 0" }}>
        <span style={{ fontFamily: "Courier New, monospace", fontSize: 12, color: "#8FA08F", letterSpacing: 1 }}>TD / INC RATE</span>
        <span style={{ fontFamily: "Impact, sans-serif", fontSize: 15, color: "#FFD86B" }}>
          {tdRate}% <span style={{ color: "#5E7263", fontSize: 11 }}>td</span> · {incRate}% <span style={{ color: "#5E7263", fontSize: 11 }}>inc</span>
        </span>
      </div>
    </div>
  );
}

/* ---------------- SCREENS ---------------- */
function Title({ onPlay, mayhem = false, gd3d = false }) {
  const GOLD = "#DBB96A", PALE = "#F1DFB0", INK = "#07100D";
  const serif = "Georgia, 'Times New Roman', serif";
  const rule = { height: 1, width: 44, background: GOLD, opacity: 0.6 };
  return (
    <div style={{ minHeight: "100vh", background: INK, color: "#E9E4D3", fontFamily: "Verdana, sans-serif", textAlign: "center", position: "relative" }}>
      <style>{`
        @keyframes igRise { from { opacity: 0; transform: translateY(14px); } to { opacity: 1; transform: none; } }
        @keyframes igSheen { 0% { background-position: 0% 50%; } 100% { background-position: 200% 50%; } }
        .ig-title { animation: igRise .9s ease-out both; }
        .ig-word { background: linear-gradient(100deg, #B58B38 0%, #F4E7BF 22%, #DBB96A 40%, #FFF3CF 50%, #B58B38 70%, #F1DFB0 100%); background-size: 200% 100%; -webkit-background-clip: text; background-clip: text; color: transparent; animation: igSheen 9s linear infinite; }
        .ig-hero { position: relative; min-height: min(100vh, 900px); display: flex; align-items: flex-end; justify-content: center; overflow: hidden; isolation: isolate; }
        .ig-art { position: absolute; inset: 0; z-index: -2; background-size: cover; background-position: center top; }
        .ig-fade { position: absolute; inset: 0; z-index: -1; }
        @media (max-width: 700px) {
          .ig-hero { min-height: 0; display: block; }
          .ig-art { inset: 0 0 auto; aspect-ratio: 16 / 9; height: auto; background-size: contain; }
          .ig-fade { background: linear-gradient(180deg, transparent 10%, rgba(7,16,13,.3) 30%, #07100D 56%) !important; }
          .ig-title { padding-top: clamp(150px, 44vw, 300px) !important; }
        }
        @media (prefers-reduced-motion: reduce) { .ig-title, .ig-word { animation: none !important; } }
      `}</style>
      {!window.IG_SINGLE_PAGE && <a href="/" style={{ position: "absolute", top: 14, left: 16, zIndex: 5, fontSize: 10.5, letterSpacing: 3, fontWeight: "bold", color: "#DBB96A", textDecoration: "none", background: "#07100DB3", border: "1px solid #DBB96A55", padding: "8px 12px" }}>← INFINITE GRIDIRON HOME</a>}
      <div className="ig-hero">
        <div role="img" aria-label="A crowned golden infinity emblem entwined with a football above an emerald-lit stadium"
          className="ig-art" style={{ backgroundImage: `url(${HERO_ART})` }} />
        <div className="ig-fade" style={{ background: `linear-gradient(180deg, transparent 30%, rgba(5,12,10,.25) 50%, rgba(5,12,10,.86) 72%, ${INK} 100%)` }} />
        <div className="ig-title" style={{ padding: "0 20px 34px", maxWidth: 900, width: "100%" }}>
          <div style={{ display: "flex", alignItems: "center", justifyContent: "center", gap: 12, fontSize: 10.5, letterSpacing: "0.3em", color: GOLD, fontWeight: "bold" }}>
            <span style={rule} />WORLD LEAGUE OF POLYMATIC FOOTBALL · SEASON 27 · 2151<span style={rule} />
          </div>
          <h1 className="ig-word" style={{ fontFamily: serif, fontWeight: 700, fontSize: "clamp(40px, 8vw, 96px)", lineHeight: 1.02, letterSpacing: 1, margin: "12px 0 6px", textTransform: "uppercase", filter: "drop-shadow(0 3px 10px #000)" }}>
            Infinite Gridiron
          </h1>
          {mayhem
            ? <div className="gd-logo" style={{ fontFamily: "Impact, sans-serif", fontSize: "clamp(26px, 4.4vw, 46px)", letterSpacing: "0.12em" }}>{gd3d ? "MAYHEM '97 · 3D EDITION" : "MAYHEM '97 · EXPLOSIONS INCLUDED"}</div>
            : <div style={{ fontSize: "clamp(12px, 1.6vw, 17px)", fontWeight: "bold", letterSpacing: "0.3em", color: GOLD }}>THE ARENA · ALL HAIL FOOTBALL!</div>}
          <div style={{ fontFamily: serif, fontStyle: "italic", fontSize: "clamp(15px, 1.8vw, 20px)", color: "#E8E4D2", marginTop: 10 }}>
            With Your Host of Hosts, <b style={{ fontStyle: "normal", color: "#FFF5D8" }}>King Customer</b>
          </div>
        </div>
      </div>

      <div style={{ padding: "0 20px 40px", display: "flex", flexDirection: "column", alignItems: "center" }}>
        <p style={{ maxWidth: 560, color: "#B9C4B4", fontSize: 13, lineHeight: 1.7, margin: "4px 0 0" }}>
          Commit <b style={{ color: "#FFD86B" }}>three cards</b> in secret. Your opponent does the same.
          SNAP — and everything is revealed. Full rosters from the league books, with the
          <b style={{ color: "#3DDC84" }}> green-lit SUPERSTARS</b> leading every franchise.
          Tap the <b style={{ color: "#FFD86B" }}>?</b> any time to learn the ropes.
        </p>
        {mayhem && (
          <p style={{ maxWidth: 560, color: "#FFD9A0", fontSize: 13, lineHeight: 1.7, margin: "12px 0 0" }}>
            <b style={{ color: "#FFE14A" }}>MAYHEM '97:</b> same cards, same dice, same law of the Store. But every drive spins a
            <b style={{ color: "#FF7A00" }}> random modifier</b> (Turbo Cleats, Landmine Turf, Shrink Ray, Hot Potato…), big hits
            <b style={{ color: "#FF7A00" }}> explode</b>, and three snaps won in a row sets your team <b style={{ color: "#FF7A00" }}>ON FIRE</b>.
            {gd3d && <> Before kickoff you choose your <b style={{ color: "#FFE14A" }}>Zany</b>: randomize it, pick your favorites, or switch it off for straight football. Every snap plays out in full 3D with a TV camera and instant replay.</>}
          </p>
        )}
        <div style={{ marginTop: 22, display: "flex", gap: 12, justifyContent: "center", flexWrap: "wrap" }}>
          <Btn big gold onClick={() => { window.scrollTo(0, 0); onPlay(); }}>{gd3d ? "💥 ENTER THE 3D MAYHEM ➤" : mayhem ? "💥 ENTER THE MAYHEM ➤" : "ENTER THE ARENA ➤"}</Btn>
        </div>

        <div style={{ marginTop: 34, maxWidth: 580, width: "100%", boxSizing: "border-box", border: `1px solid ${GOLD}55`, background: "linear-gradient(170deg,#0F1F17,#07100D)", padding: "18px 20px", position: "relative" }}>
          <div style={{ position: "absolute", top: -1, left: "50%", transform: "translate(-50%,-50%)", background: INK, padding: "0 10px", color: GOLD, fontSize: 14 }}>∞</div>
          <div style={{ fontSize: 10.5, letterSpacing: 4, color: GOLD, fontWeight: "bold" }}>FROM THE PAGES OF EPISODE 8</div>
          <div style={{ fontFamily: serif, fontSize: 22, color: PALE, margin: "6px 0 2px" }}>Season 27</div>
          <div style={{ fontFamily: serif, fontSize: 13, color: "#B9C4B4", lineHeight: 1.65, margin: "6px 0 14px", fontStyle: "italic" }}>
            Mid-tackle, star athlete Charlemagne Arceneaux-Wang gets yanked into a hundred-year-old version
            of his own sport. He has no idea why. The answer has something to do with an organization
            called Customer Buttcheeks.
          </div>
          <a href="https://a.co/d/0c1A8XNp" target="_blank" rel="noopener noreferrer" style={{ textDecoration: "none" }}>
            <Btn gold onClick={() => {}}>READ INFINITE GRIDIRON ➤</Btn>
          </a>
          <div style={{ fontSize: 8.5, color: "#5E7263", fontFamily: "Courier New, monospace", marginTop: 10, letterSpacing: 0.5 }}>
            AN OUR AMPLIFIED EARTH PRODUCTION · PATRICK FRANCIS WATERS — CROWN & COFFIN LTD / THE LUXARIUM
          </div>
        </div>
      </div>
    </div>
  );
}

function Select({ playerTeam, setPlayerTeam, aiTeam, setAiTeam, mode, setMode, onNext }) {
  const ids = Object.keys(TEAMS);
  return (
    <div style={{ minHeight: "100vh", background: "#0B1F16", color: "#E9E4D3", fontFamily: "Verdana, sans-serif", padding: 24 }}>
      <div style={{ fontFamily: "Impact, sans-serif", fontSize: 28, color: "#FFD86B", letterSpacing: 2, textAlign: "center" }}>CHOOSE YOUR FRANCHISE</div>
      <div style={{ textAlign: "center", fontSize: 11, color: "#8FA08F", fontFamily: "Courier New, monospace", marginBottom: 18 }}>first tap = your team · second tap = the machine's team</div>
      <div style={{ display: "flex", gap: 14, flexWrap: "wrap", justifyContent: "center" }}>
        {ids.map((id) => {
          const t = TEAMS[id]; const isP = playerTeam === id, isA = aiTeam === id;
          const stars = t.offense.concat(t.defense).filter((c) => c.elite);
          return (
            <div key={id} onClick={() => { if (isP) { setPlayerTeam(null); return; } if (isA) { setAiTeam(null); return; } if (!playerTeam) setPlayerTeam(id); else if (!aiTeam && id !== playerTeam) setAiTeam(id); }}
              style={{ width: 240, cursor: "pointer", borderRadius: 14, overflow: "hidden", border: `3px solid ${isP ? "#FFD86B" : isA ? "#D6482F" : t.color2}`, background: `linear-gradient(170deg, ${t.dark}, #0A0F0B)`, transform: isP || isA ? "translateY(-5px)" : "none", transition: "all .2s", boxShadow: isP ? "0 0 22px #FFD86B66" : isA ? "0 0 22px #D6482F66" : "0 6px 14px #0007" }}>
              <div style={{ background: `linear-gradient(90deg, ${t.color}, ${t.dark})`, padding: "10px 12px", display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                <span style={{ fontFamily: "Impact, sans-serif", fontSize: 16, color: "#fff", letterSpacing: 1 }}>{t.city.toUpperCase()}</span>
                <span style={{ display: "inline-flex", alignItems: "center", gap: 6 }}>
                  <OvrBadge ovr={t.ovr} />
                  <span style={{ width: 30, height: 30, display: "inline-flex", alignItems: "center", justifyContent: "center" }}><Crest t={t} size={22} /></span>
                </span>
              </div>
              <div style={{ padding: 12 }}>
                <div style={{ fontFamily: "Impact, sans-serif", fontSize: 18, color: t.color2 }}>{t.name}</div>
                <div style={{ fontSize: 9, color: "#8FA08F", fontFamily: "Courier New, monospace", margin: "4px 0 8px" }}>{t.conf} · {t.offense.length + t.defense.length} CARDS</div>
                <div style={{ fontSize: 11, color: "#B9C4B4", lineHeight: 1.5, minHeight: 34 }}>{t.identity}</div>
                <div style={{ marginTop: 8, fontSize: 9.5, color: "#3DDC84", lineHeight: 1.5 }}>
                  ⭐ {stars.slice(0, 3).map((c) => c.name).join(" · ")}{stars.length > 3 ? ` +${stars.length - 3} more` : ""}
                </div>
                {(isP || isA) && <div style={{ marginTop: 8, fontFamily: "Impact, sans-serif", color: isP ? "#FFD86B" : "#D6482F", letterSpacing: 2, fontSize: 13 }}>{isP ? "★ YOUR TEAM" : "✦ THE MACHINE"}</div>}
              </div>
            </div>
          );
        })}
      </div>
      <div style={{ textAlign: "center", marginTop: 22, display: "flex", gap: 10, justifyContent: "center", alignItems: "center", flexWrap: "wrap" }}>
        <Btn small onClick={() => setMode(mode === "quick" ? "full" : "quick")}>MODE: {mode === "quick" ? "QUICK (2 drives/side/qtr)" : "FULL RULES (4)"}</Btn>
        <Btn big gold onClick={onNext} disabled={!playerTeam || !aiTeam}>STAKE YOUR CHITS ➤</Btn>
      </div>

      {/* ======== THE REST OF THE LEAGUE — COMING SOON ======== */}
      <div style={{ marginTop: 34, textAlign: "center" }}>
        <div style={{ fontFamily: "Impact, sans-serif", fontSize: 18, letterSpacing: 3, color: "#8FA08F" }}>THE REST OF THE LEAGUE</div>
        <div style={{ fontSize: 10, color: "#5E7263", fontFamily: "Courier New, monospace", marginBottom: 14 }}>20 franchises in the tunnel · superstars already under contract · logos pre-wired for the PC build</div>
        <div style={{ display: "flex", gap: 10, flexWrap: "wrap", justifyContent: "center", maxWidth: 1080, margin: "0 auto" }}>
          {COMING_SOON.map((t) => (
            <div key={t.city} title={`${t.city} ${t.name} — coming soon`} style={{
              width: 158, borderRadius: 12, overflow: "hidden", position: "relative",
              border: "2px solid #3A4A3E", background: "linear-gradient(170deg, #131B14, #0A0F0B)",
              filter: "saturate(.45)", cursor: "not-allowed",
            }}>
              <div style={{ height: 70, display: "flex", alignItems: "center", justifyContent: "center", background: `radial-gradient(circle at 50% 40%, ${t.color}44, #0A0F0B 78%)`, borderBottom: `2px solid ${t.color}55` }}>
                <Crest t={t} size={32} />
              </div>
              <div style={{ padding: "7px 8px 26px" }}>
                <div style={{ fontFamily: "Impact, sans-serif", fontSize: 12.5, letterSpacing: 1, color: "#C9CFC4" }}>{t.city.toUpperCase()}</div>
                <div style={{ fontSize: 9, color: t.color, fontWeight: "bold", lineHeight: 1.25, minHeight: 22 }}>{t.name}</div>
                <div style={{ fontSize: 7.5, color: "#5E7263", fontFamily: "Courier New, monospace", marginTop: 2 }}>{t.conf}</div>
                {t.stars && t.stars.length > 0 && (
                  <div style={{ fontSize: 7.5, color: "#3DDC84", lineHeight: 1.4, marginTop: 3 }}>⭐ {t.stars.slice(0, 2).join(" · ")}{t.stars.length > 2 ? ` +${t.stars.length - 2}` : ""}</div>
                )}
              </div>
              <div style={{ position: "absolute", bottom: 0, left: 0, right: 0, background: "repeating-linear-gradient(45deg,#C89019,#C89019 10px,#A46F0C 10px,#A46F0C 20px)", padding: "3px 0", textAlign: "center" }}>
                <span style={{ fontFamily: "Impact, sans-serif", fontSize: 10, letterSpacing: 2, color: "#241A02", textShadow: "0 1px 0 #F5D06A" }}>{"🔒"} COMING SOON!</span>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

function Stake({ staked, setStaked, aiTeam, onStart, zany = null, setZany = () => {} }) {
  const toggle = (tag) => setStaked(staked.includes(tag) ? staked.filter((t) => t !== tag) : staked.length < 3 ? [...staked, tag] : staked);
  return (
    <div style={{ minHeight: "100vh", background: "#0B1F16", color: "#E9E4D3", fontFamily: "Verdana, sans-serif", padding: 24 }}>
      <div style={{ fontFamily: "Impact, sans-serif", fontSize: 28, color: "#FFD86B", letterSpacing: 2, textAlign: "center" }}>STAKE YOUR CHITS</div>
      <div style={{ textAlign: "center", fontSize: 11, color: "#8FA08F", fontFamily: "Courier New, monospace", marginBottom: 4 }}>Up to 3. Winner takes every chit staked or used. That is the law of the Store.</div>
      <div style={{ textAlign: "center", fontSize: 11, color: "#D6A15E", fontFamily: "Courier New, monospace", marginBottom: 16 }}>{TEAMS[aiTeam].city} has quietly staked 2 of its own…</div>
      <div style={{ display: "flex", gap: 10, flexWrap: "wrap", justifyContent: "center", maxWidth: 900, margin: "0 auto" }}>
        {CHITS.map((c) => {
          const on = staked.includes(c.tag);
          return (
            <div key={c.id} onClick={() => toggle(c.tag)} className={on ? "cb-pulse" : ""} style={{ width: 200, padding: 12, borderRadius: 12, cursor: "pointer", border: `2px solid ${on ? "#FFD86B" : "#2C5A44"}`, background: on ? "linear-gradient(170deg,#2A3618,#141B0C)" : "#0E1A13", transition: "all .15s" }}>
              <div style={{ display: "flex", justifyContent: "space-between" }}>
                <span style={{ fontFamily: "Impact, sans-serif", color: "#FFD86B", fontSize: 14 }}>#{c.id} {c.name}</span>
                {on && <span style={{ color: "#FFD86B" }}>★</span>}
              </div>
              <div style={{ fontSize: 10.5, color: "#B9C4B4", marginTop: 6, lineHeight: 1.5 }}>{c.desc}</div>
            </div>
          );
        })}
      </div>
      {zany && (
        <div style={{ maxWidth: 900, margin: "30px auto 0" }}>
          <div style={{ fontFamily: "Impact, sans-serif", fontSize: 24, color: "#FFE14A", letterSpacing: 2, textAlign: "center", textShadow: "0 0 10px #FF7A00" }}>💥 CHOOSE YOUR ZANY</div>
          <div style={{ textAlign: "center", fontSize: 11, color: "#D6A15E", fontFamily: "Courier New, monospace", marginBottom: 12 }}>
            {zany.mode === "random" ? "Take what you get: a random modifier spins up every drive, and big hits explode."
              : zany.mode === "pick" ? "Only the modifiers you light up can spin. Big hits still explode."
              : "Straight football. No modifiers, no explosions. Star traits like glowing elbows and giant nose tackles stay."}
          </div>
          <div style={{ display: "flex", gap: 10, justifyContent: "center", flexWrap: "wrap", marginBottom: 14 }}>
            {[["random", "🎰 RANDOMIZE"], ["pick", "🎛️ PICK MY ZANY"], ["off", "🚫 NO ZANY"]].map(([m, label]) => (
              <Btn key={m} gold={zany.mode === m} onClick={() => setZany({ ...zany, mode: m })}>{label}</Btn>
            ))}
          </div>
          {zany.mode === "pick" && (
            <div style={{ display: "flex", gap: 10, flexWrap: "wrap", justifyContent: "center" }}>
              {MAYHEM_MODS.map((m) => {
                const on = zany.picks.includes(m.id);
                const flip = () => { const picks = on ? zany.picks.filter((x) => x !== m.id) : [...zany.picks, m.id]; if (picks.length) setZany({ ...zany, picks }); };
                return (
                  <div key={m.id} onClick={flip} style={{ width: 200, padding: 12, borderRadius: 12, cursor: "pointer", border: `2px solid ${on ? "#FF7A00" : "#2C5A44"}`, background: on ? "linear-gradient(170deg,#3A1A08,#1A0E08)" : "#0F1A14", opacity: on ? 1 : 0.6 }}>
                    <div style={{ display: "flex", justifyContent: "space-between" }}>
                      <span style={{ fontFamily: "Impact, sans-serif", color: "#FFE14A", fontSize: 14 }}>{m.icon} {m.name}</span>
                      {on && <span style={{ color: "#FF7A00" }}>✔</span>}
                    </div>
                    <div style={{ fontSize: 10.5, color: "#B9C4B4", marginTop: 6, lineHeight: 1.5 }}>{m.desc}</div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}
      <div style={{ textAlign: "center", marginTop: 22 }}><Btn big gold onClick={onStart}>{"🎡"} KICKOFF ➤</Btn></div>
    </div>
  );
}

function Final({ g, playerTeam, aiTeam, onAgain }) {
  const pS = g.score[playerTeam], aS = g.score[aiTeam];
  const won = pS > aS; const winner = won ? playerTeam : aiTeam;
  const pot = [...new Set([...(g.chits[playerTeam] || []), ...(g.chits[aiTeam] || [])])];
  return (
    <div style={{ minHeight: "100vh", background: "radial-gradient(ellipse at 50% 30%, #1A4530, #07100D)", color: "#E9E4D3", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", fontFamily: "Verdana, sans-serif", padding: 20, textAlign: "center" }}>
      <div style={{ fontSize: 50 }}>{won ? "🏆" : "🍛"}</div>
      <div style={{ fontFamily: "Impact, sans-serif", fontSize: 18, letterSpacing: 4, color: "#8FA08F", marginTop: 6 }}>INFINITE GRIDIRON · FINAL — SEASON 27</div>
      <div style={{ fontFamily: "Impact, sans-serif", fontSize: "clamp(36px,8vw,76px)", color: "#FFD86B", margin: "8px 0", textShadow: "0 4px 0 #3A2E0E" }}>
        {TEAMS[playerTeam].city.toUpperCase()} {pS} — {aS} {TEAMS[aiTeam].city.toUpperCase()}
      </div>
      <div style={{ fontFamily: "Impact, sans-serif", fontSize: 26, color: won ? "#9BD53C" : "#FF8A70", letterSpacing: 2 }}>
        {won ? "VICTORY! ISN'T THAT LOVERLY?" : "DEFEAT. THE STAFF MEAL AWAITS. (It's beans.)"}
      </div>
      <div style={{ marginTop: 14, fontFamily: "Courier New, monospace", fontSize: 12, color: "#B9C4B4" }}>Plays: {g.stats.plays} · TDs: {g.stats.tds} · Turnovers: {g.stats.tos}</div>
      {pot.length > 0 && (
        <div style={{ marginTop: 14, padding: 14, border: "2px solid #C89019", borderRadius: 12, maxWidth: 440, background: "#141B0C" }}>
          <div style={{ fontFamily: "Impact, sans-serif", color: "#FFD86B", letterSpacing: 2, fontSize: 14 }}>{"💰"} THE POT GOES TO {TEAMS[winner].city.toUpperCase()} — CHA-CHING!</div>
          <div style={{ fontSize: 11, color: "#B9C4B4", marginTop: 6 }}>{pot.map((t) => CHITS.find((c) => c.tag === t)?.name).filter(Boolean).join(" · ") || "—"}</div>
        </div>
      )}
      <div style={{ marginTop: 22 }}><Btn big gold onClick={onAgain}>RUN IT BACK ➤</Btn></div>
    </div>
  );
}
