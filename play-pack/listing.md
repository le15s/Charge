# Google Play: answers and texts for Charge

Copy these into Play Console (see PLAY.md for where). **Answer for what the app really does today, and update this page when the app changes.** The Play forms change their wording from time to time: follow the question that is asked, and when unsure, declare more rather than less.

## Store listing

**App name** (max 30): `Charge: Workout & Food Log`

**Short description** (max 80): `Plan workouts, log every set, track food and stock. Built around your goal.`

**Category:** Health and Fitness. **Tags:** Fitness, Workout, Nutrition. **Contact email:** the one in `config.json`. **Website:** your site address. **Privacy policy:** `https://YOUR-SITE/privacy-policy`

**Full description** (max 4000):

```
Charge is one place for everything you do to build the body you want: your workouts, your food, your body numbers and your supplements.

PLANS THAT FIT YOU
Answer a few questions (your goal, experience, equipment, injuries, how you eat) and Charge builds workouts around them. It checks your numbers so an impossible height, weight or goal does not slip through, and it warns you when a workout or a food choice does not match your goal. Not sure what to train? Pick the muscles you want to work on a body map and get a workout for them.

LOG EVERY SET
Track weight, reps and rest for each set, with a rest timer that is easy to change. Log each side separately for one-arm and one-leg exercises. Charge shows your records, your estimated one rep max, a progress graph for every exercise and, for the main barbell lifts, a rough strength level.

WORKS WITHOUT A SIGNAL
Changes you make in a running workout are saved on your phone first and sent when the connection is back. Pages you opened stay available offline.

EAT TO YOUR GOAL
Log food by weight or by piece from a large database in several languages, scan barcodes, plan the week's meals, build a shopping list and keep your own recipes. Your calorie and protein targets follow your goal.

SEE WHAT YOUR BODY IS DOING
Body weight trend, sleep, measurements and private progress photos. Weekly and monthly reviews show which muscles are getting enough work and which are not.

MORE
- Your own workouts and plans, shareable with a link or in the community hub
- A stock list for supplements and food
- Chats and community rooms for questions and advice
- A gym finder built on OpenStreetMap
- Light and dark themes, kg or lb
- Download all your data, or delete your account, whenever you want

PRIVACY
No ads and no tracking. Your data is shown only to you unless you choose to share it. Read the Privacy Policy in the app.

Charge gives general fitness and nutrition information. It is not medical advice. Talk to a doctor before you start a new exercise or diet plan.

Charge works best with an account. You must be 14 or older.
```

**Graphics** (all in this folder): `icon-512.png` (app icon, 512 x 512), `feature-graphic-1024x500.png`, and `screenshots/phone-*.png` (phone screenshots; Play needs at least 2, up to 8). Screenshots show the site as it is on the day they were made: replace them when the look changes.

## Data safety form

Play asks what the app collects, why, and whether it is shared. Charge does not sell data and has no ads or analytics. Suggested answers (every item: **collected, not shared with other companies**, **encrypted in transit: yes**):

| Play category | Data | Required or optional | Purpose |
|---|---|---|---|
| Personal info | Name (username), Email address | Required | App functionality, Account management |
| Health and fitness | Health info (height, weight, birth year, injuries, sleep, measurements), Fitness info (workouts, sets, plans) | Required for the sign-up questions, rest optional | App functionality, Personalization |
| Photos and videos | Photos (progress photos) | Optional | App functionality |
| Messages | Other in-app messages (chats) | Optional | App functionality |
| App activity | Other user-generated content (community posts, shared workouts, ratings) | Optional | App functionality |
| Location | Approximate or precise location, only when the person uses the gym finder | Optional | App functionality (the place is sent to OpenStreetMap services to find gyms and is not saved in the account) |
| Device or other IDs | The internet address and a browser/device description kept with each login (the Devices list) | Collected automatically | Security, fraud prevention and account management |

Other answers: **Data deletion:** yes, users can request it, in the app (Settings, Delete account) and at `https://YOUR-SITE/delete-account`. **Independent security review:** no. **Follows Families policy:** no. **Data shared with third parties:** no (the hosting, database and email services act for us as service providers; Google sign-in is the person's own choice).

## Content rating questionnaire (IARC)

Category: **Utility, productivity, communication, or other** (or the closest to a health and fitness tool). Answers: violence none; sexual content none; profanity none; controlled substances none (the stock list can contain supplements, which are not drugs); gambling none; **users can interact or share content: yes** (chats, community, shared workouts; there are reports and blocking); shares the person's location with others: no; digital purchases: no; the app is not a medical device.

## Target audience

Charge's sign-up admits people **14 and older**. The Play age groups are 5-8, 9-12, 13-15, 16-17, 18+. Choose the groups that match who can really sign up: **13-15 (sign-up starts at 14), 16-17 and 18+**, and **not** the children's groups. If you would rather select only 16 and older, change the minimum age in `src/lib/profile-rules.ts` (`ageMin`), the sign-up text and the Terms to 16 first, so the app and the form agree.

## Other declarations

- **Ads:** the app contains no ads. **App access:** login required; give the demo account (PLAY.md step 4). **Government or financial or news app:** no.
- **Health apps declaration** (if Play shows it): Charge is a general fitness and nutrition tracker. It is **not a medical device** and does not diagnose or treat; it does not use Health Connect; it does not collect data from sensors.
- **Permissions:** the app asks for none by itself; the browser may ask for the camera (barcode scan, progress photos) and location (gym finder) when the person uses those.
