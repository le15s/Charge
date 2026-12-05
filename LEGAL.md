# Charge: what you need to publish it (legal and policy checklist)

**Read this first.** I am not a lawyer and this is not legal advice. It is a checklist of what I could verify in the official pages listed at the bottom, what Charge already does, and what is left for you. Laws depend on where **you** live and where your **users** live, and I do not know your country yet: tell me and I will narrow this list.

## 1. What Charge already does
- **Real Privacy Policy, Terms and a delete-account page**, linked in the footer (`/privacy-policy`, `/terms`, `/delete-account`). Written from the code: what is stored, which services are contacted, no ads, no tracking code, minimum age.
- **You can delete your account** (Settings, type DELETE) and **export your data** (`/api/export`). Both are legal rights in many places (GDPR, Quebec Law 25, California).
- **No cookie banner needed.** Charge sets only the sign-in cookie and stores a few settings in your own browser (theme, units, reminders). The UK regulator's guidance says a sign-in cookie is "strictly necessary" and remembering a language or theme is exempt, as long as the information is used only for that. **If you ever add analytics, ads or a tracking tool, this changes and you will need consent first.**
- **Reporting and blocking** in chats and the community, and rules in the Terms. Google Play requires this for any app where users post content ("an in-app system for reporting and blocking objectionable UGC and users"; users must "accept the app's terms of use" before posting). Sign-up now says that creating an account means agreeing to the Terms.
- **Credits and licences:** exercise data is free-exercise-db (Unlicense); food data from Open Food Facts is credited where shown (it needs credit); the map credits OpenStreetMap.
- **Not medical advice:** stated in the Terms. Keep it that way in anything you publish (see section 5).

## 2. What only you can do before launch
1. **Put a real contact email** in `src/config/config.json` (`contact_email`). It is still `hello@example.com`. Run `npm run check:launch` to see what is left.
2. **Set the live site address** (`NEXT_PUBLIC_APP_URL` in Vercel, your https address).
3. **Mail service** (DEPLOY.md section 6) so password reset and email confirmation work. Never set `MAIL_OUTBOX_DIR` on the live site (it is for tests and writes emails to a file).
4. **Admin address:** if you set `ADMIN_EMAILS`, create and confirm your own account first.
5. **Keep backups** (the scripts exist; scheduling is up to you). If user data is ever exposed, GDPR expects you to tell the authority within 72 hours; the simplest protection is not to lose or leak data in the first place.

## 3. Privacy law by place (check the ones that apply to you)
- **EU / UK users (GDPR):** you need a lawful basis for each use of data. **Health data is "special category" data** and is forbidden unless an exception applies; the usual one is **explicit consent** (Article 9(2)(a)). Charge stores body weight, measurements, sleep, injuries and progress photos, which regulators can treat as health data. Today sign-up shows the notice and links, which is a reasonable start but is **not** a separate, explicit tick-box. **If you expect EU or UK users (Google Play will show the app there unless you exclude those countries), I recommend adding a required, unticked box at sign-up: "I agree that Charge stores the body and health details I enter, to build my plan."** I have not added it yet because it touches the sign-up form; say the word.
- **Children and age:** GDPR lets each EU country set the age for a child's own consent between 13 and 16 (16 unless the country lowers it). Charge admits **14 and up**. The simplest way to avoid country-by-country differences is a **minimum age of 16**; it is a small change. Under 13, US law (COPPA) is much stricter and Charge must not be aimed at them.
- **Canada (PIPEDA) and Quebec (Law 25):** Quebec's law is strict on consent, a named person responsible for privacy, and a published privacy policy in plain language; French is the working language there, which is another reason for the French interface planned for 1.6.
- **USA:** California and other states have privacy laws with thresholds (number of users or revenue). A small free app is usually below them, but the rights to see, export and delete data are already built in.
- **Anywhere:** do not sell or share data. Charge does not, and the policy says so. Keep it that way, or the policy and Google's Data safety form must change first.

## 4. Google Play specific
- **Account:** $25 once; **identity verification**; contact email and phone are verified by one-time code. A personal account shows your **legal name, country and developer email** on the store listing. **If you are a "trader" for the EU/UK (selling or promoting for a business purpose), your address and phone can be shown publicly.** Decide this honestly when the form asks; I cannot decide it for you.
- **Closed test:** personal accounts created after 13 Nov 2023: at least **12 testers for 14 days in a row** before you can publish.
- **Forms:** privacy-policy URL (done), **account-deletion URL** (done, `/delete-account`), **Data safety** (answers are drafted in `play-pack/listing.md`), content rating, target audience (age groups), **demo login** for reviewers (App access), health-app declaration if asked, and the user-generated-content answers (reporting, blocking, terms: yes).
- **Listing text:** no claims you cannot back up ("lose 5 kg in a week"), no mention of other apps' names, no fake reviews. The drafted listing follows this.

## 5. Claims, content and names
- **Health and results:** say "training and food tracking tool", never "treats", "cures", "guarantees". Keep the "not medical advice" line, and the pain/injury warnings.
- **Named people** (the goal explanations) come only from a short list I checked (e.g. Arnold Schwarzenegger, Chris Bumstead). Do not add names without checking the facts, and say they are examples of a physique, not endorsements.
- **Other companies' names and data:** do not copy another app's exercise videos, photos, programme text or tables. The strength levels are rough ratios derived from Strength Level's published percentiles and credited as such; if you would rather not use them, delete `src/lib/strength-standards.ts` and one block in `ExerciseSheet.tsx`.
- **Importing from other apps (idea for later):** allowed for a user's **own** data, but do not use the other apps' logos or imply a partnership.
- **Music links:** the app only opens the user's own saved links; it plays and stores no music.

## 6. If you ever earn money
Taxes, a business registration, consumer-law rules (refunds, pricing display) and in-app-purchase rules all start to apply. Talk to an accountant or a lawyer first; none of this is needed for a free app.

## Sources I read (official pages)
- Google Play: [Create and set up a developer account](https://support.google.com/googleplay/android-developer/answer/13628312), [User-generated content policy](https://support.google.com/googleplay/android-developer/answer/9876937), [Closed-test requirement for new personal accounts](https://support.google.com/googleplay/android-developer/answer/14151465)
- GDPR [Article 9](https://gdpr-info.eu/art-9-gdpr/) (health data and explicit consent)
- UK ICO, [exceptions to consent for storage and access technologies](https://ico.org.uk/for-organisations/direct-marketing-and-privacy-and-electronic-communications/guidance-on-the-use-of-storage-and-access-technologies/what-are-the-exceptions/)
- The age-by-country and Canada/Quebec points above are from general knowledge plus a search whose results I did not read in full; **check them with your local data-protection authority's website** before relying on them.
