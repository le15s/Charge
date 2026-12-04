// Client-safe. The longer explanation of each of the six goals offered at sign-up (and in Settings): what the goal is, how it is done,
// what training for it means in daily life, the look it leads to, and well-known people for that look.
//
// Rules for this file:
//  - The numbers for eating and training are read from src/lib/goals.ts, the same file that builds the plans and the food targets, so this text can never
//    disagree with what the site does.
//  - A person is named only for a fact that was checked in a source (Wikipedia pages for Chris Bumstead and Eddie Hall, opened on 2026-12-03; the rest are
//    widely documented titles). A name stands for a LOOK or a result, never for a method: we do not know what any of them ate or did, and a famous body
//    is also years, genetics and sometimes things nobody should copy.
//  - Where no person honestly stands for a goal, the text says so instead of making one up.
import { FOOD_PROFILES, PROFILES, type GoalId } from "./goals";

export type Example = { name: string; known: string };
export type Explain = {
  what: string;
  how: string[];
  means: string[];
  look: string;
  examples: Example[];
  /** shown when no named person honestly fits */
  noNames?: string;
  careful: string;
};

const pct = (n: number) => `${Math.abs(Math.round(n * 100))}%`;
function eating(id: GoalId): string {
  const f = FOOD_PROFILES[id], a = f.calories.adj;
  const cal = a === 0 ? "about what you burn" : a > 0 ? `about ${pct(a)} more than you burn` : `about ${pct(a)} less than you burn`;
  return `Eating: ${cal}, with about ${f.protein.target} g of protein per kilo of body weight a day. Charge sets these numbers for you in Food.`;
}
function training(id: GoalId): string {
  const P = PROFILES[id];
  return `Training: ${P.summary} About ${P.weeklySets[0]} to ${P.weeklySets[1]} hard sets per muscle per week.`;
}

export const EXPLAIN: Record<GoalId, Explain> = {
  muscle: {
    what: "Making your muscles bigger: more size, shape and proportion. Most people want it for how they look; the strength comes with it.",
    how: [
      "Lift weights you can move for roughly 6 to 15 reps, taking most sets close to the point where you could not do many more.",
      "Do enough weekly sets for each muscle and train each one about twice a week.",
      "Add a little weight or a rep over time. Growth comes from doing slightly more than before, for months.",
      eating("muscle"),
    ],
    means: [
      "3 to 6 sessions a week, 45 to 90 minutes each, depending on the split.",
      "Patience: visible change takes months, and a lot of years to get close to a very muscular look.",
      "Eating enough, and sleeping, matter as much as the sets.",
    ],
    look: "Fuller shoulders, chest, arms, back and legs; a clear difference between the waist and the upper body.",
    examples: [
      { name: "Arnold Schwarzenegger", known: "won the Mr. Olympia bodybuilding title seven times (1970 to 1975 and 1980)" },
      { name: "Chris Bumstead", known: "won the Mr. Olympia Classic Physique title six times (2019 to 2024), a lighter, more proportioned style than open bodybuilding" },
    ],
    careful: "The biggest physiques in the world come from years of training, genetics and often drugs that Charge does not cover. Use them to see what a look is, not as a plan or a promise.",
  },
  lose: {
    what: "Losing body fat while keeping the muscle you have, so you end up leaner and not just lighter.",
    how: [
      "Eat less than you burn, but not so much less that you lose strength or muscle.",
      "Keep lifting properly (6 to 12 reps on the big lifts). Training tells your body to keep the muscle.",
      "Eat plenty of protein, and walk or move more through the day.",
      eating("lose"),
    ],
    means: [
      "3 to 5 sessions a week of the same kind of lifting, not only cardio.",
      "A slow, steady pace: a weekly loss of about a quarter to one percent of your body weight is what coaching guides suggest (Charge's weight trend card uses the same band).",
      "Hunger and tiredness are normal on a deficit; taking breaks at maintenance is allowed.",
    ],
    look: "Leaner waist, visible shape in the shoulders, arms and legs, with the muscle you already have showing.",
    examples: [],
    noNames: "Nobody is famous for \"losing fat\" as a physique: it is a phase, and the look at the end is a lean version of whatever body someone built. Bodybuilders do it before a contest (Chris Bumstead on stage is one example of how lean that can get), but that level is a competition shape that is not kept all year, and it is not the aim for most people.",
    careful: "Charge will not plan a deficit for someone who is already underweight, and it refuses a goal weight that is too low. If you lose weight fast, feel dizzy or stop having your period, see a doctor.",
  },
  recomp: {
    what: "Losing fat and building muscle at the same time, slowly, so your weight stays about the same while your shape changes.",
    how: [
      "Lift like someone building muscle: enough sets, close to the limit, adding weight over time.",
      "Eat close to what you burn, a touch under, with a lot of protein.",
      "Be patient: the scale barely moves, so use the tape, the mirror and your lifts.",
      eating("recomp"),
    ],
    means: [
      "3 to 5 sessions a week, plus a lot of attention to food and sleep.",
      "Slower than building muscle or losing fat on their own.",
      "It works best for beginners, people coming back after a break, and people with some extra fat to lose; the more trained you are, the slower it gets.",
    ],
    look: "Athletic and lean-muscular: not extreme in any direction, a body that looks fit in everyday clothes and in a swimsuit.",
    examples: [],
    noNames: "No famous person is known for recomposition on purpose. It is mostly how beginners and people returning to training change, so any name would be an invention.",
    careful: "If your weight is already low, or you are very trained, it is often better to pick \"Build muscle\" or \"Lose fat\" and switch later. Charge warns when the goal weight does not match the goal.",
  },
  strength: {
    what: "Getting stronger: lifting heavier loads for a few reps. Your muscles may grow, but the aim is the number on the bar.",
    how: [
      "Train the main lifts (squat, bench press, deadlift, overhead press, rows) with heavy loads, about 3 to 6 reps, resting 3 minutes or more between hard sets.",
      "Add small amounts of weight as often as you can do it with good form.",
      "Support the main lifts with moderate work for the muscles that help them.",
      eating("strength"),
    ],
    means: [
      "3 to 5 sessions a week, 60 to 100 minutes, with long rests, so sessions are slow.",
      "Technique matters more than anywhere else: a heavy set with bad form is how people get hurt.",
      "Progress comes in small jumps and stalls sometimes; deload weeks and patience are part of it.",
    ],
    look: "Often thick and dense (back, legs, trunk) rather than lean or sculpted. How you look depends on how much you eat.",
    examples: [
      { name: "Eddie Hall", known: "deadlifted 500 kg in 2016 and won World's Strongest Man in 2017" },
      { name: "Lasha Talakhadze", known: "Olympic champion in super heavyweight weightlifting in 2016 and 2020, a record holder in the sport" },
    ],
    careful: "These are some of the strongest people alive after many years of training. Start light, learn the lifts, and add weight slowly.",
  },
  maintain: {
    what: "Staying in shape: keeping the fitness, muscle and weight you have, with the least effort that works.",
    how: [
      "Train regularly but with less volume than someone chasing growth. Studies on reduced training found that much less work can keep much of what you built.",
      "Eat about what you burn.",
      "Move every day (walking counts) and sleep well.",
      eating("maintain"),
    ],
    means: [
      "2 to 4 sessions a week of 30 to 60 minutes, which many people can keep up for life.",
      "No big changes expected; the win is keeping habits for years.",
      "You can switch to another goal whenever you want to push.",
    ],
    look: "Whatever you have now, kept: healthy, capable, comfortable.",
    examples: [
      { name: "Jack LaLanne", known: "an American fitness pioneer who exercised almost every day and lived to 96 (1914 to 2011)" },
    ],
    careful: "\"Maintain\" is not \"do nothing\": below a minimum of weekly training, muscle and fitness do fade. Charge's plans keep the sets in a range that holds them.",
  },
  endurance: {
    what: "Being able to keep going: lighter loads and more reps in the gym, and the fitness to last longer in running, cycling, swimming or sport.",
    how: [
      "Lift with lighter loads for more reps (often 12 to 25) and shorter rests, so the muscles can work for a long time.",
      "Add steady cardio that you can keep up, plus some harder intervals once the base is there.",
      "Build up the time or distance slowly, a little each week.",
      eating("endurance"),
    ],
    means: [
      "3 to 6 sessions a week, short rests, and a lot of weekly time on your feet, bike or in the water.",
      "Eating enough carbohydrates to fuel the work.",
      "Slow progress, and a high risk of overuse injuries if you add too much too fast.",
    ],
    look: "Lean, light and wiry, with strong legs and heart; usually less muscle size than a lifter.",
    examples: [
      { name: "Eliud Kipchoge", known: "won the Olympic marathon in 2016 and 2020, and ran the first marathon under two hours (1:59:40 in Vienna in 2019, not an official record because of the pacing help)" },
    ],
    careful: "Elite endurance athletes train many hours a week. Training for an event needs a plan for that event; Charge builds the strength and conditioning side.",
  },
};
