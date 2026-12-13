"use client";

import { ActionLink } from "./Loading";
import { useLanguage } from "../i18n/LanguageProvider";
import { formatNumber, interpolate } from "../i18n/locale";
import { pageNumbers } from "../lib/pagination";

export default function ProductPagination({ page, pages, href, navigate }) {
  const { locale, t: { admin: copy } } = useLanguage();
  if (pages <= 1) return null;
  const numbers = pageNumbers(page, pages);
  const label = (n) => interpolate(copy.page, {
    page: formatNumber(locale, n), pages: formatNumber(locale, pages),
  });
  function link(n, text, name) {
    const url = href(n);
    return <ActionLink href={url} aria-label={name}
      prefetch={navigate ? false : undefined}
      onNavigate={navigate ? (event) => { event.preventDefault(); navigate(url); } : undefined}>
      {text}
    </ActionLink>;
  }
  return <nav className="product-pagination" aria-label={copy.products}>
    <span role="status">{label(page)}</span>
    <div>
      {page > 1 && link(page - 1, locale === "ar" ? "→" : "←", copy.previous)}
      {numbers.map((n, i) => <span key={n}>
        {n - numbers[i - 1] > 1 && <span aria-hidden="true">…</span>}
        {n === page ? <strong aria-current="page">{formatNumber(locale, n)}</strong>
          : link(n, formatNumber(locale, n), label(n))}
      </span>)}
      {page < pages && link(page + 1, locale === "ar" ? "←" : "→", copy.next)}
    </div>
  </nav>;
}
