import { getTrimesterForWeek, getWeekMilestone, TRIMESTER_INFO } from '../data/pregnancyData';
import type { AppState, ChatAction, LogEntry, TrimesterTask } from '../types';
import { computePostBirthPlan, formatAgeText, formatClock, formatDuration } from './scheduleEngine';

export interface AdvisorResult {
  text: string;
  actions: ChatAction[];
  mutation?: {
    addTask?: TrimesterTask;
    logKick?: boolean;
    addLog?: LogEntry;
    incDiaper?: 'wet' | 'dirty';
    napTimer?: 'start' | 'stop';
  };
}

function parseTimeFromText(text: string, fallbackMins: number): number | null {
  const m = text.match(/\b(\d{1,2})(?::(\d{2}))?\s*(am|pm|a\.m\.|p\.m\.)?\b/i);
  if (!m) return null;
  let h = parseInt(m[1], 10);
  const min = m[2] ? parseInt(m[2], 10) : 0;
  const mer = m[3] ? m[3].toLowerCase().replace(/\./g, '') : null;
  if (min > 59 || h > 23) return null;
  if (mer === 'pm' && h < 12) h += 12;
  else if (mer === 'am' && h === 12) h = 0;
  else if (!mer && h >= 1 && h <= 6 && fallbackMins >= 600) h += 12;
  return h * 60 + min;
}

export function runBuiltInAdvisor(userText: string, state: AppState): AdvisorResult {
  const lower = userText.toLowerCase();

  // ================= PREGNANCY 3-TRIMESTER SIDE =================
  if (state.mode === 'pregnancy') {
    const p = state.pregnancy;
    const tri = getTrimesterForWeek(p.currentWeek);
    const triInfo = TRIMESTER_INFO[tri];
    const mile = getWeekMilestone(p.currentWeek);
    const remaining = p.tasks.filter(t => t.trimester === tri && !t.done);

    const addTaskMatch = userText.match(/^add\s+(.+?)(?:\s+to\s+(?:t|trimester\s*)([123]))?$/i);
    if (addTaskMatch) {
      const title = addTaskMatch[1].trim();
      const targetTri = (addTaskMatch[2] ? parseInt(addTaskMatch[2], 10) : state.selectedTrimester) as 1 | 2 | 3;
      const newTask: TrimesterTask = {
        id: `custom-${Date.now()}`,
        trimester: targetTri,
        timing: `Wk ${p.currentWeek}+`,
        category: 'Custom',
        title,
        done: false
      };
      return {
        text: `Added **"${title}"** to your **Trimester ${targetTri}** checklist.`,
        actions: [],
        mutation: { addTask: newTask }
      };
    }

    if (/\b(log|count|felt)\s+(?:a\s+)?(kick|movement)\b/i.test(lower)) {
      return {
        text: `Logged fetal movement #**${p.kicks.length + 1}** in your session. ACOG recommends reaching **10 distinct movements within 2 hours** daily starting at week 28.`,
        actions: [{ label: 'Open Kick Counter', type: 'set_subtab', value: 'tools' }],
        mutation: { logKick: true }
      };
    }

    if (/\b(nutrition|eat|food|calories|protein|water|avoid|sushi|coffee|caffeine|vitamin)\b/i.test(lower)) {
      return {
        text: `**Trimester ${tri} (Week ${p.currentWeek}) Nutrition & Safety Targets (ACOG/WHO):**\n\n- **Calorie bump:** ${triInfo.extraKcal}\n- **Protein & Hydration:** ${triInfo.protein} · ${triInfo.water}\n- **Priority micronutrients:** ${triInfo.keyNutrients}\n- **Caffeine:** Keep ≤**200 mg/day** (~one 12 oz coffee).\n- **Avoid:** Raw/undercooked fish or meats, high-mercury fish (shark, swordfish, king mackerel), unpasteurized dairy/juices, and unheated deli meats.`,
        actions: [{ label: 'Open Nutrition & Prep', type: 'set_subtab', value: 'prep' }]
      };
    }

    if (/\b(kick|movement|contraction|braxton|labor|5-1-1|water broke)\b/i.test(lower)) {
      return {
        text: `**Fetal Movement & Labor Guidelines (ACOG):**\n\n- **Kick counts (28w+):** Count **10 distinct movements** within 2 hours at an active time of day. Call your OB/midwife promptly if you count fewer than 10 or notice a sudden decrease.\n- **Braxton Hicks vs. True Labor:** Braxton Hicks are irregular and ease with hydration or rest; true labor contractions grow progressively longer, stronger, and closer.\n- **5-1-1 Rule:** Call your provider when contractions come every **5 minutes**, last **1 minute**, for **1 hour** (or immediately for fluid gush or bleeding).`,
        actions: [{ label: 'Open Kick & Contraction Tools', type: 'set_subtab', value: 'tools' }]
      };
    }

    if (/\b(shift|sleep|postpartum|newborn|hospital bag|feeding plan|breast|formula|nursery|safe sleep)\b/i.test(lower)) {
      return {
        text: `**Postpartum & Newborn Readiness (${p.babyNickname}):**\n\n- **Overnight Shift Blueprint:** Splitting the night (e.g., 8 PM–2 AM & 2 AM–8 AM) protects one **4–5 hour uninterrupted sleep block** per caregiver while meeting newborn 2–3 hr feeds.\n- **AAP Safe Sleep Nursery:** Firm, flat crib or bassinet in your room (room-sharing without bed-sharing for ≥6 months), fitted sheet only, baby on their back.\n- **Feeding Prep:** Newborns eat **8–12 times per 24h**. Having a bedside water/snack/burp-cloth caddy makes week 1 much smoother.`,
        actions: [{ label: 'Preview Post-Birth Side', type: 'switch_mode', value: 'postbirth' }]
      };
    }

    if (/\b(test|scan|ultrasound|vaccine|tdap|rsv|gbs|glucose|nipt|appointment|milestone)\b/i.test(lower)) {
      const nextList =
        remaining
          .slice(0, 3)
          .map(t => `- **${t.timing}:** ${t.title}`)
          .join('\n') || '- All items in this trimester are completed!';
      return {
        text: `**Week ${p.currentWeek} (${triInfo.title}) Clinical Overview:**\n\n- **Baby right now:** Size of a **${mile.size}** — ${mile.dev}\n- **Priority focus:** ${mile.focus}\n- **Your open ${triInfo.title} items:**\n${nextList}`,
        actions: []
      };
    }

    return {
      text: `You're in **Week ${p.currentWeek} (${triInfo.title} · ${Math.max(0, (40 - p.currentWeek) * 7)} days to due date)**.\n\n- **Fetal milestone:** ${mile.size} — ${mile.dev}\n- **Open ${triInfo.title} tasks:** ${remaining.length} remaining\n- **Daily targets:** ${triInfo.extraKcal} · ${triInfo.water}\n\nAsk about **prenatal scans, nutrition, kick counts, hospital bag, newborn overnight shifts**, or type *"Add buy blackout curtains to T3"* to add directly to your roadmap.`,
      actions: [{ label: 'Preview Post-Birth Side', type: 'switch_mode', value: 'postbirth' }]
    };
  }

  // ================= POST-BIRTH SIDE =================
  const pb = state.postbirth;
  const now = pb.nowMins;

  if (/\b(start|begin)\s+(?:the\s+)?nap(?:\s+timer)?\b|\bfell asleep\b|\basleep now\b/i.test(lower)) {
    return {
      text: `Started the **live nap timer** for **${pb.baby.name}**! I'll track sleep-cycle milestones as they sleep — tap **End & Save Nap** (or tell me *"${pb.baby.name} woke up"*) when they wake.`,
      actions: [],
      mutation: { napTimer: 'start' }
    };
  }

  if (/\b(stop|end|finish)\s+(?:the\s+)?nap(?:\s+timer)?\b|\bjust woke up\b|\bwoke up now\b/i.test(lower)) {
    const running = pb.activeNapStartMs !== null || pb.activeNapAccumulatedSec > 0;
    if (running) {
      return {
        text: `Stopped the **nap timer** and saved the nap to **${pb.baby.name}'s** schedule! Your next wake window, feed, and bedtime have been recalculated automatically.`,
        actions: [],
        mutation: { napTimer: 'stop' }
      };
    }
  }

  if (/\b(wet|dirty|poop|pee)\s+diaper\b|\blog\s+diaper\b/i.test(lower)) {
    const isDirty = /\b(dirty|poop|stool)\b/i.test(lower);
    const plan = computePostBirthPlan(pb);
    const wet = pb.wetDiapers + (isDirty ? 0 : 1);
    const dirty = pb.dirtyDiapers + (isDirty ? 1 : 0);
    return {
      text: `Logged a **${isDirty ? 'dirty' : 'wet'} diaper**. Today's total: **${wet} wet** · **${dirty} dirty** (AAP target for ${plan.bracket.label}: ≥${plan.bracket.wetDiaperMin} wet diapers/24h).`,
      actions: [],
      mutation: { incDiaper: isDirty ? 'dirty' : 'wet' }
    };
  }

  const rangeMatch = userText.match(
    /(?:nap|slept|sleep)[^0-9]*(\d{1,2}(?::\d{2})?\s*(?:am|pm)?)\s*(?:to|-|until|–)\s*(\d{1,2}(?::\d{2})?\s*(?:am|pm)?)/i
  );
  if (rangeMatch) {
    const s = parseTimeFromText(rangeMatch[1], now);
    const e = parseTimeFromText(rangeMatch[2], now);
    if (s !== null && e !== null && e > s) {
      const entry: LogEntry = { id: `log-${Date.now()}`, type: 'nap', startMins: s, endMins: e, detail: 'Logged via AI chat' };
      const simulatedPlan = computePostBirthPlan({ ...pb, logs: [...pb.logs, entry] });
      const dur = e - s;
      return {
        text: `Logged a **${formatDuration(dur)} nap** (${formatClock(s)} – ${formatClock(e)}) and recalculated **${pb.baby.name}'s** day:\n\n- **Next Sleep:** ${simulatedPlan.nextSleep.label} around **${formatClock(simulatedPlan.nextSleep.startMins)}** (WW ${formatDuration(simulatedPlan.nextSleep.wakeWindowMins || 0)})\n- **Projected Bedtime:** **${formatClock(simulatedPlan.bedtimePrediction.startMins)}**${dur < 45 ? '\n\nBecause that was a short catnap (<45m), I automatically trimmed the next wake window by 15 min.' : ''}`,
        actions: [],
        mutation: { addLog: entry }
      };
    }
  }

  if (/\b(log|fed|bottle|nursed|nursing|ate)\b/i.test(lower) && !/\b(how much|should|when|how often|enough|why)\b/i.test(lower)) {
    const isSolids = /\b(solids?|puree|oatmeal|avocado|lunch|breakfast|dinner|banana|eggs?)\b/i.test(lower);
    const oz = userText.match(/(\d+(?:\.\d+)?)\s*(oz|ml)/i);
    const t = lower.includes('now') ? now : (parseTimeFromText(userText, now) ?? now);
    const detail = oz
      ? `${oz[1]} ${oz[2].toLowerCase()} (chat)`
      : isSolids
        ? 'Solid meal (chat)'
        : 'Milk feed (chat)';
    const entry: LogEntry = { id: `log-${Date.now()}`, type: isSolids ? 'solids' : 'feed', startMins: t, endMins: t + 20, detail };
    const simulatedPlan = computePostBirthPlan({ ...pb, logs: [...pb.logs, entry] });
    return {
      text: `Logged **${isSolids ? 'solid meal' : 'milk feed'}** at **${formatClock(t)}** (${detail}).\n\n- **Next Feed:** ${simulatedPlan.nextFeed ? `${simulatedPlan.nextFeed.label} around **${formatClock(simulatedPlan.nextFeed.startMins)}**` : 'on demand'}\n- **Next Sleep:** ${simulatedPlan.nextSleep.label} around **${formatClock(simulatedPlan.nextSleep.startMins)}**`,
      actions: [],
      mutation: { addLog: entry }
    };
  }

  const plan = computePostBirthPlan(pb);
  const { bracket } = plan;
  const name = pb.baby.name;

  if (/\b(short nap|catnap|30 min|35 min|40 min|only slept|woke early)\b/i.test(lower)) {
    return {
      text: `Short 30–45 minute naps are developmentally normal at **${formatAgeText(pb.baby)}** as sleep cycles consolidate. Best-practice rescue plan:\n\n1. **Pause 5–10 min** if ${name} is gently fussing — some babies link into a second cycle.\n2. **Trim the next wake window by 15 min** so cortisol doesn't build.\n3. **Protect bedtime:** If total daytime sleep finishes under ${formatDuration(bracket.daySleepTarget[0])}, move bedtime 15–25 min earlier (**~${formatClock(Math.max(1110, plan.bedtimePrediction.startMins - 20))}**).`,
      actions: [{ label: 'Apply Early-Sleepy Adjustment', type: 'set_cue', value: 'early_sleepy' }]
    };
  }

  if (/\b(solids?|puree|food|feed|feeding|ounces|oz|milk|hungry|growth spurt)\b/i.test(lower)) {
    return {
      text: `**Feeding Plan for ${name} (${bracket.label}, ${pb.baby.feedingType}):**\n\n- **Cadence:** ${bracket.feedIntervalText} (${bracket.bottleOz})\n- **Next Feed:** ${plan.nextFeed ? `**${formatClock(plan.nextFeed.startMins)}** (${plan.nextFeed.detail})` : 'on demand'}\n- **Solids:** ${bracket.solidsNote}\n- **Hydration:** ${pb.wetDiapers} wet diapers logged today (target ≥${bracket.wetDiaperMin}/24h).`,
      actions: [{ label: 'Enable Growth Spurt Mode', type: 'set_cue', value: 'growth_spurt' }]
    };
  }

  if (/\b(safe sleep|swaddle|roll|crib|temperature|sids)\b/i.test(lower)) {
    return {
      text: `**AAP Safe Sleep Checklist (${formatAgeText(pb.baby)}):**\n\n- **ABCs:** **A**lone, on their **B**ack, in a **C**rib/bassinet with a firm flat mattress & fitted sheet only.\n- **Swaddle stop sign:** Stop swaddling at the first attempt to roll (often 8–16 wks) and transition to a wearable sleep sack.\n- **Room:** 68–72°F (20–22°C), white noise ≤50 dB placed ≥7 ft from crib.`,
      actions: []
    };
  }

  return {
    text: `**${name}'s Live Snapshot (${formatAgeText(pb.baby)} · ${formatClock(now)}):**\n\n- **Awake so far:** ${formatDuration(plan.awakeSoFarMins)}\n- **Next Sleep:** **${plan.nextSleep.label}** around **${formatClock(plan.nextSleep.startMins)} – ${formatClock(plan.nextSleep.startMins + 15)}** (WW ${formatDuration(plan.nextSleep.wakeWindowMins || 0)})\n- **Next Feed:** ${plan.nextFeed ? `**${formatClock(plan.nextFeed.startMins)}** (${plan.nextFeed.detail})` : 'on demand'}\n- **Projected Bedtime:** **${formatClock(plan.bedtimePrediction.startMins)}**\n\nTry *"Nap from 12:15 to 1:30"*, *"Log 5 oz bottle now"*, or *"Log wet diaper"*.`,
    actions: []
  };
}

export async function askAdvisor(userText: string, state: AppState): Promise<AdvisorResult> {
  // Always run built-in parser first so natural-language logging works instantaneously
  const builtIn = runBuiltInAdvisor(userText, state);
  if (builtIn.mutation || state.llmConfig.provider === 'builtin' || !state.llmConfig.apiKey.trim()) {
    return builtIn;
  }

  const contextSummary =
    state.mode === 'pregnancy'
      ? `Pregnancy Mode: Week ${state.pregnancy.currentWeek} (Trimester ${getTrimesterForWeek(state.pregnancy.currentWeek)}), Baby nickname: ${state.pregnancy.babyNickname}, Feeding plan: ${state.pregnancy.feedingPlan}, Kicks logged: ${state.pregnancy.kicks.length}.`
      : (() => {
          const plan = computePostBirthPlan(state.postbirth);
          return `Post-Birth Mode: Baby ${state.postbirth.baby.name}, Age ${formatAgeText(state.postbirth.baby)}, Feeding ${state.postbirth.baby.feedingType}, Reference time ${formatClock(state.postbirth.nowMins)}, Next suggested sleep ${plan.nextSleep.label} at ${formatClock(plan.nextSleep.startMins)}, Next feed ${plan.nextFeed ? formatClock(plan.nextFeed.startMins) : 'on demand'}, Wet diapers ${state.postbirth.wetDiapers}.`;
        })();

  const systemPrompt = `You are NurtureRhythm, an empathetic, evidence-based maternal and pediatric planning advisor grounded in ACOG, AAP, WHO, and AASM guidelines. Keep answers concise, warm, structured with bullets, and include a reminder to consult an OB/pediatrician for medical concerns. Active context: ${contextSummary}`;

  try {
    if (state.llmConfig.provider === 'gemini') {
      const model = state.llmConfig.model.trim() || 'gemini-2.5-flash';
      const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(state.llmConfig.apiKey.trim())}`;
      const res = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          systemInstruction: { parts: [{ text: systemPrompt }] },
          contents: [{ role: 'user', parts: [{ text: userText }] }]
        })
      });
      if (!res.ok) throw new Error(`Gemini HTTP ${res.status}`);
      const data = await res.json();
      const text = data?.candidates?.[0]?.content?.parts?.[0]?.text;
      if (text) return { text, actions: builtIn.actions };
    } else if (state.llmConfig.provider === 'openai') {
      const model = state.llmConfig.model.trim() || 'gpt-4o-mini';
      const res = await fetch('https://api.openai.com/v1/chat/completions', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${state.llmConfig.apiKey.trim()}`
        },
        body: JSON.stringify({
          model,
          messages: [
            { role: 'system', content: systemPrompt },
            { role: 'user', content: userText }
          ]
        })
      });
      if (!res.ok) throw new Error(`OpenAI HTTP ${res.status}`);
      const data = await res.json();
      const text = data?.choices?.[0]?.message?.content;
      if (text) return { text, actions: builtIn.actions };
    }
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Network error';
    return {
      text: `${builtIn.text}\n\n_(Live LLM fallback: ${msg} — answered with built-in ACOG/AAP guidelines engine.)_`,
      actions: builtIn.actions
    };
  }

  return builtIn;
}
