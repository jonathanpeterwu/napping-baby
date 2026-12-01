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
