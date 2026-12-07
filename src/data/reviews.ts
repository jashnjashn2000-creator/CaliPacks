/**
 * Homepage reviews.
 *
 * Paste real reviews below when you have them. Copy the words from Google.
 * Do not invent a rating, a review count, or review text.
 *
 * Until this array has entries, the homepage shows a link to the Google
 * Business Profile (and Trustpilot) and does not show stars or quotes.
 */
export interface Review {
  /** Name as it appears on the review. */
  name: string;
  /** The review text, copied exactly. */
  text: string;
  /** Star rating from the review, 1 to 5. Omit if you do not have it. */
  rating?: number;
}

export const reviews: Review[] = [
  // { name: "First name", text: "Paste the review here.", rating: 5 },
];

/**
 * Overall Google rating. Leave null until you copy the real score and count
 * from the Google Business Profile. Do not guess.
 */
export const googleRating: { score: number; count: number } | null = null;
