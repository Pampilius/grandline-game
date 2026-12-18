import { shipFightResult } from "../sea/heist";
import { npcById } from "../people/gossip";
import { alliesAfter, leftBehind } from "../people/followers";
import { checkTalents } from "../growth/talents";
import { healthFraction } from "../player/health";
import { playerTier } from "../people/talk";
// After a fight (design 05 §4.7, 14 §1–2): loot, Style XP, discoveries, and what happens
// when you lose: robbed, rescued, mauled to death, dumped in the sea, or captured.
import { type CreatureDef, CREATURES } from "../../data/creatures";
import { GEAR, type GearDef } from "../../data/gear";
import { GOODS, type GoodId } from "../../data/goods";
import { type StyleId } from "../../data/moves";
import { TERRAIN } from "../../data/terrain";
import type { Rng } from "../../core/rng";
import type { GameState } from "../../core/state";
import { toDate } from "../../core/time";
import { addLog } from "../simulation";
import { deed } from "../people/gossip";
import { playerFamily } from "../people/family";
import { living } from "../people/gossip";
import { remember } from "../player/health";
import { trainSkill } from "../player/progress";
import { advancePlayer, die } from "../player/time";
import { terrainAt } from "../island/generate";
import { groupAt, removeGroup } from "../island/groups";
import { checkDiscoveries, count, currentStyle, gainStyleXp, styleName, weaponOf } from "./gear";
import { recoverAmmo } from "./fight";
import { guardNightDone, onGroupBeaten } from "../board/contracts";
import { raidResult } from "../board/events";
import { addDeed, addKill, takeLoot } from "../board/deeds";
import type { FightState } from "./types";
import { insightChecks } from "../growth/mentors";
import { changeCloseness } from "../people/talk";

export interface FightReport {
  lines: string[];
  /** Big outcome headline for the UI. */
  title: string;
}

function where(state: GameState): string {
  const p = state.player!;
  if (!p.map) return "the village";
  return `the ${TERRAIN[terrainAt(state.island, p.map.x, p.map.y)].name.toLowerCase()}`;
}

/** Wrap up a finished fight. */
export function finishFight(state: GameState, rng: Rng, f: FightState): FightReport {
  const p = state.player!;
  const def = CREATURES[f.foes[0]!.creature] as CreatureDef;
  const lines: string[] = [];
  let title = "";
  const minutes = Math.max(1, Math.round(f.turn * 0.5));
  const used = f.maxStamina - f.stamina;
  p.needs.energy = Math.max(1, p.needs.energy - used * 0.15);
  // Style XP: fights teach the most, and stronger opponents teach more (design 05 §2).
  const mult = f.result === "won" ? 1 : f.result === "lost" ? 0.5 : 0.3;
  for (const [s, xp] of Object.entries(f.xp) as [StyleId, number][]) {
    const got = gainStyleXp(p, s, xp * mult * 4);
    if (got >= 1) lines.push(`+${got.toFixed(0)} ${styleName(s)} XP.`);
  }
  const picked = recoverAmmo(p, f, rng);
  if (picked) lines.push(picked);
  // Your followers: left behind if you ran; hurt, killed, or better for it.
  if (f.allies?.length) {
    if (f.result === "fled") lines.push(...leftBehind(state, f, rng));
    lines.push(...alliesAfter(state, f, rng, f.result === "lost" || f.result === "surrendered"));
  }
  // The group on the map: casualties are gone, survivors keep their wounds.
  const g = f.groupId !== null ? groupAt(state, f.groupId) : undefined;
  if (g) {
    const left = f.foes.map((x, i) => ({ x, i })).filter(({ x }) => !x.out || x.out === "fled");
    if (!left.length || f.result === "won") removeGroup(state, g.id);
    else {
      g.hp = left.map(({ x }) => Math.max(1, x.hp));
      g.weapons = left.map(({ x }) => x.weapon);
      g.aware = f.result !== "fled";
      g.state = f.result === "fled" ? "wander" : g.state;
    }
  }
  if (f.result === "won" && f.spar) {
    title = "You won the spar";
    lines.push(...sparWon(state, f));
  } else if (f.result === "won") {
    title = f.hunt ? "A good hunt" : "You won";
    const down = f.foes.filter((x) => x.out === "dead" || x.out === "ko");
    // Contracts, carried loot, the hunters' tally, the deeds board.
    if (g) { lines.push(...onGroupBeaten(state, g)); lines.push(...takeLoot(state, g.loot)); }
    if (def.tier >= 2) addKill(state, -1, Math.max(1, down.length));
    if (def.tier >= 2 && !f.village) addDeed(state, { who: p.name, whoId: -1, what: `beat ${f.foes.length > 1 ? `${f.foes.length} ${def.plural}` : `a ${def.name.toLowerCase()}`}`, tier: def.tier + (f.foes.length >= 3 ? 1 : 0), where: where(state), kind: "battle" }, rng.int(1, 2));
    count(p, "wins");
    if (f.hunt) count(p, "huntKills");
    if (healthFraction(p, state.time) < 0.6) count(p, "hurtWins");
    if (!f.spar && def.tier + (f.foes.length >= 3 ? 1 : f.foes.length === 2 ? 0.5 : 0) >= playerTier(p) + 2) count(p, "upsetWins");
    if (!weaponOf(p)) count(p, "unarmedWins");
    if (def.human && f.foes.some((x) => x.weapon)) count(p, "armedWins");
    if (f.foes.length >= 2) count(p, "groupWins");
    // Loot.
    const loot: Partial<Record<GoodId, number>> = {};
    for (const x of down) {
      const d = CREATURES[x.creature] as CreatureDef;
      for (const [good, [lo, hi]] of Object.entries(d.drops) as [GoodId, [number, number]][]) {
        const q = Math.round((lo + rng.next() * (hi - lo)) * 10) / 10;
        if (q > 0) loot[good] = (loot[good] ?? 0) + q;
      }
      if (d.human) {
        const coins = rng.int(3, 25);
        p.money += coins;
        lines.push(`You find ${coins} b on the ${d.name.toLowerCase()}.`);
        if (x.weapon && rng.chance(0.5)) {
          p.combat.gear.push({ uid: p.combat.nextGearId++, id: x.weapon, quality: 0.7 + rng.next() * 0.2, edge: 60 });
          lines.push(`You take their ${(GEAR[x.weapon] as GearDef).name.toLowerCase()}.`);
        }
      }
    }
    for (const [good, q] of Object.entries(loot) as [GoodId, number][]) {
      p.inventory[good] = Math.round(((p.inventory[good] ?? 0) + q) * 10) / 10;
      lines.push(`You take ${q} ${GOODS[good].unit}${q === 1 ? "" : "s"} of ${GOODS[good].name.toLowerCase()}.`);
      trainSkill(p, "butchery", 0.8, state.time, 20);
    }
    if (def.tier >= 3 && !f.hunt) {
      deed(state, "tough", def.tier * 1.5, [], undefined);
      remember(p, `Beat ${f.foes.length > 1 ? `${f.foes.length} ${def.plural}` : `a ${def.name.toLowerCase()}`} in ${where(state)}`);
    }
    addLog(state, "you", `You ${f.hunt ? "brought down" : "beat"} ${f.foes.length > 1 ? `${f.foes.length} ${def.plural}` : `a ${def.name.toLowerCase()}`} in ${where(state)}.`);
  } else if (f.result === "fled") {
    title = "You got away";
    lines.push("Your heart is pounding, but you're out of reach.");
    escapeStep(state, f);
  } else if (f.result === "surrendered") {
    title = "You gave up";
    lines.push(...robbed(state, rng, "They take what you have and shove you to the ground."));
    if (g) { g.state = "wander"; g.aware = false; const home = state.island.sites.find((s) => s.id === g.home); if (home) { g.tx = home.x + 0.5; g.ty = home.y + 0.5; } }
  } else if (f.result === "lost" && f.spar) {
    title = "You yielded";
    lines.push(f.spar.why === "bully" ? "They laugh and take what's in your pockets. It stings more than the bruises." : f.spar.why === "friendly" ? "You raise a hand. They help you up and tell you what you did wrong." : "You lost. The crowd goes back to its business.");
    if (f.spar.why === "friendly") { const npc = living(state).find((n) => n.id === f.spar!.npc); if (npc) changeCloseness(npc, 1); }
    if (f.spar.why === "bully") { const took = Math.min(5, Math.floor(p.money)); p.money -= took; if (took) lines.push(`They took ${took} b.`); }
  } else if (f.result === "lost") {
    const out = knockedOut(state, rng, f);
    title = out.title;
    lines.push(...out.lines);
  }
  if (f.village === "raid") lines.push(...raidResult(state, f.result === "won"));
  if (f.village === "ship") lines.push(...shipFightResult(state, rng, f.result));
  if (f.village === "guard" && !p.dead) lines.push(...guardNightDone(state, f.result === "won" || f.result === "escaped"));
  if (!p.dead && f.seen?.length) lines.push(...insightChecks(p, f, rng));
  if (!p.dead && !f.spar && f.turn > 1 && healthFraction(p, state.time) < 0.4) count(p, "nearDeath");
  if (!p.dead) lines.push(...checkTalents(state));
  const found = checkDiscoveries(p);
  for (const m of found) lines.push(`You've worked out a new move through practice: ${m}!`);
  if (!p.dead && !p.captive && f.result !== "lost") advancePlayer(state, rng, minutes, { kind: "train", effort: 2 });
  p.fight = null;
  p.encounter = null;
  void currentStyle;
  return { lines, title };
}

function sparWon(state: GameState, f: FightState): string[] {
  const p = state.player!;
  const lines: string[] = [];
  const npc = f.spar?.npc !== null && f.spar?.npc !== undefined ? living(state).find((n) => n.id === f.spar!.npc) : undefined;
  deed(state, "tough", f.spar?.why === "friendly" ? 0.5 : 3, npc ? [npc.id, ...npc.ties.map((t) => t.id).slice(0, 5)] : [], npc);
  if (npc) {
    npc.player.met = true;
    if (f.spar!.why === "friendly") {
      changeCloseness(npc, 2);
      lines.push(`${npc.first} laughs, rubbing their arm. "Not bad. Again tomorrow?"`);
      return lines;
    }
    if (f.spar!.why === "rival") {
      npc.player.closeness = Math.min(54, npc.player.closeness + 4);
      lines.push(`${npc.first} spits, then grins despite themselves. "Next month. I'll be ready."`);
    } else {
      npc.player.closeness = Math.max(-100, npc.player.closeness - 5);
      lines.push(`${npc.first} backs off, holding their jaw. They won't forget this, and neither will anyone who saw it.`);
    }
    addDeed(state, { who: p.name, whoId: -1, what: `beat ${npc.first} ${npc.family} in a fight in the square`, tier: 1, where: "the square", kind: "battle" });
  }
  return lines;
}

function escapeStep(state: GameState, f: FightState): void {
  const p = state.player!;
  const g = f.groupId !== null ? groupAt(state, f.groupId) : undefined;
  if (!p.map || !g) return;
  // Put a little distance between you.
  const dx = p.map.x + 0.5 - g.x, dy = p.map.y + 0.5 - g.y;
  const d = Math.hypot(dx, dy) || 1;
  const nx = Math.round(p.map.x + (dx / d) * 2), ny = Math.round(p.map.y + (dy / d) * 2);
  if (terrainAt(state.island, nx, ny) !== "sea") { p.map.x = nx; p.map.y = ny; }
  p.map.path = [];
  g.aware = false;
  g.state = "wander";
}

function robbed(state: GameState, rng: Rng, how: string): string[] {
  const p = state.player!;
  const lines = [how];
  const took = Math.floor(p.money * (0.7 + rng.next() * 0.3));
  if (took > 0) { p.money -= took; lines.push(`They took ${took} b.`); }
  const w = weaponOf(p);
  if (w && rng.chance(0.5)) {
    p.combat.gear = p.combat.gear.filter((x) => x.uid !== w.uid);
    p.combat.equipped.weapon = null;
    lines.push(`They took your ${(GEAR[w.id] as GearDef).name.toLowerCase()} too.`);
  }
  remember(p, `Robbed in ${where(state)}`);
  return lines;
}

/** You lost (design 14 §1): what happens depends on who beat you. */
function knockedOut(state: GameState, rng: Rng, f: FightState): FightReport {
  const p = state.player!;
  const def = CREATURES[f.foes[0]!.creature] as CreatureDef;
  const lines: string[] = [];
  const day = toDate(state.time).dayIndex;
  const label = f.foes.length > 1 ? def.plural : `a ${def.name.toLowerCase()}`;
  if (p.dead) return { title: "Dead", lines };
  // Already dying?
  const crisis = p.health.blood <= 0 || p.health.parts.head <= -10 || p.health.parts.chest <= -20;
  if (crisis) { die(state, `Killed by ${label} in ${where(state)}.`); return { title: "Dead", lines }; }
  remember(p, `Knocked out by ${label} in ${where(state)}`);
  if (!def.human) {
    // Animals keep attacking someone who's down. Only luck or friends can save you.
    const near = p.map ? Math.hypot(p.map.x - state.island.vx, p.map.y - state.island.vy) : 0;
    const daylight = toDate(state.time).hour >= 7 && toDate(state.time).hour < 19;
    let chance = (near < 5 ? 0.35 : near < 9 ? 0.12 : 0.03) * (daylight ? 1 : 0.4);
    if (playerFamily(state).length && near < 7) chance += 0.08;
    const friends = living(state).filter((n) => n.player.closeness >= 55).length;
    chance += Math.min(0.1, friends * 0.03);
    if (!def.mauls) chance = 0.9;
    // A follower still on their feet drags you out.
    const standing = (f.allies ?? []).find((a) => !a.out);
    if (standing) chance = Math.max(chance, 0.85);
    if (rng.chance(chance)) {
      const pool = [...playerFamily(state), ...living(state).filter((n) => n.player.closeness >= 25), ...living(state).filter((n) => n.profession === "hunter" || n.profession === "woodcutter")];
      const rescuer = standing ? npcById(state, standing.npc) ?? null : pool.length ? rng.pick(pool) : null;
      const who = rescuer ? `${rescuer.first} ${rescuer.family}` : "A passing woodcutter";
      for (const x of f.foes) x.out = "fled";
      lines.push(`${who} heard the noise and drove ${label} off. You were carried back to the village.`);
      if (rescuer) rescuer.player.memories.push("saved my life");
      p.map = null;
      p.location = state.village.locations.includes("clinic") ? "clinic" : "lanes";
      // They bound your wounds on the way.
      for (const i of p.health.injuries) { i.bleeding = 0; i.treated = true; }
      p.health.blood = Math.max(p.health.blood, 35);
      advancePlayer(state, rng, 8 * 60, { kind: "sleep", effort: 0, sleepQuality: 0.4 });
      remember(p, `Rescued by ${who}`);
      addLog(state, "you", `${who} saved you from ${label}.`);
      return { title: "Saved", lines };
    }
    die(state, `Mauled to death by ${label} in ${where(state)}, ${daylight ? "with nobody near enough to hear" : "alone in the dark"}.`);
    return { title: "Dead", lines };
  }
  if (def.behaviour === "killer") {
    // Smugglers don't leave witnesses.
    const r = rng.next();
    if (r < 0.55) { die(state, `Silenced by ${label} in ${where(state)}. They don't leave witnesses.`); return { title: "Dead", lines }; }
    lines.push("You come to as you hit the water. They threw you off the rocks.");
    if (rng.chance(0.25 + p.skills.swimming.level / 60)) {
      lines.push("Somehow you swim, choking, until your feet touch sand.");
      lines.push(...robbed(state, rng, "Your pockets are empty."));
      if (p.map) { const beach = nearestBeach(state); if (beach) { p.map.x = beach.x; p.map.y = beach.y; } p.map.path = []; }
      advancePlayer(state, rng, 4 * 60, { kind: "sleep", effort: 0, sleepQuality: 0.3 });
      return { title: "Washed ashore", lines };
    }
    die(state, `Drowned after ${label} threw you into the sea from ${where(state)}.`);
    return { title: "Dead", lines };
  }
  // Robbers: take your things, sometimes take you.
  lines.push(...robbed(state, rng, "You wake up with a split lip and empty pockets."));
  const camp = state.island.sites.find((s) => s.kind === "banditCamp");
  if (camp && p.map && (CREATURES[f.foes[0]!.creature] as CreatureDef).home === "banditCamp" && rng.chance(0.4)) {
    p.captive = { by: f.foes[0]!.creature, siteId: camp.id, since: day, ransom: 40 + rng.int(0, 60), escapes: 0, worked: 0 };
    if (p.map) { p.map.x = camp.x; p.map.y = camp.y; p.map.path = []; }
    lines.push("They don't leave you, though. They tie your hands and drag you to their camp.");
    remember(p, "Captured by bandits");
    addLog(state, "you", "You were captured by bandits.");
    return { title: "Captured", lines };
  }
  lines.push("You come to an hour later, alone.");
  advancePlayer(state, rng, 60, { kind: "sleep", effort: 0, sleepQuality: 0.3 });
  if (p.health.injuries.some((i) => i.bleeding > 3)) lines.push("You're bleeding badly. Bandage it, or get to the clinic.");
  return { title: "Robbed", lines };
}

function nearestBeach(state: GameState): { x: number; y: number } | null {
  const is = state.island;
  const p = state.player!;
  let best: { x: number; y: number } | null = null;
  let bd = Infinity;
  for (let y = 0; y < is.h; y++)
    for (let x = 0; x < is.w; x++) {
      if (terrainAt(is, x, y) !== "beach") continue;
      const d = Math.hypot(x - (p.map?.x ?? 0), y - (p.map?.y ?? 0));
      if (d < bd) { bd = d; best = { x, y }; }
    }
  return best;
}

// ---------- Captivity (design 14 §2) ----------
export type CaptiveChoice = "escape" | "work" | "wait";

export function captiveDay(state: GameState, rng: Rng, choice: CaptiveChoice): string[] {
  const p = state.player!;
  const c = p.captive!;
  const lines: string[] = [];
  if (choice === "escape") {
    const chance = 0.1 + p.skills.lockpicking.level / 120 + p.skills.stealth.level / 150 + p.attributes.agility.level / 200 + c.worked * 0.03;
    if (rng.chance(chance)) {
      lines.push("You work the ropes loose, wait for the guard to nod off, and slip into the trees. You're free.");
      p.captive = null;
      remember(p, "Escaped from the bandit camp");
      deed(state, "tough", 3, []);
      trainSkill(p, "stealth", 2, state.time, 30);
      if (p.map) p.map.path = [];
      // They'll be looking for you.
      advancePlayer(state, rng, 60, { kind: "travel", effort: 1.5 });
      return lines;
    }
    c.escapes++;
    lines.push("They catch you before you reach the trees. The beating that follows is thorough.");
    p.health.parts.chest -= 6;
    p.health.parts.head -= 4;
    advancePlayer(state, rng, 24 * 60, { kind: "rest", effort: 0.5 });
    return lines;
  }
  if (choice === "work") {
    c.worked++;
    lines.push(rng.pick(["You haul water and firewood all day. They feed you scraps.", "You scrub pots and carry loot. You learn where the lookouts stand.", "You chop wood for the camp. One of them almost seems friendly."]));
    p.needs.hunger = Math.min(100, p.needs.hunger + 40);
    advancePlayer(state, rng, 24 * 60, { kind: "work", effort: 1.2 });
    if (c.worked >= 6 && rng.chance(0.25)) {
      lines.push("\"You've earned your keep. Get lost, and don't bring the militia.\" They cut you loose.");
      p.captive = null;
    }
    return lines;
  }
  // Wait for a ransom.
  const fam = playerFamily(state);
  const familyMoney = fam.reduce((s, n) => s + n.money, 0);
  advancePlayer(state, rng, 24 * 60, { kind: "rest", effort: 0.6 });
  p.needs.hunger = Math.min(100, p.needs.hunger + 15);
  const days = toDate(state.time).dayIndex - c.since;
  if (fam.length && familyMoney >= c.ransom && days >= 2) {
    let left = c.ransom;
    for (const n of fam) { const pay = Math.min(n.money, left); n.money -= pay; left -= pay; n.player.closeness = Math.max(-100, n.player.closeness - 8); n.mood = Math.max(0, n.mood - 20); }
    lines.push(`Your family paid the ransom: ${c.ransom} b. It was everything they had saved.`);
    p.captive = null;
    p.map = null;
    p.location = "lanes";
    remember(p, "Ransomed by your family");
    return lines;
  }
  const friend = living(state).find((n) => n.player.closeness >= 55 && n.money >= c.ransom);
  if (friend && days >= 3 && rng.chance(0.5)) {
    friend.money -= c.ransom;
    lines.push(`${friend.first} ${friend.family} paid your ransom: ${c.ransom} b. You owe them more than money now.`);
    p.captive = null;
    p.map = null;
    p.location = "square";
    return lines;
  }
  lines.push(days > 6 ? "Nobody's coming. You'll have to get yourself out." : "You wait, tied to a post. Nobody comes today.");
  if (p.needs.hunger < 20) lines.push("You're starving.");
  return lines;
}

/** A hint for the death screen: what your character might have known (design 14 §5). */
export function deathHint(cause: string): string | null {
  const c = cause.toLowerCase();
  if (c.includes("wolves") || c.includes("wild dogs")) return "Packs hunt at night and go for the weak. Travel by day, keep a fire at camp, and don't fight a pack alone.";
  if (c.includes("bear")) return "Running from a bear doesn't work. Avoid the Deepwood near caves and bee trees, especially in autumn.";
  if (c.includes("boar") || c.includes("one-tusk")) return "Boars charge and keep charging. Fight them from cover, or not at all, until you're much stronger.";
  if (c.includes("viper") || c.includes("venom") || c.includes("poison")) return "Venom works fast. Carry medicine into the wilds; it works as an antidote.";
  if (c.includes("smuggler") || c.includes("witnesses") || c.includes("into the sea")) return "Smugglers work the beaches at night and don't leave witnesses. Stay off the coves after dark.";
  if (c.includes("bandit")) return "Bandits mostly rob. Giving up costs you your coin, not your life.";
  if (c.includes("bled")) return "Bandages stop bleeding. The clinic treats wounds properly.";
  if (c.includes("starved")) return "Family meals are free. Work pays for bread. Don't let hunger reach zero.";
  return null;
}
