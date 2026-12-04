# Charge on Google Play

This is the whole road from "the website" to "an app people can install from Google Play". Nothing here needs you to write code. Some steps can only be done by you (your Google account, your money, your ID, your testers); the site side is already prepared.

## What you get, honestly

- **A real Android app in the Play Store**, with its own icon, that opens Charge **full screen with no browser bar**. It is the website inside a thin Android shell (a "Trusted Web Activity", the method Google documents for this). It is not rewritten in Kotlin.
- **Updates are instant.** When you push a change to GitHub, Vercel updates the site and the app shows it at once. You only build a new Android file when you change the app's name, icon or package, which should be rare.
- **Not included:** an App Store (iPhone) version (that needs a Mac and a $99 a year Apple account; the site already installs on an iPhone from Safari: Share, then "Add to Home Screen"); watch support; anything that needs the phone's native features beyond what the web gives (the earbud buttons and offline mode work as they do in the browser).
- **Google can still refuse an app.** Apps that are only a website with nothing in them are rejected; Charge has accounts, tracking, plans and more, so it should pass, but nobody can promise it.
- **Sign in with Google works inside the app.** A Trusted Web Activity runs in Chrome, not in an embedded browser view, so Google does not block it.

## 0. Things to fix on the site first (10 minutes)

1. **Contact email.** `src/config/config.json`, `"contact_email"` is still `hello@example.com`. Put an address you read. The Privacy Policy and Play both need one that works. Run `npm run check:launch` to see anything still missing.
2. **Mail settings** from `DEPLOY.md` section 6 (so password reset and confirmation work for the people testing).
3. Optional but nicer: a **domain of your own** (`DEPLOY.md` section 4). `charge-neon.vercel.app` works, but the link file below belongs to one address and changing the address later means redoing this. Decide before you package.

## 1. Create the Google Play developer account (you)

- Go to <https://play.google.com/console> and sign up. **One-time fee: 25 US dollars.** You must verify your identity (ID document, phone) and may wait a few days.
- Choose **Personal** (you) or **Organization** (needs a company number called D-U-N-S). If you are a student with no company, it is **Personal**.
- **The rule that sets your schedule:** a *personal* account created after 13 November 2023 must run a **closed test with at least 12 testers who stay opted in for 14 days in a row** before it may apply for production access. Organization accounts do not have this rule. Source: Google's help page ["Testing requirements for new personal developer accounts"](https://support.google.com/googleplay/android-developer/answer/14151465). So count on **about three weeks** from "uploaded" to "public", mostly waiting. **Start the clock early.**
- You need **12 real people with Google accounts** (friends, family, gym mates, classmates). They only have to accept the invite and keep the app installed; asking them to open it now and then helps.

## 2. Package the app (you, in a browser, 10 minutes)

The easiest way is **PWABuilder** (a free Microsoft tool):

1. Open <https://www.pwabuilder.com>, enter your site address (for example `https://charge-neon.vercel.app`) and press Start. It reads the site's manifest (`/manifest.webmanifest`) and should show the app as installable.
2. Press **Package for stores**, choose **Android**.
3. Fill in:
   - **Package ID:** something that is yours and **can never change**, like `com.yourname.charge`. Write it down.
   - **App name:** Charge. **Version:** 1 and version code 1 (raise both for every later upload).
   - **Signing key:** choose **New** and let it create one. **Download the zip and keep the key file and its passwords in a safe place (also a copy off your computer).** If you lose that key you can not update the app under the same name. (If it offers "None" or "Play App Signing" only, that is fine too: the next step then uses Google's key.)
4. Download. In the zip you get an **`.aab`** file (the thing Google Play wants), a signing key, and a text file with the key's **SHA-256 fingerprint**.

I have not run PWABuilder myself (my workspace cannot reach it), so its screens may look a little different. If it fails, the alternative is Google's own **Bubblewrap** command line tool (`npx @bubblewrap/cli init --manifest https://YOUR-SITE/manifest.webmanifest`), which needs Java and the Android SDK on your computer.

## 3. Link the app and the site (5 minutes, this is the step people forget)

Without it the app opens **with a browser bar on top**, and does not look like a real app.

1. Get the fingerprint(s). There are two keys: **your signing key** (from step 2: the fingerprint is in the zip's text file, or run `keytool -list -v -keystore signing.keystore`) and, once the app is in Play Console, **Google's app signing key** (Play Console, your app, Test and release, **App integrity** (older versions of the console call it Setup, App signing), "SHA-256 certificate fingerprint" of the app signing key). **Use both**: Google's key is the one used for people who install from the Play Store.
2. In Vercel, Settings, Environment Variables, add:
   - `ANDROID_PACKAGE_NAME` = your package ID, for example `com.yourname.charge`
   - `ANDROID_SHA256_FINGERPRINTS` = the fingerprint(s), separated by a comma. Format: 32 pairs of letters/digits with colons, like `14:6D:E9:...:6A`.
3. Redeploy (Vercel, Deployments, Redeploy). Then open `https://YOUR-SITE/.well-known/assetlinks.json`. It must show your package name and fingerprint(s). (Empty `[]` means a variable is missing or a fingerprint is not in the right format.)
4. On a phone with the app installed, if there is still a browser bar, the fingerprint is wrong: use the one from Play Console's App signing.

## 4. Create the app in Play Console (you, about 1 hour)

Create app (name **Charge**, language, **App**, **Free**). Then fill in the pages Google asks for. Ready-made answers are in **`play-pack/listing.md`**; pictures are in `play-pack/`.

- **Privacy policy URL:** `https://YOUR-SITE/privacy-policy`. **Account deletion URL** (Google asks for it because the app has accounts): `https://YOUR-SITE/delete-account`.
- **App access:** the app needs a login, so give the reviewers a **demo account**: sign up an account on the site yourself for this (for example `review@yourdomain` with a password), finish its set-up, and enter the email and password here. Do not delete it while the app is in review.
- **Store listing:** the title, short and full description, icon, feature graphic and screenshots from `play-pack/`. Category: Health and Fitness.
- **Data safety** form, **Content rating** questionnaire, **Target audience**, **Ads** (none), **Health apps declaration** if it appears: answers in `play-pack/listing.md`. Answer every question for what the app really does; Google compares the form with the app and the Privacy Policy.
- **Closed testing:** Test and release, Testing, **Closed testing**, create a track, upload the **`.aab`**, add your testers (a list of their Gmail addresses, or a Google Group), save and send for review. Share the opt-in link they receive. Count 14 days from when they have all joined.
- After 14 days with 12 or more testers, **Apply for production**, answer Google's short questions about the test (what feedback you got), and wait for the decision (typically a few days).

## 5. After it is live

- Updates to the website reach the app by themselves.
- Upload a new `.aab` (higher version code, **same signing key**) only if you change the app's package details, name or icon.
- Keep the demo account alive; reviewers may come back.

## Checklist you can tick

- [ ] contact email set, `npm run check:launch` is clean
- [ ] mail variables set in Vercel, password reset tried once
- [ ] Play developer account paid and identity verified
- [ ] 12 testers lined up
- [ ] `.aab` made with PWABuilder, key saved in two places
- [ ] `ANDROID_PACKAGE_NAME` and `ANDROID_SHA256_FINGERPRINTS` set, `/.well-known/assetlinks.json` shows them
- [ ] app created, listing and forms filled, demo account given
- [ ] closed test started (day 1: ____ ), day 14: ____
- [ ] applied for production
