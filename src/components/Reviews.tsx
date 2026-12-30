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

export function ReviewsStrip({ site }: { site: SiteContent }) {
  const reviews = loadReviews(site);
  const score = `${formatRating(reviews.combinedRating)} / 5`;
  return (
    <p className="reviews-strip wrap">
      <Stars rating={reviews.combinedRating} label={`${formatRating(reviews.combinedRating)} van 5 sterren`} />
      <strong>{score}</strong>
      <span className="reviews-sep" aria-hidden="true">
        ·
      </span>
      <span className="reviews-full">{reviews.summary}</span>
      <span className="reviews-short">{formatReviewCount(reviews.combinedCount)} Google-reviews</span>
      <span className="reviews-sep" aria-hidden="true">
        ·
      </span>
      <a href={googleMapsSearchUrl(reviews.mapsQuery)} target="_blank" rel="noreferrer">
        {reviews.googleLinkLabel}
      </a>
    </p>
  );
}
