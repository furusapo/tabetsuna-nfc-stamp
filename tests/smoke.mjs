import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { mkdir, readFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const { chromium, webkit, devices } = await import(process.env.PLAYWRIGHT_MODULE || 'playwright');
const root = fileURLToPath(new URL('..', import.meta.url));
const sitePath = '/tabetsuna-nfc-stamp/';
const types = new Map([
  ['index.html', 'text/html; charset=utf-8'],
  ['script.js', 'text/javascript; charset=utf-8'],
  ['style.css', 'text/css; charset=utf-8'],
  ['assets/seal.svg', 'image/svg+xml'],
  ['assets/nfc-url-qr.svg', 'image/svg+xml']
]);

const server = createServer(async (request, response) => {
  const path = new URL(request.url, 'http://localhost').pathname;
  const file = path === sitePath ? 'index.html' : path.slice(sitePath.length);
  if (!path.startsWith(sitePath) || !types.has(file)) {
    response.writeHead(404).end();
    return;
  }
  try {
    const content = await readFile(join(root, file));
    response.writeHead(200, { 'Content-Type': types.get(file) }).end(content);
  } catch {
    response.writeHead(404).end();
  }
});

await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
const url = process.env.STAMP_TEST_URL || 'http://127.0.0.1:' + server.address().port + sitePath;
const capture = process.env.STAMP_SCREENSHOTS ? resolve(process.env.STAMP_SCREENSHOTS) : null;
if (capture) await mkdir(capture, { recursive: true });
const errors = [];
let browser;

async function open(options, { audio = 'native', source = url } = {}) {
  const context = await browser.newContext(options);
  await context.addInitScript(mode => {
    window.stampEvents = [];
    window.notesStarted = 0;
    document.addEventListener('stamp:pressed', event => window.stampEvents.push(event.detail));
    const NativeAudio = window.AudioContext || window.webkitAudioContext;
    if (mode === 'unavailable') {
      window.AudioContext = window.webkitAudioContext = undefined;
      return;
    }
    if (mode === 'native' && !NativeAudio) return;
    class ObservedAudio extends NativeAudio {
      createOscillator() {
        const oscillator = super.createOscillator();
        const start = oscillator.start.bind(oscillator);
        oscillator.start = (...args) => {
          window.notesStarted += 1;
          start(...args);
        };
        return oscillator;
      }
    }
    window.AudioContext = ObservedAudio;
  }, audio);
  const page = await context.newPage();
  page.on('pageerror', error => errors.push(error.message));
  const requests = [];
  page.on('request', request => requests.push({ url: request.url(), method: request.method() }));
  const response = await page.goto(source, { waitUntil: 'load' });
  assert.equal(response.status(), 200);
  assert.ok(await page.getByRole('heading', { name: 'ごちそうさま！' }).isVisible());
  assert.ok(await page.getByText('おいしかったね！', { exact: false }).isVisible());
  assert.ok(await page.getByText('たべつな', { exact: true }).isVisible());
  assert.deepEqual(await page.evaluate(() => window.stampEvents), [{ source: 'page' }]);
  await page.locator('.seal').evaluate(image => image.decode());
  assert.ok(requests.every(request => request.method === 'GET' &&
    new URL(request.url).origin === new URL(source).origin));
  assert.equal(await page.evaluate(() => localStorage.length + sessionStorage.length), 0);
  return { page, context };
}

async function withinViewport(page, controls = true) {
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth), 'no horizontal overflow');
  for (const selector of controls ? ['#replay', '#mute', 'h1', '.seal'] : ['h1', '.seal']) {
    const box = await page.locator(selector).boundingBox();
    assert.ok(box && box.x >= 0 && box.x + box.width <= page.viewportSize().width + 1, selector);
    if (selector.startsWith('#')) assert.ok(box.height >= 44, 'touch target ' + selector);
  }
}

async function save(page, name) {
  if (capture) await page.screenshot({ path: join(capture, name + '.png'), fullPage: true, animations: 'disabled' });
}

try {
  const engine = process.env.STAMP_ENGINE === 'webkit' ? 'webkit' : 'chromium';
  const allowAutoplay = process.env.STAMP_AUTOPLAY === 'allowed';
  browser = await (engine === 'webkit' ? webkit : chromium).launch({
    ...(engine === 'chromium' && {
      ...(process.env.CHROMIUM_BIN && { executablePath: process.env.CHROMIUM_BIN }),
      args: ['--autoplay-policy=' + (allowAutoplay ? 'no-user-gesture-required' : 'document-user-activation-required')]
    })
  });
  const desktop = await open({ viewport: { width: 1366, height: 900 } });
  await withinViewport(desktop.page);
  await save(desktop.page, engine + '-desktop');
  await desktop.context.close();

  const preset = devices[engine === 'webkit' ? 'iPhone 13' : 'Pixel 7'];
  const phone = await open({ ...preset, viewport: { width: 390, height: 844 } });
  const { page } = phone;
  await withinViewport(page);
  await save(page, engine + '-mobile');
  const replay = page.getByRole('button', { name: 'もういちど' });
  const mute = page.getByRole('button', { name: '消音', exact: true });

  if (engine === 'chromium') {
    if (allowAutoplay) {
      assert.equal(await page.locator('#sound-hint').textContent(), '');
    } else {
      assert.equal(await page.locator('#sound-hint').textContent(), '画面をタップすると音が鳴るよ');
      assert.equal(await page.evaluate(() => window.notesStarted), 0);
      await page.getByRole('heading').tap();
    }
    await page.waitForFunction(() => window.notesStarted === 3);
  }

  await mute.tap();
  assert.equal(await mute.getAttribute('aria-pressed'), 'true');
  const countWhileMuted = await page.evaluate(() => window.notesStarted);
  await replay.tap();
  await replay.tap();
  assert.equal(await page.locator('#sound-hint').textContent(), '');
  assert.equal(await page.evaluate(() => window.notesStarted), countWhileMuted);
  assert.deepEqual(await page.evaluate(() => window.stampEvents),
    [{ source: 'page' }, { source: 'replay' }, { source: 'replay' }]);
  assert.equal(await page.locator('.seal').evaluate(el => getComputedStyle(el).animationName), 'stamp');
  assert.equal(await page.locator('.confetti').first().evaluate(el => getComputedStyle(el).animationName), 'confetti');

  await mute.tap();
  assert.equal(await mute.getAttribute('aria-pressed'), 'false');
  if (engine === 'chromium') await page.waitForFunction(before => window.notesStarted === before + 3, countWhileMuted);
  await page.reload({ waitUntil: 'load' });
  assert.deepEqual(await page.evaluate(() => window.stampEvents), [{ source: 'page' }]);
  assert.equal(await mute.getAttribute('aria-pressed'), 'false');
  await withinViewport(page);
  await phone.context.close();

  const compact = await open({ ...preset, viewport: { width: 320, height: 568 }, reducedMotion: 'reduce' }, { audio: 'unavailable' });
  await withinViewport(compact.page);
  assert.equal(await compact.page.locator('.seal').evaluate(el => getComputedStyle(el).animationName), 'none');
  assert.ok(await compact.page.getByRole('button', { name: '消音', exact: true }).isDisabled());
  await compact.page.getByRole('button', { name: 'もういちど' }).tap();
  assert.deepEqual(await compact.page.evaluate(() => window.stampEvents), [{ source: 'page' }, { source: 'replay' }]);
  await compact.context.close();

  const parameter = new URL(url);
  parameter.searchParams.set('stamp', 'sample');
  const direct = await open({ viewport: { width: 430, height: 932 } }, { source: parameter.href });
  assert.deepEqual(await direct.page.evaluate(() => window.stampEvents), [{ source: 'page' }]);
  await direct.context.close();

  const scriptless = await browser.newContext({ javaScriptEnabled: false, viewport: { width: 320, height: 568 } });
  const scriptlessPage = await scriptless.newPage();
  await scriptlessPage.goto(url, { waitUntil: 'load' });
  assert.ok(await scriptlessPage.getByRole('heading', { name: 'ごちそうさま！' }).isVisible());
  await withinViewport(scriptlessPage, false);
  await scriptless.close();

  assert.deepEqual(errors, []);
  console.log(engine + ': PC・スマホ縦画面、直接アクセス、押印、消音、再読み込み、連続操作、はみ出し、JavaScriptエラーの検査に合格');
} finally {
  await browser?.close();
  await new Promise(resolve => server.close(resolve));
}
