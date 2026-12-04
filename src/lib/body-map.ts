// Client-safe (types only from the other files). The drawings behind the body map picker: a front and a back figure, and a closer drawing of each muscle that
// has parts (upper and middle chest, the three delt heads, the triceps' long head...). Nothing here reads the exercise library.
//
// The look: a stocky, muscular figure built from straight lines only (a low-poly mannequin), drawn with thick outlines.
//  - Everything is drawn on a 200 x 326 canvas, the middle of the body on x = 100. Only the RIGHT half is written down: the left half is the same shape
//    flipped with MIRROR. A muscle is one `Region`; all its shapes light up together on both sides of the body.
//  - Shapes that touch share the same corner points, so their lines meet exactly. A few shapes overshoot the outline on purpose: they are clipped to the
//    body, so their edge lies exactly on the outline.
//  - A part that sits inside a bigger one (the long head of the triceps inside the arm) is a hole in the bigger one (fill-rule: evenodd).
// It is a simplified anatomy: it shows where a muscle is, not its exact shape.
import type { HeadKey } from "./heads";
import type { Group } from "./recovery";

export const MIRROR = "matrix(-1 0 0 1 200 0)";
export const VIEW = { w: 200, h: 326 };
export type BodySide = "front" | "back";
type Pt = [number, number];

/** A closed shape from corner points. */
const P = (pts: Pt[]) => `M${pts.map((p) => p.join(" ")).join(" L")} Z`;
/** An open line from corner points. */
const L = (pts: Pt[]) => `M${pts.map((p) => p.join(" ")).join(" L")}`;

export type Region = {
  id: string;
  /** what the name says when you tap it */
  label: string;
  group: Group;
  /** the part this spot stands for: it starts selected in the closer drawing */
  part?: HeadKey;
  /** the right half; the left half is the mirror image */
  d: string[];
  /** where the name tag sits (canvas units) */
  at: [number, number];
};

export type Figure = {
  head: string;
  /** the right half of the outline, from the neck to the crotch */
  body: string;
  /** the right half as a closed shape (to clip the muscles to the body, and to tint the body) */
  clip: string;
  /** thin detail lines that are not muscles (collarbone, ab bands, kneecap...), right half */
  lines: string[];
  regions: Region[];
};

/** Group names as the rest of the site spells them (recovery.ts has the same list; scripts/check-partsearch.ts makes sure they match). */
/** The most muscles one workout built from the map can have. */
export const MAP_MAX_GROUPS = 6;

export const GROUP_NAME: Record<Group, string> = { chest: "Chest", back: "Back", shoulders: "Shoulders", biceps: "Biceps", triceps: "Triceps", quads: "Quads", hamstrings: "Hamstrings", glutes: "Glutes", "lower back": "Lower back", calves: "Calves", abs: "Abs", forearms: "Forearms" };

// ---------- the outline (the same for the front and the back) ----------
const HEAD = P([[100, 6], [111, 11], [114, 24], [109, 38], [100, 45], [91, 38], [86, 24], [89, 11]]);
const BODY_PTS: Pt[] = [
  [111, 37], [114, 54], [125, 56], [135, 61], [144, 67], // neck, then the slope of the trapezius to the tip of the shoulder
  [157, 72], [165, 84], [166, 100], [170, 114], // shoulder cap, outside of the upper arm
  [173, 130], [178, 148], [180, 172], [181, 188], // elbow, forearm, wrist
  [185, 200], [184, 214], [179, 222], [170, 222], [165, 214], [164, 200], [165, 188], // hand
  [160, 170], [154, 150], [150, 130], [146, 112], [141, 95], // inside of the forearm and the upper arm, up to the armpit
  [139, 106], [135, 122], [127, 142], [128, 154], [134, 168], [139, 178], // side of the body: chest, waist, hip
  [141, 194], [139, 214], [134, 236], [133, 246], // outside of the thigh to the knee
  [137, 258], [135, 276], [130, 296], // calf
  [132, 306], [133, 314], [114, 314], [113, 306], [113, 296], // foot
  [110, 276], [107, 258], [106, 246], [105, 230], [103, 200], [101, 178], // inside of the leg up to the crotch
];
const BODY = L(BODY_PTS);
const CLIP = `${BODY} L100 178 L100 36 Z`;

// ---------- shapes that two neighbours share ----------
const ARMPIT: Pt = [141, 95];
const ARM_TOP: Pt[] = [ARMPIT, [154, 103], [169, 110], [170, 114]]; // the lower edge of the shoulder cap, ending on the outline of the arm
const UPPER_ARM = P([...ARM_TOP, [173, 130], [150, 130], [146, 112]]);
const FOREARM = P([[150, 130], [173, 130], [178, 148], [180, 172], [181, 188], [165, 188], [160, 170], [154, 150]]);
const CALF = P([[106, 246], [133, 246], [137, 258], [135, 276], [130, 296], [113, 296], [110, 276], [107, 258]]);
const THIGH_FRONT = P([[100, 177], [120, 175], [139, 178], [141, 194], [139, 214], [134, 236], [106, 236], [105, 230], [103, 200]]);
const G_BOTTOM: Pt[] = [[100, 185], [106, 189], [116, 192], [128, 193], [137, 190], [140, 186]]; // glutes | hamstrings
const THIGH_BACK = P([...G_BOTTOM, [141, 194], [139, 214], [134, 236], [106, 236], [105, 230], [103, 200]]);
const TRAP_LOW: Pt[] = [[144, 67], [130, 76], [114, 80], [100, 82]]; // upper traps | mid-back
const REAR_IN: Pt[] = [[144, 67], [141, 80], ARMPIT]; // mid-back | rear shoulder
const LAT_IN: Pt[] = [ARMPIT, [124, 104], [112, 118], [104, 134]]; // mid-back | lats
const MID_BACK = P([...TRAP_LOW.slice().reverse(), ...REAR_IN.slice(1), ...LAT_IN.slice(1), [100, 138]]);

// ---------- front ----------
const FRONT: Figure = {
  head: HEAD,
  body: BODY,
  clip: CLIP,
  lines: [
    L([[104, 67], [118, 64.5], [131, 65.5], [138, 70]]), // collarbone
    L([[109, 42], [103.5, 57]]), // neck muscle
    L([[100, 124], [113, 124]]), L([[100, 138], [112.2, 138]]), L([[100, 152], [110.3, 152]]), // the bands of the abs
    L([[121, 117], [127, 120]]), L([[122, 124], [128, 127]]), L([[123, 131], [128, 134]]), // ribs
    L([[127, 181], [126, 208], [123, 234]]), L([[113, 183], [114, 208], [115, 234]]), // the three parts of the thigh
    P([[114, 241], [119.5, 237], [125, 241], [123, 247], [116, 247]]), // kneecap
    L([[119.5, 250], [120, 292]]), // shin
  ],
  regions: [
    { id: "chest", label: "Chest", group: "chest", at: [118, 92], d: [P([[100, 72], [130, 70], [138, 84], ARMPIT, [136, 105], [124, 112], [110, 111], [100, 106]])] },
    { id: "abs", label: "Abs & obliques", group: "abs", at: [108, 140], d: [
      P([[100, 106], [110, 111], [113, 124], [112, 140], [110, 154], [106, 166], [100, 170]]),
      P([[110, 111], [124, 112], [136, 105], ARMPIT, [139, 106], [135, 122], [127, 142], [128, 154], [134, 168], [120, 166], [106, 166], [110, 154], [112, 140], [113, 124]]),
    ] },
    { id: "quads", label: "Quads", group: "quads", at: [121, 205], d: [THIGH_FRONT] },
    { id: "calves", label: "Calves", group: "calves", at: [121, 272], d: [CALF] },
    { id: "shoulders", label: "Shoulders", group: "shoulders", at: [155, 86], d: [P([[130, 70], [144, 67], [157, 72], [165, 84], [166, 100], [169, 110], [154, 103], ARMPIT, [138, 84]])] },
    { id: "biceps", label: "Biceps", group: "biceps", at: [157, 118], d: [UPPER_ARM] },
    { id: "forearms", label: "Forearms", group: "forearms", at: [166, 160], d: [FOREARM] },
  ],
};

// ---------- back ----------
const BACK: Figure = {
  head: HEAD,
  body: BODY,
  clip: CLIP,
  lines: [
    L([[116, 83], [113, 100], [122, 114], [137, 102]]), // shoulder blade
    L([[119, 194], [120, 234]]), // between the hamstrings
    L([[120, 250], [120, 287]]), // between the heads of the calf
  ],
  regions: [
    { id: "glutes", label: "Glutes", group: "glutes", at: [118, 172], d: [P([[100, 159], [114, 157], [128, 158], [131, 161], [134, 168], [139, 178], ...G_BOTTOM.slice().reverse()])] },
    { id: "hamstrings", label: "Hamstrings", group: "hamstrings", at: [121, 212], d: [THIGH_BACK] },
    { id: "calves", label: "Calves", group: "calves", at: [121, 272], d: [CALF] },
    { id: "lower-back", label: "Lower back", group: "lower back", at: [112, 150], d: [P([[100, 138], [104, 134], [112, 148], [127, 150], [128, 154], [131, 161], [128, 158], [114, 157], [100, 159]])] },
    { id: "lats", label: "Lats", group: "back", part: "back.lats", at: [123, 126], d: [P([ARMPIT, [139, 106], [135, 122], [127, 142], [127, 150], [112, 148], [104, 134], [112, 118], [124, 104]])] },
    { id: "mid-back", label: "Mid-back", group: "back", part: "back.mid", at: [116, 100], d: [MID_BACK] },
    { id: "traps", label: "Upper traps", group: "back", part: "back.traps", at: [114, 66], d: [P([[100, 48], [112.5, 48], [114, 54], [125, 56], [135, 61], ...TRAP_LOW])] },
    { id: "rear-delts", label: "Rear delts", group: "shoulders", part: "shoulders.rear", at: [155, 88], d: [P([[144, 67], [157, 72], [165, 84], [166, 100], [169, 110], [154, 103], ARMPIT, [141, 80]])] },
    { id: "triceps", label: "Triceps", group: "triceps", at: [157, 118], d: [UPPER_ARM] },
    { id: "forearms", label: "Forearms", group: "forearms", at: [166, 160], d: [FOREARM] },
  ],
};

export const FIGURES: Record<BodySide, Figure> = { front: FRONT, back: BACK };
export const regionsOf = (side: BodySide) => FIGURES[side].regions;
/** Every muscle spot on the map (a muscle seen from the front and the back has the same id on both). */
export const ALL_REGIONS: Region[] = [...FRONT.regions, ...BACK.regions.filter((r) => !FRONT.regions.some((f) => f.id === r.id))];
export const regionById = (id: string): Region | undefined => ALL_REGIONS.find((r) => r.id === id);

// ---------- the closer drawings ----------
export type ZoomPart = {
  key: HeadKey;
  d: string[];
  /** where the name tag sits (canvas units of the closer drawing) */
  at: [number, number];
  /** draw the paths with a hole where another part sits inside this one */
  holes?: boolean;
  /** drawn with a dashed line: a muscle under the others */
  deep?: boolean;
};
export type Zoom = {
  title: string;
  /** x, y, width, height of the piece of the body that is shown */
  box: [number, number, number, number];
  /** "front" / "back": a close-up of that figure (its outline, mirrored). "own": drawn on its own (the side view of the shoulder). */
  of: BodySide | "own";
  parts: ZoomPart[];
  /** thin detail lines (not muscles) */
  lines: string[];
  /** muscles next to it, drawn very faintly so you can see where you are (region ids) */
  near: string[];
  /** the outline, drawn once (thick): for "own" it is the only outline; for "front" / "back" it replaces the whole body's outline */
  outline?: string[];
  /** only for "own": small words on the drawing */
  captions?: { text: string; at: [number, number]; anchor?: "start" | "end" | "middle" }[];
};

const ARM_BOX: [number, number, number, number] = [132, 92, 54, 78];
// the arm on its own: the lines of the outside and the inside of the arm (the body next to it is left out)
const ARM_LINES = [L([[157, 72], [165, 84], [166, 100], [170, 114], [173, 130], [178, 148], [180, 172], [181, 188]]), L([[141, 95], [146, 112], [150, 130], [154, 150], [160, 170], [165, 188]])];
// the belly of the biceps and the long head of the triceps sit inside the arm: holes in the bigger part
const BICEPS_BELLY = P([[151, 105], [160, 110], [166, 118], [168, 126], [166, 130], [153, 130], [149, 118]]);
const BRACHIORADIALIS = P([[162, 130], [173, 130], [177, 142], [178, 156], [169, 146]]);
const LONG_HEAD = P([[143, 97], [152, 103], [160, 110], [161, 122], [157, 130], [150, 130], [148, 120], [145, 108]]);
const RF = P([[120, 177], [127, 183], [128, 212], [125, 234], [116, 234], [113, 212], [113, 183]]);
const SHORT_HEAD = P([[126, 208], [133, 216], [134, 234], [124, 235], [122, 218]]);
const GASTROC = P([[100, 246], [140, 246], [140, 268], [128, 280], [120, 288], [112, 280], [100, 268]]);
const SOLEUS = P([[100, 268], [112, 280], [120, 288], [128, 280], [140, 268], [140, 296], [100, 296]]);

export const ZOOMS: Partial<Record<Group, Zoom>> = {
  chest: {
    title: "Chest", of: "front", box: [44, 52, 112, 66], near: ["shoulders", "abs"],
    lines: [L([[104, 67], [118, 64.5], [131, 65.5], [138, 70]])],
    parts: [
      { key: "chest.upper", at: [118, 79], d: [P([[100, 72], [130, 70], [138, 84], [140.1, 92.5], [100, 88]])] },
      { key: "chest.mid", at: [118, 101], d: [P([[100, 88], [140.1, 92.5], ARMPIT, [136, 105], [124, 112], [110, 111], [100, 106]])] },
    ],
  },
  back: {
    title: "Back", of: "back", box: [44, 44, 112, 128], near: ["rear-delts", "lower-back"],
    lines: [FIGURES.back.lines[0]],
    parts: [
      { key: "back.traps", at: [114, 66], d: FIGURES.back.regions[6].d },
      { key: "back.mid", at: [116, 100], d: FIGURES.back.regions[5].d },
      { key: "back.lats", at: [123, 126], d: FIGURES.back.regions[4].d },
    ],
  },
  shoulders: {
    // a side view of the right shoulder: the front of the body is on the left
    title: "Shoulders", of: "own", box: [0, 10, 200, 190], near: [],
    outline: [L([[74, 118], [72, 196]]), L([[126, 118], [128, 196]])], // the arm
    lines: [L([[82, 44], [52, 60], [28, 84]]), L([[118, 44], [150, 54], [176, 70]])], // collarbone, shoulder blade
    captions: [{ text: "FRONT", at: [26, 188], anchor: "start" }, { text: "BACK", at: [174, 188], anchor: "end" }],
    parts: [
      { key: "shoulders.front", at: [76, 84], d: [P([[100, 132], [74, 118], [58, 90], [62, 64], [82, 44]])] },
      { key: "shoulders.side", at: [100, 66], d: [P([[82, 44], [100, 38], [118, 44], [100, 132]])] },
      { key: "shoulders.rear", at: [124, 84], d: [P([[118, 44], [138, 64], [142, 90], [126, 118], [100, 132]])] },
      { key: "shoulders.cuff", at: [100, 92], deep: true, d: [P([[100, 74], [118, 92], [100, 110], [82, 92]])] },
    ],
  },
  biceps: {
    title: "Biceps", of: "front", box: ARM_BOX, near: ["shoulders", "forearms"],
    outline: ARM_LINES, lines: [],
    parts: [
      { key: "biceps.biceps", at: [159, 118], d: [BICEPS_BELLY] },
      { key: "biceps.deep", at: [168, 140], holes: true, d: [`${UPPER_ARM} ${BICEPS_BELLY}`, BRACHIORADIALIS] },
    ],
  },
  triceps: {
    title: "Triceps", of: "back", box: ARM_BOX, near: ["rear-delts", "forearms"],
    outline: ARM_LINES, lines: [],
    parts: [
      { key: "triceps.long", at: [151, 114], d: [LONG_HEAD] },
      { key: "triceps.short", at: [165, 122], holes: true, d: [`${UPPER_ARM} ${LONG_HEAD}`] },
    ],
  },
  quads: {
    title: "Quads", of: "front", box: [58, 168, 88, 80], near: ["abs"],
    lines: [FIGURES.front.lines[10]],
    parts: [
      { key: "quads.rf", at: [120, 206], d: [RF] },
      { key: "quads.vasti", at: [132, 200], holes: true, d: [`${THIGH_FRONT} ${RF}`] },
    ],
  },
  hamstrings: {
    title: "Hamstrings", of: "back", box: [58, 180, 88, 70], near: ["glutes", "calves"],
    lines: [FIGURES.back.lines[1]],
    parts: [
      { key: "hamstrings.main", at: [112, 214], holes: true, d: [`${THIGH_BACK} ${SHORT_HEAD}`] },
      { key: "hamstrings.short", at: [129, 222], d: [SHORT_HEAD] },
    ],
  },
  calves: {
    title: "Calves", of: "back", box: [56, 240, 88, 66], near: ["hamstrings"],
    lines: [FIGURES.back.lines[2]],
    parts: [
      { key: "calves.gastroc", at: [120, 262], d: [GASTROC] },
      { key: "calves.soleus", at: [120, 290], d: [SOLEUS] },
    ],
  },
};
