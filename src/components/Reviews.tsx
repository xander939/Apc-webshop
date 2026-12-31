import { formatRating, formatReviewAuthor, formatReviewCount, googleMapsSearchUrl, loadReviews } from "../services/reviews";
import type { ReviewHighlight, SiteContent } from "../data/types";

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

function fiveStarHighlights(highlights: ReviewHighlight[] | undefined): ReviewHighlight[] {
  return (highlights ?? []).filter(
    (item) => item.rating === 5 && item.text.trim().length > 0 && item.author.trim().length > 0,
  );
}

export function ReviewsStrip({ site }: { site: SiteContent }) {
  const reviews = loadReviews(site);
  const score = `${formatRating(reviews.combinedRating)} / 5`;
  const highlights = fiveStarHighlights(reviews.highlights);
  return (
    <>
      <p className="reviews-strip wrap">
        <Stars rating={reviews.combinedRating} label={`${formatRating(reviews.combinedRating)} van 5 sterren`} />
        <strong>{score}</strong>
        <span className="reviews-sep" aria-hidden="true">
          ·
        </span>
        <span className="reviews-full">{reviews.summary}</span>
        <span className="reviews-short">{formatReviewCount(reviews.combinedCount)} reviews</span>
        <span className="reviews-sep" aria-hidden="true">
          ·
        </span>
        <a href={googleMapsSearchUrl(reviews.mapsQuery)} target="_blank" rel="noreferrer">
          {reviews.googleLinkLabel}
        </a>
      </p>
      {highlights.length > 0 ? (
        <div className="review-highlights wrap" aria-label="Google-reviews">
          {highlights.map((item) => (
            <figure className="review-highlight" key={`${item.author}-${item.text}`}>
              <Stars rating={5} label="5 van 5 sterren" />
              <blockquote>{item.text}</blockquote>
              <figcaption>
                {formatReviewAuthor(item.author)}
                {item.store.trim() ? ` · ${item.store.trim()}` : ""}
              </figcaption>
            </figure>
          ))}
        </div>
      ) : null}
    </>
  );
}
