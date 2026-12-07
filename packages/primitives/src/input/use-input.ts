import { useCallback, useLayoutEffect, useRef, useState, type ChangeEvent } from 'react';
import { useControllableState, useStableId } from '@accessly-ui/utils';

export interface UseInputOptions {
  value?: string;
  defaultValue?: string;
  onChange?: (value: string, event: ChangeEvent<HTMLInputElement>) => void;
  disabled?: boolean;
  required?: boolean;
  readOnly?: boolean;
  type?: string;
  id?: string;
}

export function useInput({
  value: controlledValue,
  defaultValue = '',
  onChange,
  disabled = false,
  required = false,
  readOnly = false,
  type = 'text',
  id,
}: UseInputOptions = {}) {
  const generatedId = useStableId('input');
  const stableId = id ?? generatedId;
  const inputRef = useRef<HTMLInputElement | null>(null);

  const [value, setValue] = useControllableState<string>({
    value: controlledValue,
    defaultValue,
  });

  const [showPassword, setShowPassword] = useState(false);
  const pendingSelectionRef = useRef<{ start: number; end: number } | null>(null);

  const handleChange = useCallback(
    (e: ChangeEvent<HTMLInputElement>) => {
      const newValue = e.target.value;
      setValue(newValue);
      onChange?.(newValue, e);
    },
    [setValue, onChange],
  );

  const togglePasswordVisibility = useCallback(() => {
    const el = inputRef.current;
    const start = el?.selectionStart ?? null;
    const end = el?.selectionEnd ?? null;

    if (start !== null && end !== null) {
      pendingSelectionRef.current = { start, end };
    }

    setShowPassword((prev) => !prev);
  }, []);

  // Restore selection & cursor position after React commits the `type`
  // attribute change. Apply synchronously in useLayoutEffect AND re-apply on
  // the next animation frame because headless Chromium can reset selectionStart
  // to 0 during its post-type-change layout/editor rebuild.
  useLayoutEffect(() => {
    const pending = pendingSelectionRef.current;
    const el = inputRef.current;
    if (!pending || !el) return;
    pendingSelectionRef.current = null;
    const applySelection = () => {
      try {
        el.setSelectionRange(pending.start, pending.end);
      } catch {
        // Ignore if type doesn't support selection range
      }
    };
    applySelection();
    const raf = requestAnimationFrame(applySelection);
    return () => cancelAnimationFrame(raf);
  }, [showPassword]);

  const effectiveType = type === 'password' ? (showPassword ? 'text' : 'password') : type;

  const getInputProps = useCallback(
    () => ({
      id: stableId,
      type: effectiveType,
      value,
      disabled,
      readOnly,
      required,
      onChange: handleChange,
    }),
    [stableId, effectiveType, value, disabled, readOnly, required, handleChange],
  );

  return {
    value,
    setValue,
    showPassword,
    setShowPassword,
    togglePasswordVisibility,
    effectiveType,
    inputRef,
    getInputProps,
  };
}

export type UseInputReturn = ReturnType<typeof useInput>;
