// What the phones and the server share. `applyOp` here and `applyOps` in store.ts must follow the same rule; a test checks it.
export type SessionKind = "easy" | "long" | "threshold" | "marathon" | "half" | "race" | "strength" | "ride" | "swim" | "other";
export type Reps = { n: number; on: number; off: number };   // minutes
export type Did = { km: number; mins: number; hr: number | null; act: string };
export type Session = {
  kind: SessionKind; km: number; mins: number; time: string | null; name: string | null;
  reps: Reps | null; goalKm: number; strides: number;       // goalKm: kilometres at race effort inside a long run
  plan: boolean; why: string | null; done: string | null; skip: boolean; felt: number | null; did: Did | null;
};
export type Food = { name: string; kcal: number; p: number; c: number; f: number; time: string | null; part: number };   // the numbers are what was eaten; part is how many portions that was
export type Usual = { name: string; kcal: number; p: number; c: number; f: number };
export type Drink = { ml: number; what: "water" | "coffee" };
export type Tick = { what: "care" | "bed" };
export type Weight = { kg: number };
export type Feel = { legs: number | null; run: "good" | "sore" | "stop" | null };
/** One set at the gym, each its own record so that two places logging at once never overwrite each other. `n` counts reps, or seconds when `secs`. `at` is when, for the order. */
export type Lift = { name: string; kg: number; n: number; secs: boolean; at: number };
/** A supplement taken that day. Only its owner sees it. */
export type Supp = { name: string };
export type KindMap = { session: Session; food: Food; usual: Usual; drink: Drink; tick: Tick; weight: Weight; feel: Feel; lift: Lift; supp: Supp };
export type Kind = keyof KindMap;
export type Thing<K extends Kind = Kind> = { [P in K]: { id: string; who: string; kind: P; day: string; data: KindMap[P] } }[K];

export const BLANK: KindMap = {
  session: { kind: "other", km: 0, mins: 0, time: null, name: null, reps: null, goalKm: 0, strides: 0, plan: false, why: null, done: null, skip: false, felt: null, did: null },
  food: { name: "", kcal: 0, p: 0, c: 0, f: 0, time: null, part: 1 }, usual: { name: "", kcal: 0, p: 0, c: 0, f: 0 },
  drink: { ml: 0, what: "water" }, tick: { what: "care" }, weight: { kg: 0 }, feel: { legs: null, run: null }, lift: { name: "", kg: 0, n: 0, secs: false, at: 0 }, supp: { name: "" },
};

export type DayKind = "Run" | "Long run" | "Strength" | "Ride" | "Swim" | "Golf or padel" | "Off";
export type WeekDay = { kind: DayKind; mins: number };
export type Share = { sleep: boolean; heart: boolean; recovery: boolean; food: boolean };
export type Profile = {
  ready: boolean; watch: string;
  goal: { race: string; day: string; km: number; mins: number; first: "time" | "healthy" };
  week: WeekDay[]; when: "before" | "after" | "varies"; home: boolean;
  gentle: boolean; injury: string; stop: string; away: { from: string; to: string }[]; paused: string | null;
  kit: { gym: boolean; dumbbells: boolean; floor: boolean }; share: Share;
  food: { aim: "fuel" | "lose" | "record" | "quiet" | "off"; nursing: boolean; note: string; water: boolean; protein: boolean; carbs: boolean; coffee: boolean; weight: boolean };
  supps: string[];                                          // the ones to tick each day
  body: { kg: number | null; cm: number | null; born: number | null; sex: "f" | "m" | null; maxHr: number | null; restHr: number | null; lthr: number | null };
  base: { weekly: number; best: number; longest: number; runs: number; race: { km: number; mins: number; day: string; name: string } | null };
};
export const PROFILE: Profile = {
  ready: false, watch: "", goal: { race: "Cape Town Marathon", day: "2027-05-23", km: 42.2, mins: 240, first: "healthy" },
  week: [{ kind: "Run", mins: 45 }, { kind: "Strength", mins: 35 }, { kind: "Run", mins: 60 }, { kind: "Off", mins: 0 }, { kind: "Run", mins: 45 }, { kind: "Off", mins: 0 }, { kind: "Long run", mins: 180 }],
  when: "before", home: false, gentle: false, injury: "", stop: "", away: [], paused: null,
  kit: { gym: false, dumbbells: false, floor: true }, share: { sleep: false, heart: false, recovery: false, food: false },
  food: { aim: "fuel", nursing: false, note: "", water: true, protein: true, carbs: true, coffee: false, weight: false },
  supps: [],
  body: { kg: null, cm: null, born: null, sex: null, maxHr: null, restHr: null, lthr: null },
  base: { weekly: 0, best: 0, longest: 0, runs: 0, race: null },
};
/** What the other person sees of a profile. Notes about the body never leave their owner. */
export type Peek = Pick<Profile, "ready" | "goal" | "home" | "when" | "share" | "base" | "paused">;

export type Activity = { id: string; who: string; day: string; time: string; type: "run" | "ride" | "swim" | "strength" | "other"; name: string; km: number; mins: number; hr: number | null; maxHr: number | null; up: number | null };
/** One day from the watch. Sleep is dated by the morning it ended. */
export type Morning = { who: string; day: string; sleep: number | null; score: number | null; bed: string | null; hrv: number | null; hrvOk: boolean | null; rest: number | null; battery: number | null };
export type Link = { who: string; garmin: "none" | "ok" | "key" | "away"; watch: "none" | "ok" | "key" | "away"; at: string | null; sent: string[] };

export type Data = { me: string; people: string[]; mine: Profile; theirs: Peek | null; things: Thing[]; acts: Activity[]; mornings: Morning[]; links: Link[]; ai: boolean; found?: Partial<Profile["body"]> | null };
export type State = Data & { v: string; user: string };

type Put = { [K in Kind]: { t: "put"; kind: K; id: string; day?: string; data?: Partial<KindMap[K]>; gone?: boolean } }[Kind];
export type Op =
  | Put
  | { t: "me"; data: Partial<Profile> }
  | { t: "time"; id: string; time: string }                                                       // either of the two may move a start time
  | { t: "plan"; from: string; sessions: { id: string; day: string; data: Session }[] };           // replaces what is still to come

export const EMPTY: Data = { me: "", people: [], mine: PROFILE, theirs: null, things: [], acts: [], mornings: [], links: [], ai: false };
export const is = <K extends Kind>(kind: K) => (t: Thing): t is Extract<Thing, { kind: K }> => t.kind === kind;

export function applyOp(d: Data, o: Op): Data {
  if (o.t === "me") return { ...d, mine: { ...d.mine, ...o.data } };
  if (o.t === "time") return { ...d, things: d.things.map((t) => (t.id === o.id && t.kind === "session" ? { ...t, data: { ...t.data, time: o.time } } : t)) };
  if (o.t === "plan") {
    const keep = d.things.filter((t) => !(t.kind === "session" && t.who === d.me && t.day >= o.from && t.data.plan && !t.data.done)), have = new Set(keep.map((t) => t.id));
    return { ...d, things: [...keep, ...o.sessions.filter((s) => !have.has(s.id)).map((s): Thing => ({ ...s, who: d.me, kind: "session" }))] };
  }
  const old = d.things.find((t) => t.id === o.id);
  if (old && (old.who !== d.me || old.kind !== o.kind)) return d;
  if (o.gone) return { ...d, things: d.things.filter((t) => t.id !== o.id) };
  if (!old && !o.day) return d;
  const next = { id: o.id, who: d.me, kind: o.kind, day: o.day ?? old!.day, data: { ...BLANK[o.kind], ...old?.data, ...o.data } } as Thing;
  return { ...d, things: old ? d.things.map((t) => (t.id === o.id ? next : t)) : [...d.things, next] };
}
