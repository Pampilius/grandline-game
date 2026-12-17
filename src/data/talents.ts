// Talents (design 04 §7, Scroll of Taiwu-style). Unlocked by achievements — decently hard — each with
// 3 levels and a harder requirement per level. You equip them into slots (3 to start, up to 6).
// Passive talents work all the time; active ones are used on demand with a cooldown.

export interface TalentDef {
  name: string;
  kind: "passive" | "active";
  /** The counter that unlocks it (p.combat.counters), or a special measure. */
  counter: string;
  /** Needed for levels 1, 2, 3. */
  need: [number, number, number];
  /** How to unlock it, with {n} for the number. */
  unlock: string;
  /** What each level does. */
  effect: [string, string, string];
  /** Active talents: once per fight, or once per day. */
  cooldown?: "fight" | "day";
}

export const TALENTS = {
  hardToKill: { name: "Hard to Kill", kind: "passive", counter: "nearDeath", need: [3, 8, 20], unlock: "Live through {n} fights that left you nearly dead", effect: ["You stay standing until 30% health (not 35%).", "Until 25%; you bleed a little slower in fights.", "Until 20%; you bleed much slower in fights."] },
  secondWind: { name: "Second Wind", kind: "active", cooldown: "fight", counter: "hurtWins", need: [5, 15, 40], unlock: "Win {n} fights while badly hurt", effect: ["Once a fight: get 25 stamina back.", "40 stamina and 1 momentum.", "50 stamina, 2 momentum, and the worst bleeding stops."] },
  fearless: { name: "Fearless", kind: "active", cooldown: "fight", counter: "upsetWins", need: [1, 3, 8], unlock: "Beat {n} enemies two tiers or more above you", effect: ["Once a fight: for 3 turns, +10 attack and defence.", "+15 for 4 turns.", "+20 for 5 turns."] },
  ironFists: { name: "Iron Fists", kind: "passive", counter: "punches", need: [300, 1000, 3000], unlock: "Land {n} punches and kicks", effect: ["Brawler hits do 10% more damage.", "20% more.", "30% more."] },
  keenEdge: { name: "Keen Edge", kind: "passive", counter: "cuts", need: [150, 500, 1500], unlock: "Land {n} cuts", effect: ["Cuts bleed 25% more; blades dull 30% slower.", "50% more; 50% slower.", "75% more; 70% slower."] },
  deadEye: { name: "Dead Eye", kind: "passive", counter: "rangedHits", need: [100, 350, 1000], unlock: "Hit {n} times with ranged weapons", effect: ["+5 accuracy with ranged weapons.", "+10.", "+15, and more critical hits to the head."] },
  patientHunter: { name: "Patient Hunter", kind: "passive", counter: "huntKills", need: [20, 60, 150], unlock: "Bring down {n} animals on hunts", effect: ["Your first strike on a hunt: +15 attack. Finding game is easier.", "+25.", "+35."] },
  nightOwl: { name: "Night Owl", kind: "passive", counter: "wildNights", need: [10, 30, 80], unlock: "Spend {n} nights out in the wilds", effect: ["At night, things notice you 15% less.", "30% less; +5 attack and defence at night.", "45% less; +10 at night."] },
  logCarrier: { name: "Log Carrier", kind: "passive", counter: "logHours", need: [40, 120, 300], unlock: "Carry logs for {n} hours", effect: ["Carry 3 kg more.", "6 kg more; strength training teaches 15% more.", "10 kg more; 30% more."] },
  quickStudy: { name: "Quick Study", kind: "passive", counter: "booksDone", need: [3, 8, 15], unlock: "Finish {n} books", effect: ["Books teach 20% more.", "40% more.", "60% more."] },
  hagglersEye: { name: "Haggler's Eye", kind: "passive", counter: "goodTrades", need: [50, 200, 600], unlock: "Make {n} trades in shops", effect: ["Shops pay you 4% more.", "8% more.", "12% more."] },
  pennyPincher: { name: "Penny Pincher", kind: "passive", counter: "peakMoney", need: [300, 1000, 3000], unlock: "Hold {n} b at once", effect: ["You pay 3% less in shops.", "5% less.", "8% less."] },
  villageDarling: { name: "Village Darling", kind: "passive", counter: "friends", need: [5, 10, 20], unlock: "Be friends with {n} villagers at once", effect: ["Talking and gifts bring people 15% closer.", "30% closer.", "50% closer."] },
  steadyHands: { name: "Steady Hands", kind: "passive", counter: "bandages", need: [20, 60, 150], unlock: "Bandage wounds well {n} times", effect: ["Bandaging works 10% more often.", "20% more often.", "30%, and First Aid grows faster."] },
  scavenger: { name: "Scavenger", kind: "passive", counter: "finds", need: [30, 100, 300], unlock: "Find {n} things foraging, salvaging and searching", effect: ["15% more from foraging, salvage and caves.", "30% more.", "50% more."] },
  bornOnTheSea: { name: "Born on the Sea", kind: "passive", counter: "seaHours", need: [30, 100, 250], unlock: "Spend {n} hours swimming and fishing", effect: ["Swimming and Fishing grow 20% faster.", "40% faster.", "60% faster; the sea is less likely to drown you."] },
  tireless: { name: "Tireless", kind: "passive", counter: "shifts", need: [40, 150, 400], unlock: "Work {n} shifts", effect: ["Shifts tire you 10% less.", "20% less.", "30% less, and pay 5% more."] },
} satisfies Record<string, TalentDef>;

export type TalentId = keyof typeof TALENTS;
export const TALENT_IDS = Object.keys(TALENTS) as TalentId[];
export const MAX_TALENT_SLOTS = 6;
