import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react';

export type ShowToast = (message: string, options?: { duration?: number }) => void;

const ToastCtx = createContext<ShowToast>(() => {});

export function ToastProvider({ children, duration = 3200 }: { children: ReactNode; duration?: number }) {
  const [message, setMessage] = useState<string | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout>>();
  const show = useCallback<ShowToast>(
    (m, options) => {
      setMessage(m);
      clearTimeout(timer.current);
      timer.current = setTimeout(() => setMessage(null), options?.duration ?? duration);
    },
    [duration],
  );
  useEffect(() => () => clearTimeout(timer.current), []);
  return (
    <ToastCtx.Provider value={show}>
      {children}
      {message && (
        <div
          role="status"
          className="pointer-events-none absolute left-1/2 z-[80] w-max max-w-[min(92vw,26rem)] -translate-x-1/2 rounded-3xl border-2 border-accent bg-base px-4 py-2 text-center text-sm shadow-nm"
          style={{ bottom: 'calc(84px + env(safe-area-inset-bottom, 0px))' }}
        >
          {message}
        </div>
      )}
    </ToastCtx.Provider>
  );
}

export const useToast = () => useContext(ToastCtx);
