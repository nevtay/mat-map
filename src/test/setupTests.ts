import '@testing-library/jest-dom';

// jsdom lacks these browser APIs; give components harmless stand-ins.
// (TextEncoder/TextDecoder come from jest.polyfills.cjs.)

// Tests marked `@jest-environment node` (e.g. compression) have no window.
const hasDom = typeof window !== 'undefined';

if (hasDom && !('ResizeObserver' in window)) {
  (window as unknown as { ResizeObserver: unknown }).ResizeObserver = class {
    observe() {}
    unobserve() {}
    disconnect() {}
  };
}
if (hasDom && !window.matchMedia) {
  window.matchMedia = (query: string) =>
    ({
      matches: false,
      media: query,
      onchange: null,
      addEventListener: () => {},
      removeEventListener: () => {},
      addListener: () => {},
      removeListener: () => {},
      dispatchEvent: () => false,
    }) as MediaQueryList;
}

beforeEach(() => {
  if (!hasDom) return;
  localStorage.clear();
  document.documentElement.removeAttribute('data-theme');
});
