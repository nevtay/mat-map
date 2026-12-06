import { act, renderHook } from '@testing-library/react';
import { STORAGE_KEYS } from '@/config/constants';
import { useTheme } from './useTheme';

describe('useTheme', () => {
  it('flips light/dark on every click and never gets stuck back on "system"', () => {
    const { result } = renderHook(() => useTheme());
    expect(result.current.theme).toBe('system');
    expect(document.documentElement.hasAttribute('data-theme')).toBe(false);

    // matchMedia stub reports no dark preference, so leaving "system" flips to the opposite side.
    act(() => result.current.cycle());
    expect(document.documentElement.getAttribute('data-theme')).toBe('dark');
    expect(localStorage.getItem(STORAGE_KEYS.theme)).toBe('dark');

    act(() => result.current.cycle());
    expect(document.documentElement.getAttribute('data-theme')).toBe('light');

    act(() => result.current.cycle());
    expect(document.documentElement.getAttribute('data-theme')).toBe('dark');
  });

  it('always visibly flips even when the OS prefers dark (regression: used to need two clicks)', () => {
    const realMatchMedia = window.matchMedia;
    window.matchMedia = ((query: string) =>
      ({
        matches: true,
        media: query,
        onchange: null,
        addEventListener: () => {},
        removeEventListener: () => {},
        addListener: () => {},
        removeListener: () => {},
        dispatchEvent: () => false,
      }) as MediaQueryList) as typeof window.matchMedia;

    try {
      const { result } = renderHook(() => useTheme());
      expect(result.current.resolved).toBe('dark'); // "system" resolves dark under this OS preference

      act(() => result.current.setTheme('dark'));
      act(() => result.current.cycle());
      // Must land on "light" in one click, not silently pass through "system" (which would also resolve dark).
      expect(result.current.theme).toBe('light');
      expect(document.documentElement.getAttribute('data-theme')).toBe('light');
    } finally {
      window.matchMedia = realMatchMedia;
    }
  });

  it('resolves "system" against the OS preference and explicit choices as-is', () => {
    const { result } = renderHook(() => useTheme());
    expect(result.current.theme).toBe('system');
    expect(result.current.resolved).toBe('light'); // matchMedia stub reports no dark preference

    act(() => result.current.setTheme('dark'));
    expect(result.current.resolved).toBe('dark');

    act(() => result.current.setTheme('light'));
    expect(result.current.resolved).toBe('light');
  });

  it('restores the saved choice', () => {
    localStorage.setItem(STORAGE_KEYS.theme, 'dark');
    expect(renderHook(() => useTheme()).result.current.theme).toBe('dark');
  });
});
