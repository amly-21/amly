"use client";

import { createPortal } from "react-dom";
import Link, { useLinkStatus } from "next/link";
import { useLanguage } from "../i18n/LanguageProvider";
import BrandBadge from "./BrandBadge";

export function Spinner({ label, local = false }) {
  return (
    <span
      className="amly-spinner"
      data-progress={local ? undefined : ""}
      role="status"
    >
      {label}
    </span>
  );
}

export function Activity({ label }) {
  const { t } = useLanguage();
  return (
    <div className="amly-activity">
      <Spinner label={label || t.catalog.loading} />
    </div>
  );
}

function LinkProgress() {
  const { pending } = useLinkStatus();
  return pending ? createPortal(<Activity />, document.body) : null;
}

export function ActionLink({ children, href, ...props }) {
  if (href.startsWith("#"))
    return (
      <a href={href} {...props}>
        {children}
      </a>
    );
  return (
    <Link href={href} {...props}>
      {children}
      <LinkProgress />
    </Link>
  );
}

export default function PageLoading() {
  const { t } = useLanguage();
  return (
    <div className="amly-loading">
      <BrandBadge size={94} decorative />
      <Spinner label={t.catalog.loading} />
      <div className="amly-track" aria-hidden="true" />
    </div>
  );
}
