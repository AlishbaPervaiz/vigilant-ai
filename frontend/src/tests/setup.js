// Purpose: Vitest setup. Loads jest-dom matchers and clears browser storage between tests.
// Connects to: vite.config.js (test.setupFiles), all *.test.jsx files.
import '@testing-library/jest-dom/vitest';
import { afterEach } from 'vitest';

// afterEach(() => {
//   window.localStorage.clear();
// });

// Node v25/v26 can leave window.localStorage undefined under jsdom; provide an in-memory one.
function createMemoryStorage() {
  let store = {};
  return {
    getItem: (k) => (k in store ? store[k] : null),
    setItem: (k, v) => { store[k] = String(v); },
    removeItem: (k) => { delete store[k]; },
    clear: () => { store = {}; },
    key: (i) => Object.keys(store)[i] ?? null,
    get length() { return Object.keys(store).length; },
  };
}

if (!window.localStorage || typeof window.localStorage.clear !== 'function') {
  Object.defineProperty(window, 'localStorage', {
    value: createMemoryStorage(),
    configurable: true,
  });
}

afterEach(() => {
  window.localStorage.clear();
});