import { useLanguage } from "../i18n/LanguageProvider";
import { formatWeight } from "../i18n/locale";
import { catalogPageUrl } from "../lib/pagination";

export default function CatalogToolbar({
  categories,
  category,
  sizes,
  activeSize,
  sort,
  navigate,
}) {
  const {
    locale,
    t: { catalog: c },
  } = useLanguage();
  return (
    <>
      <div className="shop-banner">
        <div>
          <h1>{c.allProducts}</h1>
          <p>{c.subtitle}</p>
        </div>
      </div>
      <div className="shop-tools">
        <div className="shop-categories" role="group" aria-label={c.category}>
          {[null, ...categories].map((key) => (
            <button
              key={key ?? "all"}
              type="button"
              aria-pressed={category === key}
              onClick={() => navigate(catalogPageUrl(1, null, key, sort))}
            >
              {key ? c.categories[key] : c.all}
            </button>
          ))}
        </div>
        <div className="shop-selects">
          <label>
            <svg
              width="21"
              height="21"
              viewBox="0 0 24 24"
              stroke="currentColor"
              fill="none"
              aria-hidden="true"
            >
              <path d="M2 5h10m4 0h6M2 12h4m4 0h12M2 19h13m4 0h3" />
              <circle cx="14" cy="5" r="2" />
              <circle cx="8" cy="12" r="2" />
              <circle cx="17" cy="19" r="2" />
            </svg>
            <select
              value={sort}
              aria-label={c.sort}
              onChange={(e) =>
                navigate(
                  catalogPageUrl(1, activeSize, category, e.target.value),
                )
              }
            >
              <option value="">{c.sort}</option>
              <option value="asc">{c.asc}</option>
              <option value="desc">{c.desc}</option>
            </select>
          </label>
          <label>
            <select
              value={activeSize ?? ""}
              aria-label={c.size}
              onChange={(e) =>
                navigate(catalogPageUrl(1, e.target.value, category, sort))
              }
            >
              <option value="">
                {activeSize === null ? c.format : c.allSizes}
              </option>
              {sizes.map(({ key, grams, sizeUnit }) => (
                <option key={key} value={key}>
                  {formatWeight(locale, grams, sizeUnit)}
                </option>
              ))}
            </select>
          </label>
        </div>
      </div>
    </>
  );
}
