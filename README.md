# Little Lull — Calm Baby Nap, Feeding & Pregnancy Companion

A calm, low-density React + TypeScript + Capacitor app for **iPhone, iPad, Android, and Web/PWA**, uniting a **Free 3-Trimester Pregnancy Planner** and a **0–24 Month Baby Nap, Feeding, Growth & Keepsakes Companion** grounded in AAP, AASM, ACOG, WHO, and NIAID guidelines.

- **Live Web / PWA:** https://jonathanpeterwu.github.io/napping-baby/
- **Privacy Policy:** https://jonathanpeterwu.github.io/napping-baby/privacy.html
- **Support:** https://jonathanpeterwu.github.io/napping-baby/support.html

## Highlights

- **Gentle Nap & Feed Rhythm:** Live nap timer, age-tuned wake windows, cue modifiers, built-in sleep soundscapes, 100+ first foods & early allergen tracker, and cozy 3 AM low-glare dark mode.
- **Growth, Check-Ups & Keepsakes:** WHO 0–24 mo LMS percentile curves (weight, length, head circumference with preemie correction), AAP well-visit & immunization schedules, printable/shareable Doctor Notes, and private **Milestone Photo Keepsakes** with one-tap **iCloud Drive Backup & Restore**.
- **Native iOS / iPadOS Experience:** Adaptive 2-column iPad nursery layout, Home Screen & Lock Screen widgets, and Dynamic Island / Lock Screen Live Activity (`ios/App/NurtureRhythmWidgets`).
- **Built-In QA Test Mode:** Activate with `?dev=1` or tap `Little Lull v1.0.0` 7× in Profile for isolated Sandbox storage, Time Travel fake clock, 4 one-tap age scenarios, notification/widget testers, and simulated partner sync.

## Commands

```bash
npm ci              # install dependencies
npm run dev         # local dev server
npm run lint        # oxlint check
npm test            # pediatric & calendar engine unit tests
npm run build       # TypeScript + Vite production build
npm run build:mobile # build web bundle & sync iOS + Android Capacitor projects
```

## CI & Release Docs

- **Continuous Verification:** [`.github/workflows/ci.yml`](.github/workflows/ci.yml) runs `lint`, `test`, `build`, and App Store asset compliance on every push and PR.
- **iOS TestFlight Cloud Upload:** [`.github/workflows/testflight.yml`](.github/workflows/testflight.yml) (Xcode 26 on `macos-26` with App Store Connect API signing).
- **Android APK & iOS Verify:** [`.github/workflows/mobile-builds.yml`](.github/workflows/mobile-builds.yml).
- **App Store Listing & Review Kit:** [`docs/APP_STORE_LISTING.md`](docs/APP_STORE_LISTING.md).
- **TestFlight & Cloudflare AI Proxy Guide:** [`TESTFLIGHT_AND_PROXY.md`](TESTFLIGHT_AND_PROXY.md).
