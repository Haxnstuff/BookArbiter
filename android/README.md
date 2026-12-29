# BookArbiter for Android

On Android 8 or later, tap **+** to open local files. To connect a library, open **Server**, enter your server’s HTTPS address, and sign in. Opening a remote title downloads it. Progress and notes stay on your phone.

Double-tap the right side to go forward, the left side to go back, or the center to zoom. A quick swipe turns the page. A slow drag pans. Page turns keep your chosen zoom.

Tap the percentage to enter a zoom level from 5% to 1000%, or drag the number or slider. **Aa** adjusts text. The sun controls dimming. Scanned pages support zoom but have no editable text.

## Build

Use JDK 21, Android SDK 34, and Node.js 22 or later. Run these commands from this folder.

```sh
npm ci --ignore-scripts
node tools/vendor.cjs
./gradlew assembleDebug
```

On Windows, use `gradlew.bat` or run `.\build.ps1` for a signed `BookArbiter.apk`. The script stores new signing keys in `%USERPROFILE%\.android\BookArbiter`. Set `BOOKARBITER_SERVER` before building to prefill the server address.

Run `npm test` with Chrome installed to check the reader using a simulated Android connection.
