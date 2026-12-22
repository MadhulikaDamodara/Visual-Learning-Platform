/**
 * The language-neutral execution contract (Phase 2). Every provider — the browser Python
 * runner now, server providers later — returns exactly this shape, and the UI renders
 * only this shape. Nothing here knows about a particular language or engine.
 *
 * ExecutionRequest { language, source, stdin }
 * ExecutionResult  { status, stdout, stderr, compileOutput, exitCode, timeMs, memoryKb,
 *                    truncated, provider, runtime, message }
 */
export const STATUSES = [
  'ok', 'compile_error', 'runtime_error', 'timeout', 'memory_limit', 'output_limit',
  'cancelled', 'unavailable', 'rejected', 'internal_error',
];

/** Student-facing headline for each status (never a stack trace from our own code). */
export const STATUS_LABELS = {
  ok: 'Finished',
  compile_error: 'Syntax error',
  runtime_error: 'Error while running',
  timeout: 'Time limit reached',
  memory_limit: 'Memory limit reached',
  output_limit: 'Output limit reached',
  cancelled: 'Stopped',
  unavailable: 'Not available',
  rejected: 'Not run',
  internal_error: 'Something went wrong',
};

/** Largest text we keep per output field (characters). */
export const MAX_TEXT = 65536;

const clipText = (value) => {
  const text = typeof value === 'string' ? value : '';
  return text.length > MAX_TEXT ? text.slice(0, MAX_TEXT) : text;
};
const numberOrNull = (value) => (typeof value === 'number' && Number.isFinite(value) ? value : null);

/** Builds a complete, well-typed ExecutionResult. Unknown statuses become internal_error. */
export function makeResult(partial = {}) {
  const status = STATUSES.includes(partial.status) ? partial.status : 'internal_error';
  return {
    status,
    stdout: clipText(partial.stdout),
    stderr: clipText(partial.stderr),
    compileOutput: clipText(partial.compileOutput),
    exitCode: Number.isInteger(partial.exitCode) ? partial.exitCode : null,
    timeMs: numberOrNull(partial.timeMs),
    memoryKb: numberOrNull(partial.memoryKb),
    truncated: partial.truncated === true,
    provider: typeof partial.provider === 'string' ? partial.provider : '',
    runtime: typeof partial.runtime === 'string' ? partial.runtime.slice(0, 200) : '',
    message: typeof partial.message === 'string' ? partial.message.slice(0, 2000) : '',
  };
}

/** Shorthand for results that never reached a runtime (invalid input, no provider…). */
export const failure = (status, message, extra = {}) => makeResult({ ...extra, status, message });
