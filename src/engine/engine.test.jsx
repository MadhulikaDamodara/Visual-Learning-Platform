import { describe, expect, it, vi } from 'vitest';
import { act, render, renderHook, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { parseEdges, parseInteger, parseIntList, parseOps, parseText, seededRandom } from './inputs';
import { parseMarkedCode } from './codeMarkers';
import { createTrace, MAX_STEPS, snapshot, TraceLimitError } from './trace';
import { BASE_DELAY, usePlayer } from './usePlayer';
import Visualizer from './Visualizer';
import CodePanel from './CodePanel';
import { bubbleSort } from '../lessons/sorting';
import { binarySearch } from '../lessons/searching';

describe('input parsers', () => {
  it('parses integer lists with commas and/or spaces', () => {
    expect(parseIntList('5, 1 4,2')).toEqual({ value: [5, 1, 4, 2] });
    expect(parseIntList(' -3  7 ')).toEqual({ value: [-3, 7] });
  });
  it.each([
    ['', 'at least 1'], ['1,2,x', '"x" is not a whole number'], ['1.5', 'not a whole number'], ['1,1000', 'out of range'], [Array(13).fill(1).join(','), 'at most 12'],
  ])('rejects %j', (raw, msg) => {
    expect(parseIntList(raw).error).toContain(msg);
  });
  it('parses single integers with ranges', () => {
    expect(parseInteger('7', { min: 0, max: 9 })).toEqual({ value: 7 });
    expect(parseInteger('10', { min: 0, max: 9 }).error).toMatch(/between 0 and 9/);
    expect(parseInteger('abc').error).toMatch(/whole number/);
  });
  it('parses operation scripts', () => {
    expect(parseOps('push 5, POP, peek', { push: 1, pop: 0, peek: 0 }).value).toEqual([{ op: 'push', arg: 5 }, { op: 'pop' }, { op: 'peek' }]);
    expect(parseOps('push', { push: 1 }).error).toMatch(/takes one value/);
    expect(parseOps('fly 3', { push: 1 }).error).toMatch(/Unknown operation/);
    expect(parseOps('pop 3', { pop: 0 }).error).toMatch(/takes no value/);
  });
  it('parses edges and removes duplicates', () => {
    expect(parseEdges('0-1, 1-0, 1 - 2').value).toEqual([[0, 1], [1, 2]]);
    expect(parseEdges('0-0').error).toMatch(/Self-loop/);
    expect(parseEdges('0-9', { maxNodes: 8 }).error).toMatch(/0 to 7/);
    expect(parseEdges('a-b').error).toMatch(/not an edge/);
  });
  it('limits free text to an allowed alphabet', () => {
    expect(parseText('(a)', { allowed: /^[()a-z]*$/ }).value).toBe('(a)');
    expect(parseText('<script>', { allowed: /^[()a-z]*$/, allowedLabel: 'brackets' }).error).toMatch(/may only contain/);
  });
  it('seeded random is reproducible', () => {
    const a = seededRandom(42);
    const b = seededRandom(42);
    expect([a(), a(), a()]).toEqual([b(), b(), b()]);
  });
});

describe('code markers', () => {
  it('strips markers and maps keys to 1-based lines', () => {
    const { lines, lineMap } = parseMarkedCode('a = 1\nif a:   #@check\n    b()  //@call,done\n');
    expect(lines).toEqual(['a = 1', 'if a:', '    b()']);
    expect(lineMap).toEqual({ check: [2], call: [3], done: [3] });
  });
  it('leaves ordinary comments alone', () => {
    expect(parseMarkedCode('x = 1  # a normal comment').lines[0]).toBe('x = 1  # a normal comment');
  });
});

describe('trace recorder', () => {
  it('snapshots state so later mutation does not change recorded steps', () => {
    const t = createTrace({ n: 0 });
    const arr = [1, 2];
    t.step({ message: 'first', state: { array: arr } });
    arr.push(3);
    t.count('n');
    t.step({ message: 'second', state: { array: arr } });
    expect(t.steps[0].state.array).toEqual([1, 2]);
    expect(t.steps[0].counters.n).toBe(0);
    expect(t.steps[1].counters.n).toBe(1);
  });
  it('deep-copies nested objects', () => {
    const o = { a: { b: [1] } };
    const c = snapshot(o);
    o.a.b.push(2);
    expect(c.a.b).toEqual([1]);
  });
  it('stops runaway traces with a helpful error', () => {
    const t = createTrace();
    expect(() => { for (let i = 0; i <= MAX_STEPS; i++) t.step({ message: 'x', state: {} }); }).toThrow(TraceLimitError);
  });
});

describe('usePlayer', () => {
  const steps = Array.from({ length: 5 }, (_, i) => ({ message: `s${i}` }));

  it('steps forward and backward within bounds', () => {
    const { result } = renderHook(() => usePlayer(steps));
    act(() => result.current.prev());
    expect(result.current.index).toBe(0);
    act(() => { result.current.next(); result.current.next(); });
    expect(result.current.index).toBe(2);
    act(() => result.current.end());
    expect(result.current.atEnd).toBe(true);
    act(() => result.current.next());
    expect(result.current.index).toBe(4);
    act(() => result.current.reset());
    expect(result.current.index).toBe(0);
  });

  it('plays automatically, honours speed changes and stops at the end', () => {
    vi.useFakeTimers();
    const { result } = renderHook(() => usePlayer(steps));
    act(() => result.current.play());
    act(() => { vi.advanceTimersByTime(BASE_DELAY); });
    expect(result.current.index).toBe(1);
    act(() => result.current.setSpeed(4));
    act(() => { vi.advanceTimersByTime(BASE_DELAY / 4); });
    expect(result.current.index).toBe(2);
    // Each next timeout is scheduled after React commits, so advance one step at a time.
    act(() => { vi.advanceTimersByTime(BASE_DELAY / 4); });
    act(() => { vi.advanceTimersByTime(BASE_DELAY / 4); });
    expect(result.current.index).toBe(4);
    act(() => { vi.advanceTimersByTime(BASE_DELAY); });
    expect(result.current.playing).toBe(false);
    act(() => result.current.play()); // replay from the start
    expect(result.current.index).toBe(0);
    vi.useRealTimers();
  });

  it('pausing stops advancement', () => {
    vi.useFakeTimers();
    const { result } = renderHook(() => usePlayer(steps));
    act(() => result.current.play());
    act(() => result.current.pause());
    act(() => { vi.advanceTimersByTime(BASE_DELAY * 3); });
    expect(result.current.index).toBe(0);
    vi.useRealTimers();
  });

  it('a new trace resets to the first step', () => {
    const { result, rerender } = renderHook(({ s }) => usePlayer(s), { initialProps: { s: steps } });
    act(() => result.current.end());
    rerender({ s: [...steps] });
    expect(result.current.index).toBe(0);
  });
});

describe('<Visualizer>', () => {
  it('shows the step, highlights the code line and steps with buttons and keys', async () => {
    const user = userEvent.setup();
    render(<Visualizer lesson={bubbleSort} />);
    expect(screen.getByText(/Step 1 of/)).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Step forward' }));
    await user.click(screen.getByRole('button', { name: 'Step forward' }));
    expect(screen.getByText(/Step 3 of/)).toBeInTheDocument();
    expect(document.querySelector('.code-line.is-active').textContent).toContain('A[j] > A[j + 1]');
    expect(screen.getByText(/This line:/)).toBeInTheDocument();
    screen.getByRole('group', { name: /Visualization/ }).focus();
    await user.keyboard('{ArrowLeft}');
    expect(screen.getByText(/Step 2 of/)).toBeInTheDocument();
  });

  it('rejects invalid input without crashing and applies valid input', async () => {
    const user = userEvent.setup();
    render(<Visualizer lesson={bubbleSort} />);
    const box = screen.getByRole('textbox', { name: /Array to sort/ });
    await user.clear(box);
    await user.type(box, '4, four');
    await user.click(screen.getByRole('button', { name: 'Apply input' }));
    expect(screen.getByRole('alert')).toHaveTextContent('"four" is not a whole number');
    await user.clear(box);
    await user.type(box, '3 1 2');
    await user.click(screen.getByRole('button', { name: 'Apply input' }));
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Jump to last step' }));
    expect(screen.getByText('Sorted: [1, 2, 3].')).toBeInTheDocument();
  });

  it('runs lesson-specific validation (binary search needs sorted input)', async () => {
    const user = userEvent.setup();
    render(<Visualizer lesson={binarySearch} />);
    const box = screen.getByRole('textbox', { name: /Sorted array/ });
    await user.clear(box);
    await user.type(box, '9 3 5');
    await user.click(screen.getByRole('button', { name: 'Apply input' }));
    expect(screen.getByRole('alert')).toHaveTextContent('needs the array sorted');
  });
});

describe('<Visualizer> loading an input (DSA execution audit D-A4)', () => {
  it('choosing a preset restarts at step 1 even when it equals the current input', async () => {
    const user = userEvent.setup();
    const lesson = { ...bubbleSort, visual: { ...bubbleSort.visual, presets: [{ label: 'Same as default', input: bubbleSort.visual.defaults }] } };
    render(<Visualizer lesson={lesson} />);
    const first = document.querySelector('.step-message').textContent;
    await user.click(screen.getByRole('button', { name: 'Jump to last step' }));
    expect(document.querySelector('.step-message').textContent).not.toBe(first);
    await user.selectOptions(screen.getByLabelText('Preset examples'), '0');
    expect(document.querySelector('.step-message').textContent).toBe(first);
    await user.click(screen.getByRole('button', { name: 'Jump to last step' }));
    await user.click(screen.getByRole('button', { name: 'Apply input' }));
    expect(document.querySelector('.step-message').textContent).toBe(first);
  });
});

describe('<CodePanel>', () => {
  it('switches language and keeps the matching line highlighted', async () => {
    const user = userEvent.setup();
    render(<CodePanel code={bubbleSort.code} activeLine="swap" lineNotes={bubbleSort.lineNotes} />);
    expect(document.querySelector('.code-line.is-active').textContent).toContain('swap A[j] and A[j + 1]');
    await user.click(screen.getByRole('tab', { name: 'Java' }));
    expect(document.querySelector('.code-line.is-active').textContent).toContain('int t = a[j];');
    expect(screen.queryByRole('button', { name: /Run/ })).not.toBeInTheDocument(); // runner not configured
  });
});
