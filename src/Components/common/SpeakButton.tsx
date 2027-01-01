import { useState, useEffect, useCallback } from "react";
import { useTranslation } from "react-i18next";

type SpeakButtonProps = {
  text: string;
  className?: string;
};

function SpeakButton({ text, className = "" }: SpeakButtonProps) {
  const { i18n } = useTranslation();
  const [speaking, setSpeaking] = useState(false);

  const supported =
    typeof window !== "undefined" && "speechSynthesis" in window;

  const stop = useCallback(() => {
    if (!supported) return;
    window.speechSynthesis.cancel();
    setSpeaking(false);
  }, [supported]);

  useEffect(() => {
    return () => {
      if (supported) window.speechSynthesis.cancel();
    };
  }, [supported]);

  // Stop speaking if language or text changes
  useEffect(() => {
    if (speaking) stop();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [i18n.language, text]);

  if (!supported || !text.trim()) return null;

  const langCode = i18n.language?.startsWith("hi")
    ? "hi-IN"
    : i18n.language?.startsWith("bn")
      ? "bn-IN"
      : "en-IN";

  const label = i18n.language?.startsWith("hi")
    ? speaking
      ? "रोकें"
      : "सुनें"
    : i18n.language?.startsWith("bn")
      ? speaking
        ? "থামুন"
        : "শুনুন"
      : speaking
        ? "Stop"
        : "Listen";

  const handleToggle = () => {
    if (speaking) {
      stop();
      return;
    }
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = langCode;
    utterance.rate = 0.96;
    utterance.onend = () => setSpeaking(false);
    utterance.onerror = () => setSpeaking(false);
    setSpeaking(true);
    window.speechSynthesis.speak(utterance);
  };

  return (
    <button
      type="button"
      onClick={handleToggle}
      aria-label={label}
      className={`inline-flex cursor-pointer items-center gap-1.5 rounded-lg border px-2.5 py-1 text-[11px] font-semibold transition ${
        speaking
          ? "border-brand bg-brand text-white"
          : "border-brand/20 bg-white text-brand hover:bg-mint-light"
      } ${className}`}
    >
      {speaking ? (
        <svg className="size-3.5" viewBox="0 0 24 24" fill="currentColor">
          <rect x="6" y="6" width="12" height="12" rx="2" />
        </svg>
      ) : (
        <svg
          className="size-3.5"
          fill="none"
          viewBox="0 0 24 24"
          stroke="currentColor"
          strokeWidth={2}
        >
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            d="M11 5L6 9H2v6h4l5 4V5zM15.54 8.46a5 5 0 010 7.07M19.07 4.93a10 10 0 010 14.14"
          />
        </svg>
      )}
      <span>{label}</span>
    </button>
  );
}

export default SpeakButton;
