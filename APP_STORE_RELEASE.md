# Shipping NurtureRhythm to the Apple App Store & Google Play

This project is pre-configured with **Capacitor** (`capacitor.config.ts`) and native bridges (`src/engine/nativeBridge.ts`) for Haptics, Status Bar theming, and Local Notifications.

## 1. Local Build & Sync Commands

```bash
# Build web bundle and sync into ios/ and android/ native projects
npm run build:mobile

# Open the iOS project in Xcode (requires macOS + Xcode)
npm run cap:ios

# Open the Android project in Android Studio
npm run cap:android
```

## 2. Xcode & App Store Connect Setup (iOS)

1. **Bundle Identifier & Signing:**
   - Open `ios/App/App.xcworkspace` in Xcode.
   - Update Bundle Identifier from `com.nurturerhythm.app` to your registered Apple Developer ID.
   - Select your Apple Developer Team under **Signing & Capabilities**.
2. **Capabilities & Background Audio (for Sleep Soundscapes):**
   - Add **Background Modes** capability → check **Audio, AirPlay, and Picture in Picture**.
   - Add **Push Notifications** if enabling remote partner sync alerts.
3. **Privacy Manifest:**
   - Copy `ios-privacy/PrivacyInfo.xcprivacy` into `ios/App/App/PrivacyInfo.xcprivacy` in Xcode (add to the `App` target).
4. **App Icon & Launch Screen:**
   - Provide a `1024x1024` PNG icon (no transparency) in `ios/App/App/Assets.xcassets/AppIcon.appiconset`.
5. **In-App Purchases (Guideline 3.1.1):**
   - Create products in App Store Connect:
     - `nurturerhythm_plus_monthly` ($4.99/mo)
     - `nurturerhythm_plus_annual` ($39.99/yr)
     - `nurturerhythm_family_lifetime` ($69.99 non-consumable)
   - Connect via `@revenuecat/purchases-capacitor` and wire the **Restore Purchases** action in `src/components/PricingModal.tsx`.
6. **Production AI Backend Proxy:**
   - Before consumer launch, route live LLM calls through your own backend endpoint (e.g., Supabase Edge Function / Cloudflare Worker) and remove the dev BYOK API key drawer in `src/components/AIChatPanel.tsx`.
7. **Archive & TestFlight:**
   - In Xcode: **Product → Archive → Distribute App → App Store Connect**.
   - Test on a real iPhone via **TestFlight** (check Dark Mode, safe-area bottom nav, live Nap Timer, Local Notifications, and Sandbox IAP).
   - Complete App Privacy disclosures (`Health & Fitness` — App Functionality, not linked to tracking), set Age Rating `4+`, attach screenshots (`6.9"` and `6.5"`), and **Submit for Review**.
