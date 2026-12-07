import { LOCAL_BUSINESS } from "@/lib/local-business";
import { TrustpilotLink } from "@/components/layout/TrustpilotLink";
import { googleRating, reviews } from "@/data/reviews";

export function ReviewsSection() {
  const googleUrl = LOCAL_BUSINESS.googleBusinessProfileUrl;
  const hasReviews = reviews.length > 0;

  return (
    <section className="py-10 md:py-14" aria-label="Reviews">
      <div className="container-site">
        <div className="rounded-3xl bg-white px-5 py-8 ring-1 ring-black/5 sm:px-8">
          <h2 className="text-3xl text-ink md:text-4xl">Reviews</h2>
          {googleRating ? (
            <p className="mt-3 text-sm font-semibold text-ink">
              Google rating {googleRating.score.toFixed(1)} from {googleRating.count} reviews
            </p>
          ) : (
            <p className="mt-3 max-w-xl text-sm font-medium leading-relaxed text-graphite sm:text-base">
              Read what customers have written on Google. We only show review text here after it is copied from the listing.
            </p>
          )}

          {hasReviews ? (
            <ul className="mt-6 grid gap-4 sm:grid-cols-2">
              {reviews.slice(0, 4).map((review) => (
                <li key={`${review.name}-${review.text.slice(0, 24)}`} className="rounded-2xl bg-cream p-4">
                  <p className="text-sm font-semibold text-ink">
                    {review.name}
                    {review.rating ? <span className="ml-2 text-brand-700">{review.rating} out of 5</span> : null}
                  </p>
                  <p className="mt-2 text-sm leading-relaxed text-graphite">{review.text}</p>
                </li>
              ))}
            </ul>
          ) : null}

          <div className="mt-6 flex flex-wrap items-center gap-x-6 gap-y-3">
            <a
              href={googleUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="btn-primary inline-flex min-h-11 items-center rounded-full px-5 text-sm"
            >
              Read our Google reviews
            </a>
            <TrustpilotLink tone="light" />
          </div>
        </div>
      </div>
    </section>
  );
}
