// Client-safe. The training-methods guide: what each method is, how to do it, who it suits and what the research says.
//
// Rules for this file (so nothing on the page is a guess):
//  - Every line in `findings` restates the published abstract of a source listed in SOURCES (checked against the abstract in November 2026,
//    except where `viaArticle` says it came through a magazine article). For the ACSM position stand we checked its summary and its main text:
//    they differ a little, so the lines say which one they quote.
//  - Where the research is thin, mixed, or only expert opinion, the evidence label says so, and `watch` names the limits.
//  - Numbers that are conventions, not results (for example "10 to 30 seconds"), are introduced with "such as" or "often".
//  - These are general guidelines for healthy adults, not medical advice.

import type { GoalId } from "./goals";

export type Evidence = "some" | "early" | "mixed" | "opinion";
export const EVIDENCE: Record<Evidence, { label: string; text: string }> = {
  some: { label: "Studied", text: "Backed by a review or by several studies." },
  early: { label: "Early research", text: "One or two small studies so far. Promising, not settled." },
  mixed: { label: "Mixed research", text: "Studies exist, but they do not agree." },
  opinion: { label: "Expert opinion", text: "Based on experts' recommendations or a survey of experts, not on trials of the method itself." },
};

export type Source = { cite: string; url: string; viaArticle?: boolean };
export const SOURCES = {
  zhang2025: { cite: "Zhang, Weakley, Li, Li & García-Ramos (2025). Superset versus traditional resistance training prescriptions: a systematic review and meta-analysis exploring acute and chronic effects on mechanical, metabolic, and perceptual variables. Sports Medicine 55(4), 953-975.", url: "https://doi.org/10.1007/s40279-025-02176-8" },
  sodal2023: { cite: "Sødal, Kristiansen, Larsen & van den Tillaar (2023). Effects of drop sets on skeletal muscle hypertrophy: a systematic review and meta-analysis. Sports Medicine - Open 9.", url: "https://doi.org/10.1186/s40798-023-00620-5" },
  enes2021: { cite: "Enes, Alves, Schoenfeld, Oneda, Perin et al. (2021). Rest-pause and drop-set training elicit similar strength and hypertrophy adaptations compared with traditional sets in resistance-trained males. Applied Physiology, Nutrition, and Metabolism 46(11), 1417-1424.", url: "https://doi.org/10.1139/apnm-2021-0278" },
  prestes2019: { cite: "Prestes, Tibana, de Araujo Sousa, da Cunha Nascimento, de Oliveira Rocha et al. (2019). Strength and muscular adaptations after 6 weeks of rest-pause vs. traditional multiple-sets resistance training in trained subjects. Journal of Strength and Conditioning Research 33(Suppl 1), S113-S121.", url: "https://busqueda.bvsalud.org/portal/resource/pt/mdl-28617715" },
  bradshaw2026: { cite: "Bradshaw et al. (2026). Similar strength and hypertrophic adaptations in less time? Myo-Reps vs. traditional straight sets in resistance-trained men. Journal of Strength and Conditioning Research. We read it as summarised by James Krieger, \"Myo-Reps for Mass?\", Biolayne Reps issue 50 (July 2026).", url: "https://biolayne.com/reps/issue-50/myo-reps-for-mass/", viaArticle: true },
  weakley2017: { cite: "Weakley, Till, Read, Roe, Darrall-Jones, Phibbs & Jones (2017). The effects of traditional, superset, and tri-set resistance training structures on perceived intensity and physiological responses. European Journal of Applied Physiology 117(9), 1877-1889.", url: "https://doi.org/10.1007/s00421-017-3680-3" },
  latella2019: { cite: "Latella, Teo, Drinkwater, Kendall & Haff (2019). The acute neuromuscular responses to cluster set resistance training: a systematic review and meta-analysis. Sports Medicine 49(12), 1861-1877.", url: "https://doi.org/10.1007/s40279-019-01172-z" },
  preexhaust2019: { cite: "Ribeiro, Nunes, Cunha, Aguiar & Schoenfeld (2019). Potential role of pre-exhaustion training in maximizing muscle hypertrophy: a review of the literature. Strength and Conditioning Journal 41(1), 75-80.", url: "https://doi.org/10.1519/SSC.0000000000000418" },
  wolf2023: { cite: "Wolf, Androulakis-Korakakis, Fisher, Schoenfeld & Steele (2023). Partial vs full range of motion resistance training: a systematic review and meta-analysis. International Journal of Strength and Conditioning 3(1).", url: "https://doi.org/10.47206/ijsc.v3i1.182" },
  ribeiro2021: { cite: "Ribeiro, Pereira, Neves, Marinho, Marques & Neiva (2021). The effect of warm-up in resistance training and strength performance: a systematic review. Motricidade 17(1), 87-94.", url: "https://revistas.rcaap.pt/motricidade/article/view/21143" },
  schoenfeld2015: { cite: "Schoenfeld, Ogborn & Krieger (2015). Effect of repetition duration during resistance training on muscle hypertrophy: a systematic review and meta-analysis. Sports Medicine 45(4), 577-585.", url: "https://doi.org/10.1007/s40279-015-0304-0" },
  schoenfeld2016rest: { cite: "Schoenfeld, Pope, Benik, Hester, Sellers et al. (2016). Longer interset rest periods enhance muscle strength and hypertrophy in resistance-trained men. Journal of Strength and Conditioning Research 30(7), 1805-1812.", url: "https://doi.org/10.1519/JSC.0000000000001272" },
  schoenfeld2017vol: { cite: "Schoenfeld, Ogborn & Krieger (2017). Dose-response relationship between weekly resistance training volume and increases in muscle mass: a systematic review and meta-analysis. Journal of Sports Sciences 35(11), 1073-1082.", url: "https://pubmed.ncbi.nlm.nih.gov/27433992/" },
  schoenfeld2017load: { cite: "Schoenfeld, Grgic, Ogborn & Krieger (2017). Strength and hypertrophy adaptations between low- vs. high-load resistance training: a systematic review and meta-analysis. Journal of Strength and Conditioning Research 31(12), 3508-3523.", url: "https://doi.org/10.1519/JSC.0000000000002200" },
  robinson2024: { cite: "Robinson, Pelland, Remmert, Refalo, Jukic, Steele & Zourdos (2024). Exploring the dose-response relationship between estimated resistance training proximity to failure, strength gain, and muscle hypertrophy: a series of meta-regressions. Sports Medicine 54(9), 2209-2231.", url: "https://doi.org/10.1007/s40279-024-02069-2" },
  zourdos2016: { cite: "Zourdos, Klemp, Dolan, Quiles, Schau et al. (2016). Novel resistance training-specific rating of perceived exertion scale measuring repetitions in reserve. Journal of Strength and Conditioning Research 30(1), 267-275.", url: "https://doi.org/10.1519/JSC.0000000000001049" },
  acsm2009: { cite: "American College of Sports Medicine (2009). Position stand: progression models in resistance training for healthy adults. Medicine & Science in Sports & Exercise 41(3), 687-708.", url: "https://pubmed.ncbi.nlm.nih.gov/19204579/" },
  bell2023: { cite: "Bell, Strafford, Coleman, Androulakis Korakakis & Nolan (2023). Integrating deloading into strength and physique sports training programmes: an international Delphi consensus approach. Sports Medicine - Open 9.", url: "https://doi.org/10.1186/s40798-023-00633-0" },
  bickel2011: { cite: "Bickel, Cross & Bamman (2011). Exercise dosing to retain resistance training adaptations in young and older adults. Medicine & Science in Sports & Exercise 43(7), 1177-1187.", url: "https://doi.org/10.1249/MSS.0b013e318207c15d" },
  // Muscle parts (src/lib/heads.ts) and rest between sets (src/lib/rest.ts). Authors, titles and pages were read from the publishers' or PubMed's records in November 2026.
  rodriguez2020: { cite: "Rodríguez-Ridao, Antequera-Vique, Martín-Fuentes & Muyor (2020). Effect of five bench inclinations on the electromyographic activity of the pectoralis major, anterior deltoid, and triceps brachii during the bench press exercise. International Journal of Environmental Research and Public Health 17(19), 7339.", url: "https://www.mdpi.com/1660-4601/17/19/7339" },
  lauver2016: { cite: "Lauver, Cayot & Scheuermann (2016). Influence of bench angle on upper extremity muscular activation during bench press exercise. European Journal of Sport Science 16(3), 309-316.", url: "https://pubmed.ncbi.nlm.nih.gov/25799093/" },
  campos2020: { cite: "Campos et al. (2020). Different shoulder exercises affect the activation of deltoid portions in resistance-trained individuals. Journal of Human Kinetics 75, 5-14.", url: "https://johk.pl/?p=5707" },
  reinold2004: { cite: "Reinold, Wilk, Fleisig, Zheng, Barrentine, Chmielewski, Cody, Jameson & Andrews (2004). Electromyographic analysis of the rotator cuff and deltoid musculature during common shoulder external rotation exercises. Journal of Orthopaedic & Sports Physical Therapy 34(7), 385-394.", url: "https://pubmed.ncbi.nlm.nih.gov/15296366/" },
  maeo2022: { cite: "Maeo, Wu, Huang, Sakurai, Kusagawa, Sugiyama, Kanehisa & Isaka (2022). Triceps brachii hypertrophy is substantially greater after elbow extension training performed in the overhead versus neutral arm position. European Journal of Sport Science.", url: "https://pubmed.ncbi.nlm.nih.gov/35819335/" },
  maeo2021: { cite: "Maeo, Huang, Wu, Sakurai, Kusagawa, Sugiyama, Kanehisa & Isaka (2021). Greater hamstrings muscle hypertrophy but similar damage protection after training at long versus short muscle lengths. Medicine & Science in Sports & Exercise 53(4), 825-837.", url: "https://pubmed.ncbi.nlm.nih.gov/33009197/" },
  larsen2025: { cite: "Larsen, Kristiansen, Swinton, Wolf, Fredriksen, Falch, van den Tillaar & Sandberg (2025). The effects of hip flexion angle on quadriceps femoris muscle hypertrophy in the leg extension exercise. Journal of Sports Sciences 43(2), 210-221.", url: "https://pubmed.ncbi.nlm.nih.gov/39699974/" },
  signorile2002: { cite: "Signorile, Applegate, Duque, Cole & Zink (2002). Selective recruitment of the triceps surae muscles with changes in knee angle. Journal of Strength and Conditioning Research 16(3), 433-439.", url: "https://pubmed.ncbi.nlm.nih.gov/12173959/" },
  kassiano2025: { cite: "Kassiano et al. (2025). Distinct muscle growth and strength adaptations after preacher and incline biceps curls. International Journal of Sports Medicine 46(5), 334-343.", url: "https://pubmed.ncbi.nlm.nih.gov/39809454/" },
  oliveira2009: { cite: "Oliveira et al. (2009). Effect of the shoulder position on the biceps brachii EMG in different dumbbell curls. Journal of Sports Science and Medicine 8(1), 24-29.", url: "https://www.jssm.org/jssm-08-24.xml-Fulltext" },
  willardson2006: { cite: "Willardson (2006). A brief review: factors affecting the length of the rest interval between resistance exercise sets. Journal of Strength and Conditioning Research 20(4), 978-984.", url: "https://pubmed.ncbi.nlm.nih.gov/17194236/" },
  singer2024: { cite: "Singer, Wolf, Generoso, Arias, Delcastillo, Echevarria, Martinez, Androulakis Korakakis, Refalo, Swinton & Schoenfeld (2024). Give it a rest: a systematic review with Bayesian meta-analysis on the effect of inter-set rest interval duration on muscle hypertrophy. Frontiers in Sports and Active Living 6, 1429789.", url: "https://doi.org/10.3389/fspor.2024.1429789" },
  // Ways to change an exercise (src/data/variations.json). Authors, titles and results were read on the publishers' or universities' pages in November 2026.
  saeterbakken2021: { cite: "Saeterbakken, Stien, Pedersen, Solstad, Cumming & Andersen (2021). The effect of grip width on muscle strength and electromyographic activity in bench press among novice- and resistance-trained men. International Journal of Environmental Research and Public Health 18(12), 6444.", url: "https://doi.org/10.3390/ijerph18126444" },
  marcolin2015: { cite: "Marcolin, Petrone, Moro, Battaglia, Bianco & Paoli (2015). Selective activation of shoulder, trunk, and arm muscles: a comparative analysis of different push-up variants. Journal of Athletic Training 50(11), 1126-1132.", url: "https://iris.unipa.it/bitstream/10447/215355/1/MARCOLIN%202015.pdf" },
  wurm2010: { cite: "Wurm, VanderZanden, Spadavecchia, Durocher, Bickham, Petushek & Ebben (2010). Kinetic analysis of several variations of push-ups. 28th International Conference on Biomechanics in Sports (conference paper).", url: "https://ojs.ub.uni-konstanz.de/cpa/article/view/4457" },
  lusk2010: { cite: "Lusk, Hale & Russell (2010). Grip width and forearm orientation effects on muscle activity during the lat pull-down. Journal of Strength and Conditioning Research 24(7), 1895-1900.", url: "https://doi.org/10.1519/JSC.0b013e3181ddb0ab" },
  buonsenso2025: { cite: "Buonsenso, Di Fonza, Di Claudio, Carangelo, Centorbi, di Cagno, Calcagno & Fiorilli (2025). Electromyographic analysis of back muscle activation during lat pulldown exercise: effects of grip variations and forearm orientation. Journal of Functional Morphology and Kinesiology 10(3), 345.", url: "https://doi.org/10.3390/jfmk10030345" },
  lehman2004: { cite: "Lehman, Buchan, Lundy et al. (2004). Variations in muscle activation levels during traditional latissimus dorsi weight training exercises: an experimental study. Dynamic Medicine 3, 4.", url: "https://doi.org/10.1186/1476-5918-3-4" },
  paoli2009: { cite: "Paoli, Marcolin & Petrone (2009). The effect of the stance width on the electromyographical activity of 8 superficial thigh muscles during back squat with different bar loads. Journal of Strength and Conditioning Research 23, 246-250.", url: "https://www.research.unipd.it/handle/11577/2461435" },
  larsen2021squat: { cite: "Larsen, Kristiansen, Helms & van den Tillaar (2021). Effects of stance width and barbell placement on kinematics, kinetics, and myoelectric activity in back squats. Frontiers in Sports and Active Living 3, 719013.", url: "https://doi.org/10.3389/fspor.2021.719013" },
  hanen2025: { cite: "Hanen, Ben Mansour, Ertel, Duchene & Gauchard (2025). Biomechanical analysis of conventional and sumo deadlift. Frontiers in Bioengineering and Biotechnology 13, 1597209.", url: "https://doi.org/10.3389/fbioe.2025.1597209" },
  plotkin2023: { cite: "Plotkin et al. (2023). Hip thrust and back squat training elicit similar gluteus muscle hypertrophy and transfer similarly to the deadlift. Frontiers in Physiology 14, 1279170.", url: "https://doi.org/10.3389/fphys.2023.1279170" },
  hoogenboom2024: { cite: "Hoogenboom, Ferguson, Krauss & Tran (2024). The reverse lunge: a descriptive electromyographic study. Applied Sciences 14(24), 11480.", url: "https://doi.org/10.3390/app142411480" },
  riemann2011: { cite: "Riemann, Limbaugh, Eitner & LeFavi (2011). Medial and lateral gastrocnemius activation differences during heel-raise exercise with three different foot positions. Journal of Strength and Conditioning Research 25(3), 634-639.", url: "https://scholars.georgiasouthern.edu/en/publications/medial-and-lateral-gastrocnemius-activation-differences-during-he/" },
  waldhelm2021: { cite: "Waldhelm, Puckett, Schwarz & Gubler (2021). Effects of lower extremity rotation on muscle activity during heel-raise exercise. Gazzetta Medica Italiana Archivio per le Scienze Mediche 180(4), 107-113.", url: "https://scholars.nova.edu/en/publications/effects-of-lower-extremity-rotation-on-muscle-activity-during-hee/" },
  marcolin2018: { cite: "Marcolin et al. (2018). Differences in electromyographic activity of biceps brachii and brachioradialis while performing three variants of curl. PeerJ 6, e5165.", url: "https://doi.org/10.7717/peerj.5165" },
  coratella2022: { cite: "Coratella, Tornatore, Longo, Esposito & Cè (2022). Front vs back and barbell vs machine overhead press: an electromyographic analysis and implications for resistance training. Frontiers in Physiology 13, 825880.", url: "https://doi.org/10.3389/fphys.2022.825880" },
  larsen2025raise: { cite: "Larsen, Wolf, Schoenfeld, Sandberg, Fredriksen, Kristiansen, van den Tillaar, Swinton & Falch (2025). Dumbbell versus cable lateral raises for lateral deltoid hypertrophy: an experimental study. Frontiers in Physiology 16, 1611468.", url: "https://doi.org/10.3389/fphys.2025.1611468" },
} satisfies Record<string, Source>;
export type SourceId = keyof typeof SOURCES;

/** "Lauver et al. 2016": the first author and the year, as a short label next to a link to the source. */
export function shortCite(id: SourceId): string {
  const c: string = SOURCES[id].cite;
  const year = c.match(/\((\d{4})\)/)?.[1] ?? "";
  const lead = c.split(" (")[0].trim();
  const first = lead.split(/,| & | et al\./)[0].trim();
  return /,| & |et al\./.test(lead) ? `${first} et al. ${year}` : `${first} ${year}`;
}

export type Method = {
  id: string;
  name: string;
  /** one short line under the name */
  tag: string;
  what: string;
  how: string[];
  /** who or what it suits */
  use: string;
  /** the catch */
  watch: string;
  evidence: Evidence;
  /** what the studies found, one plain sentence each */
  findings: string[];
  sources: SourceId[];
  /** how to use it inside Charge, when there is a way */
  inApp?: string;
};

export const METHODS: Method[] = [
  {
    id: "straight", name: "Straight sets", tag: "The default: all sets of one exercise, then the next",
    what: "Do every set of one exercise with a rest between each, then move on to the next exercise. Every other method here is compared with this one.",
    how: ["Pick a weight that makes the last reps of the set hard.", "Do the set, rest, and repeat for each planned set.", "Rest about 1 to 2 minutes when the goal is muscle size. Rest 2 to 5 minutes between very heavy sets."],
    use: "Every goal, and every level. If you are new, start here.",
    watch: "Cutting rests short can cost you strength: in one study of 21 trained men, 3-minute rests beat 1-minute rests.",
    evidence: "some",
    findings: [
      "The American College of Sports Medicine (ACSM) suggests 1 to 2 minutes of rest between sets for building muscle. For heavy strength work its summary gives 3 to 5 minutes for intermediate and advanced lifters, and its main text says at least 2 to 3 minutes on core lifts such as the squat and bench press.",
      "In 21 trained men over 8 weeks, resting 3 minutes between sets built more strength (squat and bench press) and more muscle at the front of the thigh than resting 1 minute. Arm muscle gains did not differ clearly.",
    ],
    sources: ["acsm2009", "schoenfeld2016rest"],
    inApp: "Set the rest time on each exercise in the workout editor. The rest timer starts when you tick a set.",
  },
  {
    id: "superset", name: "Supersets", tag: "Two exercises back to back, no rest between them",
    what: "Do one set of exercise A, go straight to one set of exercise B, and only then rest. Repeat for every set.",
    how: ["Pair two exercises. Opposing muscles are the easy choice: chest and back, biceps and triceps, quads and hamstrings.", "Do A, then B, with little or no rest between them.", "Rest after B as you would after a normal set, then start again with A."],
    use: "Short on time, or you want to fit more work into the same session.",
    watch: "It feels harder: studies rated supersets as more demanding, and the review's authors note a possible risk of more muscle damage. Two exercises for the same muscle lowered the total weight lifted.",
    evidence: "some",
    findings: [
      "A 2025 review of the research found supersets give a shorter session and more work per minute than traditional sets, with a similar amount of work done.",
      "Over the weeks, strength and muscle growth did not differ significantly from traditional sets. The review notes that only a few studies, with small samples, tested this.",
      "Pairs of opposing muscles kept the number of reps up. Pairs of exercises that work the same muscle in a similar way lowered the total weight lifted.",
      "Supersets were rated as harder. The authors also warn of more muscle damage, but a blood marker of muscle damage (creatine kinase) did not differ clearly between the two.",
    ],
    sources: ["zhang2025"],
    inApp: "In the workout editor, switch on \"Superset with next\" on an exercise. The tracker then skips the rest timer until the last exercise of the group.",
  },
  {
    id: "giant", name: "Tri-sets and giant sets", tag: "Three, or four and more, exercises in a row",
    what: "Like a superset, but with three exercises (a tri-set) or four or more (a giant set) before you rest.",
    how: ["Link three or more exercises in your workout.", "Do one set of each in order, then rest.", "Use weights that let you finish every exercise with good form."],
    use: "Short sessions, or finishing off one muscle at the end of a workout.",
    watch: "Only one small study tested tri-sets, in a single session, and we found none on four or more exercises in a row. You may need lighter weights. Keep your heaviest lift out of the chain.",
    evidence: "early",
    findings: [
      "In a one-session test, 14 men did three versions of a workout: traditional sets, supersets and tri-sets. Tri-sets were rated as harder, and supersets and tri-sets raised blood lactate more than traditional sets.",
      "The authors conclude that supersets and tri-sets can make training more efficient and shorter. The study measured responses during and after the session, not muscle growth over weeks.",
    ],
    sources: ["weakley2017"],
    inApp: "Switch on \"Superset with next\" on two or more exercises in a row. Three become a tri-set, four or more a giant set.",
  },
  {
    id: "drop", name: "Drop sets", tag: "Cut the weight and keep going, no rest",
    what: "Do a hard set close to failure, lower the weight straight away, and keep going without resting. You can do this once or more.",
    how: ["Do a normal set until it is very hard.", "Lower the weight right away. A machine pin or a lighter pair of dumbbells makes this quick.", "Keep going until it is hard again. Repeat once or twice if you like."],
    use: "The last set of an exercise, especially on machines, cables and dumbbells where changing the weight is quick.",
    watch: "It is very tiring, so use it sparingly. The studies used different numbers of drops and different weight cuts.",
    evidence: "some",
    findings: [
      "A 2023 review found muscle growth was not significantly different between drop sets and traditional training.",
      "The authors say drop sets are an efficient way to get that growth when time is short: some versions took half to a third of the time of traditional training.",
      "An 8-week study of 28 trained men (same total work in every group) also found similar muscle growth for drop sets, rest-pause and traditional sets.",
      "The authors of the review call their drop-set results preliminary.",
    ],
    sources: ["sodal2023", "enes2021"],
    inApp: "In the workout tracker, tap the set number until it shows D (drop set). It is saved with your history.",
  },
  {
    id: "restpause", name: "Rest-pause", tag: "Short pause, then more reps with the same weight",
    what: "Do a set close to failure, rest a very short time, then do more reps with the same weight. Repeat.",
    how: ["Do a hard set close to failure.", "Rest a short time, such as 10 to 30 seconds: enough to breathe, not enough to recover fully.", "Do more reps with the same weight. Repeat once or twice."],
    use: "When you want extra reps without lowering the weight, or you are short on time.",
    watch: "Only a few small studies so far, and they do not agree on thigh growth. It is hard on your breathing and effort, so use it on safe exercises.",
    evidence: "early",
    findings: [
      "In an 8-week study of 28 trained men (same total work in every group), rest-pause gave similar thigh muscle growth to traditional sets.",
      "The rest-pause group gained slightly more squat strength than the traditional group. The authors call the difference slight.",
      "A 6-week study of 18 trained adults found similar strength gains with rest-pause and traditional sets, and more thigh muscle growth with rest-pause.",
    ],
    sources: ["enes2021", "prestes2019"],
    inApp: "In the workout tracker, tap the set number until it shows R (rest-pause). It is saved with your history.",
  },
  {
    id: "myo", name: "Myo-reps", tag: "One hard set, then short mini-sets with brief rests",
    what: "A rest-pause style method: one hard \"activation\" set, then several small mini-sets with very short rests.",
    how: ["Do one set to failure or close to it. This is the activation set.", "Rest about 20 to 40 seconds.", "Do a short mini-set with the same weight. For example, 3 reps when the activation set was 9 to 12 reps.", "Keep resting 20 to 40 seconds and doing mini-sets until you can no longer reach the target number of reps."],
    use: "Short sessions, or finishing a muscle at the end of a workout.",
    watch: "Only one study so far: 8 weeks, chest only, 22 men. We have read it through a magazine summary, not the paper itself.",
    evidence: "early",
    findings: [
      "In a two-part study, a single-session test found myo-reps sessions were shorter, and an 8-week trial in trained men found similar muscle size and strength gains to traditional sets.",
      "The author of the summary says the result applies to short-term training, upper-body training and the chest, and that longer studies or other muscles could differ.",
    ],
    sources: ["bradshaw2026"],
    inApp: "Log the mini-sets as R (rest-pause) in the workout tracker.",
  },
  {
    id: "cluster", name: "Cluster sets", tag: "Small groups of reps with short pauses inside the set",
    what: "Split one set into small groups of reps with a short pause between groups, for example 2 or 3 reps, a pause, then 2 or 3 more.",
    how: ["Plan the set as small groups of reps, for example 4 groups of 2 or 3 reps.", "Pause briefly between groups, such as 10 to 30 seconds, with the weight racked or held.", "Rest as usual after the whole set."],
    use: "Heavy lifts where you want to keep every rep fast and crisp, as in a strength goal.",
    watch: "The studies measured bar speed, power and force during a session, not muscle growth over weeks. It is unclear whether the benefit carries over to results on every exercise.",
    evidence: "some",
    findings: [
      "A 2019 review found cluster sets reduce the drop in bar speed, power and peak force during a session, compared with traditional sets.",
      "It did not look at muscle growth. The authors say it is unclear whether the benefits turn into better performance on all exercises.",
    ],
    sources: ["latella2019"],
    inApp: "Log each group as its own set, then tap Skip on the rest timer (or switch the rest timer off at the top of the workout).",
  },
  {
    id: "preexhaust", name: "Pre-exhaustion", tag: "A single-joint exercise first, then the big lift",
    what: "Train a muscle with a single-joint exercise first (for example leg extensions), then straight into a compound exercise that uses it (for example squats).",
    how: ["Put the single-joint exercise first in your workout.", "Do its sets until the muscle is tired.", "Then do the compound lift. Expect to use less weight than usual, because the muscle is already tired."],
    use: "Some lifters use it for a muscle that lags behind in the compound lift.",
    watch: "In general, a 2019 review found it does not change how active the target muscle is during the big lift, but it lets you do more training volume. Use it if you enjoy it, not because it is proven better.",
    evidence: "early",
    findings: [
      "In general, a 2019 review of the literature concluded that pre-exhaustion \"does not alter the neuromuscular activity of the target muscle in multijoint exercise\", but \"it does allow for a greater training volume\".",
    ],
    sources: ["preexhaust2019"],
    inApp: "Put the single-joint exercise above the compound exercise in the workout editor.",
  },
  {
    id: "partials", name: "Partial reps", tag: "Reps through only part of the range",
    what: "Reps that use only part of the full movement. \"Lengthened partials\" stay in the stretched part of the lift, for example the bottom of a curl or fly.",
    how: ["Do your main reps through the full range.", "Use partial reps for variety, or when pain or an injury stops you from using the full range.", "Keep them controlled, and stop if anything hurts."],
    use: "Variety, personal preference, or working around an injury.",
    watch: "Full range is still the default. The review found at most a trivial edge for full range overall, and strength gains were greater in the range you trained.",
    evidence: "some",
    findings: [
      "A 2023 review found a trivial overall advantage for full range of motion over partial range, and the range of likely values includes zero.",
      "Partial reps at long muscle lengths might help muscle growth, but the estimate was too imprecise to be sure.",
      "Strength gains were greater in the range of motion you trained.",
      "The authors suggest partial reps are a reasonable alternative for variation, preference or injury.",
    ],
    sources: ["wolf2023"],
  },
  {
    id: "tempo", name: "Rep speed", tag: "How fast you lift and lower",
    what: "The time each rep takes, from the start to the end of the movement.",
    how: ["Lift with control. There is no need to slow down on purpose.", "Anything from about half a second to 8 seconds per rep gave similar muscle growth.", "Very slow reps (more than 10 seconds each) look worse for muscle growth, so there is no need to try them."],
    use: "Everyone. It is a reason not to worry about exact tempos.",
    watch: "Few controlled studies exist, so the authors say firm conclusions are hard to draw. Every study took its sets to failure.",
    evidence: "some",
    findings: [
      "A 2015 review of 8 studies found muscle growth was similar for reps lasting 0.5 to 8 seconds.",
      "The findings suggest very slow reps (more than 10 seconds each) are worse for muscle growth, but there were too few controlled studies to be sure.",
      "All of the studies took their sets to failure.",
    ],
    sources: ["schoenfeld2015"],
  },
  {
    id: "rir", name: "Reps in reserve", tag: "How close to failure you stop",
    what: "Reps in reserve (RIR) is how many more clean reps you could have done at the end of a set. 0 RIR means you reached failure.",
    how: ["After a set, ask yourself how many clean reps you had left.", "Finishing sets closer to failure was linked to more muscle growth. Strength gains were similar across a wide range.", "Safety advice, not from the studies: push close to failure on machines, cables and dumbbells. On heavy barbell lifts without a spotter, stop a rep or two short."],
    use: "Everyone who wants to choose weights by feel. A rating scale based on RIR has been tested for this.",
    watch: "The review estimated reps in reserve from training descriptions, and its authors call the analysis exploratory.",
    evidence: "some",
    findings: [
      "A 2024 meta-regression found strength gains were similar across a wide range of reps in reserve.",
      "It found muscle growth improved as sets were stopped closer to failure.",
      "A rating of perceived exertion scale built on reps in reserve (RPE 10 = 0 reps left, RPE 9 = 1 rep left) tracked bar speed in 29 squatters, and the authors describe it as a practical way to adjust daily training load.",
    ],
    sources: ["robinson2024", "zourdos2016"],
  },
  {
    id: "progress", name: "Double progression", tag: "Add weight once you reach the top of your rep range",
    what: "Stay at one weight until you reach the top of your rep range on every set. Then add a small amount of weight and start from the bottom of the range again.",
    how: ["Plan a range, such as 8 to 12 reps.", "Keep the weight until every set reaches 12 reps.", "Then add the smallest jump (for example 2.5 kg, or 5 lb, on a barbell) and aim for 8 reps again."],
    use: "Everyone who trains with weights. It is the simplest way to keep getting stronger.",
    watch: "The ACSM rule is an expert recommendation, not a tested method, and it is not exactly double progression. It gives a range for how much to add, not one fixed jump. If an exercise stops improving, see deload weeks.",
    evidence: "opinion",
    findings: [
      "The American College of Sports Medicine gives a similar rule: increase the load by 2 to 10% (smaller for small muscles, larger for large muscles) once you can do the current workload for one to two reps over the planned number in two training sessions in a row.",
    ],
    sources: ["acsm2009"],
    inApp: "The workout screen suggests your next weight from your last session. It adds weight once every set reaches the top of the range.",
  },
  {
    id: "deload", name: "Deload week", tag: "A planned lighter stretch to shake off tiredness",
    what: "A planned period of lighter training so your body and mind can recover before you build up again.",
    how: ["Reduce training stress for a while: lighter weights, fewer sets, or both.", "Then go back to your normal plan and keep progressing."],
    use: "When you feel worn down, or your progress has stalled.",
    watch: "Charge suggests a lighter week (about 10% less weight) after 3 sessions in a row with no progress on an exercise. That rule is ours, a rule of thumb, not a research result.",
    evidence: "opinion",
    findings: [
      "In 2023 the authors ran a three-round survey of experts in strength and physique sports (a Delphi study) and proposed this definition: \"Deloading is a period of reduced training stress designed to mitigate physiological and psychological fatigue, promote recovery, and enhance preparedness for subsequent training.\"",
    ],
    sources: ["bell2023"],
    inApp: "The workout screen suggests a lighter weight when an exercise has not improved for 3 sessions.",
  },
  {
    id: "warmup", name: "Warm-up sets", tag: "Lighter sets before your first heavy set",
    what: "A few lighter sets before your first working set, to practise the movement and get ready for the weight.",
    how: ["Start well below your working weight.", "Add weight in steps over a few sets, with few reps.", "Stop before you feel tired, then start your working sets."],
    use: "The first big lift of a workout.",
    watch: "The research is mixed, and most studies looked at maximal strength and at how many reps people could do before failure.",
    evidence: "mixed",
    findings: [
      "A 2021 systematic review of 11 studies found the results were not consistent for a general warm-up followed by a specific warm-up.",
      "Some studies found that a specific warm-up (one that copies the movement you are about to do) made no difference compared with no warm-up. Others found it gave the best maximal strength.",
      "The authors say maximal strength and reps could improve when the specific warm-up is done at loads close to the maximum, and that more studies are needed.",
    ],
    sources: ["ribeiro2021"],
    inApp: "In the workout tracker, tap the set number until it shows W (warm-up). Warm-up sets are left out of your progress charts and suggestions.",
  },
];
export const METHOD_BY_ID: Record<string, Method> = Object.fromEntries(METHODS.map((m) => [m.id, m]));

/** The facts about an exercise that decide which methods fit it. */
export type ExerciseFacts = { mechanic: string | null; equipment: string | null; bigLift: boolean; timed: boolean };
export type MethodTip = { id: string; why: string };

/**
 * A short list of methods that suit an exercise. These are rules of thumb from the type of exercise (single-joint or compound, machine
 * or barbell) and the goal. They are suggestions to try, not research results.
 */
export function methodsFor(x: ExerciseFacts, goal: GoalId): MethodTip[] {
  const out: MethodTip[] = [{ id: "straight", why: "The baseline for every exercise." }];
  if (x.timed) { out.push({ id: "superset", why: "Pair it with an exercise for another muscle." }); return out; }
  const safe = !x.bigLift && x.equipment !== "barbell";
  const machine = x.equipment === "machine" || x.equipment === "cable";
  if (x.bigLift) {
    out.push({ id: "warmup", why: "A big lift is worth a few lighter sets first." });
    if (goal === "strength") out.push({ id: "cluster", why: "Keeps bar speed up on heavy sets." });
    else out.push({ id: "superset", why: "Pair it with a lift for the opposing muscle." });
  } else {
    out.push({ id: "superset", why: x.mechanic === "isolation" ? "Pair it with the opposing muscle: biceps with triceps, for example." : "Pair it with an exercise for another muscle." });
    if (safe || machine) out.push({ id: "drop", why: machine ? "Changing the weight on a machine or cable is quick." : "Easy to cut the weight and keep going." });
    if (safe || machine) out.push({ id: "restpause", why: "Safe to take close to failure." });
    if (x.mechanic === "isolation") out.push({ id: "preexhaust", why: "Can go first, before a compound lift for the same muscle." });
  }
  out.push({ id: "progress", why: "Add weight once you reach the top of your rep range." });
  return out.slice(0, 5);
}
