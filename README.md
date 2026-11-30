# NurtureRhythm — Free 3-Trimester & Post-Birth AI Planner

A React + TypeScript + Vite web application combining a **Free 3-Trimester Pregnancy Planning side** and an **AI-guided Post-Birth Baby Nap & Feeding side**, grounded in ACOG, AAP, WHO, and AASM best practices.

## Features

### 1. Pregnancy · Free 3-Trimester Planning Side
- **Gestation Tracker (Weeks 4–41):** Interactive week slider, trimester status, days remaining, fetal size comparisons, and weekly clinical focus.
- **Trimester 1, 2 & 3 Checklists:** Curated evidence-based medical, screening, safe-sleep, and birth-prep checklists with progress bars, custom tasks, and one-click *Ask AI*.
- **Nutrition & Postpartum Prep:** Trimester-specific calorie, protein, hydration, and micronutrient targets, interactive hospital bag checklist, and a Weeks 1–6 overnight caregiver sleep-shift blueprint.
- **Kick Counter & 5-1-1 Contraction Timer:** Live fetal movement counter (10 movements in 2 hours) and contraction duration/interval timer.
- **One-Click Post-Birth Bridge:** Carry baby name and feeding preference directly into the Post-Birth tracker once baby arrives.

### 2. Post-Birth · Nap & Feeding Side (0–24 Months)
- **Adaptive Wake-Window & Feeding Engine:** Dynamic nap windows, feeding cadence (breast, formula, combo), solid-meal timing, and bedtime protection (including short-nap rescue and preemie adjusted age).
- **Live Cue Modifiers & Diaper Counter:** One-tap cues (*Early sleepy*, *Fussy/overtired*, *Growth spurt*) plus wet/dirty diaper tracking against AAP hydration norms.
- **Daytime Rhythm Timeline (6 AM – 9 PM):** Visual comparison of logged events vs. AI-predicted schedule blocks.
- **Pediatric Best Practices & Visit Summary:** Highlighted 0–24m reference table, AAP Safe Sleep ABCs, and one-click copyable OB/pediatrician summaries.

### 3. Unified Context-Aware AI Advisor Chat
- Works out of the box with a built-in ACOG/AAP/WHO guidelines engine and natural-language logging (e.g., *"Add buy swaddles to T3"*, *"Nap from 9:30 to 10:15"*, *"Log 5 oz bottle now"*, *"Log wet diaper"*).
- Supports optional **BYOK live LLM mode** (Google Gemini or OpenAI API key configured directly in the chat header).

## Getting Started

```bash
npm install
npm run dev
```

To create a production build:

```bash
npm run build
```
