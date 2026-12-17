// Dialogue line pools (design 07 §7). The engine filters by topic, voice, closeness, time,
// weather, your state and reputation, then picks one it hasn't used recently.
// Placeholders: {player} {name} {village} {tavern} {job} {season} {other} {otherJob} {role}
import type { Voice } from "./people";

export type Topic =
  | "intro" | "greet" | "chat" | "busy" | "dismiss" | "self" | "askOther" | "noRumour" | "giftLiked" | "giftOk"
  | "giftDisliked" | "giftMoney" | "helpYes" | "helpNo" | "bye" | "cold" | "sick" | "night";

/** A condition is true when the engine says so. See people/dialogue.ts for the list. */
export type Cond =
  | "hungry" | "bleeding" | "injured" | "tired" | "stressed" | "rich" | "poor" | "rain" | "storm" | "fog" | "windy" | "clear"
  | "morning" | "evening" | "night" | "market" | "trader" | "festival" | "curfew" | "highTax" | "badMood" | "goodMood"
  | "youth" | "elder" | "coworker" | "family" | "winter" | "summer" | "drunkRep" | "workRep" | "lazyRep" | "kindRep"
  | "rudeRep" | "toughRep" | "unreliableRep" | "friendOrMore" | "closeOrMore";

export interface Line {
  t: Topic;
  text: string;
  voice?: Voice[];
  /** All must hold. */
  if?: Cond[];
}

const W: Voice[] = ["warm"];
const G: Voice[] = ["gruff"];
const Q: Voice[] = ["quiet"];
const S: Voice[] = ["sly"];
const B: Voice[] = ["bright"];
const T: Voice[] = ["steady"];

export const LINES: Line[] = [
  // ---------- intro (first time you talk) ----------
  { t: "intro", text: "Oh, hello! You're {player}, aren't you? I'm {name}. I work as a {job}.", voice: W },
  { t: "intro", text: "Haven't seen you around much. Name's {name}. Make it quick, kid.", voice: G },
  { t: "intro", text: "...{name}. I'm the {job}. Did you need something?", voice: Q },
  { t: "intro", text: "Well, well. {player}. I'm {name}. I make it my business to know everyone.", voice: S },
  { t: "intro", text: "Hi! I'm {name}! Are you new? No? Huh. Well, nice to meet you properly!", voice: B },
  { t: "intro", text: "{name}, {job}. Good to put a face to the name.", voice: T },
  { t: "intro", text: "Mm? Oh. I'm {name}. Sorry, my head's full of work.", voice: Q, if: ["morning"] },

  // ---------- greet ----------
  { t: "greet", text: "{player}! Good to see you.", voice: W },
  { t: "greet", text: "There you are. Hungry? You look hungry. You always look hungry.", voice: W, if: ["friendOrMore"] },
  { t: "greet", text: "Oh, it's you again. Hello, dear.", voice: W },
  { t: "greet", text: "What.", voice: G },
  { t: "greet", text: "Kid.", voice: G },
  { t: "greet", text: "Ah, {player}. Good. I wanted to see you.", voice: G, if: ["closeOrMore"] },
  { t: "greet", text: "Hello.", voice: Q },
  { t: "greet", text: "...Hi, {player}.", voice: Q },
  { t: "greet", text: "Oh, it's you. Good. I don't mind you.", voice: Q, if: ["friendOrMore"] },
  { t: "greet", text: "{player}. What can I do for you? Or you for me?", voice: S },
  { t: "greet", text: "Funny, I was just hearing about you.", voice: S },
  { t: "greet", text: "{player}! Guess what I saw today!", voice: B },
  { t: "greet", text: "Hey! Hey, {player}!", voice: B },
  { t: "greet", text: "Morning, {player}.", voice: T, if: ["morning"] },
  { t: "greet", text: "Evening, {player}.", voice: T, if: ["evening"] },
  { t: "greet", text: "{player}. Keeping busy?", voice: T },
  { t: "greet", text: "Shouldn't you be in bed at this hour?", if: ["night", "youth"] },
  { t: "greet", text: "You're out late. Careful, the militia's strict tonight.", if: ["curfew", "night"] },

  // ---------- chat: weather and seasons ----------
  { t: "chat", text: "Rain again. The nets will rot at this rate.", if: ["rain"] },
  { t: "chat", text: "Nobody sane goes out in a storm like this. What are you doing here?", if: ["storm"] },
  { t: "chat", text: "Fog so thick you can't see your own boots. The old folks say things walk in fog like this.", if: ["fog"] },
  { t: "chat", text: "Wind's up. Hold on to your hat.", if: ["windy"] },
  { t: "chat", text: "Beautiful day. Days like this, you remember why you live by the sea.", voice: ["warm", "bright"], if: ["clear"] },
  { t: "chat", text: "Clear skies. Don't get used to it.", voice: ["gruff", "sly"], if: ["clear"] },
  { t: "chat", text: "Winter's hard here. Make sure you've got firewood put by.", if: ["winter"] },
  { t: "chat", text: "Summer. The fish swim deeper and tempers run shorter.", if: ["summer"] },
  { t: "chat", text: "It's market day. Everyone's selling and nobody's buying.", if: ["market"] },
  { t: "chat", text: "Did you see the trader ship? I wonder what they brought this time.", voice: ["bright", "warm"], if: ["trader"] },
  { t: "chat", text: "Trader's in. Prices will be strange for a few days. Watch your coin.", voice: ["sly", "steady"], if: ["trader"] },
  { t: "chat", text: "Have you heard? There's going to be a festival!", voice: ["warm", "bright"], if: ["festival"] },
  { t: "chat", text: "These taxes will be the end of us.", if: ["highTax"] },
  { t: "chat", text: "Curfew. Like we're criminals in our own village.", voice: ["gruff", "bright"], if: ["curfew"] },

  // ---------- chat: about you ----------
  { t: "chat", text: "You look half-starved. Eat something, would you?", voice: ["warm", "steady"], if: ["hungry"] },
  { t: "chat", text: "Is that blood? Get that seen to before it goes bad.", if: ["bleeding"] },
  { t: "chat", text: "You're limping. What happened to you?", voice: ["warm", "bright"], if: ["injured"] },
  { t: "chat", text: "You look dead on your feet. Go home and sleep.", if: ["tired"] },
  { t: "chat", text: "Something's eating at you. I can see it.", voice: ["warm", "quiet"], if: ["stressed"] },
  { t: "chat", text: "I hear you never miss a shift. Good. This village needs workers.", voice: ["steady", "gruff"], if: ["workRep"] },
  { t: "chat", text: "People say you're at the tavern a lot. At your age? Careful.", voice: ["steady", "warm"], if: ["drunkRep"] },
  { t: "chat", text: "Do you ever actually do anything? I see you standing around all day.", voice: ["gruff", "steady"], if: ["lazyRep"] },
  { t: "chat", text: "I heard what you did for those people. That was kind.", voice: ["warm", "quiet"], if: ["kindRep"] },
  { t: "chat", text: "I heard you've got a mouth on you. Not with me, you don't.", voice: G, if: ["rudeRep"] },
  { t: "chat", text: "They say you carry logs for fun. Strange way to spend your youth.", voice: ["bright", "sly"], if: ["toughRep"] },
  { t: "chat", text: "Word is you don't keep your promises. That true?", if: ["unreliableRep"] },
  { t: "chat", text: "Nice coat for a kid. Business must be good.", voice: S, if: ["rich"] },
  { t: "chat", text: "If you're ever short a coin, don't come to me. But I know who lends.", voice: S, if: ["poor"] },

  // ---------- chat: general, by voice ----------
  { t: "chat", text: "My grandmother used to say the island is the back of a sleeping sea king. I hope it stays asleep.", voice: W },
  { t: "chat", text: "Come by sometime. I'll make tea. Bad tea, but tea.", voice: W, if: ["friendOrMore"] },
  { t: "chat", text: "Everyone in {village} pretends not to gossip. Everyone in {village} gossips.", voice: W },
  { t: "chat", text: "Did you eat today? Properly, I mean.", voice: W },
  { t: "chat", text: "I worry about you young ones. The world out there isn't kind.", voice: W, if: ["elder"] },
  { t: "chat", text: "Life's short. Laugh when you can.", voice: W },
  { t: "chat", text: "I don't do small talk.", voice: G },
  { t: "chat", text: "When I was your age I'd already worked five years. Kids today.", voice: G, if: ["elder"] },
  { t: "chat", text: "If someone gives you trouble, you tell me. Then I'll give them trouble.", voice: G, if: ["closeOrMore"] },
  { t: "chat", text: "Respect is earned. Remember that.", voice: G },
  { t: "chat", text: "Hmph. You're alright. For a kid.", voice: G, if: ["friendOrMore"] },
  { t: "chat", text: "Pirates passed by the north cape last year. Nobody talks about it. Ask yourself why.", voice: G },
  { t: "chat", text: "...", voice: Q },
  { t: "chat", text: "I like it here when it's quiet. It's rarely quiet.", voice: Q },
  { t: "chat", text: "Do you ever watch the lighthouse at night? I do. It helps.", voice: Q, if: ["friendOrMore"] },
  { t: "chat", text: "People talk too much. I listen. You'd be surprised what you hear.", voice: Q },
  { t: "chat", text: "I'm fine. Really.", voice: Q, if: ["badMood"] },
  { t: "chat", text: "Everything has a price. Even friendship. Especially friendship.", voice: S },
  { t: "chat", text: "Want to know a secret? Then you'll owe me one.", voice: S },
  { t: "chat", text: "Smart kids keep their eyes open and their mouths shut.", voice: S },
  { t: "chat", text: "I'll tell you something for free, since I like you: never trust a man who smiles at the harbour fees.", voice: S, if: ["friendOrMore"] },
  { t: "chat", text: "Do you think there are islands made of clouds? Someone said there are!", voice: B },
  { t: "chat", text: "I want to see everything. Every island. Every sea. Is that stupid?", voice: B },
  { t: "chat", text: "Race you to the harbour! ...No? Fine.", voice: B, if: ["youth"] },
  { t: "chat", text: "The newspaper bird came by. Some rookie pirate's bounty went up again. Imagine!", voice: B },
  { t: "chat", text: "Hard work never killed anyone. Well. Almost never.", voice: T },
  { t: "chat", text: "Do the job right or don't do it.", voice: T },
  { t: "chat", text: "My father did this work, and his father. Someone has to.", voice: T },
  { t: "chat", text: "Nothing wrong with an honest day's work and an honest night's sleep.", voice: T },
  { t: "chat", text: "You're doing alright, {player}. Keep at it.", voice: T, if: ["friendOrMore"] },
  { t: "chat", text: "Long day. Long week. Long year.", if: ["badMood"] },
  { t: "chat", text: "Good day today. Can't explain it, just a good day.", if: ["goodMood"] },
  { t: "chat", text: "Same work as me, huh? The foreman's in a mood today, keep your head down.", if: ["coworker"] },
  { t: "chat", text: "You and me, we work the same job. Hard on the back, eh?", if: ["coworker"] },

  // ---------- busy (they're working) ----------
  { t: "busy", text: "Can't talk long, I'm working.", voice: ["warm", "steady"] },
  { t: "busy", text: "Busy. Come back later.", voice: ["gruff", "quiet"] },
  { t: "busy", text: "Make it quick, my boss is watching.", voice: ["sly", "bright"] },

  // ---------- dismiss (they don't take you seriously, or don't like you) ----------
  { t: "dismiss", text: "Run along, kid. Grown-ups are talking.", voice: ["gruff", "steady"] },
  { t: "dismiss", text: "Hm? Oh. Not now, little one.", voice: ["warm", "quiet"] },
  { t: "dismiss", text: "Come back when you're someone.", voice: ["sly", "gruff"] },
  { t: "dismiss", text: "I don't have time for children.", voice: ["bright", "steady", "quiet"] },
  { t: "cold", text: "I've got nothing to say to you.", voice: ["gruff", "steady", "quiet"] },
  { t: "cold", text: "Oh, it's you. Wonderful.", voice: ["sly", "bright"] },
  { t: "cold", text: "Please just... leave me be.", voice: ["warm"] },

  // ---------- sick / night ----------
  { t: "sick", text: "*cough* Don't come too close. I'm not well.", },
  { t: "night", text: "It's the middle of the night. Go home, {player}.", },

  // ---------- self ----------
  { t: "self", text: "Me? I'm a {job}. Have been for years. It pays, mostly.", voice: ["warm", "steady"] },
  { t: "self", text: "{job}. Hard work, bad pay, good people. Mostly good people.", voice: ["steady", "gruff"] },
  { t: "self", text: "Work as a {job}. What's it to you?", voice: ["gruff", "sly"] },
  { t: "self", text: "I'm a {job}. It's... fine. It's quiet.", voice: Q },
  { t: "self", text: "I'm a {job}! For now. I won't be one forever.", voice: B },
  { t: "self", text: "Officially, I'm a {job}. Unofficially, I know things.", voice: S },
  { t: "self", text: "I'm the {role}. Whatever happens with that, it's on me.", if: [] },

  // ---------- ask about someone ----------
  { t: "askOther", text: "{other}? Couldn't tell you much." },

  // ---------- rumours ----------
  { t: "noRumour", text: "Haven't heard anything worth repeating.", voice: ["warm", "steady", "quiet"] },
  { t: "noRumour", text: "Nothing new. Which is new, for this village.", voice: ["sly", "bright", "gruff"] },

  // ---------- gifts ----------
  { t: "giftLiked", text: "For me? Oh, I love these! How did you know?", voice: ["warm", "bright"] },
  { t: "giftLiked", text: "...Hm. That's actually... thank you. Really.", voice: ["gruff", "quiet"] },
  { t: "giftLiked", text: "You've done your homework. I like that.", voice: ["sly", "steady"] },
  { t: "giftOk", text: "That's kind of you. Thank you.", voice: ["warm", "steady", "quiet"] },
  { t: "giftOk", text: "Huh. Alright. Thanks.", voice: ["gruff", "sly", "bright"] },
  { t: "giftDisliked", text: "Oh. Er. ...Thank you? I'll find someone who likes these.", voice: ["warm", "bright", "quiet"] },
  { t: "giftDisliked", text: "I hate these. You didn't know. Now you do.", voice: ["gruff", "steady", "sly"] },
  { t: "giftMoney", text: "Coin? I won't say no.", voice: ["sly", "gruff"] },
  { t: "giftMoney", text: "You shouldn't give money away like this. ...But thank you.", voice: ["warm", "steady", "quiet", "bright"] },

  // ---------- help ----------
  { t: "helpYes", text: "Here. Don't tell anyone I'm soft.", voice: ["gruff", "sly"] },
  { t: "helpYes", text: "Of course. Take it. That's what friends are for.", voice: ["warm", "steady", "bright", "quiet"] },
  { t: "helpNo", text: "I wish I could. I've barely got enough myself.", voice: ["warm", "quiet", "steady"] },
  { t: "helpNo", text: "Do I look like a charity?", voice: ["gruff", "sly", "bright"] },

  // ---------- bye ----------
  { t: "bye", text: "Take care, {player}.", voice: ["warm", "steady"] },
  { t: "bye", text: "Hm.", voice: ["gruff", "quiet"] },
  { t: "bye", text: "See you around. I'll be watching.", voice: S },
  { t: "bye", text: "Bye! Come find me later!", voice: B },
];

/** What people say about someone else, by how they feel about them. */
export const ABOUT_OTHER: Record<"family" | "friend" | "rival" | "sweetheart" | "neutral" | "dislike", string[]> = {
  family: ["{other}? That's my {kin}. Drives me mad, but I'd die for them.", "{other} is my {kin}. Be nice to them."],
  friend: ["{other}'s a good sort. We go back years.", "{other}? A friend. One of the few real ones.", "If you need someone you can trust, {other} is your person."],
  rival: ["{other}? Don't get me started.", "{other} thinks they're better than everyone. They're not.", "Ask {other} yourself. Then come tell me what lies they told."],
  sweetheart: ["{other}? Why do you ask? ...No reason. No reason at all.", "{other} is... someone special. That's all I'll say."],
  neutral: ["{other}? The {otherJob}? Don't know them well.", "I see {other} around. Seems alright.", "{other}? Keeps to themselves, mostly."],
  dislike: ["{other}? I'd rather not talk about them.", "Keep your distance from {other}. Trust me."],
};
