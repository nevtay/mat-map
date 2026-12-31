import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";

/** `success`: it worked. `error`: it didn't happen. `info` (default): progress or neutral. */
export type ToastTone = "info" | "success" | "error";
export type ShowToast = (
  message: string,
  options?: { duration?: number; tone?: ToastTone },
) => void;

const TONE_BORDER: Record<ToastTone, string> = {
  info: "border-accent",
  success: "border-success",
  error: "border-danger",
};

const ToastCtx = createContext<ShowToast>(() => {});

export function ToastProvider({
  children,
  duration = 3200,
}: {
  children: ReactNode;
  duration?: number;
}) {
  const [current, setCurrent] = useState<{
    message: string;
    tone: ToastTone;
  } | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout>>();
  const show = useCallback<ShowToast>(
    (m, options) => {
      setCurrent({ message: m, tone: options?.tone ?? "info" });
      clearTimeout(timer.current);
      timer.current = setTimeout(
        () => setCurrent(null),
        options?.duration ?? duration,
      );
    },
    [duration],
  );
  useEffect(() => () => clearTimeout(timer.current), []);
  return (
    <ToastCtx.Provider value={show}>
      {children}
      {current && (
        <div
          role="status"
          data-tone={current.tone}
          className={`pointer-events-none absolute left-1/2 z-[80] w-max max-w-[min(92vw,26rem)] -translate-x-1/2 rounded-3xl border-2 ${TONE_BORDER[current.tone]} bg-base px-4 py-2 text-center text-sm shadow-nm`}
          style={{ bottom: "calc(84px + env(safe-area-inset-bottom, 0px))" }}
        >
          {current.message}
        </div>
      )}
    </ToastCtx.Provider>
  );
}

export const useToast = () => useContext(ToastCtx);
