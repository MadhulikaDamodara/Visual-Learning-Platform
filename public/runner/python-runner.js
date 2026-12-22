/*
 * VLP sandboxed Python runner (Phase 2). Runs inside <iframe sandbox="allow-scripts">
 * with an opaque origin and a CSP that blocks all network access except the Pyodide files.
 *
 * Trust boundaries:
 *   app page  ──postMessage (validated both ways)──▶  this runner  ──private MessagePort──▶  Worker
 *   Student code runs only in the Worker. It can reach the Worker's global scope (via Pyodide's
 *   `js` module) but not the MessagePort, which lives in a closure — so it cannot forge results.
 *   A plain `postMessage` from student code arrives at worker.onmessage, which is ignored after start-up.
 */
(function runner() {
  'use strict';

  var APP_ORIGIN = new URL(location.href).origin;            // the URL origin; our own origin is "null"
  var VERSION = new URLSearchParams(location.search).get('v') || '';
  var VERSION_OK = /^\d+\.\d+\.\d+$/.test(VERSION);
  var BASE = APP_ORIGIN + '/pyodide/' + VERSION + '/';
  var MAX = { source: 65536, stdin: 65536, timeMs: 30000, outputChars: 65536, text: 65536 };
  var INIT_TIMEOUT_MS = 90000;
  var RUN_ID = /^[A-Za-z0-9_-]{1,64}$/;

  var worker = null;
  var port = null;
  var state = 'loading';
  var reason = '';
  var runtime = '';
  var current = null;      // { runId, timer }
  var initTimer = null;
  var generation = 0;      // ignores late messages from a worker that was already replaced

  function send(message) { parent.postMessage(message, APP_ORIGIN); }
  function setState(next, why, rt) {
    state = next; reason = why || ''; if (rt) runtime = rt;
    send({ type: 'status', state: state, reason: reason, runtime: runtime });
  }
  function clip(text, max) { text = String(text == null ? '' : text); return text.length > max ? text.slice(0, max) : text; }

  /* ── Worker (stringified; must not reference anything outside itself) ── */
  function workerMain() {
    var port = null;
    var py = null;
    var runFn = null;
    var PY_SETUP = [
      'import sys, traceback',
      'def _vlp_flush():',
      '    for stream in (sys.stdout, sys.stderr):',
      '        try:',
      '            stream.flush()',
      '        except Exception:',
      '            pass',
      'def _vlp_run(src):',
      '    try:',
      '        return _vlp_exec(src)',
      '    finally:',
      '        _vlp_flush()',
      'def _vlp_exec(src):',
      '    try:',
      '        code = compile(src, "main.py", "exec")',
      '    except (SyntaxError, ValueError) as e:',
      '        return ("compile_error", "".join(traceback.format_exception_only(type(e), e)), None)',
      '    g = {"__name__": "__main__"}',
      '    try:',
      '        exec(code, g)',
      '        return ("ok", "", 0)',
      '    except SystemExit as e:',
      '        c = e.code',
      '        if c is None or c == 0:',
      '            return ("ok", "", 0)',
      '        if isinstance(c, int):',
      '            return ("runtime_error", "", c)',
      '        return ("runtime_error", str(c) + "\\n", 1)',
      '    except MemoryError:',
      '        return ("memory_limit", "MemoryError: the browser ran out of memory for this program\\n", 1)',
      '    except BaseException as e:',
      '        tb = e.__traceback__',
      '        while tb is not None and tb.tb_frame.f_code.co_filename != "main.py":',
      '            tb = tb.tb_next',
      '        return ("runtime_error", "".join(traceback.format_exception(type(e), e, tb)), 1)',
    ].join('\n');

    function reply(message) { port.postMessage(message); }

    // Pyodide does not always reject loadPyodide() when its files fail to download (the WebAssembly
    // loader aborts inside a callback). Report such errors during start-up straight away.
    var bootFailed = false;
    function bootFailure(reason) {
      if (py || bootFailed || !port) return;
      bootFailed = true;
      reply({ type: 'init_error', reason: String(reason || 'unknown error').slice(0, 500) });
    }
    self.addEventListener('unhandledrejection', function (e) { bootFailure(e.reason && (e.reason.message || e.reason)); });
    self.addEventListener('error', function (e) { bootFailure(e.message); });

    async function boot(base) {
      try {
        var mod = await import(base + 'pyodide.mjs');
        py = await mod.loadPyodide({ indexURL: base });
        py.runPython(PY_SETUP);
        runFn = py.globals.get('_vlp_run');
        if (bootFailed) return;
        reply({ type: 'ready', runtime: 'Python ' + py.runPython('import sys; sys.version.split()[0]') + ' (Pyodide ' + py.version + ')' });
      } catch (err) {
        bootFailure((err && err.message) || err);
      }
    }

    function run(msg) {
      var limit = msg.outputChars;
      var out = []; var err = []; var size = 0; var exceeded = false;
      function writer(target) {
        var decoder = new TextDecoder();
        return {
          write: function (buf) {
            // After the limit: discard silently, so text still buffered inside Python is drained
            // here instead of leaking into the next run. The first overflow throws to stop the program.
            if (exceeded) return buf.length;
            var text = decoder.decode(buf, { stream: true });
            if (size + text.length > limit) {
              target.push(text.slice(0, Math.max(0, limit - size)));
              size = limit; exceeded = true;
              throw new Error('Output limit reached');
            }
            size += text.length; target.push(text);
            return buf.length;
          },
        };
      }
      var input = new TextEncoder().encode(msg.stdin);
      var offset = 0;
      py.setStdout(writer(out));
      py.setStderr(writer(err));
      py.setStdin({ read: function (buf) { var n = Math.min(buf.length, input.length - offset); buf.set(input.subarray(offset, offset + n)); offset += n; return n; } });

      var started = performance.now();
      var status; var detail; var exitCode = null; var fatal = false;
      try {
        var proxy = runFn(msg.source);
        var r = proxy.toJs(); proxy.destroy();
        status = r[0]; detail = r[1]; exitCode = r[2] === undefined ? null : r[2];
      } catch (e) {
        status = 'internal_error'; detail = 'The Python runtime stopped unexpectedly: ' + String((e && e.message) || e).slice(0, 300); fatal = true;
      }
      var timeMs = Math.round(performance.now() - started);
      if (exceeded) { status = 'output_limit'; detail = ''; }
      var result = {
        status: status,
        stdout: out.join(''),
        stderr: err.join('') + (status === 'runtime_error' || status === 'memory_limit' || status === 'internal_error' ? detail : ''),
        compileOutput: status === 'compile_error' ? detail : '',
        exitCode: exitCode,
        timeMs: timeMs,
        truncated: exceeded,
      };
      // WebAssembly memory never shrinks: after running out of memory, start a fresh runtime.
      reply({ type: 'done', result: result, fatal: fatal || status === 'memory_limit' });
    }

    self.onmessage = function (e) {
      if (port || !e.data || e.data.type !== 'init' || !e.ports || !e.ports[0]) return;   // start-up only
      port = e.ports[0];
      port.onmessage = function (ev) { if (ev.data && ev.data.type === 'run' && runFn) run(ev.data); };
      boot(String(e.data.base));
    };
    self.postMessage({ type: 'booted' });
  }

  /* ── Worker lifecycle ── */
  function startWorker() {
    generation += 1;
    var gen = generation;
    port = null;
    clearTimeout(initTimer);
    if (!VERSION_OK) { setState('failed', 'Invalid runtime version.'); return; }
    if (typeof Worker === 'undefined' || typeof MessageChannel === 'undefined' || typeof WebAssembly !== 'object') {
      setState('unsupported', 'This browser cannot run Python safely here (missing Web Workers or WebAssembly).');
      return;
    }
    setState('loading');
    var booted = false;
    var w;
    try {
      w = new Worker('data:text/javascript;charset=utf-8,' + encodeURIComponent('(' + workerMain.toString() + ')()'), { type: 'module' });
    } catch (e) {
      setState('unsupported', 'This browser cannot start the sandboxed Python worker (' + clip(e && e.message, 200) + ').');
      return;
    }
    worker = w;
    w.onerror = function (e) {
      if (gen !== generation) return;
      if (e && e.preventDefault) e.preventDefault();
      if (!booted) setState('unsupported', 'This browser cannot start the sandboxed Python worker.');
      else if (current) stopped('internal_error', 'The Python runtime stopped unexpectedly.');
      else if (state === 'loading') setState('failed', 'Python could not start.');
    };
    w.onmessage = function (e) {
      if (gen !== generation || booted || !e.data || e.data.type !== 'booted') return;   // ignore everything after start-up
      booted = true;
      var channel = new MessageChannel();
      port = channel.port1;
      port.onmessage = function (ev) { if (gen === generation) onWorkerMessage(ev.data); };
      w.postMessage({ type: 'init', base: BASE }, [channel.port2]);
    };
    initTimer = setTimeout(function () {
      if (gen === generation && state === 'loading') { setState('failed', 'Python took too long to start.'); w.terminate(); }
    }, INIT_TIMEOUT_MS);
  }

  function restart() {
    if (worker) worker.terminate();
    worker = null;
    startWorker();
  }

  function finish(result) {
    if (!current) return;
    clearTimeout(current.timer);
    var runId = current.runId;
    current = null;
    send({ type: 'result', runId: runId, result: result });
  }

  function onWorkerMessage(data) {
    if (!data || typeof data !== 'object') return;
    if (data.type === 'ready' && state === 'loading') { clearTimeout(initTimer); setState('ready', '', clip(data.runtime, 200)); return; }
    if (data.type === 'init_error' && state === 'loading') { clearTimeout(initTimer); setState('failed', 'Python could not start: ' + clip(data.reason, 500)); return; }
    if (data.type === 'done' && current && data.result) {
      var r = data.result;
      finish({
        status: String(r.status), stdout: clip(r.stdout, MAX.text), stderr: clip(r.stderr, MAX.text), compileOutput: clip(r.compileOutput, MAX.text),
        exitCode: typeof r.exitCode === 'number' ? r.exitCode : null, timeMs: typeof r.timeMs === 'number' ? r.timeMs : null, truncated: !!r.truncated,
      });
      if (data.fatal) restart();
    }
  }

  function stopped(status, message) {
    finish({ status: status, stdout: '', stderr: '', compileOutput: '', exitCode: null, timeMs: null, truncated: false, message: message });
    restart();
  }

  /* ── Messages from the app page (validated) ── */
  function validRun(m) {
    return typeof m.runId === 'string' && RUN_ID.test(m.runId)
      && typeof m.source === 'string' && m.source.length <= MAX.source
      && typeof m.stdin === 'string' && m.stdin.length <= MAX.stdin
      && m.limits && Number.isInteger(m.limits.timeMs) && m.limits.timeMs >= 100 && m.limits.timeMs <= MAX.timeMs
      && Number.isInteger(m.limits.outputChars) && m.limits.outputChars >= 1 && m.limits.outputChars <= MAX.outputChars;
  }

  window.addEventListener('message', function (event) {
    if (event.source !== window.parent || event.origin !== APP_ORIGIN) return;
    var m = event.data;
    if (!m || typeof m !== 'object') return;
    if (m.type === 'run') {
      if (!validRun(m)) return;
      if (current) { send({ type: 'result', runId: m.runId, result: { status: 'rejected', stdout: '', stderr: '', compileOutput: '', exitCode: null, timeMs: null, truncated: false, message: 'Another program is still running.' } }); return; }
      if (state !== 'ready' || !port) { send({ type: 'result', runId: m.runId, result: { status: 'unavailable', stdout: '', stderr: '', compileOutput: '', exitCode: null, timeMs: null, truncated: false, message: 'Python is not ready.' } }); return; }
      current = { runId: m.runId, timer: setTimeout(function () { stopped('timeout', 'Stopped after ' + m.limits.timeMs / 1000 + ' s (time limit).'); }, m.limits.timeMs) };
      port.postMessage({ type: 'run', source: m.source, stdin: m.stdin, outputChars: m.limits.outputChars });
    } else if (m.type === 'cancel') {
      if (current && m.runId === current.runId) stopped('cancelled', 'Stopped.');
    } else if (m.type === 'restart') {
      if (current) stopped('cancelled', 'Stopped.'); else restart();
    } else if (m.type === 'status?') {
      send({ type: 'status', state: state, reason: reason, runtime: runtime });
    }
  });

  startWorker();
}());
