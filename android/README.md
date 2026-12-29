# BookArbiter for Android

On Android 8 or later, tap **+** to open local files. To connect a library, open **Server**, enter your server’s HTTPS address, and sign in. Open a title to read or listen online. Tap the download button in the reader or player to save it for offline use. Progress and notes stay on your phone.

Double-tap the right side to go forward, the left side to go back, or the center to zoom. A quick swipe turns the page. A slow drag pans. Page turns keep your chosen zoom.

Tap the percentage to enter a zoom level from 5% to 1000%, or drag the number or slider. **Aa** adjusts text. The sun controls dimming and page colors (including custom colors). Scanned pages support zoom but have no editable text.

Open **Settings** to choose from 12 built-in themes, 14 accent colors, 12 color palettes, or build your own custom themes and palettes. You can also adjust fonts, corner roundness, card styles, layout density, and pick a custom image or built-in style for the app icon.

## Build

Use JDK 21, Android SDK 34, and Node.js 22 or later. Run these commands from this folder.

```sh
npm ci --ignore-scripts
node tools/vendor.cjs
./gradlew assembleDebug
```

On Windows, use `gradlew.bat` or run `.\build.ps1` for a signed `BookArbiter.apk`. The script stores new signing keys in `%USERPROFILE%\.android\BookArbiter`. Set `BOOKARBITER_SERVER` before building to prefill the server address.

Run `npm test` with Chrome installed to check the reader using a simulated Android connection.
