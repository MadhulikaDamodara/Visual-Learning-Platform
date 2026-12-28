/**
 * Phase 5 — code workbench, editor fallback and drafts (jsdom; the real CodeMirror editor is
 * exercised in e2e/workbench.spec.js).
 */
import { describe, expect, it, vi } from 'vitest';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import CodeEditor from './CodeEditor';
import CodeWorkbench from './CodeWorkbench';
import { clearAllDrafts, DRAFT_PREFIX, draftCount, loadDraft, saveDraft } from './drafts';
import { makeResult } from './contract';

// jsdom cannot run CodeMirror's layout code: use a loader that never resolves (text-area mode).
vi.mock('./codemirror', () => ({ createEditor: () => { throw new Error('not in jsdom'); } }));

function fakeManager(states = {}) {
  const listeners = new Set();
  const m = {
    calls: [],
    states: { python: { status: 'ready', reason: '', runtime: 'Python 3.14' }, cpp: { status: 'unavailable', reason: 'Not available on this server. Python still runs in your browser.', runtime: '' }, java: { status: 'ready', reason: '', runtime: 'OpenJDK 13' }, ...states },
    getState: (l) => m.states[l],
    subscribe: (_l, fn) => { listeners.add(fn); return () => listeners.delete(fn); },
    prepare: vi.fn(),
    reset: vi.fn(),
    run: vi.fn(async (req, { signal } = {}) => {
      m.calls.push(req);
      if (req.source.includes('slow')) {
        await new Promise((resolve) => signal.addEventListener('abort', resolve));
        return makeResult({ status: 'cancelled', message: 'Stopped.' });
      }
      return makeResult({ status: 'ok', stdout: `ran ${req.language}: ${req.stdin}` });
    }),
  };
  return m;
}

const codeBox = (label) => screen.getByRole('textbox', { name: label });

describe('drafts', () => {
  it('saves, removes when equal to the starter, counts and clears only VLP drafts', () => {
    localStorage.setItem('other', 'keep');
    expect(saveDraft('lesson/a', 'python', 'print(1)', 'starter')).toBe(true);
    saveDraft('lesson/a', 'cpp', 'int main(){}', '');
    expect(loadDraft('lesson/a', 'python')).toBe('print(1)');
    saveDraft('lesson/a', 'python', 'starter', 'starter');
    expect(loadDraft('lesson/a', 'python')).toBeNull();
    expect(draftCount()).toBe(1);
    expect(clearAllDrafts()).toBe(1);
    expect(localStorage.getItem('other')).toBe('keep');
    expect(Object.keys(localStorage).some((k) => k.startsWith(DRAFT_PREFIX))).toBe(false);
  });
});

describe('CodeEditor', () => {
  it('stays an editable text area when the full editor cannot load', async () => {
    const onChange = vi.fn();
    render(<CodeEditor id="e" value="x = 1" onChange={onChange} language="python" label="Python code" loader={() => Promise.reject(new Error('offline'))} />);
    await screen.findByText(/full editor could not load/);
    fireEvent.change(codeBox('Python code'), { target: { value: 'x = 2' } });
    expect(onChange).toHaveBeenCalledWith('x = 2');
  });

  it('switches to the loaded editor and passes label, language and value', async () => {
    const created = {};
    const loader = async () => ({ createEditor: (opts) => { Object.assign(created, opts); opts.parent.textContent = 'editor'; return { setValue: vi.fn(), setLanguage: vi.fn(), destroy: vi.fn() }; } });
    const { container } = render(<CodeEditor id="e" value="int main(){}" onChange={() => {}} language="cpp" label="C++ code" loader={loader} />);
    await waitFor(() => expect(container.querySelector('[data-editor="ready"]')).not.toBeNull());
    expect([created.value, created.language, created.label]).toEqual(['int main(){}', 'cpp', 'C++ code']);
    expect(screen.queryByRole('textbox', { name: 'C++ code' })).toBeNull();
  });
});

describe('CodeWorkbench', () => {
  it('runs the selected language with its own code and input, and reports the result', async () => {
    const m = fakeManager();
    const onResult = vi.fn();
    render(<CodeWorkbench manager={m} languages={['python', 'java']} starters={{ python: 'print(1)', java: 'class Main {}' }} stdin="Ada" onResult={onResult} />);
    fireEvent.click(screen.getByRole('button', { name: 'Run' }));
    await screen.findByText('ran python: Ada');
    fireEvent.click(screen.getByRole('radio', { name: 'Java' }));
    expect(codeBox('Java code')).toHaveValue('class Main {}');
    fireEvent.click(screen.getByRole('button', { name: 'Run' }));
    await screen.findByText('ran java: Ada');
    expect(m.calls.map((c) => [c.language, c.source])).toEqual([['python', 'print(1)'], ['java', 'class Main {}']]);
    expect(onResult).toHaveBeenLastCalledWith(expect.objectContaining({ status: 'ok' }), { language: 'java', source: 'class Main {}', stdin: 'Ada' });
  });

  it('says why a server language is unavailable and does not offer Run', () => {
    render(<CodeWorkbench manager={fakeManager()} languages={['cpp']} />);
    expect(screen.getByRole('status')).toHaveTextContent('Not available on this server. Python still runs in your browser.');
    expect(screen.getByRole('button', { name: 'Run' })).toBeDisabled();
    expect(screen.queryByRole('button', { name: /Restart/ })).toBeNull();          // only browser runtimes restart
  });

  it('Stop cancels the running program', async () => {
    render(<CodeWorkbench manager={fakeManager()} languages={['python']} starters={{ python: 'slow()' }} />);
    fireEvent.click(screen.getByRole('button', { name: 'Run' }));
    await waitFor(() => expect(screen.getByRole('button', { name: 'Stop' })).toBeEnabled());
    fireEvent.click(screen.getByRole('button', { name: 'Stop' }));
    await screen.findByText('Stopped');
  });

  it('keeps a draft per scope and language, resets to the starter, clears drafts after confirmation', async () => {
    const m = fakeManager();
    const { unmount } = render(<CodeWorkbench manager={m} languages={['python']} starters={{ python: 'print(1)' }} draftScope="lesson/x" />);
    fireEvent.change(codeBox('Python code'), { target: { value: 'print("mine")' } });
    await waitFor(() => expect(loadDraft('lesson/x', 'python')).toBe('print("mine")'));
    unmount();
    render(<CodeWorkbench manager={m} languages={['python']} starters={{ python: 'print(1)' }} draftScope="lesson/x" />);
    expect(codeBox('Python code')).toHaveValue('print("mine")');                      // restored
    fireEvent.click(screen.getByRole('button', { name: /Reset code/ }));
    expect(codeBox('Python code')).toHaveValue('print(1)');
    saveDraft('other/lesson', 'cpp', 'x');
    fireEvent.click(screen.getByRole('button', { name: /Clear saved drafts/ }));
    expect(draftCount()).toBe(1);                                                    // first click only arms it
    fireEvent.click(screen.getByRole('button', { name: /Confirm: clear all drafts/ }));
    expect(draftCount()).toBe(0);
    expect(screen.getByText(/Removed 1 saved draft/)).toBeInTheDocument();
  });

  it('asks again where server languages can run when the signed-in user changes', async () => {
    const { AuthProvider } = await import('../context/AuthContext');
    globalThis.fetch = vi.fn(async () => ({ ok: true, status: 200, text: async () => JSON.stringify({ user: { id: 3, email: 'a@b.co', display_name: 'A' } }) }));
    const m = fakeManager();
    render(<AuthProvider><CodeWorkbench manager={m} languages={['cpp']} /></AuthProvider>);
    await waitFor(() => expect(m.reset).toHaveBeenCalledWith('cpp'));
    await act(async () => {});
    delete globalThis.fetch;
  });
});
