# Bolt Dash on Google Play — everything for the store

This folder has everything the store page needs, ready to copy into the Google Play Console.
**The upload itself has to be done by an adult** with a Google Play developer account.

| File | What it is |
|---|---|
| `listing-en.md`, `listing-ar.md` | App name, short description and full description (English and Arabic) |
| `privacy.html` | The privacy policy (English and Arabic). It has to be online at a public link (step 3) |
| `data-safety.md` | The answers for the Data safety form and the other App content forms |
| `content-rating.md` | Honest answers for the content rating questionnaire |
| `art/icon-512.png` | The store icon (512 × 512) |
| `art/feature-graphic.png`, `art/feature-graphic-en.png` | The big picture at the top of the store page (1024 × 500), Arabic and English |
| `art/screenshots/phone-ar`, `phone-en` | 8 phone screenshots (1920 × 1080) in Arabic and in English |
| `art/screenshots/tablet-ar`, `tablet-en` | 8 tablet screenshots (2560 × 1600), for the 7-inch and 10-inch tablet slots |
| `art/icon-foreground.png`, `art/icon-background.png`, `art/icon-monochrome.png`, `art/splash.jpg` | The pictures the Android app is made from (its launcher icon and the screen while it opens) |
| `art/icon-192.png`, `art/icon-maskable-512.png` | The icon for the web version (a phone's *Add to Home screen*) |
| `art/compose.html`, `art/make-art.js`, `art/shots.json`, `art/src/` | How the pictures above were made (to make them again: `npm run art` in `ready-games/bolt-dash/app`) |

## The steps, in order

1. **A developer account.** At play.google.com/console, an adult makes a developer account (a one-time fee of 25 US dollars and an identity check).
   A *personal* account made after November 2023 must first run a **closed test with at least 12 testers for 14 days in a row** before the app can go to everyone. Plan for that.
2. **The app file.** Build the Android App Bundle (`.aab`), see `../README.md`. The upload key is made once and must be kept safe (with a backup): every update must be signed with it.
3. **The privacy policy online.** Any public link works. One free way: in the GitHub repository's *Settings → Pages*, publish the branch; the policy is then at
   `https://<owner>.github.io/<repository>/ready-games/bolt-dash/app/store/privacy.html`. Write the developer's email address in it first (the `[...]` line, in both languages).
4. **Create the app** in the Play Console: name *Bolt Dash: Party Games*, type *Game*, *Free*.
5. **App content** (left menu → Policy → App content): fill in every form with the answers in `data-safety.md` and `content-rating.md`.
   *Target audience*: **6–8 and 9–12**. That puts the app under the **Families policy**: no ads, no data collection, a privacy policy, and content fit for children. Bolt Dash already meets all of these.
6. **Store listing** (Grow → Store presence → Main store listing): copy the texts from `listing-en.md`; add Arabic with *Manage translations → Arabic* and `listing-ar.md`. Upload the icon, the feature graphic and the screenshots (the Arabic ones in the Arabic translation). A short video is optional: `../../media/trailer.mp4` can be uploaded to YouTube by the adult and its link added. Category: **Casual** (or *Action*). Tags: *Party*, *Casual*, *Kids*.
7. **Testing → Closed testing**: upload the `.aab`, add the testers' emails (at least 12), send them the link, and wait 14 days.
8. **Production**: after the closed test, *Apply for production*, then upload the same (or a newer) `.aab` and send it for review. The first review can take a few days.

## Good to know

- The app works fully **offline**: everything (models, music, voices, films, fonts) is inside the app. It asks for no permissions (only on Android 9 and older, the first time a photo is saved, it asks to save to the pictures).
- **Online rooms** and **players' shared maps** only work on claude.ai, so the app hides them. Everything else is the same game.
- The app is about **136 MB** to download (Google Play allows up to 200 MB).
