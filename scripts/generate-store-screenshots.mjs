import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

const puppeteerMod = await import(
  process.env.PUPPETEER_CORE_PATH ? pathToFileURL(process.env.PUPPETEER_CORE_PATH).href : 'puppeteer-core'
);
const puppeteer = puppeteerMod.default ?? puppeteerMod;

const CHROME = '/usr/bin/google-chrome';
const PORT = 4179;
const URL = `http://127.0.0.1:${PORT}/`;
const OUT_ROOT = path.resolve('docs/app-store-screenshots');

function daysAgo(n) {
  const d = new Date(Date.now() - n * 86_400_000);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function makeState({ theme = 'light', postBirthTab = 'plan', nowMins = 810, babyName = 'Maya', months = 9, weeks = 0 }) {
  const birthDate = daysAgo(months * 30 + weeks * 7);
  return {
    hasOnboarded: true,
    updatedAt: Date.now(),
    parentName: 'Mama',
    babyPhoto: null,
    theme,
    units: 'imperial',
    mode: 'postbirth',
    pregnancyTab: 'roadmap',
    postBirthTab,
    selectedTrimester: 2,
    pregnancy: {
      babyNickname: 'Baby Maya',
      currentWeek: 24,
      dueDate: daysAgo(-112),
      feedingPlan: 'combo',
      tasks: [],
      hospitalBag: [],
      kicks: [],
      contractions: [],
      activeContractionStartMs: null
    },
    postbirth: {
      baby: {
        name: babyName,
        birthDate,
        sex: 'girl',
        months,
        weeks,
        preemieWeeks: 0,
        feedingType: 'combo',
        startedSolids: months >= 6,
        wakeTimeMins: 420
      },
      nowMins,
      liveClock: false,
      isSampleData: false,
      cueMode: 'normal',
      wetDiapers: 4,
      dirtyDiapers: 1,
      logs:
        theme === 'dark'
          ? [
              { id: 'n1', type: 'feed', startMins: 30, endMins: 50, detail: 'Breastfeed · 20m' },
              { id: 'n2', type: 'nap', startMins: 65, endMins: 165, detail: 'Night sleep stretch' }
            ]
          : [
              { id: 'l1', type: 'wake', startMins: 420, endMins: 420, detail: 'Morning wake-up' },
              { id: 'l2', type: 'feed', startMins: 440, endMins: 455, detail: '5 oz bottle' },
              { id: 'l3', type: 'nap', startMins: 570, endMins: 645, detail: 'Nap 1 · 1h 15m' },
              { id: 'l4', type: 'feed', startMins: 660, endMins: 675, detail: 'Breastfeed · 15m' }
            ],
      activeNapStartMs: null,
      activeNapAccumulatedSec: 0,
      activeNapPaused: false,
      triedFoods: {
        avocado: { tried: true, reaction: 'none' },
        oats: { tried: true, reaction: 'none' },
        egg: { tried: true, reaction: 'none' },
        peanut: { tried: true, reaction: 'none' }
      },
      growth: [
        { id: 'g1', date: daysAgo(240), weightKg: 4.5, lengthCm: 55, headCm: 37.5 },
        { id: 'g2', date: daysAgo(150), weightKg: 6.4, lengthCm: 62.5, headCm: 41.2 },
        { id: 'g3', date: daysAgo(60), weightKg: 7.8, lengthCm: 68.5, headCm: 43.8 },
        { id: 'g4', date: daysAgo(4), weightKg: 8.6, lengthCm: 71.5, headCm: 44.9 }
      ],
      vaccinesGiven: { 'hepb-1': daysAgo(270), 'hepb-2': daysAgo(210), 'dtap-1': daysAgo(210) },
      visitsDone: { 'v-1m': daysAgo(240), 'v-2m': daysAgo(210), 'v-4m': daysAgo(150), 'v-6m': daysAgo(90) },
      milestones: [
        { id: 'm1', date: daysAgo(140), tag: 'First smile', note: 'Big gummy grin right after morning nap!' },
        { id: 'm2', date: daysAgo(75), tag: 'First laugh', note: 'Belly laugh during peek-a-boo.' },
        { id: 'm3', date: daysAgo(12), tag: 'First puree', note: 'Loved mashed avocado with warm oats.' }
      ]
    },
    messages: [],
    llmConfig: { provider: 'builtin', apiKey: '', model: '' }
  };
}

const SCENES = [
  { name: '01-today.png', state: makeState({ theme: 'light', postBirthTab: 'plan', nowMins: 810 }), clickTab: null },
  { name: '02-growth.png', state: makeState({ theme: 'light', postBirthTab: 'health', nowMins: 810 }), clickTab: null },
  { name: '03-keepsakes.png', state: makeState({ theme: 'light', postBirthTab: 'health', nowMins: 810 }), clickTab: 'Keepsakes' },
  { name: '04-night-mode.png', state: makeState({ theme: 'dark', postBirthTab: 'plan', nowMins: 180, babyName: 'Leo', months: 0, weeks: 3 }), clickTab: null }
];

const DEVICES = [
  { dir: 'iphone-6.9', width: 440, height: 956, scale: 3 },   // 1320 x 2868
  { dir: 'ipad-13', width: 1376, height: 1032, scale: 2 }     // 2752 x 2064
];

async function waitForServer(url, ms = 15000) {
  const start = Date.now();
  while (Date.now() - start < ms) {
    try {
      const r = await fetch(url);
      if (r.ok) return;
    } catch {
      // retry
    }
    await new Promise(r => setTimeout(r, 250));
  }
  throw new Error('Preview server did not start');
}

const server = spawn('npx', ['vite', 'preview', '--host', '127.0.0.1', '--port', String(PORT), '--strictPort'], {
  stdio: 'ignore'
});

try {
  await waitForServer(URL);
  const browser = await puppeteer.launch({
    executablePath: CHROME,
    headless: true,
    args: ['--no-sandbox', '--disable-setuid-sandbox', '--disable-dev-shm-usage', '--disable-gpu']
  });

  try {
    for (const dev of DEVICES) {
      const outDir = path.join(OUT_ROOT, dev.dir);
      fs.mkdirSync(outDir, { recursive: true });
      const page = await browser.newPage();
      await page.setViewport({ width: dev.width, height: dev.height, deviceScaleFactor: dev.scale });

      for (const scene of SCENES) {
        await page.goto(URL, { waitUntil: 'networkidle0' });
        await page.evaluate(st => {
          localStorage.clear();
          localStorage.setItem('nurturerhythm_mobile_v3', JSON.stringify(st));
        }, scene.state);
        await page.reload({ waitUntil: 'networkidle0' });
        await new Promise(r => setTimeout(r, 400));

        if (scene.clickTab) {
          await page.evaluate(label => {
            const btn = Array.from(document.querySelectorAll('button')).find(b => b.textContent?.includes(label));
            btn?.click();
          }, scene.clickTab);
          await new Promise(r => setTimeout(r, 300));
        }

        const outPath = path.join(outDir, scene.name);
        await page.screenshot({ path: outPath });
        console.log('Saved', outPath);
      }
      await page.close();
    }
  } finally {
    await browser.close();
  }
} finally {
  server.kill('SIGTERM');
}
