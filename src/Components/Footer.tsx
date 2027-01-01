import { useTranslation } from "react-i18next";

function Footer() {
  const { t, i18n } = useTranslation("dashboard");

  const changeLang = (lng: "en" | "hi" | "bn") => {
    void i18n.changeLanguage(lng);
    window.history.replaceState({}, "", `${window.location.pathname}#${lng}`);
  };

  return (
    <footer className="mt-10 border-t border-brand/10 bg-cream/60 py-5">
      <div className="mx-auto flex max-w-[1440px] flex-col items-center justify-between gap-2 px-4 text-xs text-muted sm:flex-row xl:px-6">
        <div className="flex items-center gap-2 font-bree text-sm text-brand">
          <span>Agronomy</span>
          <span className="font-sans text-xs font-normal text-muted">
            · DASS Kapital
          </span>
        </div>
        <p className="font-sans">{t("demoNotice")}</p>
        <div className="flex items-center gap-2 font-sans font-medium">
          <button
            type="button"
            onClick={() => changeLang("en")}
            className="cursor-pointer hover:text-brand"
          >
            EN
          </button>
          <span>·</span>
          <button
            type="button"
            onClick={() => changeLang("hi")}
            className="cursor-pointer hover:text-brand"
          >
            हिंदी
          </button>
          <span>·</span>
          <button
            type="button"
            onClick={() => changeLang("bn")}
            className="cursor-pointer hover:text-brand"
          >
            বাংলা
          </button>
        </div>
      </div>
    </footer>
  );
}

export default Footer;
