// Client-safe. The goals guide: every kind of training goal people have, with the sub-types inside it, what training for it looks like,
// and which of Charge's six goal settings (src/lib/goals.ts) its plans are built from.
//
// Rules for this file:
//  - Only claims that come from a source we opened are given a source (ACSM stretching page, the plyometrics umbrella review, the BoxRox article,
//    and the studies already listed in src/lib/methods.ts). Everything else is a plain description of what the goal is, with no result attached.
//  - "Charge builds it from" says what the code really does today. Charge has six settings; the other goals reuse them, they do not have a plan of their own.
import type { GoalId } from "./goals";

export type GuideSource = { cite: string; url: string };
export const GUIDE_SOURCES = {
  acsmStretch: { cite: "American College of Sports Medicine (2021). Stretching and flexibility guidelines update. ACSM Certified blog.", url: "https://www.acsm.org/blog-detail/acsm-certified-blog/2021/03/18/stretching-and-flexibility-guidelines-update" },
  plyoReview: { cite: "Umbrella review of 29 meta-analyses on plyometric training and physical performance, Sports Medicine - Open (2023). PROSPERO CRD42020217918.", url: "https://link.springer.com/10.1186/s40798-022-00550-8" },
  boxrox: { cite: "BoxRox. The 6 types of calisthenics training explained. A magazine article, not research; we use it only for the names of the styles.", url: "https://www.boxrox.com/the-6-types-of-calisthenics-training-explained/" },
} satisfies Record<string, GuideSource>;
export type GuideSourceId = keyof typeof GUIDE_SOURCES;

export type Sub = { name: string; text: string };
export type Goal = {
  id: string;
  title: string;
  /** one line */
  line: string;
  about: string;
  subs: Sub[];
  /** what a week of training for it tends to look like */
  training: string[];
  /** library ids with photos shown as the pictures */
  pictures: string[];
  /** what Charge does for it today, in plain words */
  charge: string;
  /** the settings the plans are built from (the six in goals.ts); empty = no plan, only a description and the exercises */
  builtFrom: GoalId[];
  /** what the studies found, restated, with the sources they come from */
  found?: string[];
  sources?: GuideSourceId[];
  /** studies already listed on the methods page */
  methodSources?: ("acsm2009" | "schoenfeld2017vol" | "schoenfeld2017load" | "schoenfeld2016rest" | "bickel2011")[];
  /** what we could not find or what to be careful about */
  careful?: string;
  /** link to the exercise library with a search filled in */
  browse: { label: string; q: string };
};

export const GOAL_GUIDE: Goal[] = [
  {
    id: "muscle", title: "Build muscle", line: "Bodybuilding and hypertrophy: more size, shape and proportion.",
    about: "Training to make muscles bigger. Most people want this for looks, some for strength they can see. The work is moderate loads, enough sets per muscle each week, and sets taken close to failure.",
    subs: [
      { name: "Overall size", text: "Every major muscle trained about twice a week. The default for most people." },
      { name: "Proportions and the V-taper", text: "More shoulders, upper back and arms against the waist and hips; often a high share of lateral raises, rows and pulldowns." },
      { name: "A lagging body part", text: "Extra weekly sets for one muscle (calves, arms, chest) while the rest is kept going." },
      { name: "Glutes and lower body", text: "Hip thrusts, split squats, Romanian deadlifts and leg presses given the most sets." },
      { name: "Home or minimal equipment", text: "Dumbbells, bands and a bench, with harder variations (single-arm, slower, paused) instead of heavier bars." },
    ],
    training: ["3 to 6 sessions a week, depending on the split", "6 to 15 reps on most sets, rests of about 1 to 2 minutes", "More weekly sets per muscle tend to mean more growth, up to a point"],
    pictures: ["Incline_Dumbbell_Press", "Barbell_Hip_Thrust", "Cable_Seated_Lateral_Raise"],
    charge: "Plans, the rest timer and the workout check all use the Build muscle ranges. The body map and weekly muscle totals show which muscles are short of sets.",
    builtFrom: ["muscle"], methodSources: ["acsm2009", "schoenfeld2017vol", "schoenfeld2017load"],
    browse: { label: "Browse chest, back, legs and arm exercises", q: "dumbbell" },
  },
  {
    id: "strength", title: "Get stronger", line: "Lift more weight on the big lifts.",
    about: "Training to move heavier loads. It is mostly squat, bench, deadlift and press variations done heavy, in low reps, with long rests.",
    subs: [
      { name: "General strength", text: "Heavy main lifts for 3 to 6 reps, then lighter work to support them." },
      { name: "Powerlifting", text: "A sport built on three lifts: squat, bench press and deadlift. Training is about those lifts, their variations and technique under a heavy bar." },
      { name: "Strongman", text: "Odd objects and events: farmer's walks, stones, yokes, log presses, sled drags." },
      { name: "Olympic weightlifting", text: "A different sport: the snatch and the clean and jerk. As much technique, speed and mobility as strength." },
    ],
    training: ["3 to 5 sessions a week", "Heavy sets of about 1 to 6 reps with 3 to 5 minutes rest on the main lifts", "Small jumps in weight over weeks"],
    pictures: ["Barbell_Deadlift", "Bench_Press_-_Powerlifting", "Barbell_Full_Squat", "Clean_and_Jerk"],
    charge: "Plans use the Get stronger ranges (heavier, longer rests). Powerlifting, strongman and Olympic lifts have exercises in the library and personal-record tracking, but Charge does not coach technique or build a competition peak.",
    builtFrom: ["strength"], methodSources: ["acsm2009", "schoenfeld2016rest"],
    careful: "Competition programming (peaking, attempts, weight classes) is outside what Charge does.",
    browse: { label: "Browse strongman and Olympic lifts", q: "snatch" },
  },
  {
    id: "lose", title: "Lose fat", line: "Get leaner while keeping the muscle you have.",
    about: "Fat loss is mainly about eating less than you use. Lifting is there to tell your body to keep the muscle while you do it.",
    subs: [
      { name: "Keep the muscle", text: "Carry on lifting properly, with the same heavy-ish main lifts." },
      { name: "More daily movement", text: "Walking and everyday activity added on top of the lifting." },
      { name: "Short sessions", text: "Fewer exercises and shorter rests for a busy week." },
    ],
    training: ["3 to 4 lifting sessions a week", "Keep the heavier sets on the big lifts, 6 to 12 reps", "Shorter rests on the smaller exercises"],
    pictures: ["Pullups", "Barbell_Lunge", "Rope_Jumping"],
    charge: "The Lose fat ranges: plans keep the main lifts and shorten the accessory work. The food tab tracks your day against your calorie and protein target.",
    builtFrom: ["lose"],
    careful: "We found no study of our own to cite for the fat-loss ranges; they are rules of thumb. See the methods page.",
    browse: { label: "Browse conditioning exercises", q: "jump" },
  },
  {
    id: "recomp", title: "Recomposition", line: "Add muscle and lose fat at the same time.",
    about: "Slowly changing body shape without a big surplus or deficit. It works best for beginners, people coming back after a break, and people with more body fat to spare.",
    subs: [
      { name: "Beginner", text: "Early progress is fast, so recomposition is realistic." },
      { name: "Coming back", text: "Muscle you built before returns faster than new muscle." },
      { name: "Leaner and flat", text: "Slow and patient. Most people choose a phase of building or of cutting instead." },
    ],
    training: ["Muscle-building style training, a little less volume", "Protein kept high, calories near maintenance"],
    pictures: ["Barbell_Bench_Press_-_Medium_Grip", "Barbell_Squat", "Pullups"],
    charge: "The Recomposition ranges: muscle-building training with a little less volume.",
    builtFrom: ["recomp"],
    careful: "We found no study of our own for these numbers; they are a rule of thumb.",
    browse: { label: "Browse compound lifts", q: "barbell" },
  },
  {
    id: "calisthenics", title: "Calisthenics", line: "Bodyweight strength, from push-ups to handstands.",
    about: "Training with your own body weight: pull-ups, dips, push-ups, squats on one leg, and gymnastic holds. Bars, rings and the floor are all you need. It is a big world with several styles, not one goal.",
    subs: [
      { name: "Aesthetics", text: "Push-ups, pull-ups, dips and their weighted versions, for a lean, muscular look." },
      { name: "Skills: static holds", text: "Handstand, planche, front lever, L-sit, human flag. You hold a shape, for seconds." },
      { name: "Skills: dynamic", text: "Muscle-ups, handstand push-ups, pistol squats, archer pull-ups. A hard move you can repeat." },
      { name: "Freestyle", text: "Linking moves in flowing sequences with flips and spins; the style of the competitions." },
      { name: "Street lifting", text: "Weighted pull-ups, dips, muscle-ups and squats: bodyweight moves with a belt or vest." },
      { name: "Strength-endurance", text: "High-rep sets of push-ups, dips and squats with short rests." },
      { name: "Mobility", text: "Active flexibility and shoulder, hip and wrist range for the skills." },
    ],
    training: ["3 to 5 sessions a week; skills are practised fresh, often at the start", "Progressions: an easier version, then the full one, then a harder one (for example tuck, advanced tuck, straddle, full)", "Skills take months; strength-endurance and aesthetics respond faster"],
    pictures: ["Pullups", "Muscle_Up", "Handstand_Push-Ups", "Dips_-_Chest_Version"],
    charge: "Plans for a calisthenics athlete use the Build muscle, Get stronger or endurance ranges, whichever fits the style. The library has pistol and shrimp squats, archer, typewriter, commando and towel pull-ups, pseudo planche and Hindu push-ups, hollow body hold, L-sit, dragon flag, wall handstand hold, planche lean, tuck front lever hold. In the exercise library, set the equipment filter to Bodyweight to see only moves that need nothing.",
    builtFrom: ["muscle", "strength", "endurance"], sources: ["boxrox"],
    careful: "The styles above are the names a magazine article uses; we found no research that ranks them. Static skills like the planche and the front lever are not timed or progressed for you: log them as a hold and use the progression moves in the library.",
    browse: { label: "Browse bodyweight exercises", q: "body only" },
  },
  {
    id: "endurance", title: "Muscular endurance", line: "Keep going for many reps, with less rest.",
    about: "Being able to do many repetitions or keep a position for a long time. It suits people who do bodyweight circuits, climbers and anyone who wants to feel less tired in daily life.",
    subs: [
      { name: "High-rep sets", text: "Light to moderate loads, 15 or more reps." },
      { name: "Circuits", text: "Several exercises back to back, then a short rest." },
      { name: "Sport conditioning", text: "Rounds that look like a sport, for example rowing, boxing or carrying." },
    ],
    training: ["Lighter loads, 15 or more reps, rests under about 90 seconds", "Circuits and supersets save time"],
    pictures: ["Mountain_Climbers", "Bodyweight_Walking_Lunge", "Rope_Jumping"],
    charge: "The Endurance ranges: higher reps and shorter rests. Supersets and circuits are available when you build a routine.",
    builtFrom: ["endurance"], methodSources: ["acsm2009"],
    browse: { label: "Browse bodyweight conditioning", q: "mountain" },
  },
  {
    id: "power", title: "Athletic power and speed", line: "Jump higher, sprint faster, change direction quicker.",
    about: "Training to produce force quickly: jumps, bounds, throws, sprints and fast lifts. It matters for team sports, track and any sport with jumps or quick starts.",
    subs: [
      { name: "Jumping", text: "Box jumps, jump squats, depth jumps and broad jumps." },
      { name: "Sprinting and changes of direction", text: "Short sprints, sled work, lateral bounds and cuts." },
      { name: "Throwing and rotation", text: "Medicine-ball throws and rotational power." },
      { name: "Power for older adults", text: "Fast, light and safe movements as a way to keep power." },
    ],
    training: ["2 to 3 sessions a week, kept short and fresh", "A few quality jumps or sprints, with full rest", "Strength training supports it"],
    pictures: ["Front_Box_Jump", "Freehand_Jump_Squat", "Kettlebell_Thruster", "One-Arm_Kettlebell_Swings"],
    found: [
      "An umbrella review of 29 meta-analyses of plyometric training found improved sprint time (small effects in non-athletes over 10 and 20 metres, large over 30 metres, moderate in several team sports), moderate to large jump gains in team sports, and moderate gains in muscle power in older adults.",
      "Only 5 of the 29 meta-analyses compared a training group with a control group; the authors say the results should be interpreted with caution, and few of the included studies involved women or older adults.",
    ],
    sources: ["plyoReview"],
    charge: "The library has jumps, bounds, kettlebell swings and sled work. Plans for this goal are built from the Get stronger or Build muscle ranges; Charge does not set jump counts, contacts or sprint distances.",
    builtFrom: ["strength"],
    careful: "Jumps are hard on knees and ankles when you are tired. Keep them early in a session and the sets short.",
    browse: { label: "Browse jumps and plyometrics", q: "jump" },
  },
  {
    id: "mobility", title: "Mobility and flexibility", line: "Move through more range, with less stiffness.",
    about: "Being able to bend, reach and rotate through a full range, and control it. It helps most skills, from squats to handstands, and many people just want to feel less stiff.",
    subs: [
      { name: "Static stretching", text: "Holding a stretch to lengthen a muscle group." },
      { name: "Dynamic warm-up", text: "Leg swings, arm circles and bodyweight moves done before a session." },
      { name: "Active range", text: "Strength at the ends of a joint's range, for example a deep squat hold or an L-sit." },
      { name: "Flexibility for a skill", text: "Splits, pancake or bridge, trained for a particular goal." },
    ],
    training: ["Short sessions, on most days, or after training", "Move gently into mild tightness, never into pain"],
    pictures: ["Worlds_Greatest_Stretch", "Childs_Pose", "Cat_Stretch", "Kneeling_Hip_Flexor"],
    found: [
      "The American College of Sports Medicine's stretching update says to stretch at least 2 to 3 times a week (daily is the most effective), to hold a static stretch for 10 to 30 seconds in most adults and 30 to 60 seconds in older adults, to do a series of stretches for each major muscle-tendon unit, and to stretch to the point of tightness or mild discomfort.",
    ],
    sources: ["acsmStretch"],
    charge: "The library has stretches with photos, and the muscle filter finds stretches for a muscle. Charge does not build a mobility routine or time your holds for you.",
    builtFrom: [],
    careful: "A source we opened did not give a number of repetitions per stretch. Stop if a stretch hurts.",
    browse: { label: "Browse stretches", q: "stretch" },
  },
  {
    id: "functional", title: "Functional and hybrid fitness", line: "A bit of everything: strength, conditioning and carrying.",
    about: "Mixed training: kettlebells, carries, circuits, intervals and a few barbell lifts. It suits people who want to be generally able, not to specialise.",
    subs: [
      { name: "Kettlebell training", text: "Swings, cleans, presses and Turkish get-ups." },
      { name: "Circuits and intervals", text: "Timed rounds of lifts, jumps and carries." },
      { name: "Hybrid: lifting plus running or cycling", text: "Strength days around endurance days." },
      { name: "Carries and odd objects", text: "Farmer's walks, suitcase carries, sled drags." },
    ],
    training: ["3 to 5 varied sessions a week", "Rest days between hard days"],
    pictures: ["One-Arm_Kettlebell_Swings", "Farmers_Walk", "Kettlebell_Thruster"],
    charge: "Kettlebell, carry and sled exercises are in the library, and you can build circuits with supersets. Charge does not time rounds or plan running.",
    builtFrom: ["endurance", "maintain"],
    browse: { label: "Browse kettlebell exercises", q: "kettlebell" },
  },
  {
    id: "maintain", title: "Health and staying in shape", line: "Feel good, stay strong, keep what you have.",
    about: "Training to stay healthy for the long run, not to peak. Two or three sessions are enough for most people to stay in shape. It also covers older adults who want to keep strength and balance.",
    subs: [
      { name: "Busy weeks", text: "A short full-body session, two or three times a week." },
      { name: "Older adults", text: "Strength, balance and getting up from a chair or the floor." },
      { name: "Keeping what you built", text: "A smaller dose during a busy or injured period." },
    ],
    training: ["2 to 3 short sessions a week", "Full-body, 6 to 12 reps, rests of about 1 to 2 minutes"],
    pictures: ["Barbell_Squat", "Pushups", "Dumbbell_Rear_Lunge"],
    found: ["In a study of 70 adults, those who cut their training to a third or a ninth of what they had done for 16 weeks kept the muscle they had built in the young (20 to 35) but not in the old (60 to 75), who needed a higher dose."],
    methodSources: ["bickel2011"],
    charge: "The Stay in shape ranges: less volume, full-body sessions.",
    builtFrom: ["maintain"],
    browse: { label: "Browse full-body basics", q: "squat" },
  },
  {
    id: "rehab", title: "Posture, rehab and injury-proofing", line: "Fix a weak link, protect a joint, return after an injury.",
    about: "Training to keep joints and the trunk working well: shoulders, hips, lower back and knees. It also covers coming back after an injury, with a doctor or physiotherapist guiding the details.",
    subs: [
      { name: "Posture and upper back", text: "Rows, face pulls, rear-delt work and scapular control." },
      { name: "Core control", text: "Planks, dead bugs, bird dogs, carries and anti-rotation work." },
      { name: "Joint resilience", text: "Slow, controlled strength around shoulders, hips and knees." },
      { name: "Returning from an injury", text: "Working around a painful area while the rest keeps going." },
    ],
    training: ["Short, low-load sessions, most days", "Quality over weight"],
    pictures: ["Face_Pull", "Dead_Bug", "Side_Bridge", "Single_Leg_Glute_Bridge"],
    charge: "Your pain and injury choices (Fine, Careful, Avoid) leave out or flag exercises that load that area, in the library, in plans and in swaps. Charge cannot diagnose or treat an injury.",
    builtFrom: ["maintain"],
    careful: "This is not medical advice. Pain, numbness or an injury that is not settling needs a doctor or a physiotherapist.",
    browse: { label: "Browse core and posture exercises", q: "plank" },
  },
  {
    id: "sport", title: "Training for a sport", line: "Be stronger and more robust for climbing, combat, running or team sports.",
    about: "Gym work that supports another sport. The aim is to be better at the sport, not to be best in the gym.",
    subs: [
      { name: "Climbing", text: "Pulling strength, shoulders, forearms and core." },
      { name: "Combat sports", text: "Rotational power, neck, grip and conditioning." },
      { name: "Running and cycling", text: "Single-leg strength, calves, hips and core." },
      { name: "Team sports", text: "Jumping, sprinting, changing direction and robustness." },
    ],
    training: ["2 sessions a week in season, more in the off-season", "Heavy and explosive work early in the session, fatigue kept low before sport days"],
    pictures: ["Pullups", "Farmers_Walk", "Front_Box_Jump", "Dumbbell_Lunges"],
    charge: "Build the workout you need from the library: one-arm and one-leg versions, carries, jumps and pulling work are there. Charge does not know your sport's calendar.",
    builtFrom: ["strength", "endurance"],
    browse: { label: "Browse single-leg exercises", q: "single leg" },
  },
];
