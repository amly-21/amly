"use client";

import { useEffect } from "react";
import Image from "next/image";
import BrandBadge from "../components/BrandBadge";
import { ActionLink } from "../components/Loading";
import { LanguageSwitcher, useLanguage } from "../i18n/LanguageProvider";
import styles from "./not-found.module.css";

export default function NotFound() {
  const { locale, t } = useLanguage();
  const copy = t.notFound;
  useEffect(() => {
    // Apply the localized title after Next has committed the route metadata.
    const frame = requestAnimationFrame(() => {
      document.title = copy.title;
      document
        .querySelector('meta[name="description"]')
        ?.setAttribute("content", copy.description);
    });
    return () => cancelAnimationFrame(frame);
  }, [copy]);
  return (
    <div className={styles.page} data-not-found>
      <header className={styles.header}>
        <LanguageSwitcher />
        <ActionLink href="/" aria-label={t.header.home}>
          <BrandBadge size={86} />
        </ActionLink>
        <ActionLink href="/contact/">{t.contact.label}</ActionLink>
      </header>
      <main className={styles.content}>
        <div className={styles.code} dir="ltr" aria-hidden="true">
          4
          <Image
            src="/images/amlou-bowl.webp"
            alt=""
            width={640}
            height={640}
            sizes="(max-width: 760px) 31vw, 240px"
            preload
          />
          4
        </div>
        <h1>
          <span>404 — </span>
          {copy.heading}
        </h1>
        <p>{copy.description}</p>
        <div className={styles.actions}>
          <ActionLink href="/">
            <span aria-hidden="true">{locale === "ar" ? "→" : "←"}</span>
            {copy.back}
          </ActionLink>
          <ActionLink href="/products/">{t.catalog.viewAll}</ActionLink>
        </div>
      </main>
    </div>
  );
}
