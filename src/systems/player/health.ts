// Kenshi-style health (design 03 §4): body parts, blood, injuries, healing, death.
import type { InjuryKind } from "../../data/jobs";
import type { Rng } from "../../core/rng";
import { type BodyPart, BASE_PART_HP, BODY_PARTS, BODY_PART_NAMES, type Injury, type Player } from "./types";
import { ageYears } from "./progress";

export function maxPartHp(p: Player, part: BodyPart, time: number): number {
  const age = ageYears(p, time);
  const ageFactor = Math.min(1.2, 0.85 + (age - 14) * 0.06);
  const tough = 0.75 + p.attributes.toughness.level / 40;
  return Math.round(BASE_PART_HP[part] * ageFactor * tough);
}

export function isBleeding(p: Player): boolean {
  return p.health.injuries.some((i) => i.bleeding > 0);
}

const INJURY_INFO: Record<Injury["kind"], { name: string; days: [number, number, number]; parts: BodyPart[]; damage: [number, number]; bleed: [number, number, number] }> = {
  bruise: { name: "Bruise", days: [2, 4, 6], parts: [...BODY_PARTS], damage: [3, 8], bleed: [0, 0, 0] },
  cut: { name: "Cut", days: [3, 6, 10], parts: ["leftArm", "rightArm", "leftLeg", "rightLeg"], damage: [4, 10], bleed: [3, 7, 12] },
  burn: { name: "Burn", days: [3, 6, 12], parts: ["leftArm", "rightArm"], damage: [4, 10], bleed: [0, 0, 0] },
  sprain: { name: "Sprain", days: [3, 6, 10], parts: ["leftLeg", "rightLeg", "leftArm", "rightArm"], damage: [3, 6], bleed: [0, 0, 0] },
  crush: { name: "Crushed", days: [4, 12, 30], parts: ["leftArm", "rightArm", "leftLeg", "rightLeg", "chest"], damage: [6, 14], bleed: [0, 1, 2.5] },
  infection: { name: "Infection", days: [5, 8, 12], parts: ["chest"], damage: [0, 0], bleed: [0, 0, 0] },
  venom: { name: "Venom", days: [1, 2, 3], parts: ["chest"], damage: [0, 0], bleed: [0, 0, 0] },
};

const VENOM_PER_HOUR = [0.3, 0.7, 1.3];

/** A hit in a fight lands on a body part and may leave an injury. Returns a short description. */
export function hit(p: Player, part: BodyPart, damage: number, kind: "cut" | "blunt", bleedBonus = 0): string {
  p.health.parts[part] -= damage;
  let inj: Injury | null = null;
  if (kind === "cut" && damage >= 2.5) {
    const severity: 1 | 2 | 3 = damage >= 14 ? 3 : damage >= 8 ? 2 : 1;
    // A new cut where you're already cut makes that wound worse instead of adding another.
    const old = p.health.injuries.find((i) => i.kind === "cut" && i.part === part && !i.treated);
    if (old) {
      old.severity = Math.min(3, Math.max(old.severity, severity) + (severity >= old.severity ? 1 : 0)) as 1 | 2 | 3;
      old.bleeding = Math.max(old.bleeding, INJURY_INFO.cut.bleed[old.severity - 1] ?? 3);
      old.daysLeft = Math.max(old.daysLeft, INJURY_INFO.cut.days[old.severity - 1] ?? 4);
      return `${injuryName(old).toLowerCase()} (${BODY_PART_NAMES[part].toLowerCase()})`;
    }
    inj = { id: p.health.nextInjuryId++, kind: "cut", part, severity, daysLeft: INJURY_INFO.cut.days[severity - 1] ?? 4, bleeding: (INJURY_INFO.cut.bleed[severity - 1] ?? 0) * (1 + bleedBonus * 0.35), treated: false };
  } else if (kind === "blunt" && damage >= 4) {
    const severity: 1 | 2 | 3 = damage >= 15 ? 3 : damage >= 9 ? 2 : 1;
    const k = severity === 3 && part !== "head" ? "crush" : "bruise";
    inj = { id: p.health.nextInjuryId++, kind: k, part, severity, daysLeft: INJURY_INFO[k].days[severity - 1] ?? 4, bleeding: INJURY_INFO[k].bleed[severity - 1] ?? 0, treated: false };
  }
  if (!inj) return `a glancing blow (${BODY_PART_NAMES[part].toLowerCase()})`;
  p.health.injuries.push(inj);
  const text = `${injuryName(inj).toLowerCase()} (${BODY_PART_NAMES[part].toLowerCase()})`;
  remember(p, `Hit: ${text}`);
  return text;
}

/** A venomous bite. */
export function poison(p: Player, severity: 1 | 2 | 3, from: string): void {
  const old = p.health.injuries.find((i) => i.kind === "venom");
  if (old) { old.severity = Math.max(old.severity, severity) as 1 | 2 | 3; old.daysLeft = Math.max(old.daysLeft, severity); old.treated = false; return; }
  p.health.injuries.push({ id: p.health.nextInjuryId++, kind: "venom", part: "chest", severity, daysLeft: severity, bleeding: 0, treated: false });
  remember(p, `Poisoned by ${from}`);
}

export function injuryName(i: Injury): string {
  if (i.kind === "crush" && i.severity === 3) return "Fracture";
  if (i.kind === "cut" && i.severity === 3) return "Deep wound";
  const sev = i.severity === 1 ? "Minor " : i.severity === 3 ? "Bad " : "";
  return `${sev}${INJURY_INFO[i.kind].name.toLowerCase()}`.replace(/^./, (c) => c.toUpperCase());
}

/** Inflict an injury. Severity rolls toward worse when unlucky. Returns a description. */
export function injure(p: Player, rng: Rng, kind: InjuryKind, sevBias = 0): string {
  const info = INJURY_INFO[kind];
  const roll = rng.next() + sevBias;
  const severity: 1 | 2 | 3 = roll > 0.92 ? 3 : roll > 0.6 ? 2 : 1;
  const part = rng.pick(info.parts);
  const dmg = (info.damage[0] + rng.next() * (info.damage[1] - info.damage[0])) * severity;
  p.health.parts[part] -= dmg;
  const inj: Injury = {
    id: p.health.nextInjuryId++,
    kind,
    part,
    severity,
    daysLeft: info.days[severity - 1] ?? 3,
    bleeding: info.bleed[severity - 1] ?? 0,
    treated: false,
  };
  p.health.injuries.push(inj);
  const text = `${injuryName(inj)} (${BODY_PART_NAMES[part].toLowerCase()})`;
  remember(p, `Injured: ${text}`);
  return text;
}

/** Hourly health update (called with fractions of an hour). */
export function healthTick(p: Player, hours: number, sleeping: boolean, time: number): void {
  const h = p.health;
  // Bleeding: small cuts close on their own; bad ones don't until bandaged.
  let bleed = 0;
  for (const i of h.injuries) {
    if (i.bleeding <= 0) continue;
    bleed += i.bleeding * hours;
    const close = i.severity === 1 ? 2 : i.severity === 2 ? 0.6 : 0.25;
    i.bleeding = Math.max(0, i.bleeding - close * hours);
  }
  h.blood = Math.max(0, h.blood - bleed);
  if (bleed === 0 && p.needs.hunger > 20) h.blood = Math.min(100, h.blood + 2 * hours);

  // Body parts slowly heal.
  const tough = Math.min(2, Math.max(0.5, p.attributes.toughness.level / 10));
  let regen = 0.25 * tough * (sleeping ? 2 : 1) * (p.needs.hunger > 30 ? 1 : 0.3);
  if (p.traits.includes("hardy")) regen *= 1.25;
  if (p.traits.includes("sickly")) regen *= 0.75;
  for (const part of BODY_PARTS) {
    const max = maxPartHp(p, part, time);
    const injured = h.injuries.some((i) => i.part === part && !i.treated);
    h.parts[part] = Math.min(max, h.parts[part] + regen * (injured ? 0.5 : 1) * hours);
  }
  // Starvation slowly destroys the body.
  if (p.needs.hunger <= 0) {
    h.parts.stomach -= 0.15 * hours;
    h.parts.chest -= 0.05 * hours;
  }
  // Untreated infection.
  if (h.injuries.some((i) => i.kind === "infection" && !i.treated)) h.parts.chest -= 0.08 * hours;
  // Venom works fast; medicine (an antidote) stops it.
  for (const v of h.injuries) if (v.kind === "venom" && !v.treated) h.parts.chest -= (VENOM_PER_HOUR[v.severity - 1] ?? 0.5) * hours;
}

/** Once a day: injuries heal, untreated wounds may get infected. */
export function healthDaily(p: Player, rng: Rng, heal = 1): string[] {
  const msgs: string[] = [];
  const h = p.health;
  for (const i of h.injuries) {
    i.daysLeft -= (i.treated ? 1.5 : 1) * heal;
    if (!i.treated && (i.kind === "cut" || i.kind === "burn" || i.kind === "crush") && i.severity >= 2 && rng.chance(0.08)
      && !h.injuries.some((x) => x.kind === "infection")) {
      h.injuries.push({ id: h.nextInjuryId++, kind: "infection", part: "chest", severity: 2, daysLeft: 8, bleeding: 0, treated: false });
      msgs.push(`Your ${injuryName(i).toLowerCase()} has become infected. You feel feverish.`);
      remember(p, "A wound became infected");
    }
  }
  const healed = h.injuries.filter((i) => i.daysLeft <= 0);
  for (const i of healed) msgs.push(`Your ${injuryName(i).toLowerCase()} has healed.`);
  h.injuries = h.injuries.filter((i) => i.daysLeft > 0);
  return msgs;
}

export type HealthCrisis = null | { kind: "dead"; cause: string } | { kind: "collapse"; cause: string };

export function checkCrisis(p: Player, time: number): HealthCrisis {
  const h = p.health;
  if (h.blood <= 0) return { kind: "dead", cause: "You bled to death." };
  for (const part of ["head", "chest", "stomach"] as BodyPart[]) {
    if (h.parts[part] <= -maxPartHp(p, part, time))
      return { kind: "dead", cause: part === "stomach" ? "You starved to death." : `Your ${BODY_PART_NAMES[part].toLowerCase()} gave out.` };
  }
  if (h.blood < 30) return { kind: "collapse", cause: "You've lost too much blood and pass out." };
  if (h.parts.head <= 0 || h.parts.chest <= 0) return { kind: "collapse", cause: "Your body gives out and you collapse." };
  if (p.needs.energy <= 0) return { kind: "collapse", cause: "Exhaustion takes you. You collapse where you stand." };
  return null;
}

/** Keep a short trail of notable events for the death recap. */
export function remember(p: Player, line: string): void {
  p.recent.push(line);
  if (p.recent.length > 12) p.recent.shift();
}

/** Overall health 0–1 (for the UI). */
export function healthFraction(p: Player, time: number): number {
  let cur = 0;
  let max = 0;
  for (const part of BODY_PARTS) {
    const m = maxPartHp(p, part, time);
    cur += Math.max(0, Math.min(m, p.health.parts[part]));
    max += m;
  }
  return Math.min(1, (cur / max) * 0.7 + (p.health.blood / 100) * 0.3);
}
