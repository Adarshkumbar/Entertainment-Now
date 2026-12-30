import type { CSSProperties } from "react";
import { FaRegStar, FaStar, FaStarHalfAlt } from "react-icons/fa";

import "./style.scss";
import { useI18n } from "../../i18n";

type RatingStarsProps = {
  value?: number | null;
  size?: number;
  showValue?: boolean;
  className?: string;
};

/**
 * Read-only star display. The database stores 0.5–10; this renders a familiar
 * 5-star scale (rating / 2) with half-star support.
 */
export default function RatingStars({
  value = 0,
  size = 16,
  showValue = false,
  className = "",
}: RatingStarsProps) {
  const { t } = useI18n();
  const rating = Number(value) || 0;
  const onFive = rating / 2;
  const ratingText = rating
    ? t("rating.outOf10", { rating: rating.toFixed(1) })
    : t("common.notRated");
  const ariaText = rating
    ? t("rating.ratedOutOf10", { rating: rating.toFixed(1) })
    : t("common.notRated");

  return (
    <span
      className={`ratingStars ${className}`}
      style={{ "--star-size": `${size}px` } as CSSProperties}
      title={ratingText}
      aria-label={ariaText}
    >
      {[1, 2, 3, 4, 5].map((star) => {
        const Icon =
          onFive >= star
            ? FaStar
            : onFive >= star - 0.5
            ? FaStarHalfAlt
            : FaRegStar;
        return <Icon key={star} aria-hidden="true" />;
      })}
      {showValue && rating > 0 && (
        <span className="ratingValue">{rating.toFixed(1)}</span>
      )}
    </span>
  );
}
