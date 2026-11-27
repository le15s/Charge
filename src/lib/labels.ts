// Client-safe labels (does not pull in the 800 KB exercise dataset).
export const MUSCLE_LABEL: Record<string, string> = {
  abdominals: "Abs", abductors: "Abductors", adductors: "Adductors", biceps: "Biceps", calves: "Calves", chest: "Chest",
  forearms: "Forearms", glutes: "Glutes", hamstrings: "Hamstrings", lats: "Lats", "lower back": "Lower back",
  "middle back": "Middle back", neck: "Neck", quadriceps: "Quads", shoulders: "Shoulders", traps: "Traps", triceps: "Triceps",
};
export const EQUIPMENT_LABEL: Record<string, string> = {
  barbell: "Barbell", dumbbell: "Dumbbell", cable: "Cable", machine: "Machine", "body only": "Bodyweight", kettlebells: "Kettlebell",
  bands: "Bands", "e-z curl bar": "EZ bar", other: "Other", "medicine ball": "Medicine ball", "exercise ball": "Exercise ball",
  "foam roll": "Foam roller", none: "No equipment",
};
export const LEVEL_LABEL = { beginner: "Beginner", intermediate: "Intermediate", expert: "Expert" } as const;
export const CATEGORY_LABEL: Record<string, string> = {
  strength: "Strength", stretching: "Stretching", plyometrics: "Plyometrics", powerlifting: "Powerlifting",
  "olympic weightlifting": "Olympic lifting", strongman: "Strongman", cardio: "Cardio",
};


const IMG_BASE = process.env.NEXT_PUBLIC_EXERCISE_IMG_BASE ?? "https://raw.githubusercontent.com/yuhonas/free-exercise-db/main/exercises";

/**
 * 19 exercises in the data have no photo folder of their own. Each one is the same exercise as another entry that does
 * (the instruction text is word for word the same), so it borrows that entry's two photos. Checked by eye, one by one.
 */
const PHOTO_ALIAS: Record<string, string> = {
  Barbell_Bench_Press: "Barbell_Bench_Press_-_Medium_Grip",
  Barbell_Incline_Bench_Press: "Barbell_Incline_Bench_Press_-_Medium_Grip",
  Barbell_Decline_Bench_Press: "Decline_Barbell_Bench_Press",
  Dumbbell_Decline_Bench_Press: "Decline_Dumbbell_Bench_Press",
  Barbell_Bench_Press_with_Chains: "Bench_Press_with_Chains",
  Band_Bench_Press: "Bench_Press_-_With_Bands",
  Machine_Chest_Fly: "Butterfly",
  Cable_Hammer_Curls_Rope_Attachment: "Cable_Hammer_Curls_-_Rope_Attachment",
  Machine_Dips: "Dip_Machine",
  Dips_Chest_Focus: "Dips_-_Chest_Version",
  Dips_Triceps_Focus: "Dips_-_Triceps_Version",
  Dumbbell_Tricep_Extension_Pronated_Grip: "Dumbbell_Tricep_Extension_-Pronated_Grip",
  Hammer_Curl: "Alternate_Hammer_Curl",
  Incline_Hammer_Curl: "Incline_Hammer_Curls",
  Seated_Machine_Calf_Raise: "Seated_Calf_Raise",
  Standing_Machine_Calf_Raise: "Standing_Calf_Raises",
  Dumbbell_Preacher_Curl: "Two-Arm_Dumbbell_Preacher_Curl",
  Machine_Crunch: "Ab_Crunch_Machine",
  Band_Skullcrusher: "Band_Skull_Crusher",
};
/** The exercises with no photos: three from the source data, plus the exercises added in src/data/variation-exercises.json (written for Charge, so the source has no photos of them).
 *  The app shows a plain placeholder for them. npm run check:variations fails if this list and that file disagree. */
const NO_PHOTOS = new Set([
  "Kettlebell_Halo", "Kettlebell_Halo_With_Overhead_Extension", "Kettlebell_Overhead_Triceps_Extension",
  "Archer_Push-Up",
  "Pike_Push-Up",
  "Wide-Grip_Pull-Up",
  "Wide-Grip_Seated_Cable_Row",
  "Wide-Grip_Bent-Over_Barbell_Row",
  "Pendlay_Row",
  "Heel-Elevated_Goblet_Squat",
  "Low-Bar_Barbell_Squat",
  "Pause_Barbell_Squat",
  "Single-Leg_Press",
  "Lateral_Lunge",
  "Curtsy_Lunge",
  "Cossack_Squat",
  "Bulgarian_Split_Squat",
  "Neutral-Grip_Dumbbell_Shoulder_Press",
]);

export const hasPhotos = (id: string) => !NO_PHOTOS.has(id);
export const exerciseImage = (id: string, i = 0) => `${IMG_BASE}/${PHOTO_ALIAS[id] ?? id}/${i}.jpg`;

/** A YouTube search for the exercise. A search always works, so we do not point at single videos we cannot check. */
export const videoSearchUrl = (name: string) => `https://www.youtube.com/results?search_query=${encodeURIComponent(`${name} exercise form`)}`;
