// How each exercise is done, as a figure that moves. Drawn here, so there is nothing to license, download or pay for.
// A pose says where the hips, feet and hands are; knees and elbows are worked out, so feet stay put and limbs keep their length.
type P = [number, number];
type Pose = {
  hip?: P; sh?: P; a: number; n?: number;                       // hips or shoulders, the back's lean in degrees from upright, and how far the head turns from that
  leg: P; toe?: P; knee?: P; leg2: P; toe2?: P; knee2?: P;      // the near leg, then the far one
  hand: P; elbow?: P; hand2: P; elbow2?: P; belly?: number;
};
export type Prop = { x: number; y: number; w: number; h: number };
type Figure = { name: string; how: string; poses: [Pose, ...Partial<Pose>[]]; secs: [number, number, number, number]; props?: Prop[]; weight?: boolean; box?: string };   // seconds: there, hold, back, rest
export const LIMB = { back: 42, neck: 17, thigh: 31, shin: 30, upper: 20.5, fore: 20.5 };
const FULL = "4 -8 192 152", LOW = "4 54 192 90";   // what the picture shows: a whole standing person, or someone near the floor
const FLOOR = 140, wall = (x: number): Prop => ({ x, y: 0, w: 8, h: FLOOR }), PLANK: Pick<Pose, "leg" | "toe" | "leg2" | "toe2"> = { leg: [28, 127], toe: [35, 137], leg2: [28, 127], toe2: [39, 137] };
const LYING = { sh: [58, 130] as P, a: -90, hand: [98, 136] as P, hand2: [98, 136] as P }, RAISED = { hip: [107, 64] as P, leg: [107, 124] as P, toe: [115, 137] as P };

export const FIGURES = {
  squat: { name: "Squat", how: "Feet as wide as your shoulders. Sit back and down, heels on the floor, then stand tall. Hold a weight at your chest once it feels easy.", secs: [2, 0.4, 1.2, 0.6], poses: [{ hip: [90, 72.5], a: 3, leg: [90, 133], leg2: [97, 133], hand: [97, 70], hand2: [101, 70] }, { hip: [70, 108], a: 38, hand: [133, 70], hand2: [135, 74] }] },
  hinge: { name: "Romanian deadlift", how: "Knees soft. Push your hips back and slide the weights down your legs, back flat. Stop when the backs of your legs feel tight, then stand up.", secs: [2.4, 0.3, 1.4, 0.6], weight: true, poses: [{ hip: [94, 73], a: 2, leg: [95, 133], leg2: [101, 133], hand: [102, 70], hand2: [105, 69] }, { hip: [86, 77], a: 38, hand: [107, 82], hand2: [111, 82] }, { hip: [78, 81], a: 75, hand: [111, 109], hand2: [115, 109] }] },
  step: { name: "Step-up", how: "Whole foot on the step. Lean in a little and stand up through that heel. Come down slowly.", secs: [1.6, 0.4, 2, 0.5], box: "-8 -24 224 168", props: [{ x: 110, y: 120, w: 56, h: 20 }], poses: [{ hip: [90, 75], a: 12, leg: [126, 113], leg2: [82, 133], hand: [98, 76], hand2: [108, 74] }, { hip: [112, 65], a: 10, leg2: [94, 112], hand: [114, 62], hand2: [128, 58] }, { hip: [127, 54], a: 2, leg2: [133, 113], hand: [130, 53], hand2: [136, 53] }] },
  split: { name: "Split squat", how: "One long step, and stay there. Drop straight down until the back knee is just off the floor, then push up through the front foot.", secs: [2, 0.3, 1.3, 0.5], poses: [{ hip: [92, 82], a: 2, leg: [122, 133], leg2: [51, 125], toe2: [60, 137], hand: [96, 80], hand2: [100, 80] }, { hip: [90, 104], hand: [94, 102], hand2: [98, 102] }] },
  row: { name: "Row", how: "One hand on a chair or bench, back flat. Pull the weight to your hip, elbow close to your side, and lower it slowly.", secs: [1.2, 0.4, 2, 0.4], weight: true, props: [{ x: 126, y: 106, w: 58, h: 6 }, { x: 132, y: 112, w: 5, h: 28 }, { x: 173, y: 112, w: 5, h: 28 }], poses: [{ hip: [78, 82], a: 68, leg: [94, 133], leg2: [70, 133], hand: [116, 105], hand2: [137, 101] }, { hand: [97, 84] }] },
  press: { name: "Press-up", how: "Hands under your shoulders, body in one straight line. Lower your chest, then push the floor away. Knees down makes it easier.", secs: [1.8, 0.2, 1.1, 0.4], box: LOW, poses: [{ ...PLANK, hip: [87, 109], a: 73, hand: [128, 136], hand2: [132, 136] }, { hip: [89, 123.5], a: 87 }] },
  calf: { name: "Calf raise", how: "Stand on one leg with a hand on the wall. Go up onto your toes, then take three seconds to come down.", secs: [1.1, 0.6, 3, 0.4], props: [wall(140)], poses: [{ hip: [100, 73], a: 2, leg: [100, 133], toe: [115, 137], leg2: [80, 109], hand: [135, 48], hand2: [106, 70] }, { ...RAISED, leg2: [87, 100], hand2: [113, 61] }] },
  calves: { name: "Calf raises", how: "Both feet down and a hand on the wall. Go up onto your toes, then come down slowly.", secs: [1.1, 0.6, 2.4, 0.4], props: [wall(140)], poses: [{ hip: [100, 73], a: 2, leg: [100, 133], toe: [115, 137], leg2: [105, 133], toe2: [120, 137], hand: [135, 48], hand2: [106, 70] }, { ...RAISED, leg2: [112, 124], toe2: [120, 137], hand2: [113, 61] }] },
  plank: { name: "Plank", how: "Elbows under your shoulders. Lift your hips until you make one straight line, then hold and keep breathing.", secs: [1.2, 4, 1.2, 0.8], box: LOW, poses: [{ ...PLANK, hip: [89, 130], a: 70, hand: [150, 136], hand2: [154, 136] }, { hip: [89, 120], a: 83 }] },
  side: { name: "Side plank", how: "Elbow under your shoulder, feet stacked. Lift your hips off the floor and hold them there. Bend your knees to make it easier.", secs: [1.2, 4, 1.2, 0.8], box: LOW, poses: [{ hip: [99, 130], a: 69, leg: [38, 132], toe: [36, 124], leg2: [38, 134], toe2: [36, 137], hand: [139, 75], hand2: [150, 137], elbow2: [138, 135] }, { hip: [98, 120], a: 80, hand: [141, 72] }] },
  bridge1: { name: "Single-leg bridge", how: "On your back, one foot flat and the other leg straight. Push through the heel and lift your hips until you are in one line.", secs: [1.3, 0.8, 1.8, 0.5], box: LOW, poses: [{ ...LYING, leg: [157, 114], toe: [161, 100], leg2: [134, 133] }, { a: -115, n: 25, leg: [150, 86], toe: [152, 71] }] },
  bridge: { name: "Glute bridge", how: "On your back, both feet flat. Breathe out, push through your heels and lift your hips. Come down slowly.", secs: [1.4, 0.8, 1.8, 0.6], box: LOW, poses: [{ ...LYING, leg: [132, 133], leg2: [138, 133] }, { a: -115, n: 25 }] },
  hip: { name: "Hip flexor stretch", how: "Kneel on one knee. Tuck your tail under, then shift forward until you feel the front of the back hip. Stay there and breathe.", secs: [2, 4, 1.6, 0.6], poses: [{ hip: [74, 103], a: 2, leg: [108, 133], leg2: [44, 134], toe2: [30, 137], hand: [82, 97], hand2: [86, 97] }, { hip: [88, 107], a: -2, hand: [96, 101], hand2: [100, 101] }] },
  ankle: { name: "Ankle rocks", how: "Foot a few centimetres from the wall. Bring your knee to the wall and keep the heel down.", secs: [1.3, 0.6, 1.3, 0.4], props: [wall(144)], poses: [{ hip: [98, 80], a: 8, leg: [118, 133], leg2: [64, 131], toe2: [78, 137], hand: [139, 54], hand2: [139, 58] }, { hip: [110, 94], a: 5, leg2: [66, 127] }] },
  breathe: { name: "Breathing", how: "Lie on your back, knees bent, hands on your belly. Let belly and ribs widen as you breathe in, and sink as you breathe out.", secs: [3.6, 0.4, 4.4, 0.4], box: LOW, poses: [{ ...LYING, leg: [132, 133], leg2: [138, 133], hand: [90, 120], hand2: [94, 120], belly: 4 }, { hand: [90, 113], hand2: [94, 113], belly: 19 }] },
  slide: { name: "Heel slides", how: "On your back, knees bent. Breathe out and slide one heel away. Bring it back and keep your lower back still.", secs: [2.6, 0.3, 2.2, 0.5], box: LOW, poses: [{ ...LYING, leg: [130, 133], toe: [144, 136], leg2: [137, 133] }, { leg: [159, 133], toe: [164, 119] }] },
  clam: { name: "Clamshell", how: "Seen from above. Lie on your side, knees bent, feet together. Open the top knee and don’t let your hips roll back.", secs: [1.3, 0.5, 1.8, 0.4], box: LOW, props: [{ x: 12, y: 60, w: 176, h: 78 }], poses: [{ sh: [62, 92], a: -92, leg: [152, 101], toe: [162, 112], knee: [127, 117], leg2: [150, 106], toe2: [160, 117], knee2: [124, 121], hand: [88, 118], elbow: [72, 109], hand2: [22, 96] }, { knee: [127, 76] }] },
  dog: { name: "Bird dog", how: "On hands and knees. Reach one arm forward and the opposite leg back, level with your body. Pause, and keep your hips flat.", secs: [1.8, 1, 1.8, 0.5], box: LOW, poses: [{ hip: [80, 103], a: 86, leg: [50, 134], toe: [36, 137], leg2: [54, 134], toe2: [40, 137], hand: [122, 136], hand2: [126, 136] }, { leg: [21, 98], toe: [16, 112], hand2: [159, 90] }] },
} satisfies Record<string, Figure>;
export type FigureKey = keyof typeof FIGURES;
export const figure = (k: FigureKey): Figure & { box: string } => ({ box: FULL, ...FIGURES[k] });

/** Which figures go with each exercise in WORK. */
export const SHOWS: Record<string, FigureKey[]> = {
  "Squat": ["squat"], "Romanian deadlift": ["hinge"], "Step-up or split squat": ["step", "split"], "Row or press-up": ["row", "press"], "Calf raise": ["calf"], "Plank": ["plank"],
  "Side plank": ["side"], "Single-leg bridge": ["bridge1"], "Hip flexor stretch": ["hip"], "Ankle rocks against a wall": ["ankle"],
  "Breathing, lying down": ["breathe"], "Heel slides": ["slide"], "Glute bridge": ["bridge"], "Clamshell": ["clam"], "Bird dog": ["dog"],
};
/** Calf raises are on one leg in one list and on both feet in the other. */
export const shows = (item: string, dose: string): FigureKey[] => (item === "Calf raises" ? [dose.includes("both feet") ? "calves" : "calf"] : SHOWS[item] ?? []);

const mix = (a: number, b: number, u: number) => a + (b - a) * u, rad = (d: number) => (d * Math.PI) / 180;
/** The knee or elbow between two ends. `side` 1 bends forward, -1 back. */
function bend([x, y]: P, [X, Y]: P, one: number, two: number, side: 1 | -1): P {
  const far = Math.hypot(X - x, Y - y) || 0.01, dx = (X - x) / far, dy = (Y - y) / far, along = Math.min(one, (one * one - two * two + far * far) / (2 * far)), out = side * Math.sqrt(Math.max(0, one * one - along * along));
  return [x + dx * along + dy * out, y + dy * along - dx * out];
}
/** Every joint at `u`, from 0 at the start of the movement to 1 at the end of it. */
export function joints(k: FigureKey, u: number) {
  const f = figure(k), all = f.poses.reduce<Pose[]>((l, p) => [...l, { ...l.at(-1), ...p } as Pose], []), i = Math.min(all.length - 2, Math.floor(u * (all.length - 1))), v = u * (all.length - 1) - i, A = all[i], B = all[i + 1];
  const p = (a: P, b: P): P => [mix(a[0], b[0], v), mix(a[1], b[1], v)], maybe = (a?: P, b?: P) => a && p(a, b ?? a), flat = ([x, y]: P): P => [x + 15, y + 4], a = rad(mix(A.a, B.a, v)), n = a + rad(mix(A.n ?? 0, B.n ?? 0, v)), up = [Math.sin(a), -Math.cos(a)];
  const hip: P = A.hip ? p(A.hip, B.hip!) : [A.sh![0] - up[0] * LIMB.back, A.sh![1] - up[1] * LIMB.back], sh: P = [hip[0] + up[0] * LIMB.back, hip[1] + up[1] * LIMB.back], head: P = [sh[0] + Math.sin(n) * LIMB.neck, sh[1] - Math.cos(n) * LIMB.neck];
  const leg = p(A.leg, B.leg), leg2 = p(A.leg2, B.leg2), hand = p(A.hand, B.hand), hand2 = p(A.hand2, B.hand2), belly = mix(A.belly ?? 0, B.belly ?? 0, v);
  return { hip, sh, head, belly, leg, toe: p(A.toe ?? flat(A.leg), B.toe ?? flat(B.leg)), knee: maybe(A.knee, B.knee) ?? bend(hip, leg, LIMB.thigh, LIMB.shin, 1), leg2, toe2: p(A.toe2 ?? flat(A.leg2), B.toe2 ?? flat(B.leg2)), knee2: maybe(A.knee2, B.knee2) ?? bend(hip, leg2, LIMB.thigh, LIMB.shin, 1), hand, elbow: maybe(A.elbow, B.elbow) ?? bend(sh, hand, LIMB.upper, LIMB.fore, -1), hand2, elbow2: maybe(A.elbow2, B.elbow2) ?? bend(sh, hand2, LIMB.upper, LIMB.fore, -1) };
}
export const PARTS = ["arm2", "leg2", "foot2", "back", "belly", "head", "leg", "foot", "arm", "weight"] as const;
export type Part = (typeof PARTS)[number];
/** The figure's outlines at `u`. Each part keeps the same commands throughout, so a browser can move between them. */
export function outline(k: FigureKey, u: number): Record<Part, string> {
  const j = joints(k, u), at = (p: P) => p.map((n) => Math.round(n * 10) / 10).join(" "), line = (...p: P[]) => `M${p.map(at).join("L")}`, dot = ([x, y]: P) => line([x, y], [x + 0.1, y]);
  return { arm2: line(j.sh, j.elbow2, j.hand2), leg2: line(j.hip, j.knee2, j.leg2), foot2: line(j.leg2, j.toe2), back: line(j.hip, j.sh), belly: `M${at(j.hip)}Q${at([(j.hip[0] + j.sh[0]) / 2, (j.hip[1] + j.sh[1]) / 2 - j.belly])} ${at(j.sh)}`, head: dot(j.head), leg: line(j.hip, j.knee, j.leg), foot: line(j.leg, j.toe), arm: line(j.sh, j.elbow, j.hand), weight: dot(j.hand) };
}
/** One full repetition as steps that a browser plays in a loop. */
export function loop(k: FigureKey, steps = 8) {
  const [out, hold, back, rest] = figure(k).secs, secs = out + hold + back + rest, ease = (x: number) => x * x * (3 - 2 * x), each = Array.from({ length: steps + 1 }, (_, i) => i / steps);
  const frames = [...each.map((x) => ({ at: out * x, u: ease(x) })), ...each.map((x) => ({ at: out + hold + back * x, u: ease(1 - x) })), { at: secs, u: 0 }], drawn = frames.map((f) => outline(k, f.u));
  return { secs, times: frames.map((f) => (f.at / secs).toFixed(4)).join(";"), values: Object.fromEntries(PARTS.map((p) => [p, drawn.map((d) => d[p]).join(";")])) as Record<Part, string> };
}
