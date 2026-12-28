/**
 * Validation of messages from the sandboxed runner to the app (security criterion SA-3).
 *
 * A message is accepted only if ALL of these hold:
 *   - it comes from the runner iframe's window   (event.source === runnerWindow)
 *   - its origin is the opaque origin "null"     (the sandbox; anything else is not our runner)
 *   - it is a plain object of an allowed type with exactly the allowed keys and value types
 *   - its serialized size is within MAX_MESSAGE_CHARS, every text field within MAX_TEXT
 *   - a result carries the runId of the run in progress (checked by the provider)
 * Anything else is dropped without being read further.
 */
import { MAX_TEXT, STATUSES } from './contract';

export const MAX_MESSAGE_CHARS = 4 * MAX_TEXT + 8192;
export const RUN_ID_PATTERN = /^[A-Za-z0-9_-]{1,64}$/;
const STATES = ['loading', 'ready', 'failed', 'unsupported'];
const RESULT_KEYS = ['status', 'stdout', 'stderr', 'compileOutput', 'exitCode', 'timeMs', 'truncated', 'message'];

const isPlainObject = (v) => v !== null && typeof v === 'object' && Object.getPrototypeOf(v) === Object.prototype;
const onlyKeys = (obj, allowed, required = allowed) => Object.keys(obj).every((k) => allowed.includes(k)) && required.every((k) => k in obj);
const text = (v, max = MAX_TEXT) => typeof v === 'string' && v.length <= max;
const intOrNull = (v) => v === null || Number.isInteger(v);
const numOrNull = (v) => v === null || (typeof v === 'number' && Number.isFinite(v) && v >= 0);

function sizeOf(data) {
  try { return JSON.stringify(data).length; } catch { return Infinity; }
}

function validResult(r) {
  return isPlainObject(r)
    && onlyKeys(r, RESULT_KEYS, RESULT_KEYS.filter((k) => k !== 'message'))
    && STATUSES.includes(r.status)
    && text(r.stdout) && text(r.stderr) && text(r.compileOutput)
    && intOrNull(r.exitCode) && numOrNull(r.timeMs) && typeof r.truncated === 'boolean'
    && (r.message === undefined || text(r.message, 2000));
}

/**
 * @returns {{ ok: true, message: object } | { ok: false, reason: string }}
 */
export function validateRunnerMessage(event, runnerWindow) {
  if (!runnerWindow || event.source !== runnerWindow) return { ok: false, reason: 'source' };
  if (event.origin !== 'null') return { ok: false, reason: 'origin' };
  const data = event.data;
  if (!isPlainObject(data)) return { ok: false, reason: 'shape' };
  if (sizeOf(data) > MAX_MESSAGE_CHARS) return { ok: false, reason: 'size' };
  if (data.type === 'status') {
    const ok = onlyKeys(data, ['type', 'state', 'reason', 'runtime']) && STATES.includes(data.state)
      && text(data.reason, 1000) && text(data.runtime, 200);
    return ok ? { ok: true, message: data } : { ok: false, reason: 'shape' };
  }
  if (data.type === 'result') {
    const ok = onlyKeys(data, ['type', 'runId', 'result']) && typeof data.runId === 'string'
      && RUN_ID_PATTERN.test(data.runId) && validResult(data.result);
    return ok ? { ok: true, message: data } : { ok: false, reason: 'shape' };
  }
  return { ok: false, reason: 'type' };
}
