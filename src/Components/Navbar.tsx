import { useState, useRef, useEffect, type ReactNode } from "react";
import { Link, useLocation } from "react-router-dom";
import { useTranslation } from "react-i18next";
import logo from "../assets/logo.png";
import pin from "../assets/pin icon.svg";
import { useLocationContext } from "../context/LocationContext";
import { PRESET_LOCATIONS } from "../data/agriData";

const LANGUAGES: Array<{ code: "en" | "hi" | "bn"; label: string }> = [
  { code: "en", label: "EN" },
  { code: "hi", label: "हिंदी" },
  { code: "bn", label: "বাংলা" },
];

const cn = (...classes: Array<string | false | null | undefined>) =>
  classes.filter(Boolean).join(" ");

const focusRing =
  "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-mint";

function Navbar() {
  const [menuOpen, setMenuOpen] = useState(false);
  const [locOpen, setLocOpen] = useState(false);
  const [isOnline, setIsOnline] = useState(
    typeof navigator !== "undefined" ? navigator.onLine : true
  );
  const locRef = useRef<HTMLDivElement>(null);
  const { t, i18n } = useTranslation("navbar");
  const { place, selectPresetLocation, useLiveGps } = useLocationContext();
  const routerLocation = useLocation();

  useEffect(() => {
    const onOnline = () => setIsOnline(true);
    const onOffline = () => setIsOnline(false);
    window.addEventListener("online", onOnline);
    window.addEventListener("offline", onOffline);
    return () => {
      window.removeEventListener("online", onOnline);
      window.removeEventListener("offline", onOffline);
    };
  }, []);

  const activeLang = i18n.resolvedLanguage?.startsWith("hi")
    ? "hi"
    : i18n.resolvedLanguage?.startsWith("bn")
      ? "bn"
      : "en";

  const switchLanguage = (language: "en" | "hi" | "bn") => {
    void i18n.changeLanguage(language);
    window.history.replaceState({}, "", `${window.location.pathname}#${language}`);
  };

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (locRef.current && !locRef.current.contains(event.target as Node)) {
        setLocOpen(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const navLinks = [
    { display: t("dashboard"), href: "/dashboard" },
    { display: t("cropAdvisor"), href: "/cropAdvisor" },
    { display: t("cropDoctor"), href: "/cropDoctor" },
    { display: t("smartIrrigation"), href: "/smartIrrigation" },
    { display: t("markets"), href: "/markets" },
    { display: t("pestAndWeed"), href: "/pestAndWeed" },
    { display: t("calendar"), href: "/calendar" },
    { display: t("farmLog"), href: "/farmLog" },
  ];

  const isRouteActive = (href: string) => {
    const path = routerLocation.pathname.toLowerCase();
    if (href === "/dashboard") return path === "/" || path === "/dashboard";
    return path === href.toLowerCase();
  };

  function NavLinks({ onNavigate }: { onNavigate?: () => void }): ReactNode {
    return (
      <>
        {navLinks.map((link) => {
          const active = isRouteActive(link.href);
          return (
            <Link
              key={link.href}
              to={link.href}
              onClick={onNavigate}
              className={cn(
                "shrink-0 whitespace-nowrap rounded-lg px-2.5 py-2 font-sans text-sm font-semibold transition-colors duration-200",
                active
                  ? "bg-mint text-brand shadow-xs"
                  : "text-mint hover:bg-mint/90 hover:text-brand",
                focusRing
              )}
            >
              {link.display}
            </Link>
          );
        })}
      </>
    );
  }

  return (
    <nav className="sticky top-0 z-40 rounded-b-[26px] bg-brand shadow-md">
      <div className="mx-auto flex max-w-[1440px] items-center justify-between gap-3 px-4 py-3.5 xl:px-6">
        {/* Logo */}
        <Link
          to="/dashboard"
          className={cn(
            "flex shrink-0 items-center gap-2.5 rounded-lg text-white",
            focusRing
          )}
        >
          <div className="flex size-11 shrink-0 items-center justify-center rounded-[24%] bg-mint">
            <img src={logo} alt="Agronomy Logo" className="size-7 object-contain" />
          </div>
          <div className="flex flex-col items-start justify-center leading-none">
            <span className="font-bree text-[24px] font-normal tracking-tight">
              {t("agronomy")}
            </span>
            <span className="mt-0.5 font-sans text-[10px] font-semibold tracking-[1.2px] text-mint/90">
              {t("smartFarming")}
            </span>
          </div>
        </Link>

        {/* Desktop links */}
        <div className="hidden items-center gap-1 whitespace-nowrap xl:flex">
          <NavLinks />
        </div>

        {/* Location selector, offline indicator, language toggle, mobile menu */}
        <div className="flex items-center justify-end gap-2">
          <span
            title={isOnline ? t("liveTooltip") : t("offlineTooltip")}
            className={cn(
              "hidden items-center gap-1.5 rounded-full border px-2.5 py-1 text-[10px] font-bold sm:inline-flex",
              isOnline
                ? "border-mint/40 bg-mint/15 text-mint"
                : "border-amber-300/60 bg-amber-500/20 text-amber-100"
            )}
          >
            <span
              className={cn(
                "inline-block size-1.5 rounded-full",
                isOnline ? "bg-emerald-300" : "bg-amber-300"
              )}
            />
            {isOnline ? t("live") : t("offline")}
          </span>
          <div ref={locRef} className="relative hidden sm:block">
            <button
              type="button"
              onClick={() => setLocOpen((o) => !o)}
              className="flex cursor-pointer items-center rounded-lg bg-mint-light px-3 py-1.5 font-sans text-[13px] font-medium text-brand-dark transition hover:bg-white"
            >
              <img src={pin} alt="Pin Icon" className="mr-1.5 size-3.5" />
              <span className="max-w-[155px] truncate">
                {place.city}, {place.state}
              </span>
              <svg
                className="ml-1.5 size-3.5 text-brand-dark/70"
                fill="none"
                viewBox="0 0 24 24"
                stroke="currentColor"
                strokeWidth={2}
              >
                <path strokeLinecap="round" strokeLinejoin="round" d="M19 9l-7 7-7-7" />
              </svg>
            </button>

            {locOpen && (
              <div className="absolute right-0 mt-2 w-64 rounded-xl border border-brand/15 bg-white p-1.5 shadow-lg">
                <button
                  type="button"
                  onClick={() => {
                    useLiveGps();
                    setLocOpen(false);
                  }}
                  className="mb-1 flex w-full cursor-pointer items-center gap-2 rounded-lg bg-mint-light px-3 py-2 text-left text-xs font-semibold text-brand hover:bg-mint"
                >
                  <span className="inline-block size-2 rounded-full bg-brand" />
                  {t("useGps")}
                </button>
                <div className="max-h-56 overflow-y-auto">
                  {PRESET_LOCATIONS.map((preset) => {
                    const selected =
                      preset.city === place.city && preset.state === place.state;
                    return (
                      <button
                        key={preset.id}
                        type="button"
                        onClick={() => {
                          selectPresetLocation(preset);
                          setLocOpen(false);
                        }}
                        className={cn(
                          "flex w-full cursor-pointer flex-col rounded-lg px-3 py-1.5 text-left transition",
                          selected
                            ? "bg-brand text-white"
                            : "text-[#182820] hover:bg-mint-light"
                        )}
                      >
                        <span className="text-[13px] font-semibold">
                          {preset.city}, {preset.state}
                        </span>
                        <span
                          className={cn(
                            "text-[11px]",
                            selected ? "text-mint/90" : "text-muted"
                          )}
                        >
                          {preset.zone}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
          </div>

          <div className="flex gap-0.5 rounded-lg bg-cream p-1">
            {LANGUAGES.map(({ code, label }) => {
              const isActive = code === activeLang;
              return (
                <button
                  key={code}
                  type="button"
                  onClick={() => switchLanguage(code)}
                  className={cn(
                    "cursor-pointer rounded-md px-2 py-1 font-sans text-[12px] font-semibold transition-colors duration-200",
                    isActive
                      ? "bg-brand text-white"
                      : "text-muted hover:bg-brand/15 hover:text-brand-dark",
                    "focus-visible:outline-2 focus-visible:outline-brand"
                  )}
                >
                  {label}
                </button>
              );
            })}
          </div>

          <button
            type="button"
            aria-label="Toggle menu"
            aria-expanded={menuOpen}
            onClick={() => setMenuOpen((open) => !open)}
            className={cn(
              "rounded-lg p-2 text-mint transition-colors duration-200 hover:bg-mint hover:text-brand xl:hidden",
              focusRing
            )}
          >
            <svg
              className="size-6"
              fill="none"
              viewBox="0 0 24 24"
              stroke="currentColor"
              strokeWidth={2}
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                d={menuOpen ? "M6 18L18 6M6 6l12 12" : "M4 6h16M4 12h16M4 18h16"}
              />
            </svg>
          </button>
        </div>
      </div>

      {/* Mobile menu */}
      <div
        className={cn(
          "flex-col gap-1 border-t border-mint/15 px-4 pb-5 pt-2 xl:hidden",
          menuOpen ? "flex" : "hidden"
        )}
      >
        <NavLinks onNavigate={() => setMenuOpen(false)} />
      </div>
    </nav>
  );
}

export default Navbar;
