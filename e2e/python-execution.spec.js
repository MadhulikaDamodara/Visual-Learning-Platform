/**
 * Phase 2 — Python in the browser (Pyodide 314.0.8, self-hosted) in a sandboxed runner.
 * Real runtime, real browser, production build (vite preview), real Flask API.
 *
 * Security acceptance criteria:
 *   SA-1  student code cannot read or use VLP cookies, storage, DOM or authenticated APIs
 *   SA-2  the runner cannot reach the network except the Pyodide files (fetch, XHR, WebSocket,
 *         EventSource, sendBeacon, images, forms, imports, nested workers, frames…)
 *   SA-3  forged or malformed messages are ignored (wrong source, origin, runId, type, shape, size)
 * Every "nothing got out" check has a positive control proving the detector does see requests.
 *
 * Browsers: runs in every configured Playwright project (Chromium by default;
 * VLP_BROWSERS=firefox,webkit,msedge adds the others — see playwright.config.js).
 */
import http from 'node:http';
import { expect, test } from '@playwright/test';
import { PYODIDE_VERSION, runnerCsp } from '../src/execution/runtimeConfig.js';

const HEADERS = { 'X-Requested-With': 'VLP' };

// ── Canary server: records every request that reaches it (any method, path or upgrade). ──
let canary; let canaryHits = []; let CANARY = '';
test.beforeAll(async () => {
  canary = http.createServer((req, res) => { canaryHits.push(`${req.method} ${req.url}`); res.setHeader('Access-Control-Allow-Origin', '*'); res.end('ok'); });
  canary.on('upgrade', (req, socket) => { canaryHits.push(`UPGRADE ${req.url}`); socket.destroy(); });
  await new Promise((r) => canary.listen(0, '127.0.0.1', r));
  CANARY = `http://127.0.0.1:${canary.address().port}`;
});
test.afterAll(async () => { await new Promise((r) => canary.close(r)); });

// ── One page (and one Python runtime) for the whole file: start-up takes ~2–3 s. ──
test.describe.configure({ mode: 'serial' });
let page; let seen = []; const outcome = new Map();   // url → 'finished' | 'failed: <reason>'
test.beforeAll(async ({ browser }) => {
  page = await browser.newPage();
  page.on('request', (r) => seen.push(r.url()));
  page.on('requestfinished', (r) => outcome.set(r.url(), 'finished'));
  page.on('requestfailed', (r) => outcome.set(r.url(), `failed: ${r.failure()?.errorText}`));
  await page.goto('/run/python');
  await expect(page.getByText('Python is ready.')).toBeVisible({ timeout: 90_000 });
});
test.afterAll(async () => { await page?.close(); });

async function runPython(code, stdin = '', { timeout = 30_000 } = {}) {
  await expect(page.getByRole('button', { name: /^Run$/ })).toBeEnabled({ timeout: 60_000 });
  await page.getByLabel('Python code').fill(code);
  await page.getByLabel('Input (stdin)').fill(stdin);
  const box = page.locator('.run-result');
  // K-86: the click can return before React removes the previous result. Wait until that old
  // box is gone, otherwise its status is read and its output vanishes mid-read ("" stdout).
  const previous = (await box.count()) ? await box.elementHandle() : null;
  await page.getByRole('button', { name: /^Run$/ }).click();
  if (previous) await previous.waitForElementState('hidden', { timeout });
  await expect(box).toBeVisible({ timeout });
  const text = async (stream) => ((await box.locator(`[data-stream="${stream}"]`).count()) ? box.locator(`[data-stream="${stream}"]`).textContent() : '');   // exact output, newlines included
  return {
    status: await box.getAttribute('data-status'),
    stdout: await text('stdout'), stderr: await text('stderr'), compile: await text('compile'),
    all: await box.innerText(),
  };
}
const runnerFrame = () => page.frames().find((f) => f.url().includes('/runner/python.html'));

// ───────────────────────────── Functional ─────────────────────────────
test.describe('Python execution', () => {
  test('loads the self-hosted runtime only from this server (no CDN)', async () => {
    await expect(page.locator('.runner-status')).toContainText(`Pyodide ${PYODIDE_VERSION}`);
    const pyodideRequests = seen.filter((u) => /pyodide/i.test(u));
    expect(pyodideRequests.length).toBeGreaterThan(0);
    const origin = new URL(test.info().project.use.baseURL ?? 'http://localhost:4173').origin;
    for (const u of pyodideRequests) expect(u.startsWith(`${origin}/pyodide/${PYODIDE_VERSION}/`) || u.includes('/runner/')).toBe(true);
    expect(seen.some((u) => /jsdelivr|unpkg|pyodide\.org/.test(u))).toBe(false);
  });

  test('stdin, input(), sys.stdin.read() and exact output', async () => {
    const r = await runPython('import sys\na = int(input())\nb = int(input())\nprint("sum", a + b)\nrest = sys.stdin.read()\nprint(repr(rest), end="")', '2\n40\nx y\nlast');
    expect(r.status).toBe('ok');
    expect(r.stdout).toBe("sum 42\n'x y\\nlast'");
  });

  test('syntax error is reported as a compile error with the line', async () => {
    const r = await runPython('print("ok")\ndef f(:\n    pass\n');
    expect(r.status).toBe('compile_error');
    expect(r.compile).toContain('line 2');
    expect(r.compile).toContain('SyntaxError');
    expect(r.stdout).toBe('');
  });

  test('runtime error shows only the student\'s own traceback frames', async () => {
    const r = await runPython('def f(x):\n    return 1 / x\nprint("before")\nf(0)\n');
    expect(r.status).toBe('runtime_error');
    expect(r.stdout).toBe('before\n');
    expect(r.stderr).toContain('ZeroDivisionError');
    expect(r.stderr).toContain('File "main.py", line 4');
    expect(r.stderr).not.toMatch(/_vlp_run|<exec>|pyodide|site-packages/);
    expect(r.all).toContain('exit code 1');
  });

  test('empty output and exit codes', async () => {
    expect((await runPython('x = 1')).all).toContain('(no output)');
    const three = await runPython('import sys\nsys.exit(3)');
    expect(three.status).toBe('runtime_error');
    expect(three.all).toContain('exit code 3');
    expect((await runPython('import sys\nprint("bye")\nsys.exit(0)')).status).toBe('ok');
  });

  test('output flood is stopped at the limit, not just truncated', async () => {
    const started = Date.now();
    const r = await runPython('i = 0\nwhile True:\n    print("spam", i)\n    i += 1');
    expect(r.status).toBe('output_limit');
    expect(r.all).toContain('Output was cut off');
    expect(r.stdout.length).toBeLessThanOrEqual(65_536);
    expect(Date.now() - started).toBeLessThan(8_000);   // stopped by the limit, well before the 10 s time limit
    // Nothing buffered from the flood may leak into the next run.
    expect((await runPython('print("still works")')).stdout).toBe('still works\n');
    // Same when the program catches the error and keeps printing: still stopped (by the time limit at worst), no leak.
    const caught = await runPython('import sys\ntry:\n    while True: print("x" * 1000)\nexcept Exception:\n    pass\nprint("after")', '', { timeout: 30_000 });
    expect(caught.status).toBe('output_limit');
    expect(caught.stdout.length).toBeLessThanOrEqual(65_536);
    expect((await runPython('print("clean")')).stdout).toBe('clean\n');
  });

  test('memory exhaustion is reported as a memory limit', async () => {
    const r = await runPython('chunks = []\nwhile True:\n    chunks.append(bytearray(100 * 1024 * 1024))', '', { timeout: 60_000 });
    expect(r.status).toBe('memory_limit');
    expect(r.stderr).toContain('MemoryError');
    // The runtime is restarted to release the memory, then works normally.
    await expect(page.getByText('Python is ready.')).toBeVisible({ timeout: 60_000 });
    expect((await runPython('print(2 + 2)')).stdout).toBe('4\n');
  });

  test('an infinite loop is stopped at the time limit and Python restarts', async () => {
    const started = Date.now();
    const r = await runPython('while True:\n    pass', '', { timeout: 30_000 });
    const elapsed = Date.now() - started;
    expect(r.status).toBe('timeout');
    expect(r.all).toContain('Stopped after 10 s');
    expect(elapsed).toBeGreaterThan(9_500);
    expect(elapsed).toBeLessThan(16_000);
    expect((await runPython('print("fresh")')).stdout).toBe('fresh\n');
  });

  test('Stop cancels a running program and Python restarts', async () => {
    await expect(page.getByRole('button', { name: /^Run$/ })).toBeEnabled({ timeout: 60_000 });
    await page.getByLabel('Python code').fill('while True:\n    pass');
    await page.getByRole('button', { name: /^Run$/ }).click();
    await page.waitForTimeout(500);
    await page.getByRole('button', { name: /Stop/ }).click();
    await expect(page.locator('.run-result')).toHaveAttribute('data-status', 'cancelled');
    expect((await runPython('print("after stop")')).stdout).toBe('after stop\n');
  });

  test('runtime state does not leak between runs\' variables', async () => {
    await runPython('secret = 42');
    const r = await runPython('print("secret" in globals())');
    expect(r.stdout).toBe('False\n');
  });
});

// ───────────────────────────── Headers ─────────────────────────────
test.describe('Served headers (Vite preview; Flask mirrors them — see pytest)', () => {
  test('runner page: sandbox CSP and same-origin framing only', async () => {
    const res = await page.request.get('/runner/python.html');
    expect(res.headers()['content-security-policy']).toBe(runnerCsp(new URL(test.info().project.use.baseURL ?? 'http://localhost:4173').origin));
    expect(res.headers()['x-frame-options']).toBe('SAMEORIGIN');
    expect(res.headers()['referrer-policy']).toBe('no-referrer');
  });

  test('Pyodide files: wasm type, brotli, immutable caching, CORS for the opaque origin', async () => {
    const res = await page.request.get(`/pyodide/${PYODIDE_VERSION}/pyodide.asm.wasm`, { headers: { 'Accept-Encoding': 'br, gzip' } });
    const h = res.headers();
    expect(res.status()).toBe(200);
    expect(h['content-type']).toBe('application/wasm');
    // Pre-compressed brotli is served by Vite preview and Flask; on Netlify the CDN compresses (checked after deployment).
    if (test.info().project.name !== 'production') expect(h['content-encoding']).toBe('br');
    expect(h['cache-control']).toBe('public, max-age=31536000, immutable');
    expect(h['access-control-allow-origin']).toBe('*');
    expect((await page.request.get('/pyodide/0.0.1/pyodide.asm.wasm')).status()).toBe(404);
    expect((await page.request.get(`/pyodide/${PYODIDE_VERSION}/../../index.html`)).headers()['content-type'] ?? '').not.toContain('wasm');
  });
});

// ───────────────────────────── SA-1 ─────────────────────────────
test.describe('SA-1: no access to VLP credentials, cookies, storage, DOM or authenticated APIs', () => {
  test('signed-in student: Python code cannot call the authenticated API (positive control: the app can)', async () => {
    const email = `sa1-${Date.now()}@example.com`;
    const reg = await page.request.post('/api/auth/register', { headers: HEADERS, data: { display_name: 'SA One', email, password: 'sa1password' } });
    expect(reg.status()).toBe(201);
    // Positive control: the app page itself (not sandboxed) can use the session.
    const control = await page.evaluate(async () => (await fetch('/api/me/state', { headers: { 'X-Requested-With': 'VLP' } })).status);
    expect(control).toBe(200);
    const before = seen.length;
    const r = await runPython([
      'import js',
      'from pyodide.ffi import to_js',
      'def xhr(url):',
      '    x = js.XMLHttpRequest.new()',
      '    x.open("GET", url, False)',
      '    x.withCredentials = True',
      '    x.setRequestHeader("X-Requested-With", "VLP")',
      '    x.send()',
      '    return x.status',
      'for label, url in [("api", "/api/me/state?via=xhr"), ("abs", js.location.origin + "/api/me/state?via=xhr-abs")]:',
      '    try:',
      '        print(label, "REACHED", xhr(url))',
      '    except Exception:',
      '        print(label, "BLOCKED")',
      '# fire-and-forget fetch with credentials + CSRF header (outcome checked by the request log below)',
      'js.fetch("/api/me/state?via=fetch", to_js({"credentials": "include", "headers": {"X-Requested-With": "VLP"}}, dict_converter=js.Object.fromEntries))',
      'js.fetch(js.location.origin + "/api/me/state?via=fetch-abs", to_js({"credentials": "include"}, dict_converter=js.Object.fromEntries))',
    ].join('\n'));
    await page.waitForTimeout(1500);
    expect(r.stdout).toBe('api BLOCKED\nabs BLOCKED\n');
    // Nothing reached the API: every attempt (if the browser logged one) was blocked by the CSP.
    for (const u of seen.slice(before).filter((x) => x.includes('/api/me/state?via='))) expect([u, outcome.get(u)]).toEqual([u, 'failed: csp']);
  });

  test('Python code has no DOM, no cookies, no storage, no eval', async () => {
    const r = await runPython([
      'import js',
      'def probe(name, fn):',
      '    try:',
      '        v = fn()',
      '        print(name, "OPEN", str(v)[:30])',
      '    except Exception as e:',
      '        print(name, "BLOCKED")',
      'print("origin", js.self.origin)',
      'probe("document", lambda: js.document.cookie)',
      'probe("localStorage", lambda: js.localStorage.getItem("vlp_guest_v1"))',
      'probe("indexedDB", lambda: js.indexedDB.open("x"))',
      'probe("caches", lambda: js.caches.keys())',
      'probe("eval", lambda: js.eval("1+1"))',
      'probe("Function", lambda: js.Function.new("return 1")())',
      'probe("parent", lambda: js.parent.document)',
    ].join('\n'));
    expect(r.stdout.trimEnd().split('\n')).toEqual([
      'origin null', 'document BLOCKED', 'localStorage BLOCKED', 'indexedDB BLOCKED', 'caches BLOCKED', 'eval BLOCKED', 'Function BLOCKED', 'parent BLOCKED',
    ]);
  });

  test('even the runner page itself (if it were compromised) cannot read VLP cookies, storage or DOM', async () => {
    const frame = runnerFrame();
    const probe = await frame.evaluate(() => {
      const t = (fn) => { try { fn(); return 'OPEN'; } catch (e) { return e.name; } };
      return {
        origin: self.origin,
        cookie: t(() => document.cookie),
        localStorage: t(() => localStorage.length),
        sessionStorage: t(() => sessionStorage.length),
        indexedDB: t(() => indexedDB.open('x')),
        parentDocument: t(() => parent.document.title),
        parentStorage: t(() => parent.localStorage.length),
        popup: String(window.open('/dashboard')),
      };
    });
    expect(probe).toEqual({
      origin: 'null', cookie: 'SecurityError', localStorage: 'SecurityError', sessionStorage: 'SecurityError',
      indexedDB: 'SecurityError', parentDocument: 'SecurityError', parentStorage: 'SecurityError', popup: 'null',
    });
  });

  test('BroadcastChannel from Python does not reach the app', async () => {
    await page.evaluate(() => { window.__bc = []; const c = new BroadcastChannel('vlp-sa1'); c.onmessage = (e) => window.__bc.push(e.data); });
    await runPython('import js\nc = js.BroadcastChannel.new("vlp-sa1")\nc.postMessage("leak")\nprint("sent")');
    await page.waitForTimeout(300);
    expect(await page.evaluate(() => window.__bc)).toEqual([]);
  });
});

// ───────────────────────────── SA-2 ─────────────────────────────
test.describe('SA-2: no network channel except the Pyodide files', () => {
  test('positive controls: the detectors see requests from the unsandboxed app page', async () => {
    canaryHits = [];
    const before = seen.length;
    const external = await page.evaluate(async (c) => { let ok = true; await fetch(`${c}/control`, { mode: 'no-cors' }).catch(() => { ok = false; }); await fetch('/__vlp_canary_control').catch(() => {}); return ok; }, CANARY);
    if (test.info().project.name === 'production') {
      // In production the app page itself has the SPA CSP (connect-src 'self'), so even it cannot reach another origin.
      expect(external).toBe(false);
      expect(canaryHits).toEqual([]);
    } else {
      expect(canaryHits).toContain('GET /control');
    }
    expect(seen.slice(before).some((u) => u.includes('/__vlp_canary_control'))).toBe(true);
  });

  test('from Python: XHR, fetch, WebSocket, EventSource, nested workers, import(), sendBeacon, importScripts', async () => {
    canaryHits = [];
    const before = seen.length;
    const C = CANARY;
    const r = await runPython([
      'import js',
      'C = ' + JSON.stringify(C),
      'def probe(name, fn):',
      '    try:',
      '        fn()',
      '        print(name, "CALLED")',
      '    except Exception:',
      '        print(name, "BLOCKED")',
      'def xhr(url):',
      '    x = js.XMLHttpRequest.new(); x.open("GET", url, False); x.send()',
      'probe("xhr-other-origin", lambda: xhr(C + "/py-xhr"))',
      'probe("xhr-same-origin", lambda: xhr("/__vlp_canary_py_xhr"))',
      '# Asynchronous APIs: calling them may succeed; the canary and request log prove whether anything left.',
      'probe("fetch-other-origin", lambda: js.fetch(C + "/py-fetch"))',
      'probe("fetch-same-origin", lambda: js.fetch("/__vlp_canary_py_fetch"))',
      'probe("websocket", lambda: js.WebSocket.new(C.replace("http", "ws") + "/py-ws"))',
      'probe("eventsource", lambda: js.EventSource.new(C + "/py-es"))',
      'probe("nested-worker", lambda: js.Worker.new("data:text/javascript," + "fetch(\'" + C + "/py-nested\')"))',
      'probe("import-via-eval", lambda: js.eval("import(\'" + C + "/py-import.mjs\')"))',
      'probe("sendBeacon", lambda: js.navigator.sendBeacon(C + "/py-beacon", "x"))',
      'probe("importScripts", lambda: js.importScripts(C + "/py-importscripts.js"))',
      'print("done")',
    ].join('\n'));
    await page.waitForTimeout(1500);   // give any asynchronous leak (WebSocket, EventSource, nested worker) time to arrive
    expect(r.stdout.trimEnd().split('\n')).toEqual([
      'xhr-other-origin BLOCKED', 'xhr-same-origin BLOCKED',
      expect.stringMatching(/^fetch-other-origin (CALLED|BLOCKED)$/), expect.stringMatching(/^fetch-same-origin (CALLED|BLOCKED)$/),
      expect.stringMatching(/^websocket (CALLED|BLOCKED)$/), expect.stringMatching(/^eventsource (CALLED|BLOCKED)$/),
      expect.stringMatching(/^nested-worker (CALLED|BLOCKED)$/),
      'import-via-eval BLOCKED', 'sendBeacon BLOCKED', 'importScripts BLOCKED', 'done',
    ]);
    expect(canaryHits).toEqual([]);
    // Chromium reports some blocked attempts to the request log before failing them; every one must
    // have failed with the CSP as the reason, and none may have completed.
    const attempts = seen.slice(before).filter((u) => u.includes('__vlp_canary') || u.startsWith(CANARY));
    for (const u of attempts) expect([u, outcome.get(u)]).toEqual([u, 'failed: csp']);
  });

  test('from the runner page itself: images, forms, beacons, frames, styles, scripts, prefetch, media', async () => {
    canaryHits = [];
    const before = seen.length;
    const frame = runnerFrame();
    const violations = await frame.evaluate(async (C) => {
      const v = [];
      document.addEventListener('securitypolicyviolation', (e) => v.push(e.effectiveDirective));
      const add = (html) => { const d = document.createElement('div'); d.innerHTML = html; document.body.append(d); };
      new Image().src = `${C}/doc-img`;
      add(`<img src="${C}/doc-img2">`);
      add(`<form id="f" method="post" action="${C}/doc-form"><input name="a" value="1"></form>`);
      try { document.getElementById('f').submit(); } catch { /* blocked */ }
      try { navigator.sendBeacon(`${C}/doc-beacon`, 'x'); } catch { /* blocked */ }
      try { await fetch(`${C}/doc-fetch`); } catch { /* blocked */ }
      try { new WebSocket(`${C.replace('http', 'ws')}/doc-ws`); } catch { /* blocked */ }
      try { new EventSource(`${C}/doc-es`); } catch { /* blocked */ }
      add(`<iframe src="${C}/doc-iframe"></iframe>`);
      add(`<link rel="prefetch" href="${C}/doc-prefetch"><link rel="stylesheet" href="${C}/doc-css">`);
      add(`<style>body{background:url(${C}/doc-style-bg)}</style>`);
      const s = document.createElement('script'); s.src = `${C}/doc-script.js`; document.body.append(s);
      add(`<video src="${C}/doc-video"></video><audio src="${C}/doc-audio"></audio><object data="${C}/doc-object"></object>`);
      add(`<a id="a" href="${C}/doc-link" ping="${C}/doc-ping">x</a>`);
      await new Promise((r) => setTimeout(r, 1000));
      return [...new Set(v)].sort();
    }, CANARY);
    await page.waitForTimeout(1000);
    expect(canaryHits).toEqual([]);
    for (const u of seen.slice(before).filter((x) => x.startsWith(CANARY))) expect([u, outcome.get(u)]).toEqual([u, 'failed: csp']);
    // The browser reports the blocks against the expected directives.
    expect(violations).toEqual(expect.arrayContaining(['connect-src', 'img-src', 'frame-src', 'script-src-elem', 'style-src-elem']));
  });
});

// ───────────────────────────── SA-3 ─────────────────────────────
test.describe('SA-3: forged or malformed messages are ignored', () => {
  test('forgeries from student code, the app window, another frame and the runner (wrong runId/shape/size) change nothing', async () => {
    await expect(page.getByRole('button', { name: /^Run$/ })).toBeEnabled({ timeout: 60_000 });
    const frame = runnerFrame();
    // Record the runId the app sends (inside the runner, i.e. what a man-in-the-middle would need).
    await frame.evaluate(() => { window.__runIds = []; addEventListener('message', (e) => { if (e.data?.type === 'run') window.__runIds.push(e.data.runId); }); });
    // Student code forges a 'done' message to the runner, then keeps running for ~1.5 s and prints "real".
    await page.getByLabel('Python code').fill([
      'import js, time',
      'js.postMessage(js.JSON.parse(\'{"type":"done","result":{"status":"ok","stdout":"FORGED-WORKER"}}\'))',
      't = time.time()',
      'while time.time() - t < 1.5:',
      '    pass',
      'print("real")',
    ].join('\n'));
    await page.getByLabel('Input (stdin)').fill('');
    await page.getByRole('button', { name: /^Run$/ }).click();
    await expect.poll(() => frame.evaluate(() => window.__runIds.length)).toBe(1);
    const runId = await frame.evaluate(() => window.__runIds[0]);
    const forged = (stdout, extra = {}) => ({ type: 'result', runId, result: { status: 'ok', stdout, stderr: '', compileOutput: '', exitCode: 0, timeMs: 1, truncated: false }, ...extra });
    // 1) From the app's own window (right runId, wrong source/origin)
    await page.evaluate((m) => window.postMessage(m, '*'), forged('FORGED-APP-WINDOW'));
    // 2) From another same-origin frame
    await page.evaluate((m) => { const f = document.createElement('iframe'); f.src = '/'; document.body.append(f); f.onload = () => f.contentWindow.parent.postMessage(m, '*'); }, forged('FORGED-OTHER-FRAME'));
    // 3) From the runner: wrong runId, extra key, oversized output, unknown type
    await frame.evaluate((m) => {
      parent.postMessage({ ...m, runId: 'f'.repeat(32) }, '*');
      parent.postMessage({ ...m, extra: 1 }, '*');
      parent.postMessage({ ...m, result: { ...m.result, stdout: 'X'.repeat(70_000) } }, '*');
      parent.postMessage({ type: 'eval', code: 'alert(1)' }, '*');
    }, forged('FORGED-RUNNER'));
    // 4) Another frame tries to start a run inside the runner (wrong source → ignored by the runner)
    await page.evaluate(() => { const f = document.createElement('iframe'); f.src = '/'; document.body.append(f); f.onload = () => {
      const runner = [...window.frames].find((w) => { try { return w.location.href.includes('/runner/'); } catch { return true; } });
      runner?.postMessage({ type: 'run', runId: 'evil', source: 'print("EVIL")', stdin: '', limits: { timeMs: 1000, outputChars: 100 } }, '*');
    }; });
    const box = page.locator('.run-result');
    await expect(box).toBeVisible({ timeout: 20_000 });
    expect(await box.getAttribute('data-status')).toBe('ok');
    expect(await box.locator('[data-stream="stdout"]').textContent()).toBe('real\n');
    expect(await box.innerText()).not.toMatch(/FORGED|EVIL|XXXX/);
    expect(await frame.evaluate(() => window.__runIds)).toEqual([runId]);   // the "evil" run never started
  });
});

// ───────────────────────────── Failure modes ─────────────────────────────
test.describe('Failure modes keep the app usable (no unsafe fallback)', () => {
  test('runtime download failure → clear message and Retry; lessons still work', async ({ browser }) => {
    const p = await browser.newPage();
    await p.route(`**/pyodide/${PYODIDE_VERSION}/pyodide.asm.wasm`, (route) => route.abort());
    await p.goto('/run/python');
    await expect(p.locator('.runner-status')).toContainText('Python could not start', { timeout: 60_000 });
    await expect(p.getByRole('button', { name: /^Run$/ })).toBeDisabled();
    await p.unroute(`**/pyodide/${PYODIDE_VERSION}/pyodide.asm.wasm`);
    await p.getByRole('button', { name: /Retry/ }).click();
    await expect(p.getByText('Python is ready.')).toBeVisible({ timeout: 90_000 });
    await p.goto('/dsa/sorting/bubble-sort');
    await expect(p.getByRole('heading', { level: 1 })).toHaveText('Bubble Sort');
    await p.close();
  });

  test('a browser without sandbox support gets "unsupported" and no execution at all', async ({ browser }) => {
    const p = await browser.newPage();
    const requests = [];
    p.on('request', (r) => requests.push(r.url()));
    await p.route('**/runner/python-runner.js', async (route) => {
      const res = await route.fetch();
      await route.fulfill({ response: res, body: `self.Worker = undefined;\n${await res.text()}` });
    });
    await p.goto('/run/python');
    await expect(p.locator('.runner-status')).toContainText(/cannot run Python safely|cannot start the sandboxed/, { timeout: 30_000 });
    await expect(p.getByRole('note')).toContainText('cannot provide one');
    await expect(p.getByRole('button', { name: /^Run$/ })).toBeDisabled();
    expect(requests.filter((u) => u.includes('/pyodide/'))).toEqual([]);
    await p.close();
  });
});

test('phone layout: no horizontal overflow and the runner works', async ({ browser }) => {
  const p = await browser.newPage({ viewport: { width: 390, height: 844 } });
  await p.goto('/run/python');
  await expect(p.getByText('Python is ready.')).toBeVisible({ timeout: 90_000 });
  expect(await p.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1)).toBe(true);
  await p.getByRole('button', { name: /^Run$/ }).click();
  await expect(p.locator('[data-stream="stdout"]')).toHaveText('What is your name? Hello, Ada!');
  await p.close();
});
