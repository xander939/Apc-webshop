import { formatRating, formatReviewCount, googleMapsSearchUrl, loadReviews } from "../services/reviews";
import type { SiteContent } from "../data/types";

export function Stars({ rating, label }: { rating: number; label: string }) {
  const fill = Math.max(0, Math.min(100, (rating / 5) * 100));
  return (
    <span className="stars" role="img" aria-label={label}>
      <span className="stars-base" aria-hidden="true">
        ★★★★★
      </span>
      <span className="stars-fill" style={{ width: `${fill}%` }} aria-hidden="true">
        ★★★★★
      </span>
    </span>
  );
}

export function RatingBadge({ site }: { site: SiteContent }) {
  const reviews = loadReviews(site);
  return (
    <a className="rating-badge" href="#reviews">
      <Stars rating={reviews.combinedRating} label={`${formatRating(reviews.combinedRating)} van 5 sterren`} />
      <strong>{formatRating(reviews.combinedRating)} / 5</strong>
      <span>
        {formatReviewCount(reviews.combinedCount)} {reviews.sourceLabel}
      </span>
    </a>
  );
}

export function ReviewsSection({ site }: { site: SiteContent }) {
  const reviews = loadReviews(site);
  return (
    <section className="wrap section reviews" id="reviews">
      <p className="eyebrow">Google-reviews</p>
      <p className="reviews-big">
        {formatRating(reviews.combinedRating)} <span>/ 5</span>
      </p>
      <Stars rating={reviews.combinedRating} label={`${formatRating(reviews.combinedRating)} van 5 sterren`} />
      <p className="reviews-summary">{reviews.summary}</p>
      <a className="reviews-link" href={googleMapsSearchUrl(reviews.mapsQuery)} target="_blank" rel="noreferrer">
        {reviews.googleLinkLabel}
      </a>
    </section>
  );
}
