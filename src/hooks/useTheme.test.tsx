import { act, renderHook } from '@testing-library/react';
import { STORAGE_KEYS } from '@/config/constants';
import { useTheme } from './useTheme';

describe('useTheme', () => {
  it('cycles system → light → dark and writes data-theme', () => {
    const { result } = renderHook(() => useTheme());
    expect(result.current.theme).toBe('system');
    expect(document.documentElement.hasAttribute('data-theme')).toBe(false);

    act(() => result.current.cycle());
    expect(document.documentElement.getAttribute('data-theme')).toBe('light');

    act(() => result.current.cycle());
    expect(document.documentElement.getAttribute('data-theme')).toBe('dark');
    expect(localStorage.getItem(STORAGE_KEYS.theme)).toBe('dark');

    act(() => result.current.cycle());
    expect(document.documentElement.hasAttribute('data-theme')).toBe(false);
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
