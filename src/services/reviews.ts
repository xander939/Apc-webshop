import type { ReviewsConfig, SiteContent } from "../data/types";

/**
 * Ratings are read from site.json today.
 * TODO: when integrations.reviews.provider is "google-places", load the same
 * ReviewsConfig shape from a server route that calls the Google Places API.
 * Keep the API key on the server. Do not put it in site.json or the browser bundle.
 */
export function loadReviews(site: SiteContent): ReviewsConfig {
  return site.reviews;
}

export function googleMapsSearchUrl(query: string): string {
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(query)}`;
}

export function formatRating(rating: number): string {
  return new Intl.NumberFormat("nl-BE", {
    minimumFractionDigits: 1,
    maximumFractionDigits: 1,
  }).format(rating);
}

export function formatReviewCount(count: number): string {
  return new Intl.NumberFormat("nl-BE").format(count);
}

/** First name plus last initial. A name that is already first name plus initial stays as published. */
export function formatReviewAuthor(author: string): string {
  const parts = author.trim().split(/\s+/).filter(Boolean);
  if (parts.length < 2) return author.trim();
  const last = parts[parts.length - 1];
  if (last.length === 1) return `${parts[0]} ${last}`;
  return `${parts[0]} ${last.charAt(0).toUpperCase()}.`;
}
