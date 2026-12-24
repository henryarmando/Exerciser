# Expo for an Android-only app

Exerciser targets Android only, and Apple devices are out of scope. We still build it with Expo (React Native) rather than native Kotlin, because it has strong animation and charting libraries for the look we want, and most screens can be previewed in a browser during development. The cost is an extra layer between the app and the Android features it leans on: background GPS, timers with the screen locked, and lowering other apps' audio.

## Considered Options

- **Website or PWA**: rejected, because GPS and timers must keep running while the phone is locked.
- **Native Kotlin**: gives the most direct access to those Android features, but is slower to iterate on visually.
