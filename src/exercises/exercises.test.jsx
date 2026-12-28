/** Phase 6 — exercise checker and the CodeExercise component (fake execution manager). */
import { describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { MemoryRouter } from 'react-router-dom';
import { AuthProvider } from '../context/AuthContext';
import { ProgressProvider, useProgress } from '../context/ProgressContext';
import { makeResult } from '../execution/contract';
import { checkOutput, STRATEGIES } from './checker';
import CodeExercise from './CodeExercise';
import { EXERCISES, getExercise, questionIdFor } from './index';

vi.mock('../execution/codemirror', () => ({ createEditor: () => { throw new Error('no CodeMirror in jsdom'); } }));

describe('checker', () => {
  it('io-tokens ignores spacing and line breaks but not content; io-exact ignores only trailing newlines', () => {
    expect(checkOutput('io-tokens', '1  4\n2 5 8\n', '1 4 2 5 8')).toBe(true);
    expect(checkOutput('io-tokens', '1 4 2 5', '1 4 2 5 8')).toBe(false);
    expect(checkOutput('io-tokens', '', '')).toBe(true);
    expect(checkOutput('io-exact', 'YES\n\n', 'YES')).toBe(true);
    expect(checkOutput('io-exact', 'YES ', 'YES')).toBe(false);
    expect(() => checkOutput('io-magic', '', '')).toThrow(/Unknown check strategy/);
  });

  it('has the same strategies as the Python checker used to verify the reference solutions', () => {
    const py = readFileSync(resolve(__dirname, '../../backend/tests/test_exercises.py'), 'utf8');
    for (const s of Object.keys(STRATEGIES)) expect(py.includes(`"${s}"`), s).toBe(true);
    for (const e of EXERCISES) expect(Object.keys(STRATEGIES)).toContain(e.check.strategy);
  });
});

/** A manager that "runs" a program by calling `program(stdin)` — no real execution. */
const READY = Object.freeze({ status: 'ready', reason: '', runtime: 'test' });   // stable, as real providers' states are
function fakeManager(program, status = 'ok') {
  return {
    getState: () => READY,
    subscribe: () => () => {},
    prepare: () => {}, reset: () => {},
    run: vi.fn(async ({ stdin }) => (status === 'ok' ? makeResult({ status: 'ok', stdout: program(stdin), exitCode: 0 }) : makeResult({ status, message: 'C++ is not available here.', compileOutput: status === 'compile_error' ? 'error: x' : '' }))),
  };
}

const fib = (stdin) => { let a = 0n, b = 1n; for (let i = 0; i < Number(stdin); i++) [a, b] = [b, a + b]; return `${a}\n`; };
let progress;
function Grab() { progress = useProgress(); return null; }
const mount = (manager, exercise = getExercise('fibonacci-dp')) => render(
  <MemoryRouter><AuthProvider><ProgressProvider><Grab /><CodeExercise exercise={exercise} manager={manager} /></ProgressProvider></AuthProvider></MemoryRouter>,
);

describe('CodeExercise', () => {
  it('a correct program passes every test and is recorded as a write-code attempt', async () => {
    const m = fakeManager(fib);
    mount(m);
    fireEvent.click(await screen.findByRole('button', { name: /Check my solution/ }));
    expect(await screen.findByText('All 6 tests passed.')).toBeInTheDocument();
    expect(m.run).toHaveBeenCalledTimes(6);
    await waitFor(() => expect(progress.latestAnswer('dp/fibonacci', questionIdFor(getExercise('fibonacci-dp')))).toBe(true));
    expect(screen.getByText(/Explanation\./)).toBeInTheDocument();
  });

  it('a wrong program shows which tests failed, with input, expected and actual output', async () => {
    mount(fakeManager((stdin) => (Number(stdin) > 40 ? '-1\n' : fib(stdin))));   // overflows like a 32-bit int
    fireEvent.click(await screen.findByRole('button', { name: /Check my solution/ }));
    expect(await screen.findByText('4 of 6 tests passed.')).toBeInTheDocument();
    expect(screen.getByText(/Test “fifty”.*wrong output/)).toBeInTheDocument();
    expect(screen.getByText('12586269025')).toBeInTheDocument();                      // expected value of the first failing test
    await waitFor(() => expect(progress.latestAnswer('dp/fibonacci', 'exercise/fibonacci-dp')).toBe(false));
  });

  it('a compile error stops after the first test', async () => {
    const m = fakeManager(null, 'compile_error');
    mount(m);
    fireEvent.click(await screen.findByRole('button', { name: /Check my solution/ }));
    expect(await screen.findByText('0 of 6 tests passed.')).toBeInTheDocument();
    expect(m.run).toHaveBeenCalledTimes(1);
    expect(screen.getByText(/were not run because the program did not compile/)).toBeInTheDocument();
  });

  it('when the language cannot run here nothing is graded or recorded', async () => {
    mount(fakeManager(null, 'unavailable'));
    fireEvent.click(await screen.findByRole('button', { name: /Check my solution/ }));
    expect(await screen.findByText(/could not be checked: C\+\+ is not available here\. Nothing was recorded\./)).toBeInTheDocument();
    expect(progress.latestAnswer('dp/fibonacci', 'exercise/fibonacci-dp')).toBeUndefined();
  });

  it('hints are shown one at a time and mark the attempt as hint-assisted', async () => {
    mount(fakeManager(fib));
    fireEvent.click(await screen.findByRole('button', { name: /Show a hint \(1 of 3\)/ }));
    expect(screen.getByText(/Hint 1:/)).toBeInTheDocument();
    expect(screen.queryByText(/Hint 2:/)).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: /Check my solution/ }));
    await screen.findByText('All 6 tests passed.');
    await waitFor(() => expect(progress.state?.attempts?.[0]?.hintUsed ?? JSON.parse(localStorage.getItem('vlp_guest_v1') ?? '{}').attempts?.[0]?.hintUsed).toBe(true));
  });

  it('shows only the sample tests before checking', async () => {
    mount(fakeManager(fib));
    expect(await screen.findByText('55')).toBeInTheDocument();                       // sample: F(10)
    expect(screen.queryByText('2880067194370816120')).toBeNull();                    // after-submit test stays hidden
  });
});
