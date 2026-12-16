"use client";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { useSearchParams } from "next/navigation";
import ProductPagination from "./ProductPagination";
import { catalogPageUrl, productPage, sizeKey } from "../lib/pagination";
import Image from "next/image";
import { phone } from "../lib/order-rules";
import { cartLimit } from "../lib/rules";
import IngredientFilm from "./IngredientFilm";
import { ActionLink, Spinner } from "./Loading";
import BrandBadge from "./BrandBadge";
import MiniJar from "./MiniJar";
import { LanguageSwitcher, useLanguage } from "../i18n/LanguageProvider";
import {
  formatNumber,
  formatPrice,
  formatWeight,
  interpolate,
} from "../i18n/locale";
const jarColors = ["sand", "sage", "rose"];
const previewSizes = [250, 500, 1000];
const legacySizes = new Map([
  ["decouverte", 250],
  ["signature", 500],
  ["famille", 1000],
]);

function cloudinaryLoader({ src, width }) {
  return src.replace(
    "/image/upload/",
    `/image/upload/c_limit,w_${width},f_auto,q_auto/`,
  );
}

function ProductPhoto({ image, suffix, large = false }) {
  const { t } = useLanguage();
  const [loaded, setLoaded] = useState(null);
  return (
    <>
      {loaded !== image.secureUrl && (
        <div className="amly-photo-loading">
          <Spinner label={t.catalog.loading} />
        </div>
      )}
      <Image
        loader={cloudinaryLoader}
        onLoad={() => setLoaded(image.secureUrl)}
        onError={() => setLoaded(image.secureUrl)}
        className={
          image.height > image.width * 1.6
            ? "catalog-photo original-photo"
            : "catalog-photo"
        }
        src={image.secureUrl}
        width={image.width}
        height={image.height}
        sizes={
          large
            ? "(max-width: 760px) 90vw, 48vw"
            : "(max-width: 760px) 90vw, 33vw"
        }
        alt={image["alt" + suffix]}
      />
    </>
  );
}

function normalizeCart(items) {
  if (!Array.isArray(items)) return [];
  const lines = new Map();
  for (const item of items) {
    if (
      !item ||
      typeof item.id !== "string" ||
      !Number.isInteger(item.qty) ||
      item.qty < 1
    )
      continue;
    if (!/^[a-z0-9]{20,32}$/.test(item.id) && !legacySizes.has(item.id))
      continue;
    lines.set(
      item.id,
      Math.min(cartLimit, (lines.get(item.id) ?? 0) + item.qty),
    );
  }
  return Array.from(lines, ([id, qty]) => ({ id, qty })).slice(0, 100);
}

function Bag({ size = 20 }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.4"
      aria-hidden="true"
    >
      <path d="M5 7h14l1 14H4L5 7Z" />
      <path d="M8 8V6a4 4 0 0 1 8 0v2" />
    </svg>
  );
}
function Almond({ className = "" }) {
  return (
    <svg
      className={className}
      viewBox="0 0 160 200"
      fill="none"
      aria-hidden="true"
    >
      <path
        d="M80 8C12 53 4 145 59 182c22 15 54 6 66-16C154 114 127 40 80 8Z"
        fill="currentColor"
        fillOpacity=".08"
        stroke="currentColor"
        strokeWidth="1.4"
      />
      <path
        d="M80 13c-7 60-37 103-14 164M84 17c30 61 6 120-8 165M69 31c-41 60-31 111-16 136M94 34c35 53 27 103 3 137M75 57c-7 50-12 70-2 99"
        stroke="currentColor"
        strokeWidth="1.3"
      />
    </svg>
  );
}
export default function Storefront({
  initialProducts,
  catalogPage = false,
  productSlug,
  initialGrams,
}) {
  const { locale, t } = useLanguage();
  const {
    header,
    collection,
    ingredients,
    ritual,
    footer,
    cartCopy,
    formCopy,
    catalog,
  } = t;
  const [formError, setFormError] = useState(null);
  const [quoteError, setQuoteError] = useState(null);
  const [checking, setChecking] = useState(false);
  const submission = useRef(false);
  const attempt = useRef(null);
  const catalogRequest = useRef(0);
  const [loadingCatalog, setLoadingCatalog] = useState(false);
  const [products, setProducts] = useState(initialProducts);
  const [selection, setSelection] = useState({});
  const [quantity, setQuantity] = useState(1);
  const [direct, setDirect] = useState(null);
  const buyButton = useRef(null);
  const viewer = useRef(null);
  const [fullPhoto, setFullPhoto] = useState(null);
  const [photos, setPhotos] = useState({});
  const suffix = locale === "ar" ? "Ar" : "Fr";
  const catalogProducts = products ?? [];
  const params = useSearchParams();
  const listing = catalogPage && !productSlug;
  const detail =
    productSlug && catalogProducts.find((p) => p.slug === productSlug);
  const variantIndex = new Map(
    catalogProducts.flatMap((product, index) =>
      product.variants.map((variant) => [
        variant.id,
        { ...variant, product, color: jarColors[index % jarColors.length] },
      ]),
    ),
  );
  const categories = Object.keys(catalog.categories).filter((key) =>
    catalogProducts.some((p) => p.category === key),
  );
  const category =
    listing && categories.includes(params.get("category"))
      ? params.get("category")
      : null;
  const filtered = category
    ? catalogProducts.filter((p) => p.category === category)
    : catalogProducts;
  const sizes = new Map(
    filtered.flatMap((p) => p.variants.map((v) => [sizeKey(v), v])),
  );
  const catalogSizes = [...sizes.keys()].sort(
    (a, b) => sizes.get(a).grams - sizes.get(b).grams,
  );
  const activeSize = listing
    ? (catalogSizes.find((key) => String(key) === params.get("size")) ?? null)
    : null;
  const result = listing
    ? productPage(filtered, activeSize, params.get("page"))
    : null;
  const displayedProducts = result
    ? result.rows
    : catalogPage
      ? catalogProducts
      : catalogProducts.slice(0, 3);
  function navigateCatalog(url) {
    if (url !== window.location.pathname + window.location.search)
      window.history.pushState(null, "", url);
    document.getElementById("collection")?.scrollIntoView({ block: "start" });
  }
  const home = catalogPage ? "/" : "";
  const preferred = previewSizes.filter((size) => catalogSizes.includes(size));
  const storySizes = [
    ...preferred,
    ...catalogSizes.filter(
      (size) => typeof size === "number" && !preferred.includes(size),
    ),
  ].slice(0, 3);
  const formats = (
    storySizes.length ? storySizes.sort((a, b) => a - b) : previewSizes
  ).map((size) => ({ id: size, size }));

  async function refreshCatalog() {
    const request = ++catalogRequest.current;
    setLoadingCatalog(true);
    try {
      const response = await fetch("/api/catalog/", { cache: "no-store" });
      if (!response.ok) return;
      const items = await response.json();
      if (request === catalogRequest.current) {
        setProducts(items);
      }
    } catch {
      // The last successful catalog remains useful for browsing.
    } finally {
      if (request === catalogRequest.current) setLoadingCatalog(false);
    }
  }

  const stockText = (stock) =>
    stock > 0
      ? interpolate(catalog.stock, { stock: formatNumber(locale, stock) })
      : catalog.soldOut;
  const [size, setSize] = useState(250),
    [cart, setCart] = useState([]),
    [ready, setReady] = useState(false),
    [notice, setNotice] = useState(null),
    [checkout, setCheckout] = useState(false),
    [complete, setComplete] = useState(false),
    [menu, setMenu] = useState(false);
  const drawer = useRef(null),
    cartButton = useRef(null);
  useLayoutEffect(() => {
    // The homepage can still be showing its Suspense fallback when navigation scrolls.
    if (catalogPage || !window.location.hash) return;
    const target = document.getElementById(window.location.hash.slice(1));
    if (target?.matches("main section")) {
      target.scrollIntoView({ behavior: "instant", block: "start" });
    }
  }, [catalogPage]);
  useEffect(() => {
    try {
      setCart(
        normalizeCart(JSON.parse(localStorage.getItem("amlou-cart") || "[]")),
      );
    } catch {}
    setReady(true);
  }, []);
  useEffect(() => {
    if (!products) return;
    setCart((items) => {
      if (!items.some((item) => legacySizes.has(item.id))) return items;
      return normalizeCart(
        items.map((item) => {
          const variant = products
            .find((product) => product.slug === item.id)
            ?.variants.find(
              (variant) => variant.grams === legacySizes.get(item.id),
            );
          return variant ? { ...item, id: variant.id } : item;
        }),
      );
    });
  }, [products, ready]);
  useEffect(() => {
    if (ready)
      try {
        localStorage.setItem("amlou-cart", JSON.stringify(cart));
      } catch {}
  }, [cart, ready]);
  useEffect(() => {
    if (!notice) return;
    const id = setTimeout(() => setNotice(null), 3200);
    return () => clearTimeout(id);
  }, [notice]);
  const count = cart.reduce((sum, item) => sum + item.qty, 0);
  const orderLines = direct ? [direct] : cart;
  const totalCents = orderLines.reduce(
    (sum, item) =>
      sum +
      item.qty * Math.round((variantIndex.get(item.id)?.price ?? 0) * 100),
    0,
  );
  const invalidCart = orderLines.some(
    ({ id, qty }) => !variantIndex.has(id) || variantIndex.get(id).stock < qty,
  );
  function add(variantId, qty = 1) {
    const entry = variantIndex.get(variantId);
    if (!entry?.stock) return;
    const limit = Math.min(cartLimit, entry.stock);
    const item = cart.find((v) => v.id === variantId);
    if (!item && cart.length >= 100) {
      setNotice({ key: "cartFull" });
      return;
    }
    if ((item?.qty ?? 0) + qty > limit) {
      setNotice({
        key: limit === cartLimit ? "limit" : "stockLimit",
        stock: limit,
      });
      return;
    }
    change(variantId, qty, true);
    setNotice({ key: "added", product: entry.product.id });
  }

  async function submitOrder(event) {
    event.preventDefault();
    if (
      submission.current ||
      invalidCart ||
      orderLines.length === 0 ||
      loadingCatalog
    )
      return;
    const form = event.currentTarget;
    const values = new FormData(form);
    const emptyField = ["name", "phone", "address"].find(
      (field) => !values.get(field)?.trim(),
    );
    if (emptyField) {
      setFormError(emptyField);
      form.elements.namedItem(emptyField).focus();
      return;
    }
    if (!phone.safeParse(values.get("phone")).success) {
      setFormError("phone");
      form.elements.namedItem("phone").focus();
      return;
    }
    setFormError(null);
    setQuoteError(null);
    submission.current = true;
    setChecking(true);
    try {
      const payload = {
        name: values.get("name").trim(),
        phone: values.get("phone").trim(),
        address: values.get("address").trim(),
        lines: orderLines.map(({ id, qty }) => ({
          id,
          qty,
          cents: Math.round(variantIndex.get(id).price * 100),
        })),
      };
      // Keep a retry token without writing contact details to browser storage.
      const digest = await crypto.subtle.digest(
        "SHA-256",
        new TextEncoder().encode(JSON.stringify(payload)),
      );
      const fingerprint = Array.from(new Uint8Array(digest)).join("-");
      let previous = attempt.current;
      try {
        previous ??= JSON.parse(sessionStorage.getItem("amlou-checkout"));
      } catch {}
      const requestId =
        previous?.fingerprint === fingerprint
          ? previous.requestId
          : crypto.randomUUID();
      attempt.current = { requestId, fingerprint };
      try {
        sessionStorage.setItem(
          "amlou-checkout",
          JSON.stringify(attempt.current),
        );
      } catch {}
      const response = await fetch("/api/orders/", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...payload, requestId }),
      });
      const receipt = await response.json();
      if (response.status === 409) {
        await refreshCatalog();
        setQuoteError("review");
      } else if (!response.ok || !receipt.reference) {
        setQuoteError("quoteError");
      } else {
        attempt.current = null;
        try {
          sessionStorage.removeItem("amlou-checkout");
          if (!direct) localStorage.removeItem("amlou-cart");
        } catch {}
        setComplete(receipt.reference);
        if (!direct) setCart([]);
        setQuantity(1);
        refreshCatalog();
      }
    } catch {
      setQuoteError("quoteError");
    } finally {
      submission.current = false;
      setChecking(false);
    }
  }
  function openCart(line = null) {
    setDirect(line);
    refreshCatalog();
    setQuoteError(null);
    setCheckout(!!line);
    setComplete(false);
    setFormError(null);
    drawer.current.showModal();
    document.body.style.overflow = "hidden";
  }

  function closeCart() {
    if (submission.current) return;
    drawer.current.close();
    document.body.style.overflow = "";
    (direct ? buyButton : cartButton).current?.focus();
    setDirect(null);
    setCheckout(false);
  }
  function change(id, amount, create = false) {
    if (submission.current) return;
    const limit = Math.min(cartLimit, variantIndex.get(id)?.stock ?? 0);
    if (direct && !create) {
      setDirect((line) => {
        const qty = line.qty + amount;
        return qty < 1 || (amount > 0 && qty > limit) ? line : { ...line, qty };
      });
      return;
    }
    setCart((previous) => {
      const item = previous.find((line) => line.id === id);
      if (!item)
        return create && amount <= limit && previous.length < 100
          ? [...previous, { id, qty: amount }]
          : previous;
      if (amount > 0 && item.qty + amount > limit) return previous;
      return previous
        .map((line) =>
          line.id === id ? { ...line, qty: line.qty + amount } : line,
        )
        .filter((line) => line.qty > 0);
    });
  }
  return (
    <>
      <header className="nav">
        <ActionLink
          className="wordmark"
          href={home + "#"}
          aria-label={header.home}
        >
          <BrandBadge size={80} />
        </ActionLink>
        <nav
          aria-label={header.navigation}
          className={menu ? "nav-links active" : "nav-links"}
        >
          <ActionLink
            href={home + "#fabrication"}
            onClick={() => setMenu(false)}
          >
            {header.making}
          </ActionLink>
          <ActionLink
            href="/products/"
            aria-current={catalogPage ? "page" : undefined}
            onClick={() => setMenu(false)}
          >
            {header.jars}
          </ActionLink>
          <ActionLink
            href={home + "#ingredients"}
            onClick={() => setMenu(false)}
          >
            {header.ingredients}
          </ActionLink>
          <ActionLink href={home + "#rituel"} onClick={() => setMenu(false)}>
            {header.ritual}
          </ActionLink>
        </nav>
        <div className="nav-actions">
          <LanguageSwitcher />
          <span className="nav-origin">{header.origin}</span>
          <button
            ref={cartButton}
            className="cart-button"
            onClick={() => openCart()}
            aria-label={interpolate(header.openCart, {
              count: formatNumber(locale, count),
            })}
          >
            <Bag />
            <span className="cart-count">{formatNumber(locale, count)}</span>
          </button>
          <button
            className="menu-toggle"
            onClick={() => setMenu(!menu)}
            aria-label={menu ? header.close : header.menu}
            aria-expanded={menu}
          >
            {menu ? header.close : header.menu}
          </button>
        </div>
      </header>
      <main>
        {!catalogPage && (
          <>
            <IngredientFilm
              size={
                formats.some((format) => format.size === size)
                  ? size
                  : formats[0].size
              }
              onSizeChange={setSize}
              products={formats}
            />
            <div className="marquee" role="group" aria-label={collection.marqueeLabel}>
              <div className="marquee-track">
                {[0, 1].map((copy) => (
                  <div className="marquee-group" key={copy} aria-hidden={copy === 1}>
                    {collection.messages.map((message) => (
                      <span key={message}>{message}</span>
                    ))}
                  </div>
                ))}
              </div>
            </div>
          </>
        )}
        <section
          id="collection"
          tabIndex={-1}
          className={
            productSlug
              ? "collection section-pad detail-section"
              : "collection section-pad"
          }
        >
          {productSlug ? (
            <ActionLink className="detail-back" href="/products/">
              <span aria-hidden="true">{locale === "ar" ? "→" : "←"}</span>{" "}
              {catalog.viewAll}
            </ActionLink>
          ) : catalogPage ? (
            <div className="catalog-heading">
              <div className="eyebrow">{collection.eyebrow}</div>
              <h1>{catalog.allProducts}</h1>
              {!!categories.length && (
                <div
                  className="size-filters"
                  role="group"
                  aria-label={catalog.category}
                >
                  {[null, ...categories].map((key) => (
                    <button
                      key={key ?? "all"}
                      type="button"
                      aria-pressed={category === key}
                      onClick={() =>
                        navigateCatalog(catalogPageUrl(1, null, key))
                      }
                    >
                      {key ? catalog.categories[key] : catalog.allCategories}
                    </button>
                  ))}
                </div>
              )}
              {!!catalogSizes.length && (
                <div
                  className="size-filters"
                  role="group"
                  aria-label={catalog.size}
                >
                  {[null, ...catalogSizes].map((grams) => (
                    <button
                      key={grams ?? "all"}
                      type="button"
                      aria-pressed={activeSize === grams}
                      onClick={() =>
                        navigateCatalog(catalogPageUrl(1, grams, category))
                      }
                    >
                      {grams === null ? (
                        catalog.allSizes
                      ) : (
                        <bdi>
                          {formatWeight(
                            locale,
                            sizes.get(grams).grams,
                            sizes.get(grams).sizeUnit,
                          )}
                        </bdi>
                      )}
                    </button>
                  ))}
                </div>
              )}
            </div>
          ) : (
            <div className="section-head">
              <div>
                <div className="eyebrow">{collection.eyebrow}</div>
                <h2>
                  {collection.title} <em>{collection.emphasis}</em>
                </h2>
              </div>
              <p>
                {collection.descriptionStart}
                <br />
                {collection.descriptionEnd}
                <br />
                <ActionLink className="catalog-link" href="/products/">
                  {catalog.viewAll}
                </ActionLink>
              </p>
            </div>
          )}
          {!products && (
            <div className="catalog-message" role="status">
              <p>{catalog.loadError}</p>
              <button
                className="button"
                onClick={refreshCatalog}
                disabled={loadingCatalog}
              >
                {loadingCatalog ? (
                  <Spinner label={catalog.loading} />
                ) : (
                  catalog.retry
                )}
              </button>
            </div>
          )}
          {products && (!products.length || (productSlug && !detail)) && (
            <p className="catalog-message" role="status">
              {catalog.empty}
            </p>
          )}
          <div className={productSlug ? "detail-layout" : "product-grid"}>
            {displayedProducts.map((p, i) => {
              if (productSlug && productSlug !== p.slug) return null;
              const selected = p.variants.find(
                (item) => item.id === selection[p.id],
              );
              const variant = detail
                ? (selected ??
                  p.variants.find((item) => item.grams === initialGrams) ??
                  p.variants.find((item) => item.stock > 0) ??
                  p.variants[0])
                : activeSize !== null
                  ? p.variants.find((item) => sizeKey(item) === activeSize)
                  : p.variants.length === 1
                    ? p.variants[0]
                    : selected;
              if (activeSize !== null && !variant) return null;
              const display = variant ?? p.variants[0];
              const photo =
                p.images.find(({ id }) => id === photos[p.id]) ?? p.images[0];
              const title = p["title" + suffix];
              const maxQty = Math.min(cartLimit, variant?.stock ?? 0);
              const qty = Math.min(quantity, maxQty);
              const inCart = detail
                ? (cart.find((line) => line.id === variant?.id)?.qty ?? 0)
                : 0;
              function stepPhoto(delta) {
                const index = p.images.indexOf(photo);
                const next =
                  p.images[(index + delta + p.images.length) % p.images.length];
                setPhotos((old) => ({ ...old, [p.id]: next.id }));
              }
              const href =
                `/products/${p.slug}/` +
                (variant && p.variants.length > 1
                  ? `?size=${variant.grams}`
                  : "");
              const Media = detail ? "div" : ActionLink;
              const mediaProps = detail ? {} : { href, "aria-label": title };
              const gallery = (
                <div className="product-media">
                  <div className="gallery-frame">
                    <Media
                      {...mediaProps}
                      className={`product-image ${jarColors[i % jarColors.length]}`}
                    >
                      {photo ? (
                        <ProductPhoto
                          image={photo}
                          suffix={suffix}
                          large={!!detail}
                        />
                      ) : (
                        <>
                          <div className="product-circle" />
                          <Almond className="product-almond" />
                          <MiniJar
                            size={display?.grams ?? 250}
                            className={`jar-${i % 3}`}
                          />
                        </>
                      )}
                      {legacySizes.has(p.slug) && (
                        <span className="product-tag">
                          {t.products[p.slug].tag}
                        </span>
                      )}
                      {variant && (
                        <span className="product-weight">
                          <bdi>
                            {formatWeight(
                              locale,
                              variant.grams,
                              variant.sizeUnit,
                            )}
                          </bdi>
                        </span>
                      )}
                    </Media>
                    {photo && (
                      <button
                        type="button"
                        className="photo-expand"
                        aria-haspopup="dialog"
                        aria-label={catalog.expandPhoto + " · " + title}
                        title={catalog.expandPhoto}
                        onClick={() => {
                          setFullPhoto(photo);
                          viewer.current.showModal();
                        }}
                      >
                        <svg
                          viewBox="0 0 24 24"
                          width="21"
                          height="21"
                          aria-hidden="true"
                        >
                          <path
                            d="M9 4H4v5m11-5h5v5M4 15v5h5m11-5v5h-5"
                            fill="none"
                            stroke="currentColor"
                            strokeWidth="2"
                            strokeLinecap="round"
                            strokeLinejoin="round"
                          />
                        </svg>
                      </button>
                    )}
                    {p.images.length > 1 &&
                      [-1, 1].map((delta) => (
                        <button
                          type="button"
                          key={delta}
                          className={
                            delta < 0 ? "photo-arrow prev" : "photo-arrow next"
                          }
                          aria-label={
                            (delta < 0
                              ? catalog.prevPhoto
                              : catalog.nextPhoto) +
                            " · " +
                            title
                          }
                          onClick={() => stepPhoto(delta)}
                        >
                          <svg
                            viewBox="0 0 24 24"
                            width="21"
                            height="21"
                            aria-hidden="true"
                          >
                            <path
                              d="m9 5 7 7-7 7"
                              fill="none"
                              stroke="currentColor"
                              strokeWidth="2"
                              strokeLinecap="round"
                              strokeLinejoin="round"
                            />
                          </svg>
                        </button>
                      ))}
                  </div>
                  {detail && p.images.length > 1 && (
                    <div
                      className="catalog-gallery"
                      role="group"
                      aria-label={catalog.gallery}
                    >
                      {p.images.map((image) => (
                        <button
                          type="button"
                          key={image.id}
                          aria-pressed={photo.id === image.id}
                          onClick={() =>
                            setPhotos((previous) => ({
                              ...previous,
                              [p.id]: image.id,
                            }))
                          }
                        >
                          <Image
                            loader={cloudinaryLoader}
                            src={image.secureUrl}
                            width={image.width}
                            height={image.height}
                            sizes="52px"
                            alt={image["alt" + suffix]}
                          />
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              );
              const price = variant && (
                <span className="price">
                  {variant.compareAtPrice !== null && (
                    <del>
                      <bdi>{formatPrice(locale, variant.compareAtPrice)}</bdi>
                    </del>
                  )}
                  <bdi>{formatPrice(locale, variant.price)}</bdi>
                </span>
              );
              if (detail)
                return (
                  <article className="product-detail" key={p.id}>
                    {gallery}
                    <div className="detail-copy">
                      <div className="eyebrow">{collection.eyebrow}</div>
                      <h1>{title}</h1>
                      <p className="detail-description">
                        {p["description" + suffix]}
                      </p>
                      {variant && (
                        <fieldset className="detail-sizes">
                          <legend>{catalog.size}</legend>
                          <div>
                            {p.variants.map((item) => (
                              <button
                                type="button"
                                key={item.id}
                                aria-pressed={item.id === variant.id}
                                onClick={() => {
                                  setQuantity(1);
                                  setSelection((old) => ({
                                    ...old,
                                    [p.id]: item.id,
                                  }));
                                }}
                              >
                                <bdi>
                                  {formatWeight(
                                    locale,
                                    item.grams,
                                    item.sizeUnit,
                                  )}
                                </bdi>
                                {!item.stock && (
                                  <small>{catalog.soldOut}</small>
                                )}
                              </button>
                            ))}
                          </div>
                        </fieldset>
                      )}
                      <div
                        className="detail-total"
                        aria-live="polite"
                        aria-atomic="true"
                      >
                        {price}
                        <span>
                          {variant ? stockText(variant.stock) : catalog.soldOut}
                        </span>
                      </div>
                      {maxQty > 0 && (
                        <div className="detail-quantity">
                          <span>{catalog.quantity}</span>
                          <div className="quantity">
                            <button
                              type="button"
                              disabled={qty <= 1}
                              onClick={() => setQuantity(qty - 1)}
                              aria-label={interpolate(cartCopy.decrease, {
                                name: title,
                              })}
                            >
                              −
                            </button>
                            <span aria-live="polite">
                              {formatNumber(locale, qty)}
                            </span>
                            <button
                              type="button"
                              disabled={qty >= maxQty}
                              onClick={() => setQuantity(qty + 1)}
                              aria-label={interpolate(cartCopy.increase, {
                                name: title,
                              })}
                            >
                              +
                            </button>
                          </div>
                          <strong aria-live="polite">
                            <bdi>
                              {formatPrice(locale, qty * variant.price)}
                            </bdi>
                          </strong>
                        </div>
                      )}
                      <div className="detail-actions">
                        <button
                          ref={buyButton}
                          className="button primary detail-add"
                          onClick={() => openCart({ id: variant.id, qty })}
                          disabled={!qty}
                        >
                          {catalog.buyNow}
                        </button>
                        <button
                          className="button detail-add detail-bag"
                          onClick={() => add(variant.id, qty)}
                          disabled={!qty || inCart + qty > maxQty}
                        >
                          {collection.add} <Bag size={20} />
                        </button>
                      </div>
                      {qty > 0 && inCart + qty > maxQty && (
                        <p className="demo-note" role="status">
                          {interpolate(catalog.cartRoom, {
                            count: formatNumber(
                              locale,
                              Math.max(0, maxQty - inCart),
                            ),
                          })}
                        </p>
                      )}
                      <p className="demo-note">{formCopy.payment}</p>
                    </div>
                  </article>
                );
              return (
                <article className="product" key={p.id}>
                  {gallery}
                  <div className="product-info">
                    <div>
                      <h3>
                        <ActionLink href={href}>{title}</ActionLink>
                      </h3>
                      <p>{p["description" + suffix]}</p>
                    </div>
                    {price}
                  </div>
                  {activeSize === null && !!p.variants.length && (
                    <label className="catalog-size">
                      {catalog.size}
                      <select
                        value={variant?.id ?? ""}
                        onChange={(event) =>
                          setSelection((old) => ({
                            ...old,
                            [p.id]: event.target.value,
                          }))
                        }
                      >
                        {!!(p.variants.length > 1) && (
                          <option value="">{catalog.size}</option>
                        )}
                        {p.variants.map((item) => (
                          <option key={item.id} value={item.id}>
                            {formatWeight(locale, item.grams, item.sizeUnit)} ·{" "}
                            {formatPrice(locale, item.price)} ·{" "}
                            {stockText(item.stock)}
                          </option>
                        ))}
                      </select>
                    </label>
                  )}
                  <p className="catalog-stock">
                    {variant
                      ? stockText(variant.stock)
                      : !display
                        ? catalog.soldOut
                        : ""}
                  </p>
                  <button
                    className="product-add"
                    onClick={() => add(variant?.id)}
                    disabled={!variant?.stock}
                  >
                    {collection.add} <span>+</span>
                  </button>
                </article>
              );
            })}
          </div>
          {result && (
            <ProductPagination
              page={result.page}
              pages={result.pages}
              href={(page) => catalogPageUrl(page, activeSize, category)}
              navigate={navigateCatalog}
            />
          )}
          {!productSlug && <p className="demo-note">{formCopy.payment}</p>}
        </section>
        {!catalogPage && (
          <>
            <section id="ingredients" className="ingredients section-pad">
              <div className="ingredient-intro">
                <div className="eyebrow">{ingredients.eyebrow}</div>
                <h2>
                  {ingredients.title}
                  <br />
                  <em>{ingredients.emphasis}</em>
                </h2>
                <p>{ingredients.description}</p>
                <div className="ingredient-signature">
                  {ingredients.signature}
                </div>
              </div>
              <div className="ingredient-list">
                <article>
                  <div className="ingredient-icon almond-icon">
                    <Almond />
                  </div>
                  <div>
                    <h3>{ingredients.almond}</h3>
                    <p>{ingredients.almondDescription}</p>
                  </div>
                  <span>01</span>
                </article>
                <article>
                  <div className="ingredient-icon oil-icon">
                    <svg viewBox="0 0 90 100" fill="none" aria-hidden="true">
                      <path
                        d="M45 10C41 33 19 47 19 65a26 26 0 0 0 52 0C71 47 49 33 45 10Z"
                        stroke="currentColor"
                        strokeWidth="1.5"
                      />
                      <path
                        d="M31 64c0 9 4 14 11 16"
                        stroke="currentColor"
                        strokeWidth="1.5"
                      />
                    </svg>
                  </div>
                  <div>
                    <h3>{ingredients.oil}</h3>
                    <p>{ingredients.oilDescription}</p>
                  </div>
                  <span>02</span>
                </article>
                <article>
                  <div className="ingredient-icon honey-icon">
                    <svg
                      viewBox="0 0 90 100"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="1.5"
                      aria-hidden="true"
                    >
                      <path d="m45 13 20 12v24L45 61 25 49V25L45 13Zm0 48v24M25 49 5 61v24l20 12 20-12 20 12 20-12V61L65 49" />
                      <path d="m45 61 20 12 20-12M25 49v24L5 85m20-12 20 12m20-12v24" />
                    </svg>
                  </div>
                  <div>
                    <h3>{ingredients.honey}</h3>
                    <p>{ingredients.honeyDescription}</p>
                  </div>
                  <span>03</span>
                </article>
              </div>
            </section>
            <section id="rituel" className="ritual">
              <Image
                className="ritual-art"
                src="/images/ritual-mint-tea.png"
                alt={ritual.artLabel}
                width={1672}
                height={941}
                sizes="(max-width: 1050px) 100vw, 54vw"
              />
              <div className="ritual-copy">
                <div className="eyebrow">{ritual.eyebrow}</div>
                <h2>
                  {ritual.title}
                  <br />
                  <em>{ritual.emphasis}</em>
                </h2>
                <p>{ritual.description}</p>
                <p>{ritual.suggestion}</p>
                <ActionLink className="text-link" href="#collection">
                  {ritual.cta} <span>+</span>
                </ActionLink>
              </div>
            </section>
            <section className="closing">
              <span aria-hidden="true">{t.film.packaging.brand}</span>
              <h2>
                {ritual.closingTitle}
                <br />
                <em>{ritual.closingEmphasis}</em>
              </h2>
              <ActionLink className="button light" href="#collection">
                {ritual.closingCta} <Bag size={18} />
              </ActionLink>
            </section>
          </>
        )}
      </main>
      <footer>
        <div className="footer-main">
          <ActionLink className="wordmark" href={home + "#"}>
            <BrandBadge size={148} />
          </ActionLink>
          <p>
            {footer.ingredients}
            <br />
            {footer.tagline}
          </p>
          <div>
            <ActionLink href="/products/">{footer.collection}</ActionLink>
            <ActionLink href={home + "#ingredients"}>
              {header.ingredients}
            </ActionLink>
            <ActionLink href={home + "#rituel"}>{header.ritual}</ActionLink>
          </div>
          <span className="footer-ar">{footer.signature}</span>
        </div>
        <div className="footer-bottom">
          <span>
            <bdi>© {new Date().getFullYear()} Amlou</bdi> · {footer.copyright}
          </span>
          <span>{footer.credit}</span>
          <button onClick={() => setNotice({ key: "privacy" })}>
            {footer.privacy}
          </button>
        </div>
      </footer>
      <a
        className="whatsapp-contact"
        href="https://wa.me/212614434114"
        target="_blank"
        rel="noopener noreferrer"
        aria-label={footer.whatsapp}
        title={footer.whatsapp}
      >
        <svg width="32" height="32" viewBox="0 0 32 32" aria-hidden="true">
          <path fill="none" stroke="currentColor" strokeWidth="2.2"
            d="M4 28l1.8-6.2A12 12 0 1 1 10 26.3Z" />
          <path fill="currentColor"
            d="M12 9c.5 0 .7.2.9.7l1.3 3.1c.2.5-.1.9-.5 1.4l-.8 1c-.2.3-.1.5.1.8a11 11 0 0 0 5 4c.4.2.6.1.9-.2l1.5-1.8c.2-.3.5-.4.9-.2l3 1.5c.4.2.5.4.4.9-.2 2.2-2.3 3.5-4.5 3.1-4.6-.9-8.6-4.4-10.7-8.3-1.2-2.3-.6-4.5.9-5.7.4-.3 1-.3 1.6-.3Z" />
        </svg>
      </a>
      <div className="toast" role="status" aria-live="polite">
        {notice && (
          <span>
            <span aria-hidden="true">✓</span>{" "}
            {notice.key === "privacy"
              ? footer.privacyNotice
              : notice.key === "stockLimit"
                ? stockText(notice.stock)
                : notice.key === "cartFull"
                  ? catalog.cartFull
                  : interpolate(cartCopy[notice.key], {
                      name: catalogProducts.find(
                        (product) => product.id === notice.product,
                      )?.["title" + suffix],
                    })}
          </span>
        )}
      </div>
      <dialog
        ref={viewer}
        className="photo-viewer"
        aria-label={catalog.expandPhoto}
        onClose={() => setFullPhoto(null)}
        onClick={(event) => {
          if (event.target === event.currentTarget) event.currentTarget.close();
        }}
      >
        <button
          type="button"
          className="photo-close"
          aria-label={header.close}
          onClick={() => viewer.current.close()}
        >
          <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true">
            <path
              d="M5 5l14 14M19 5 5 19"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
            />
          </svg>
        </button>
        {fullPhoto && (
          <Image
            loader={cloudinaryLoader}
            src={fullPhoto.secureUrl}
            alt={fullPhoto["alt" + suffix]}
            width={fullPhoto.width}
            height={fullPhoto.height}
            sizes="100vw"
            loading="eager"
          />
        )}
      </dialog>
      <dialog
        ref={drawer}
        className="cart-dialog"
        aria-labelledby="cart-title"
        onCancel={(e) => {
          e.preventDefault();
          closeCart();
        }}
        onClick={(e) => {
          if (e.target === drawer.current) closeCart();
        }}
      >
        <div className="drawer-content">
          <div className="drawer-head">
            <div>
              <span className="eyebrow">{cartCopy.eyebrow}</span>
              <h2 id="cart-title">
                {checkout ? cartCopy.order : cartCopy.basket}{" "}
                {!complete && (
                  <small>
                    <bdi>({formatNumber(locale, direct?.qty ?? count)})</bdi>
                  </small>
                )}
              </h2>
            </div>
            <div className="drawer-actions">
              <LanguageSwitcher />
              <button
                className="close-button"
                onClick={closeCart}
                aria-label={direct ? catalog.backProduct : cartCopy.close}
              >
                ×
              </button>
            </div>
          </div>
          {loadingCatalog && !complete && !checking && (
            <Spinner label={catalog.loading} />
          )}
          {complete ? (
            <div className="order-complete">
              <span>✳</span>
              <h3>
                {cartCopy.completeTitle}
                <br />
                {cartCopy.completeEmphasis}
              </h3>
              <strong dir="ltr">{complete}</strong>
              <p>{cartCopy.completeDescription}</p>
              <button className="button primary" onClick={closeCart}>
                {cartCopy.continueVisit}
              </button>
            </div>
          ) : orderLines.length === 0 ? (
            <div className="empty-cart">
              <Bag size={48} />
              <h3>{cartCopy.emptyTitle}</h3>
              <p>{cartCopy.emptyDescription}</p>
              <button
                className="button primary"
                onClick={() => {
                  closeCart();
                  document
                    .getElementById("collection")
                    .scrollIntoView({ behavior: "smooth" });
                }}
              >
                {cartCopy.discover}
              </button>
            </div>
          ) : (
            <>
              <div className="cart-items">
                {orderLines.map((v) => {
                  const p = variantIndex.get(v.id);
                  const name = p?.product["title" + suffix] ?? catalog.unknown;
                  return (
                    <div className="cart-item" key={v.id}>
                      <div className={`cart-thumbnail ${p?.color ?? "sand"}`}>
                        {p?.product.images[0] ? (
                          <ProductPhoto
                            image={p.product.images[0]}
                            suffix={suffix}
                          />
                        ) : (
                          <MiniJar size={p?.grams ?? 250} />
                        )}
                      </div>
                      <div className="cart-item-description">
                        <h3>{name}</h3>
                        {p && (
                          <p>
                            <bdi>
                              {formatWeight(locale, p.grams, p.sizeUnit)}
                            </bdi>{" "}
                            · <bdi>{formatPrice(locale, p.price)}</bdi>
                          </p>
                        )}
                        {!p && (
                          <p role="status">
                            {products ? catalog.unavailable : catalog.loadError}
                          </p>
                        )}
                        {p && v.qty > p.stock && (
                          <p role="status">
                            {interpolate(catalog.insufficient, {
                              stock: formatNumber(locale, p.stock),
                            })}
                          </p>
                        )}
                        <div className="quantity">
                          <button
                            disabled={checking || (!!direct && v.qty <= 1)}
                            onClick={() => change(v.id, -1)}
                            aria-label={interpolate(cartCopy.decrease, {
                              name,
                            })}
                          >
                            −
                          </button>
                          <span>{formatNumber(locale, v.qty)}</span>
                          <button
                            onClick={() => change(v.id, 1)}
                            disabled={
                              checking ||
                              !p ||
                              v.qty >= Math.min(cartLimit, p.stock)
                            }
                            aria-label={interpolate(cartCopy.increase, {
                              name,
                            })}
                          >
                            +
                          </button>
                        </div>
                      </div>
                      <div className="item-end">
                        {p && (
                          <b>
                            <bdi>{formatPrice(locale, p.price * v.qty)}</bdi>
                          </b>
                        )}
                        {!direct && (
                          <button
                            className="remove-button"
                            disabled={checking}
                            onClick={() =>
                              setCart((prev) =>
                                prev.filter((item) => item.id !== v.id),
                              )
                            }
                          >
                            {cartCopy.remove}
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
              <div className="cart-total">
                <span>{cartCopy.subtotal}</span>
                <strong>
                  <bdi>{formatPrice(locale, totalCents / 100)}</bdi>
                </strong>
              </div>
              <p className="cart-shipping">
                {cartCopy.shipping} {catalog.reservation}
              </p>
              {quoteError && (
                <p className="checkout-error" role="alert">
                  {catalog[quoteError]}
                </p>
              )}
              {checkout ? (
                <form
                  className="checkout-form"
                  noValidate
                  onSubmit={submitOrder}
                  onInput={(event) => {
                    if (event.target.name === formError) setFormError(null);
                  }}
                >
                  <p className="checkout-banner">{formCopy.banner}</p>
                  <label>
                    {formCopy.name}
                    <input
                      readOnly={checking}
                      name="name"
                      aria-invalid={formError === "name" || undefined}
                      aria-describedby={
                        formError === "name" ? "checkout-error" : undefined
                      }
                      dir="auto"
                      placeholder={formCopy.namePlaceholder}
                      required
                      autoComplete="name"
                      maxLength={120}
                    />
                    {formError === "name" && (
                      <span
                        id="checkout-error"
                        className="checkout-error"
                        role="alert"
                      >
                        {formCopy.nameRequired}
                      </span>
                    )}
                  </label>
                  <label>
                    {formCopy.phone}
                    <input
                      readOnly={checking}
                      name="phone"
                      aria-invalid={formError === "phone" || undefined}
                      aria-describedby={
                        formError === "phone" ? "checkout-error" : undefined
                      }
                      type="tel"
                      dir="ltr"
                      placeholder="06 00 00 00 00"
                      required
                      autoComplete="tel"
                      maxLength={25}
                    />
                    {formError === "phone" && (
                      <span
                        id="checkout-error"
                        className="checkout-error"
                        role="alert"
                      >
                        {formCopy.phoneRequired}
                      </span>
                    )}
                  </label>
                  <label>
                    {formCopy.address}
                    <textarea
                      readOnly={checking}
                      name="address"
                      aria-invalid={formError === "address" || undefined}
                      aria-describedby={
                        formError === "address" ? "checkout-error" : undefined
                      }
                      dir="auto"
                      placeholder={formCopy.addressPlaceholder}
                      required
                      autoComplete="street-address"
                      maxLength={400}
                    />
                    {formError === "address" && (
                      <span
                        id="checkout-error"
                        className="checkout-error"
                        role="alert"
                      >
                        {formCopy.addressRequired}
                      </span>
                    )}
                  </label>
                  <div className="payment-option">
                    {formCopy.payment}{" "}
                    <bdi>{formatPrice(locale, totalCents / 100)}</bdi>
                  </div>
                  <button
                    className="button primary"
                    type="submit"
                    disabled={checking || loadingCatalog || invalidCart}
                  >
                    {checking ? (
                      <Spinner label={catalog.checking} />
                    ) : (
                      formCopy.submit
                    )}
                  </button>
                  <button
                    className="back-button"
                    type="button"
                    disabled={checking}
                    onClick={() => {
                      if (direct) return closeCart();
                      setFormError(null);
                      setCheckout(false);
                    }}
                  >
                    {direct ? catalog.backProduct : formCopy.back}
                  </button>
                </form>
              ) : (
                <>
                  <button
                    className="button primary checkout-button"
                    disabled={invalidCart || checking}
                    onClick={() => setCheckout(true)}
                  >
                    {cartCopy.checkout} <Bag size={18} />
                  </button>
                  <button className="back-button" onClick={closeCart}>
                    {cartCopy.continueShopping}
                  </button>
                </>
              )}
            </>
          )}
        </div>
      </dialog>
    </>
  );
}
