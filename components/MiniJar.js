import BrandBadge from "./BrandBadge";
import { useLanguage } from "../i18n/LanguageProvider";
import { formatWeight, interpolate } from "../i18n/locale";

export default function MiniJar({ size, className = "" }) {
  const {
    locale,
    t: {
      film: { packaging },
    },
  } = useLanguage();
  const weight = formatWeight(locale, size);
  return (
    <div
      className={`mini-jar ${className}`}
      aria-label={interpolate(packaging.jarLabel, { weight })}
      role="img"
    >
      <div className="mini-lid" />
      <div className="mini-label">
        <small>{packaging.origin}</small>
        <BrandBadge size={64} decorative />
        <span>{packaging.ingredients}</span>
        <i>{packaging.tagline}</i>
        <small>
          <bdi>{weight}</bdi>
        </small>
      </div>
    </div>
  );
}
