import { getWeekMilestone, TRIMESTER_INFO } from '../data/pregnancyData';
import type { AppState, ChatAction, LogEntry, TrimesterTask } from '../types';
import { computeLiveGestation, formatFriendlyDate } from '../utils/gestationCalendar';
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
    const gest = computeLiveGestation(p.dueDate, p.currentWeek);
    const tri = gest.trimester;
    const triInfo = TRIMESTER_INFO[tri];
    const mile = getWeekMilestone(gest.week);
    const remaining = p.tasks.filter(t => t.trimester === tri && !t.done);

    const addTaskMatch = userText.match(/^add\s+(.+?)(?:\s+to\s+(?:t|trimester\s*)([123]))?$/i);
    if (addTaskMatch) {
      const title = addTaskMatch[1].trim();
      const targetTri = (addTaskMatch[2] ? parseInt(addTaskMatch[2], 10) : state.selectedTrimester) as 1 | 2 | 3;
      const newTask: TrimesterTask = {
        id: `custom-${Date.now()}`,
        trimester: targetTri,
        timing: `Wk ${gest.week}+`,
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
        text: `**Trimester ${tri} (${gest.exactLabel}) Nutrition & Safety Targets (ACOG/WHO):**\n\n- **Calorie bump:** ${triInfo.extraKcal}\n- **Protein & Hydration:** ${triInfo.protein} · ${triInfo.water}\n- **Priority micronutrients:** ${triInfo.keyNutrients}\n- **Caffeine:** Keep ≤**200 mg/day** (~one 12 oz coffee).\n- **Avoid:** Raw/undercooked fish or meats, high-mercury fish (shark, swordfish, king mackerel), unpasteurized dairy/juices, and unheated deli meats.`,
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

    if (/\b(test|scan|ultrasound|vaccine|tdap|rsv|gbs|glucose|nipt|appointment|milestone|due date)\b/i.test(lower)) {
      const nextList =
        remaining
          .slice(0, 3)
          .map(t => `- **${t.timing}:** ${t.title}`)
          .join('\n') || '- All items in this trimester are completed!';
      return {
        text: `**${gest.exactLabel} (${triInfo.title} · ${gest.countdownLabel}) Clinical Overview:**\n\n- **Baby right now:** Size of a **${mile.size}** — ${mile.dev}\n- **Priority focus:** ${mile.focus}\n- **Your open ${triInfo.title} items:**\n${nextList}`,
        actions: []
      };
    }

    return {
      text: `You're in **${gest.exactLabel} (${triInfo.title} · ${gest.countdownLabel})**.\n\n- **Fetal milestone:** ${mile.size} — ${mile.dev}\n- **Open ${triInfo.title} tasks:** ${remaining.length} remaining\n- **Daily targets:** ${triInfo.extraKcal} · ${triInfo.water}\n\nAsk about **prenatal scans, nutrition, kick counts, hospital bag, newborn overnight shifts**, or type *"Add buy blackout curtains to T3"* to add directly to your roadmap.`,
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
      text: `Short 30–50 minute naps are developmentally normal at **${formatAgeText(pb.baby)}** as infant sleep cycles gradually mature (Galland et al., *Sleep Med Rev*). Evidence-aligned approach:\n\n1. **Pause briefly (2–5 min)** if ${name} is softly stirring — infants frequently transition between light/active sleep states.\n2. **Follow sleepy cues, not a rigid clock:** We trimmed the next cue-led nap estimate by ~15 min as a flexible starting point.\n3. **Protect 24-hr sleep (${bracket.totalSleep24h}, ${bracket.sleepSource}):** If daytime naps run light, an earlier cozy bedtime (~${formatClock(Math.max(1110, plan.bedtimePrediction.startMins - 20))}) with a consistent wind-down routine helps (Mindell et al., *Sleep* 2015).`,
      actions: [{ label: 'Apply Early-Sleepy Adjustment', type: 'set_cue', value: 'early_sleepy' }]
    };
  }

  if (/\b(solids?|puree|food|feed|feeding|ounces|oz|milk|hungry|growth spurt|allergen|peanut|egg)\b/i.test(lower)) {
    return {
      text: `**Evidence-Backed Feeding Guide for ${name} (${bracket.label}, ${pb.baby.feedingType}):**\n\n- **Responsive Cadence (AAP/WHO):** ${bracket.feedIntervalText} (${bracket.bottleOz}) — always follow hunger & fullness cues.\n- **Solids & Allergens (AAP 2019 / NIAID LEAP Trial, *NEJM* 2015):** ${bracket.solidsNote}\n- **Key Safety Rules (AAP/CDC/AHA):** No honey <12 mo (botulism risk), no whole cow's milk as main drink <12 mo, no added sugars <24 mo, and 400 IU/day Vitamin D if breastfed.\n- **Hydration Check:** ${pb.wetDiapers} wet diapers logged today (AAP baseline ≥${bracket.wetDiaperMin}/24h).`,
      actions: [{ label: 'Enable Extra-Hungry Mode', type: 'set_cue', value: 'growth_spurt' }]
    };
  }

  if (/\b(safe sleep|swaddle|roll|crib|temperature|sids|weighted|white noise)\b/i.test(lower)) {
    return {
      text: `**AAP 2022 Safe Sleep Policy (*Pediatrics* 2022;150(1)):**\n\n- **ABCs:** **A**lone, on their **B**ack, in a **C**rib/bassinet with a firm, flat, non-inclined (≤10°) mattress and fitted sheet only. Room-share without bed-sharing for ≥6 months.\n- **Swaddling & Weighted Products:** Stop swaddling at the very first attempt to roll; use an **unweighted** sleep sack. AAP 2022 explicitly advises **against weighted swaddles, sleepers, or blankets**.\n- **Avoiding Overheating:** AAP sets no rigid thermostat number — dress baby in at most 1 layer more than an adult, skip indoor hats, and check chest/neck for sweat.\n- **Sound Machines (Hugh et al., *Pediatrics* 2014):** Keep ≤50 dBA, placed ≥7 ft (200 cm) from the crib, and lower/turn off once asleep.`,
      actions: []
    };
  }

  return {
    text: `**${name}'s Live Snapshot (${formatAgeText(pb.baby)} · ${formatClock(now)}):**\n\n- **Awake so far:** ${formatDuration(plan.awakeSoFarMins)}\n- **Cue-Led Nap Estimate:** **${plan.nextSleep.label}** around **${formatClock(plan.nextSleep.startMins)} – ${formatClock(plan.nextSleep.startMins + 15)}** *(flexible range — follow baby's cues)*\n- **Next Feed:** ${plan.nextFeed ? `**${formatClock(plan.nextFeed.startMins)}** (${plan.nextFeed.detail})` : 'Responsive / on demand'}\n- **24h Sleep Basis:** **${bracket.totalSleep24h}** (${bracket.sleepSource})\n\nTry *"Nap from 12:15 to 1:30"*, *"Log 5 oz bottle now"*, or ask about **AAP Safe Sleep** or **LEAP allergens**.`,
    actions: []
  };
}

const ENV_PROXY_URL = ((import.meta.env.VITE_AI_PROXY_URL as string | undefined) || '').trim();
const ENV_GEMINI_KEY = ((import.meta.env.VITE_GEMINI_API_KEY as string | undefined) || '').trim();

export function hasHostedAIConfigured(proxyUrl?: string): boolean {
  return Boolean((proxyUrl && proxyUrl.trim()) || ENV_PROXY_URL || ENV_GEMINI_KEY);
}

export function getDefaultLLMConfig() {
  if (ENV_PROXY_URL || ENV_GEMINI_KEY) {
    return {
      provider: 'hosted' as const,
      apiKey: '',
      model: 'gemini-2.5-flash',
      proxyUrl: ENV_PROXY_URL
    };
  }
  return {
    provider: 'builtin' as const,
    apiKey: '',
    model: 'gemini-2.5-flash',
    proxyUrl: ''
  };
}

async function callGoogleGemini(
  key: string,
  rawModel: string,
  systemPrompt: string,
  userText: string
): Promise<string | null> {
  const gemModel = rawModel.trim() || 'gemini-2.5-flash';
  const payload = JSON.stringify({
    systemInstruction: { parts: [{ text: systemPrompt }] },
    contents: [{ role: 'user', parts: [{ text: userText }] }]
  });
  const endpoints = [
    `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(gemModel)}:generateContent`,
    `https://aiplatform.googleapis.com/v1/publishers/google/models/${encodeURIComponent(gemModel)}:generateContent`
  ];

  let lastStatus = 0;
  for (let i = 0; i < endpoints.length; i++) {
    const res = await fetch(endpoints[i], {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-goog-api-key': key
      },
      body: payload
    });
    if (res.ok) {
      const data = await res.json();
      const parts = data?.candidates?.[0]?.content?.parts as Array<{ text?: string; thought?: boolean }> | undefined;
      const answerPart = parts?.find(p => !p.thought && typeof p.text === 'string') || parts?.[0];
      return answerPart?.text || null;
    }
    lastStatus = res.status;
    if (res.status !== 401 && res.status !== 403) break;
  }
  throw new Error(`Gemini HTTP ${lastStatus}`);
}

export async function askAdvisor(userText: string, state: AppState): Promise<AdvisorResult> {
  // Always run built-in parser first so natural-language logging works instantaneously
  const builtIn = runBuiltInAdvisor(userText, state);
  if (builtIn.mutation) {
    return builtIn;
  }

  const { provider, apiKey, model, proxyUrl } = state.llmConfig;
  const effectiveProxy = (proxyUrl || ENV_PROXY_URL).trim();

  if (provider === 'builtin') {
    return builtIn;
  }
  if (provider === 'hosted' && !effectiveProxy && !ENV_GEMINI_KEY) {
    return builtIn;
  }
  if ((provider === 'gemini' || provider === 'anthropic' || provider === 'openai') && !apiKey.trim()) {
    return builtIn;
  }

  const contextSummary =
    state.mode === 'pregnancy'
      ? (() => {
          const gest = computeLiveGestation(state.pregnancy.dueDate, state.pregnancy.currentWeek);
          const dueStr = state.pregnancy.dueDate
            ? `, Estimated Due Date: ${formatFriendlyDate(state.pregnancy.dueDate, true)} (${gest.countdownLabel})`
            : '';
          return `Pregnancy Mode: ${gest.exactLabel} (Trimester ${gest.trimester}${dueStr}), Baby nickname: ${state.pregnancy.babyNickname}, Feeding plan: ${state.pregnancy.feedingPlan}, Kicks logged: ${state.pregnancy.kicks.length}.`;
        })()
      : (() => {
          const plan = computePostBirthPlan(state.postbirth);
          const dobStr = state.postbirth.baby.birthDate
            ? ` (DOB ${formatFriendlyDate(state.postbirth.baby.birthDate, true)})`
            : '';
          return `Post-Birth Mode: Baby ${state.postbirth.baby.name}, Age ${formatAgeText(state.postbirth.baby)}${dobStr}, Feeding ${state.postbirth.baby.feedingType}, Reference time ${formatClock(state.postbirth.nowMins)}, Next suggested sleep ${plan.nextSleep.label} at ${formatClock(plan.nextSleep.startMins)}, Next feed ${plan.nextFeed ? formatClock(plan.nextFeed.startMins) : 'on demand'}, Wet diapers ${state.postbirth.wetDiapers}.`;
        })();

  const systemPrompt = `You are NurtureRhythm, a warm, mother-friendly, evidence-based maternal and pediatric advisor grounded in AAP 2022 Safe Sleep, AASM 2016 / NSF 2015 sleep totals, LEAP/NIAID allergen guidance, WHO, and ACOG/CDC prenatal guidelines. Keep answers concise, comforting, structured with short bullets, distinguish clinical consensus from cue-led wake-window estimates, and remind parents to consult their OB/pediatrician for medical concerns. Active context: ${contextSummary}`;

  try {
    // 1. Hosted AI (Cloudflare Worker / Edge Proxy OR domain-restricted build-time Gemini key)
    if (provider === 'hosted') {
      if (effectiveProxy) {
        const res = await fetch(effectiveProxy, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ systemPrompt, userText })
        });
        if (!res.ok) throw new Error(`Hosted Proxy HTTP ${res.status}`);
        const data = (await res.json()) as { text?: string };
        if (data?.text) return { text: data.text, actions: builtIn.actions };
      } else if (ENV_GEMINI_KEY) {
        const text = await callGoogleGemini(ENV_GEMINI_KEY, model, systemPrompt, userText);
        if (text) return { text, actions: builtIn.actions };
      }
    }

    // 2. Google Gemini API
    if (provider === 'gemini') {
      const text = await callGoogleGemini(apiKey.trim(), model, systemPrompt, userText);
      if (text) return { text, actions: builtIn.actions };
    }

    // 3. Anthropic Claude Messages API
    if (provider === 'anthropic') {
      const claudeModel = model.trim() || 'claude-sonnet-4-20250514';
      const res = await fetch('https://api.anthropic.com/v1/messages', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-api-key': apiKey.trim(),
          'anthropic-version': '2023-06-01',
          'anthropic-dangerous-direct-browser-access': 'true'
        },
        body: JSON.stringify({
          model: claudeModel,
          max_tokens: 700,
          system: systemPrompt,
          messages: [{ role: 'user', content: userText }]
        })
      });
      if (!res.ok) throw new Error(`Anthropic HTTP ${res.status}`);
      const data = await res.json();
      const text = data?.content?.find((b: { type?: string; text?: string }) => b.type === 'text')?.text;
      if (text) return { text, actions: builtIn.actions };
    }

    // 4. OpenAI Chat Completions API
    if (provider === 'openai') {
      const oaModel = model.trim() || 'gpt-4o-mini';
      const res = await fetch('https://api.openai.com/v1/chat/completions', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${apiKey.trim()}`
        },
        body: JSON.stringify({
          model: oaModel,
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
      text: `${builtIn.text}\n\n*(Live AI note: ${msg} — answered instantly with built-in AAP/ACOG clinical engine.)*`,
      actions: builtIn.actions
    };
  }

  return builtIn;
}
