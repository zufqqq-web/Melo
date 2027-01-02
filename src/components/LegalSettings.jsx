import React, { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { FileText, ShieldCheck, Scale, Link2, X } from "lucide-react";
import { tr } from "../i18n";
import { Icon } from "./PlayerParts";
import { contents, email } from "../legalDocuments";
import license from "../../LICENSE?raw";

export function LegalSettings({ locale }) {
  const [selected, select] = useState(null);
  const items = [
    ["terms", tr("Условия использования"), FileText],
    ["privacy", tr("Политика конфиденциальности"), ShieldCheck],
    ["license", "GNU GPL v3.0", Scale],
  ];
  return (
    <section className="legal-settings">
      <h3>{tr("Документы")}</h3>
      <div className="chips">
        {items.map(([key, title, Symbol]) => (
          <button
            type="button"
            key={key}
            className="pill"
            data-document={key}
            onClick={() => select(key)}
          >
            <Symbol size={17} />
            {title}
          </button>
        ))}
      </div>
      {selected &&
        createPortal(
          <DocumentDialog
            id={selected}
            locale={locale}
            close={() => select(null)}
          />,
          document.body,
        )}
    </section>
  );
}
function DocumentDialog({ id, locale, close }) {
  const dialog = useRef(null);
  const [lang, setLang] = useState(
    locale === "en" || locale === "uz" ? "en" : "ru",
  );
  const [copied, setCopied] = useState(false);
  const t = (ru, en) => (lang === "ru" ? ru : en);
  const { intro, sections } = contents(t)[id];
  const url = "https://melo.marshub.uz/" + id + "/?lang=" + lang;
  const title = {
    terms: t("Условия использования", "Terms of Use"),
    privacy: t("Политика конфиденциальности", "Privacy Policy"),
    license: "GNU GPL v3.0",
  }[id];
  useEffect(() => {
    const el = dialog.current;
    el.showModal();
    return () => el.close();
  }, []);
  async function copy() {
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
    } catch {
      dialog.current?.querySelector("input")?.select();
    }
  }
  return (
    <dialog
      ref={dialog}
      className="about legal-reader"
      aria-labelledby="document-title"
      onClose={(e) => {
        if (!e.target.open) close();
      }}
    >
      <div className="flex items-center justify-between">
        <div className="flex gap-2">
          {["ru", "en"].map((code) => (
            <button
              className="pill"
              key={code}
              aria-pressed={lang === code}
              onClick={() => {
                setLang(code);
                setCopied(false);
              }}
            >
              {code.toUpperCase()}
            </button>
          ))}
        </div>
        <Icon
          icon={X}
          label={tr("Закрыть")}
          onClick={() => dialog.current.close()}
        />
      </div>
      <h2 lang={lang} id="document-title">
        {title}
      </h2>
      <div className="document-url">
        <input
          key={url}
          readOnly
          aria-label={title + " URL"}
          value={url}
          onFocus={(e) => e.target.select()}
        />
        <button className="pill" key={lang} onClick={copy} aria-live="polite">
          <Link2 size={16} />
          {copied ? tr("Ссылка скопирована") : tr("Скопировать ссылку")}
        </button>
      </div>
      <article lang={lang} key={lang} tabIndex={0}>
        <p>{intro}</p>
        {sections.map(([key, heading, copy]) => (
          <React.Fragment key={key}>
            <h3>{heading}</h3>
            <p>{copy}</p>
          </React.Fragment>
        ))}
        {id === "license" && <pre lang="en">{license}</pre>}
        <p>{email}</p>
      </article>
    </dialog>
  );
}
