"use client";
import { productText } from "../i18n/product-text";
import { useEffect, useState } from "react";
import { useLanguage } from "../i18n/LanguageProvider";

import Image from "next/image";
import { Spinner } from "./Loading";

export function cloudinaryLoader({ src, width }) {
  return src.replace(
    "/image/upload/",
    `/image/upload/c_limit,w_${width},f_auto,q_auto/`,
  );
}

export function ProductPhoto({ image, large = false }) {
  const { t, locale } = useLanguage();
  const [loaded, setLoaded] = useState(null);
  return (
    <>
      {loaded !== image.secureUrl && (
        <div className="amly-photo-loading">
          <Spinner local label={t.catalog.loading} />
        </div>
      )}
      <Image
        loader={cloudinaryLoader}
        onLoad={() => setLoaded(image.secureUrl)}
        onError={() => setLoaded(image.secureUrl)}
        className={
          image.width < image.height * 1.2
            ? "catalog-photo original-photo"
            : "catalog-photo"
        }
        src={image.secureUrl}
        width={image.width}
        height={image.height}
        sizes={
          large
            ? "(max-width: 760px) 90vw, 48vw"
            : "(max-width: 360px) 92vw, (max-width: 760px) 46vw, (max-width: 1050px) 31vw, 24vw"
        }
        alt={productText(image, locale, "alt")}
      />
    </>
  );
}

export function FavoriteButton({ product, title }) {
  const { t } = useLanguage();
  const [saved, setSaved] = useState(false);
  const key = "amly-favorite-" + product.id;
  useEffect(() => {
    try {
      setSaved(localStorage.getItem(key) === "1");
    } catch {}
  }, [key]);
  function toggle() {
    setSaved(!saved);
    try {
      if (saved) localStorage.removeItem(key);
      else localStorage.setItem(key, "1");
    } catch {}
  }
  return (
    <button
      className="home-save"
      onClick={toggle}
      aria-pressed={saved}
      aria-label={t.home.save + " · " + title}
    >
      <svg
        aria-hidden="true"
        width="22"
        height="22"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.45"
      >
        <path d="M12 21 3 12C-3 4 7-1 12 6c5-7 15-2 9 6Z" />
      </svg>
    </button>
  );
}
