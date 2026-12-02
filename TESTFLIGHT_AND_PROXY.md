# NurtureRhythm — Hidden AI Proxy & TestFlight Guide

## 1. Lock Down Your AI Key (Cloudflare Edge Proxy — 60s, Free)

For public App Store / TestFlight distribution (or zero client-side key exposure on web), deploy the included Cloudflare Worker ([`cloudflare-worker/ai-proxy.js`](cloudflare-worker/ai-proxy.js)):

```bash
npm run proxy:secret:gemini     # paste your AQ. or AIza Gemini key once
npm run proxy:deploy            # prints https://nurturerhythm-ai-proxy.<you>.workers.dev
```

Then save that Worker URL as `VITE_AI_PROXY_URL` in **GitHub → Settings → Secrets and variables → Actions**.
- [`deploy-pages.yml`](.github/workflows/deploy-pages.yml) and [`mobile-builds.yml`](.github/workflows/mobile-builds.yml) automatically strip `VITE_GEMINI_API_KEY` from the client JS bundle as soon as `VITE_AI_PROXY_URL` is set.
- You can also automate Worker deploys from GitHub Actions by adding `CLOUDFLARE_API_TOKEN` and `CLOUDFLARE_ACCOUNT_ID` to GitHub Secrets ([`deploy-worker.yml`](.github/workflows/deploy-worker.yml)).

---

## 2. Ship to iPhone & iPad TestFlight (Xcode on Mac)

All App Store Connect metadata requirements are pre-configured in [`ios/App/App/Info.plist`](ios/App/App/Info.plist) and [`Assets.xcassets`](ios/App/App/Assets.xcassets):
- **1024×1024 RGB App Store Icon** (no alpha channel — passes `ITMS-90717`)
- **2732×2732 Warm Oat-Cream Launch Screens** (`#FBF8F3`)
- **`ITSAppUsesNonExemptEncryption = false`** (skips manual Export Compliance holds on every TestFlight upload)
- **`NSPhotoLibraryUsageDescription`** (passes `ITMS-90683` for baby photo picker)
- **Universal iPhone + 2-Zone Nursery iPad Orientations**

### Commands on a Mac
```bash
git clone https://github.com/jonathanpeterwu/napping-baby.git
cd napping-baby
npm ci
VITE_AI_PROXY_URL="https://nurturerhythm-ai-proxy.<you>.workers.dev" npm run build:mobile
npm run cap:ios
```

### Inside Xcode (3 clicks)
1. Select the **App** target → **Signing & Capabilities** → choose your **Apple Developer Team** (and set a unique Bundle Identifier if `com.nurturerhythm.app` is taken, e.g. `com.<yourname>.nurturerhythm`).
2. Top bar destination: choose **Any iOS Device (arm64)**.
3. Menu bar: **Product → Archive** → **Distribute App → App Store Connect / TestFlight → Upload**.

---

## 3. Cloud Android APK & Xcode Verification (No Mac Needed)

Open **GitHub → Actions → Mobile Native Builds (iOS Xcode & Android APK)** and click **Run workflow** to download:
- **`NurtureRhythm-Android-APK`** (`app-debug.apk`, ready to install on Android devices)
- **`NurtureRhythm-iOS-Simulator-App`** (verified Xcode `Release` build)

---

## 4. iPhone Widgets & Nap Live Activity (iOS 16.2+)

The iOS app ships a **Widget Extension** (`NurtureRhythmWidgets`, bundle id `com.nurturerhythm.app.widgets`) embedded in the App target:

- **Home Screen** (`systemSmall`, `systemMedium`) and **Lock Screen** (`accessoryRectangular`, `accessoryCircular`, `accessoryInline`) widgets — next-nap countdown / live nap timer and last feed after birth; week label, countdown and progress during pregnancy.
- **Nap-timer Live Activity** on the Lock Screen and in the **Dynamic Island** (expanded / compact / minimal).

How it fits together:

| Piece | Location |
| --- | --- |
| JS API (`publishWidgetSnapshot`, `start/update/endNapLiveActivity`) — no-op on web/Android | `src/engine/widgetBridge.ts` |
| Local Capacitor plugin `WidgetBridge` (App Group write + `WidgetCenter` reload + ActivityKit) | `ios/App/App/WidgetBridgePlugin.swift` |
| Plugin registration (custom `CAPBridgeViewController`, set in `Main.storyboard`) | `ios/App/App/NurtureBridgeViewController.swift` |
| Shared `NapActivityAttributes` (compiled into App **and** extension) | `ios/App/Shared/NapActivityAttributes.swift` |
| Widget + Live Activity SwiftUI | `ios/App/NurtureRhythmWidgets/` |
| Reproducible Xcode project wiring (idempotent) | `ios/scripts/add_widget_target.rb` |

Data flows through the App Group **`group.com.nurturerhythm.app`** (`UserDefaults` key `widgetSnapshot.v1`).

### Before signing for TestFlight (one-time, Apple Developer portal)
1. **Identifiers → App Groups**: register `group.com.nurturerhythm.app`.
2. **Identifiers → `com.nurturerhythm.app`**: enable the **App Groups** capability and select the group. (Live Activities need no portal capability — only `NSSupportsLiveActivities` in `Info.plist`, already set.)
3. **Identifiers → register `com.nurturerhythm.app.widgets`** with **App Groups** enabled (same group).
4. In Xcode select **both** the `App` and `NurtureRhythmWidgets` targets → **Signing & Capabilities** → same Team. With Automatic signing Xcode creates a separate provisioning profile for the extension; with manual signing you must create one for `com.nurturerhythm.app.widgets` too.
5. If you change the app bundle id, also change the extension id (must be prefixed by the app id) and the App Group in both `.entitlements` files and `NurtureShared.appGroup`.

### Regenerating the Xcode wiring
`npx cap sync ios` does not touch the widget target. If `App.xcodeproj` is ever recreated, re-run:
```bash
gem install --user-install xcodeproj
ruby ios/scripts/add_widget_target.rb
```
