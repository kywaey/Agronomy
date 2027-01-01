import { useEffect, useRef } from "react";
import { useTranslation } from "react-i18next";
import { translateAiPayload } from "../utils/translateAi";

/**
 * Automatically translates an already-generated AI result whenever the user
 * switches the app language (en / hi / bn), preserving numbers, dates, and keys.
 */
export function useAutoTranslateAi<T>(
  value: T | null,
  setValue: (next: T) => void
) {
  const { i18n } = useTranslation();
  const lastLangRef = useRef<string>((i18n.language || "en").toLowerCase().slice(0, 2));
  const valueRef = useRef<T | null>(value);
  valueRef.current = value;

  useEffect(() => {
    const targetLang = (i18n.language || "en").toLowerCase().slice(0, 2);
    if (targetLang === lastLangRef.current) return;

    const current = valueRef.current;
    lastLangRef.current = targetLang;
    if (!current) return;

    let cancelled = false;
    void translateAiPayload(current, targetLang).then((translated) => {
      if (!cancelled && translated && lastLangRef.current === targetLang) {
        setValue(translated);
      }
    });

    return () => {
      cancelled = true;
    };
  }, [i18n.language, setValue]);
}
