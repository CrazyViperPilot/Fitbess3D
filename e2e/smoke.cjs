// Browsertest mit emulierter Quest 3. Ersetzt keinen Test auf der Brille.
// Braucht ein global installiertes Playwright und vorher `npm run build`.
const { chromium } = require('playwright');
const { spawn } = require('node:child_process');
const fs = require('node:fs');
const path = require('node:path');

const root = path.join(__dirname, '..');
const out = path.join(__dirname, 'out');
const URL = 'http://localhost:4173/';
const assert = (ok, msg) => {
  if (!ok) throw new Error(msg);
  console.log('ok  ' + msg);
};

async function main() {
  fs.mkdirSync(out, { recursive: true });
  const server = spawn(process.execPath, ['node_modules/vite/bin/vite.js', 'preview', '--port', '4173', '--strictPort'], { cwd: root, stdio: 'ignore' });
  let browser;
  try {
    for (let i = 0; ; i++) {
      if (await fetch(URL).then((r) => r.ok, () => false)) break;
      if (i > 50) throw new Error('Vorschauserver startet nicht');
      await new Promise((r) => setTimeout(r, 100));
    }
    browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });

    // Ohne Headset
    const plain = await browser.newPage();
    await plain.goto(URL);
    await plain.getByText('Öffne diese Seite auf deiner Meta Quest 3').waitFor({ timeout: 5000 });
    assert(await plain.locator('#start').isHidden(), 'ohne Mixed Reality nur der Hinweis');
    await plain.close();

    // Mit emulierter Quest 3
    const page = await browser.newPage({ viewport: { width: 1280, height: 900 } });
    const errors = [];
    page.on('pageerror', (e) => errors.push(String(e)));
    page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
    await page.addInitScript({ path: path.join(root, 'node_modules/iwer/build/iwer.min.js') });
    await page.addInitScript(() => {
      const d = new IWER.XRDevice(IWER.metaQuest3);
      d.installRuntime({ forceInstall: true });
      d.position.set(0, 1.65, 0);
      d.controllers.left.position.set(-0.22, 1.35, -0.35);
      d.controllers.right.position.set(0.22, 1.35, -0.35);
      window.__xr = d;
      window.__hold = (v) => {
        d.controllers.left.updateButtonValue('trigger', v);
        d.controllers.right.updateButtonValue('trigger', v);
      };
    });
    await page.goto(URL + '?debug');
    await page.locator('#start').click();
    await page.waitForFunction(() => window.__viper?.phase === 'calibrate' && window.__viper.frames > 5);
    // Statt der Startseite ein angedeutetes Zimmer hinter dem durchsichtigen Bild
    await page.addStyleTag({ content: 'main{display:none!important} body{background:linear-gradient(#cfc8bb 0 62%,#8d6f52 62%)!important}' });
    await page.waitForTimeout(500);
    await page.screenshot({ path: path.join(out, '1-kalibrierung.png') });

    await page.evaluate(() => window.__hold(1));
    await page.waitForFunction(() => window.__viper.phase === 'countdown', null, { timeout: 15000 });
    await page.evaluate(() => window.__hold(0));
    assert(true, 'Kalibrierung mit beiden Triggern');
    await page.waitForFunction(() => window.__viper.phase === 'running', null, { timeout: 20000 });
    assert(true, 'Countdown führt ins Spiel');

    await page.waitForFunction(() => window.__viper.vipers.some((v) => v.phase === 'strike' && v.progress > 0.35), null, { timeout: 20000 });
    await page.screenshot({ path: path.join(out, '2-angriff.png') });

    // Rechte Hand zuckt mit gut 3 m/s durch die anfliegende Viper.
    await page.evaluate(() => {
      let t0 = null;
      const hand = window.__xr.controllers.right.position;
      const tick = () => {
        const v = window.__viper.vipers.find((s) => s.phase === 'strike' && s.pos.z > -1.2);
        if (v) {
          t0 ??= performance.now();
          const swing = 0.25 * Math.sin((performance.now() - t0) / 80);
          hand.set(v.pos.x + swing, v.pos.y, v.pos.z);
        }
        if (window.__viper.stats.hits === 0) setTimeout(tick, 4);
      };
      tick();
    });
    await page.waitForFunction(() => window.__viper.stats.hits >= 1, null, { timeout: 30000 });
    await page.screenshot({ path: path.join(out, '3-treffer.png') });
    const s = await page.evaluate(() => window.__viper);
    assert(s.stats.points >= 100, `Treffer zählt (${s.stats.points} Punkte, ${s.stats.maxSpeed.toFixed(1)} m/s)`);
    assert(s.maxCalls < 100, `höchstens ${s.maxCalls} Zeichenaufrufe je Bild`);

    // Systemmenü offen: Pause
    await page.evaluate(() => window.__xr.updateVisibilityState('visible-blurred'));
    await page.waitForFunction(() => window.__viper.phase === 'paused');
    await page.evaluate(() => window.__xr.updateVisibilityState('visible'));
    await page.waitForTimeout(600);
    await page.screenshot({ path: path.join(out, '4-pause.png') });
    assert((await page.evaluate(() => window.__viper.phase)) === 'paused', 'Systemmenü pausiert, Rückkehr allein startet nicht');

    await page.evaluate(() => window.__hold(1));
    await page.waitForFunction(() => window.__viper.phase === 'countdown');
    await page.evaluate(() => window.__hold(0));
    await page.waitForFunction(() => window.__viper.phase === 'running', null, { timeout: 20000 });
    const before = await page.evaluate(() => window.__viper.remaining);

    // Quest-Taste lange gedrückt
    await page.evaluate(() => window.__xr.recenter());
    await page.waitForFunction(() => window.__viper.phase === 'calibrate', null, { timeout: 5000 });
    const after = await page.evaluate(() => window.__viper.remaining);
    assert(after <= before && after > before - 5, 'Neuzentrieren kalibriert neu und behält die Restzeit');

    assert(errors.length === 0, 'keine Fehler in der Konsole ' + errors.join(' | '));
  } finally {
    await browser?.close();
    server.kill();
  }
}

main().then(
  () => console.log('Browsertest bestanden'),
  (e) => {
    console.error('FEHLER', e.message);
    process.exit(1);
  },
);
