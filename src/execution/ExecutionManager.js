/**
 * ExecutionManager (Phase 2): the single entry point the UI uses to run code.
 *
 *   manager.run({ language, source, stdin }, { signal }) → Promise<ExecutionResult>
 *
 * It looks the language up in the registry, validates the request against that language's
 * limits, asks the matching provider to run it, and always resolves with a well-formed
 * ExecutionResult (never throws, never returns a fake success).
 *
 * Providers implement: { id, getState(language), subscribe(fn), prepare(language), reset(), run(request, { signal, limits }) }.
 * One provider instance can serve several languages (the server provider runs C++ and Java), so
 * the language is passed along; a single-language provider may ignore it.
 * They are created lazily, so importing this module creates no iframe and downloads nothing.
 */
import { failure, makeResult } from './contract';
import { getLanguage } from './languages';

export function createExecutionManager({ languages = getLanguage, providers }) {
  const instances = new Map();
  const UNAVAILABLE = Object.freeze({ status: 'unavailable', reason: 'This language is not available here.', runtime: '' });

  function providerFor(language) {
    const lang = languages(language);
    if (!lang) return { lang: null, provider: null };
    if (!instances.has(lang.provider)) {
      const factory = providers[lang.provider];
      instances.set(lang.provider, factory ? factory() : null);
    }
    return { lang, provider: instances.get(lang.provider) };
  }

  function validate(request, lang) {
    if (!request || typeof request.source !== 'string') return 'No code to run.';
    if (typeof request.stdin !== 'string') return 'Input must be text.';
    if (request.source.length > lang.limits.sourceChars) return `The program is too long (more than ${lang.limits.sourceChars.toLocaleString('en')} characters).`;
    if (request.stdin.length > lang.limits.stdinChars) return `The input is too long (more than ${lang.limits.stdinChars.toLocaleString('en')} characters).`;
    return null;
  }

  return {
    /** Provider state for a language: { status: 'idle'|'loading'|'ready'|'failed'|'unsupported'|'unavailable', reason, runtime }. */
    getState(language) {
      const { lang, provider } = providerFor(language);
      if (!lang || !provider) return UNAVAILABLE;      // stable object (safe for useSyncExternalStore)
      return provider.getState(lang.id);
    },
    subscribe(language, listener) {
      const { provider } = providerFor(language);
      return provider ? provider.subscribe(listener) : () => {};
    },
    /** Starts loading the runtime early (e.g. when an editor opens). */
    prepare(language) { providerFor(language).provider?.prepare(language); },
    /** Throws the runtime away and starts a fresh one. */
    reset(language) { providerFor(language).provider?.reset(); },

    async run(request, { signal } = {}) {
      const { lang, provider } = providerFor(request?.language);
      if (!lang || !provider) return failure('unavailable', 'This language is not available here.');
      const problem = validate(request, lang);
      if (problem) return failure('rejected', problem, { provider: provider.id });
      if (signal?.aborted) return failure('cancelled', 'Stopped.', { provider: provider.id });
      try {
        const result = await provider.run({ language: lang.id, source: request.source, stdin: request.stdin }, { signal, limits: lang.limits });
        return makeResult({ ...result, provider: provider.id, runtime: result?.runtime || provider.getState(lang.id).runtime });
      } catch (err) {
        return failure('internal_error', `The ${lang.label} runner failed: ${String(err?.message || err).slice(0, 200)}`, { provider: provider.id });
      }
    },
  };
}
