# Bolt Dash for Android

The Android app is the same game as on claude.ai, inside a small Android shell ([Capacitor](https://capacitorjs.com)).
Everything the game needs is inside the app, so it plays with no internet.

What is different in the app (see `../src/app.js`):
- the phone's **Back** button closes what is open, pauses a game, or goes back a screen (on the main menu, press it twice to leave);
- **photos** you save go to the phone's pictures (*Pictures/Bolt Dash*);
- the game fills the whole screen and the screen stays on while you play;
- **online rooms** and **other players' maps** need claude.ai, so they are hidden in the app.

## What you need

- **Node.js 24** or newer
- **JDK 21**
- **Android SDK** with *Android 37* (platform) and *build-tools 37*: the easiest way is [Android Studio](https://developer.android.com/studio)

## Build it

```sh
cd ready-games/bolt-dash/app
npm install
npm run game     # builds the game (../dist/bolt-dash.html)
npm run sync     # makes www/ (the game, fonts, models, films) and copies it into android/
npm run apk      # a test app: android/app/build/outputs/apk/debug/app-debug.apk
```

Put the test app on a phone with `adb install -r android/app/build/outputs/apk/debug/app-debug.apk`, or open the `android` folder in Android Studio and press Run.

## The file for Google Play (.aab)

Google Play needs an **App Bundle signed with your upload key**. The key is made **once**, by the adult who publishes, and kept safe forever (with a backup): every update must be signed with the same key.

1. Make the key (it asks for a password; choose a strong one and keep it somewhere safe):
   ```sh
   cd ready-games/bolt-dash/app/android
   keytool -genkeypair -v -keystore bolt-dash-upload.jks -alias upload -keyalg RSA -keysize 4096 -validity 10000
   ```
2. Make `ready-games/bolt-dash/app/android/keystore.properties` (it is never added to git, nor is the `.jks` file):
   ```properties
   storeFile=bolt-dash-upload.jks
   storePassword=the password you chose
   keyAlias=upload
   keyPassword=the password you chose
   ```
3. Build it:
   ```sh
   cd ready-games/bolt-dash/app
   npm run sync
   npm run aab     # android/app/build/outputs/bundle/release/app-release.aab
   ```
4. Upload `app-release.aab` in the Play Console. Let Google Play keep the app signing key (*Play App Signing*, the default).

For every update: raise `versionCode` (and `versionName`) in `android/app/build.gradle`, then steps 3 and 4.

The app's ID is `com.boltdash.partygame`. It can still be changed (in `capacitor.config.json` and `android/app/build.gradle`) **before the first upload**, never after.

## The store page

Texts, the privacy policy, the form answers, the icon, the feature graphic and the screenshots are in `store/` (see `store/README.md`).
