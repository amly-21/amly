"use client";
import Image from "next/image";
import { useLanguage } from "../i18n/LanguageProvider";
import { formatPrice, formatWeight } from "../i18n/locale";
import { whatsappUrl } from "../lib/whatsapp";
import WhatsAppIcon from "./WhatsAppIcon";
import { ActionLink, Spinner } from "./Loading";
import FAQ from "./FAQ";
import "./home.css";

import { FavoriteButton, ProductPhoto } from "./ProductPreview";
const icons = {
  bag: "M4 7h16l1 14H3L4 7ZM9 9V5a3 3 0 0 1 6 0v4",
  leaf: "M4 20 16 8M6 17C1 7 12 4 21 3c-1 9-3 19-15 14Z",
  truck:
    "M2 5h12v12H8M4 17H2v-5m12-4h4l4 5v4h-2m-4 0h-2M1 9h7M1 12h5M8 18a2 2 0 1 1-4 0 2 2 0 1 1 4 0m12 0a2 2 0 1 1-4 0 2 2 0 1 1 4 0",
  cash: "M8 3h14v9H8ZM1 17h4l4-3h6q3 1 0 3h-4m4 0 6-2q3 0 1 2l-8 4H1Zm16-9.5a2 2 0 1 1-4 0 2 2 0 1 1 4 0",
  hand: "M3 21v-9l4-3v10m0-6 5-6V2q4 0 3 7h5q2 0 1 4l-2 7H7",
  medal:
    "M19 9a7 7 0 1 1-14 0 7 7 0 1 1 14 0ZM8 15l-2 7 6-3 6 3-2-7M9 9l2 2 4-4",
  plant: "M12 22V11m0 6Q2 18 2 9q10 0 10 8Zm0-5Q12 3 22 3q0 9-10 9Z",
  grid: "M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z",
};
function Icon({ name }) {
  if (name === "chat") return <WhatsAppIcon size={35} />;
  return (
    <svg
      aria-hidden="true"
      width="22"
      height="22"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.45"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d={icons[name]} />
    </svg>
  );
}
function Title({ children, note }) {
  return (
    <div className="home-heading">
      <h2>{children}</h2>
      <p>{note}</p>
    </div>
  );
}
function Pick({ product, add }) {
  const { locale, t } = useLanguage();
  const title = locale === "ar" ? product.titleAr : product.titleFr;
  const v =
    product.variants.find((item) => item.stock > 0) ?? product.variants[0];
  const href =
    "/products/" + product.slug + "/" + (v ? "?size=" + v.grams : "");
  const image = product.images[0];
  return (
    <article className="home-pick">
      <ActionLink href={href} className="home-cover" aria-label={title}>
        {image && <ProductPhoto image={image} suffix={locale === "ar" ? "Ar" : "Fr"} />}
      </ActionLink>
      <FavoriteButton product={product} title={title} />
      <div className="home-info">
        <h3>
          <ActionLink href={href}>{title}</ActionLink>
        </h3>
        {v && (
          <>
            <strong>{money(locale, t, v.price)}</strong>
            <bdi>{formatWeight(locale, v.grams, v.sizeUnit)}</bdi>
          </>
        )}
        <button
          className="home-btn"
          disabled={!v?.stock}
          onClick={() => add(v.id)}
        >
          <Icon name="bag" />
          {v?.stock ? t.collection.add : t.catalog.soldOut}
        </button>
      </div>
    </article>
  );
}
function money(locale, t, price) {
  return formatPrice(locale, price).replace(
    t.film.packaging.currency,
    t.catalog.currency,
  );
}
export default function HomePage({ products, add, retry, loading }) {
  const { locale, t } = useLanguage();
  const c = t.home;
  const items = products ?? [];
  const picks = [...items]
    .sort((a, b) => Number(b.featured) - Number(a.featured))
    .slice(0, 4);
  return (
    <div className="home-store">
      <section className="home-intro">
        <div>
          <h1>
            {c.title} <em>{c.emphasis}</em>
          </h1>
          <p>{c.intro}</p>
          <div className="home-actions">
            <ActionLink className="home-btn" href="/products/">
              <Icon name="bag" />
              {c.shop}
            </ActionLink>
            <a href="#fabrication" className="home-btn outline">
              <Icon name="leaf" />
              {c.explore}
            </a>
          </div>
        </div>
        <Image
          src="/images/home-0.webp"
          width={800}
          height={600}
          alt=""
          preload
          sizes="(max-width:760px) 92vw,46vw"
        />
      </section>
      <div className="home-service">
        {["hand", "cash", "truck", "chat"].map((name, i) => {
          const content = (
            <>
              <Icon name={name} />
              {c.service[i]}
            </>
          );
          return i === 3 ? (
            <a key={name} href={whatsappUrl} rel="noreferrer" target="_blank">
              {content}
            </a>
          ) : (
            <div key={name}>{content}</div>
          );
        })}
      </div>
      <section className="pairings" id="rituel">
        <div
          className="pairings-photo"
          role="img"
          aria-label={c.pairings.map(([name]) => name).join(", ")}
        />
        <div className="pairings-copy">
          <h2>{c.pairTitle}</h2>
          <ul>
            {c.pairings.map(([name, serving]) => (
              <li key={name}>
                <span className="pairing-art" aria-hidden="true" />
                <strong>{name}</strong>
                <span>{serving}</span>
              </li>
            ))}
          </ul>
          <ActionLink href="/products/">
            <span>{c.pairLink}</span>
            <span aria-hidden="true">{locale === "ar" ? "←" : "→"}</span>
          </ActionLink>
        </div>
      </section>
      <section id="ingredients">
        <Title note={c.selection}>{c.discover}</Title>
        <div className="home-types">
          {[
            ["AMLOU", "mix"],
            ["HONEY", "honey"],
            ["OIL", "argan"],
          ].map(([category, image]) => (
            <ActionLink key={category} href={"/products/?category=" + category}>
              <Image
                src={"/images/film-" + image + ".webp"}
                alt=""
                fill
                sizes="(max-width:760px) 31vw,30vw"
              />
              <span>{t.catalog.categories[category]}</span>
            </ActionLink>
          ))}
        </div>
      </section>
      <section id="collection">
        <Title note={c.picks}>{c.favorites}</Title>
        {!products ? (
          <p role="status">
            {t.catalog.loadError}{" "}
            <button onClick={retry} disabled={loading}>
              {loading ? <Spinner label={t.catalog.loading} /> : t.catalog.retry}
            </button>
          </p>
        ) : !items.length ? (
          <p>{t.catalog.empty}</p>
        ) : (
          <div className="home-four">
            {picks.map((product) => (
              <Pick key={product.id} product={product} add={add} />
            ))}
          </div>
        )}
        <ActionLink className="home-btn all-products" href="/products/">
          <Icon name="grid" />
          {t.catalog.allProducts}
        </ActionLink>
      </section>
      <section>
        <Title note={c.whyText}>{c.why}</Title>
        <div className="home-four home-values">
          {c.values.map(([heading, note], i) => (
            <div key={heading}>
              <Icon name={["leaf", "medal", "plant", "truck"][i]} />
              <h3>{heading}</h3>
              <p>{note}</p>
            </div>
          ))}
        </div>
      </section>
      <section id="fabrication" className="preparation">
        <Image
          src="/images/almond-mill.webp"
          width={2172}
          height={724}
          sizes="(max-width:760px) 180vw, 92vw"
          alt=""
        />
        <div>
          <span>{c.preparation}</span>
          <h2>{c.texture}</h2>
          <p>{c.method}</p>
        </div>
      </section>
      <section className="home-faq" id="faq">
        <Title note={<ActionLink href="/contact/#faq">{c.help}</ActionLink>}>
          {t.contact.faq}
        </Title>
        <FAQ items={[0, 3, 2, 8].map((index) => t.contact.items[index])} />
        <a
          href={whatsappUrl}
          target="_blank"
          rel="noreferrer"
          className="home-btn outline"
        >
          <WhatsAppIcon size={20} />
          {c.chat}
        </a>
      </section>
    </div>
  );
}
