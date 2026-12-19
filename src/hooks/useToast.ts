import { useCallback, useEffect, useState } from 'react';

const DEFAULT_TOAST_DURATION_MS = 2200;

export function useToast(durationMs: number = DEFAULT_TOAST_DURATION_MS) {
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  useEffect(() => {
    if (!toastMessage) return;
    const timer = window.setTimeout(() => setToastMessage(null), durationMs);
    return () => window.clearTimeout(timer);
  }, [toastMessage, durationMs]);

  const showToast = useCallback((message: string) => {
    setToastMessage(message);
  }, []);

  return { toastMessage, showToast };
}
