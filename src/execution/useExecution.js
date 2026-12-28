import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from 'react';

/**
 * React access to an ExecutionManager for one language:
 *   { runtime, running, result, run(source, stdin), stop(), restart() }
 * `runtime` is the provider state ({ status, reason, runtime }); providers replace the state
 * object on every change, so it works directly with useSyncExternalStore.
 */
export function useExecution(manager, language) {
  const subscribe = useCallback((onChange) => manager.subscribe(language, onChange), [manager, language]);
  const runtime = useSyncExternalStore(subscribe, () => manager.getState(language));
  const [running, setRunning] = useState(false);
  const [result, setResult] = useState(null);
  const controller = useRef(null);

  useEffect(() => {
    manager.prepare(language);                 // start loading the runtime as soon as the page opens
    return () => controller.current?.abort();
  }, [manager, language]);

  const run = useCallback(async (source, stdin) => {
    controller.current?.abort();
    const ctrl = new AbortController();
    controller.current = ctrl;
    setRunning(true);
    setResult(null);
    const r = await manager.run({ language, source, stdin }, { signal: ctrl.signal });
    if (controller.current === ctrl) { setResult(r); setRunning(false); controller.current = null; }
    return r;
  }, [manager, language]);

  const stop = useCallback(() => controller.current?.abort(), []);
  const restart = useCallback(() => { controller.current?.abort(); manager.reset(language); }, [manager, language]);

  return { runtime, running, result, run, stop, restart };
}
