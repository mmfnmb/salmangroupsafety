# Google Play: Data safety form — the answers for Bolt Dash

Play Console → App content → Data safety.

| Question | Answer |
|---|---|
| Does your app collect or share any of the required user data types? | **No** |
| Is all of the user data collected by your app encrypted in transit? | Not needed: nothing is collected |
| Do you provide a way for users to request that their data be deleted? | Not needed: nothing is collected (everything is on the device and is deleted with the app) |

Why "No" is true:
- No accounts, sign-in, ads, analytics, crash reporting or purchases.
- The app makes no network requests while you play (checked: the app's page loads everything from its own files).
- The player's name, progress, home, maps and photos are saved only on the device (the WebView's local storage).
- The announcer's voice is made on the device (a small speech model inside the app). No text or sound is sent anywhere.
- Online rooms and players' shared maps only work on claude.ai. They are switched off and hidden in the app.

# App content: the other forms

| Form | Answer |
|---|---|
| Privacy policy | The URL of `privacy.html` once it is online (see README.md, step 3) |
| Ads | **No**, the app has no ads |
| App access | All functions are available without special access (no login) |
| Content rating | See `content-rating.md` |
| Target audience | Ages **6–8** and **9–12** (see README.md: the Families policy) |
| News app | No |
| COVID-19 apps | No |
| Data safety | As above |
| Government apps | No |
| Financial features | None |
| Health | None |
