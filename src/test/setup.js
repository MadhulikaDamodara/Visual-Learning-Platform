import '@testing-library/jest-dom/vitest';
import { afterEach, beforeEach } from 'vitest';
import { cleanup } from '@testing-library/react';
import { IDBFactory, IDBKeyRange } from 'fake-indexeddb';
import { resetGuestStoreForTests } from '../context/guestStore';

/**
 * A real, in-memory Storage implementation.
 * Some jsdom/Node combinations expose a `localStorage` whose methods are
 * undefined (Node's experimental global `localStorage` shadows jsdom's), which
 * produces errors like "localStorage.clear is not a function". Installing our
 * own implementation makes tests independent of that environment detail.
 */
class MemoryStorage {
  #data = new Map();
  get length() { return this.#data.size; }
  key(i) { return [...this.#data.keys()][i] ?? null; }
  getItem(k) { return this.#data.has(String(k)) ? this.#data.get(String(k)) : null; }
  setItem(k, v) { this.#data.set(String(k), String(v)); }
  removeItem(k) { this.#data.delete(String(k)); }
  clear() { this.#data.clear(); }
}

for (const name of ['localStorage', 'sessionStorage']) {
  Object.defineProperty(globalThis, name, { value: new MemoryStorage(), configurable: true, writable: true });
  if (typeof window !== 'undefined') {
    Object.defineProperty(window, name, { value: globalThis[name], configurable: true, writable: true });
  }
}

if (typeof window !== 'undefined') {
  window.scrollTo = () => {};
  if (!window.matchMedia) {
    window.matchMedia = (query) => ({
      matches: false, media: query, onchange: null,
      addEventListener() {}, removeEventListener() {}, addListener() {}, removeListener() {}, dispatchEvent: () => false,
    });
  }
  Element.prototype.scrollIntoView = Element.prototype.scrollIntoView || function scrollIntoView() {};
}

/**
 * jsdom has no IndexedDB. fake-indexeddb is a spec-conformant in-memory implementation
 * (including transaction scheduling), so guest-progress tests run against real IndexedDB
 * semantics (K-59). Every test gets an empty database and a fresh guest store.
 */
globalThis.IDBKeyRange = IDBKeyRange;
beforeEach(() => {
  localStorage.clear();
  globalThis.indexedDB = new IDBFactory();
  resetGuestStoreForTests({ idb: globalThis.indexedDB, locks: undefined });
});

afterEach(() => {
  cleanup();
  localStorage.clear();
  sessionStorage.clear();
});
