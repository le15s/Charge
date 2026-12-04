// Checks for the injury note hints. Run: npm run check:note
import assert from "node:assert/strict";
import { areasMentioned } from "../src/lib/limits";

let n = 0;
const test = (name: string, fn: () => void) => { fn(); n++; console.log("ok  ", name); };
test("a torn ACL points at the knees", () => assert.deepEqual(areasMentioned("torn ACL two years ago, doctor cleared me for light squats"), ["knee"]));
test("several areas in one note", () => assert.deepEqual(areasMentioned("Rotator cuff surgery, and my left wrist clicks. Lumbar disc."), ["shoulder", "elbow_wrist", "lower_back"]));
test("the plain words work in any case", () => assert.deepEqual(areasMentioned("HIPS and Ankle"), ["hip", "ankle"]));
test("a note with no body area suggests nothing", () => assert.deepEqual(areasMentioned("I get dizzy when I train fasted"), []));
test("a word inside another word does not count", () => assert.deepEqual(areasMentioned("kneeling is boring, footballer"), []));
console.log(`\n${n} checks passed`);
