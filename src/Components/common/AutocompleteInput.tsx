import { useState, useRef, useEffect, type KeyboardEvent } from "react";

export type AutocompleteOption = {
  value: string;
  label: string;
  subtitle?: string;
  badge?: string;
};

type AutocompleteInputProps = {
  value: string;
  onChange: (value: string) => void;
  onSelect: (option: AutocompleteOption) => void;
  options: AutocompleteOption[];
  placeholder?: string;
  className?: string;
  inputClassName?: string;
  allowCustom?: boolean;
  emptyMessage?: string;
  maxResults?: number;
  showIcon?: boolean;
};

function AutocompleteInput({
  value,
  onChange,
  onSelect,
  options,
  placeholder = "Type to search...",
  className = "",
  inputClassName = "",
  allowCustom = false,
  emptyMessage = "No matching options",
  maxResults = 8,
  showIcon = true,
}: AutocompleteInputProps) {
  const [open, setOpen] = useState(false);
  const [activeIndex, setActiveIndex] = useState(-1);
  const containerRef = useRef<HTMLDivElement>(null);

  const normalizedQuery = value.trim().toLowerCase();

  const filtered = options
    .filter((opt) => {
      if (!normalizedQuery) return true;
      return (
        opt.label.toLowerCase().includes(normalizedQuery) ||
        opt.value.toLowerCase().includes(normalizedQuery) ||
        (opt.subtitle?.toLowerCase().includes(normalizedQuery) ?? false) ||
        (opt.badge?.toLowerCase().includes(normalizedQuery) ?? false)
      );
    })
    .slice(0, maxResults);

  const hasExactMatch = options.some(
    (opt) =>
      opt.label.toLowerCase() === normalizedQuery ||
      opt.value.toLowerCase() === normalizedQuery
  );

  const showCustomOption =
    allowCustom && normalizedQuery.length > 0 && !hasExactMatch;

  useEffect(() => {
    const handleOutside = (e: MouseEvent) => {
      if (
        containerRef.current &&
        !containerRef.current.contains(e.target as Node)
      ) {
        setOpen(false);
        setActiveIndex(-1);
      }
    };
    document.addEventListener("mousedown", handleOutside);
    return () => document.removeEventListener("mousedown", handleOutside);
  }, []);

  const totalItems = filtered.length + (showCustomOption ? 1 : 0);

  const handleSelectOption = (option: AutocompleteOption) => {
    onChange(option.label);
    onSelect(option);
    setOpen(false);
    setActiveIndex(-1);
  };

  const handleKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    if (!open && (e.key === "ArrowDown" || e.key === "ArrowUp")) {
      setOpen(true);
      return;
    }

    if (e.key === "ArrowDown") {
      e.preventDefault();
      if (totalItems === 0) return;
      setActiveIndex((prev) => (prev + 1) % totalItems);
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      if (totalItems === 0) return;
      setActiveIndex((prev) => (prev <= 0 ? totalItems - 1 : prev - 1));
    } else if (e.key === "Enter" && open) {
      if (activeIndex >= 0 && activeIndex < filtered.length) {
        e.preventDefault();
        handleSelectOption(filtered[activeIndex]);
      } else if (showCustomOption && activeIndex === filtered.length) {
        e.preventDefault();
        handleSelectOption({
          value: value.trim(),
          label: value.trim(),
          subtitle: "Custom entry",
          badge: "Custom",
        });
      }
    } else if (e.key === "Escape") {
      setOpen(false);
      setActiveIndex(-1);
    }
  };

  return (
    <div ref={containerRef} className={`relative ${className}`}>
      <div className="flex items-center gap-2 rounded-xl border border-brand/20 bg-white px-3 py-2 focus-within:border-brand focus-within:ring-1 focus-within:ring-brand/30">
        {showIcon && (
          <svg
            className="size-4 shrink-0 text-muted"
            fill="none"
            viewBox="0 0 24 24"
            stroke="currentColor"
            strokeWidth={2}
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z"
            />
          </svg>
        )}
        <input
          type="text"
          value={value}
          onChange={(e) => {
            onChange(e.target.value);
            setOpen(true);
            setActiveIndex(-1);
          }}
          onFocus={() => setOpen(true)}
          onKeyDown={handleKeyDown}
          placeholder={placeholder}
          className={`w-full bg-transparent text-sm text-[#182820] outline-none placeholder:text-muted/70 ${inputClassName}`}
          autoComplete="off"
        />
        {value && (
          <button
            type="button"
            onClick={() => {
              onChange("");
              setOpen(true);
              setActiveIndex(-1);
            }}
            aria-label="Clear search"
            className="cursor-pointer rounded p-0.5 text-muted hover:bg-cream hover:text-brand"
          >
            <svg className="size-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        )}
      </div>

      {open && (
        <div className="absolute left-0 right-0 z-50 mt-1.5 max-h-64 overflow-y-auto rounded-xl border border-brand/15 bg-white p-1 shadow-lg">
          {filtered.length === 0 && !showCustomOption ? (
            <p className="px-3 py-2.5 text-xs text-muted">{emptyMessage}</p>
          ) : (
            <>
              {filtered.map((opt, idx) => {
                const isActive = idx === activeIndex;
                return (
                  <button
                    key={`${opt.value}-${idx}`}
                    type="button"
                    onMouseEnter={() => setActiveIndex(idx)}
                    onMouseDown={(e) => {
                      e.preventDefault();
                      handleSelectOption(opt);
                    }}
                    className={`flex w-full cursor-pointer items-center justify-between gap-2 rounded-lg px-3 py-2 text-left transition ${
                      isActive ? "bg-mint text-brand-dark" : "hover:bg-mint-light"
                    }`}
                  >
                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold text-[#182820]">
                        {opt.label}
                      </p>
                      {opt.subtitle && (
                        <p className="truncate text-[11px] text-muted">
                          {opt.subtitle}
                        </p>
                      )}
                    </div>
                    {opt.badge && (
                      <span className="shrink-0 rounded-full bg-cream px-2 py-0.5 text-[10px] font-bold text-brand">
                        {opt.badge}
                      </span>
                    )}
                  </button>
                );
              })}

              {showCustomOption && (
                <button
                  type="button"
                  onMouseEnter={() => setActiveIndex(filtered.length)}
                  onMouseDown={(e) => {
                    e.preventDefault();
                    handleSelectOption({
                      value: value.trim(),
                      label: value.trim(),
                      subtitle: "Use custom value",
                      badge: "Custom",
                    });
                  }}
                  className={`mt-0.5 flex w-full cursor-pointer items-center justify-between rounded-lg border-t border-brand/10 px-3 py-2 text-left transition ${
                    activeIndex === filtered.length
                      ? "bg-mint text-brand-dark"
                      : "hover:bg-mint-light"
                  }`}
                >
                  <span className="text-xs font-semibold text-brand">
                    Use &ldquo;{value.trim()}&rdquo;
                  </span>
                  <span className="rounded-full bg-brand px-2 py-0.5 text-[10px] font-bold text-white">
                    Custom
                  </span>
                </button>
              )}
            </>
          )}
        </div>
      )}
    </div>
  );
}

export default AutocompleteInput;
