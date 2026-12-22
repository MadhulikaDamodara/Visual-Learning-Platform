/**
 * The app's execution manager. Providers are created lazily: importing this module
 * creates no iframe and downloads nothing until code is first prepared or run.
 */
import { createExecutionManager } from './ExecutionManager';
import { createPyodideProvider } from './providers/pyodideProvider';
import { createServerProvider } from './providers/serverProvider';

export const executionManager = createExecutionManager({
  providers: {
    pyodide: () => createPyodideProvider(),
    server: () => createServerProvider(),
  },
});

export { STATUS_LABELS } from './contract';
export { getLanguage, languageList } from './languages';
