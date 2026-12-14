import { useEffect, useMemo, useState } from 'react';
import { CheckCircle2, MessageSquarePlus, Star, X } from 'lucide-react';
import type { SubmitReviewPayload } from '../lib/sadhanaApi.ts';
import {
  validateRealFullName,
  validateRealMobileNumber,
} from '../lib/validation.ts';
import type { AuthUser, MenuItem, Review } from '../types/sadhana.ts';

interface ReviewsSectionProps {
  reviews: Review[];
  menu: MenuItem[];
  authUser: AuthUser | null;
  onSubmitReview: (payload: SubmitReviewPayload) => Promise<void>;
  onSelectDish?: (dish: MenuItem) => void;
}

const ORDER_MODES: Array<'Dine-in' | 'Takeaway' | 'Delivery'> = [
  'Dine-in',
  'Takeaway',
  'Delivery',
];

const RATING_LABELS: Record<1 | 2 | 3 | 4 | 5, string> = {
  5: '5 · Loved it',
  4: '4 · Very good',
  3: '3 · Good',
  2: '2 · Fair',
  1: '1 · Needs work',
};

function StarRow({
  rating,
  size = 'sm',
}: {
  rating: number;
  size?: 'sm' | 'md';
}) {
  const iconClass = size === 'md' ? 'w-5 h-5' : 'w-4 h-4';
  return (
    <span
      className="inline-flex items-center gap-0.5"
      aria-label={`${rating} out of 5 stars`}
    >
      {([1, 2, 3, 4, 5] as const).map((star) => {
        const filled = star <= Math.round(rating);
        return (
          <Star
            key={star}
            className={`${iconClass} ${
              filled
                ? 'text-gold-deep fill-gold'
                : 'text-hairline-strong fill-transparent'
            }`}
            strokeWidth={1.75}
          />
        );
      })}
    </span>
  );
}

export function ReviewsSection({
  reviews,
  menu,
  authUser,
  onSubmitReview,
  onSelectDish,
}: ReviewsSectionProps) {
  const [dishFilter, setDishFilter] = useState<string>('all');
  const [showAll, setShowAll] = useState(false);
  const [formOpen, setFormOpen] = useState(false);

  // Review composer state
  const [authorName, setAuthorName] = useState(authUser?.name ?? '');
  const [authorPhone, setAuthorPhone] = useState(authUser?.phone ?? '');
  const [rating, setRating] = useState<1 | 2 | 3 | 4 | 5>(5);
  const [selectedDishId, setSelectedDishId] = useState<string>('');
  const [orderMode, setOrderMode] = useState<'Dine-in' | 'Takeaway' | 'Delivery'>(
    'Takeaway',
  );
  const [comment, setComment] = useState('');
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (authUser?.name && !authorName.trim()) {
      setAuthorName(authUser.name);
    }
    if (authUser?.phone && !authorPhone.trim()) {
      setAuthorPhone(authUser.phone);
    }
  }, [authUser, authorName, authorPhone]);

  const dishById = useMemo(() => {
    const map = new Map<number, MenuItem>();
    for (const item of menu) {
      map.set(item.id, item);
    }
    return map;
  }, [menu]);

  const stats = useMemo(() => {
    const total = reviews.length;
    if (total === 0) {
      return {
        average: 0,
        total: 0,
        breakdown: [5, 4, 3, 2, 1].map((stars) => ({
          stars,
          count: 0,
          pct: 0,
        })),
      };
    }
    const sum = reviews.reduce((acc, r) => acc + r.rating, 0);
    const counts = new Map<number, number>([
      [5, 0],
      [4, 0],
      [3, 0],
      [2, 0],
      [1, 0],
    ]);
    for (const r of reviews) {
      counts.set(r.rating, (counts.get(r.rating) ?? 0) + 1);
    }
    return {
      average: sum / total,
      total,
      breakdown: [5, 4, 3, 2, 1].map((stars) => {
        const count = counts.get(stars) ?? 0;
        return {
          stars,
          count,
          pct: Math.round((count / total) * 100),
        };
      }),
    };
  }, [reviews]);

  const reviewedDishOptions = useMemo(() => {
    const seen = new Map<number, string>();
    for (const r of reviews) {
      if (r.dishId && r.dishName && !seen.has(r.dishId)) {
        seen.set(r.dishId, r.dishName);
      }
    }
    return Array.from(seen.entries())
      .map(([id, name]) => ({ id, name }))
      .sort((a, b) => a.name.localeCompare(b.name));
  }, [reviews]);

  const filteredReviews = useMemo(() => {
    if (dishFilter === 'all') return reviews;
    if (dishFilter === 'general') return reviews.filter((r) => !r.dishId);
    const dishIdNum = Number(dishFilter);
    return reviews.filter((r) => r.dishId === dishIdNum);
  }, [reviews, dishFilter]);

  const visibleReviews = showAll ? filteredReviews : filteredReviews.slice(0, 6);

  const handleOpenForm = () => {
    if (authUser?.name && !authorName.trim()) {
      setAuthorName(authUser.name);
    }
    if (authUser?.phone && !authorPhone.trim()) {
      setAuthorPhone(authUser.phone);
    }
    setFormError(null);
    setFormOpen((prev) => !prev);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);

    const nameCheck = validateRealFullName(authorName);
    if (!nameCheck.valid) {
      setFormError(nameCheck.error ?? 'Please enter your real full name.');
      return;
    }

    const phoneCandidate = authUser?.phone || authorPhone;
    const phoneCheck = validateRealMobileNumber(phoneCandidate);
    if (!phoneCheck.valid) {
      setFormError(
        phoneCheck.error ?? 'Please enter a valid 10-digit mobile number.',
      );
      return;
    }

    const trimmedComment = comment.trim();
    if (trimmedComment.length < 8) {
      setFormError('Please share at least 8 characters about your experience.');
      return;
    }

    setSubmitting(true);
    try {
      const parsedDishId = selectedDishId ? Number(selectedDishId) : undefined;
      await onSubmitReview({
        authorName: nameCheck.cleaned,
        authorPhone: phoneCheck.digits,
        rating,
        dishId: parsedDishId && Number.isInteger(parsedDishId) ? parsedDishId : undefined,
        orderMode,
        comment: trimmedComment,
      });
      setComment('');
      setRating(5);
      setSelectedDishId('');
      setDishFilter('all');
      setFormOpen(false);
    } catch (err) {
      setFormError(
        err instanceof Error ? err.message : 'Unable to submit review right now.',
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <section
      id="reviews"
      className="py-14 lg:py-20 bg-surface border-t border-hairline"
    >
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
        {/* Section Heading */}
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 pb-8 border-b border-hairline">
          <div>
            <p className="text-xs font-semibold uppercase tracking-widest text-crimson">
              Guestbook &amp; ratings
            </p>
            <h2 className="mt-2 font-display text-3xl sm:text-4xl font-semibold tracking-tight text-ink">
              Diner testimonials &amp; ratings
            </h2>
            <p className="mt-2 text-sm sm:text-base text-ink-secondary max-w-xl">
              Honest feedback from customers dining in, picking up takeaway, or ordering
              fresh across Bengaluru.
            </p>
          </div>

          <button
            type="button"
            onClick={handleOpenForm}
            className="inline-flex items-center justify-center gap-2 px-5 py-2.5 min-h-[44px] rounded-lg bg-crimson text-white text-sm font-semibold hover:bg-crimson-hover transition-colors whitespace-nowrap shrink-0"
          >
            {formOpen ? (
              <>
                <X className="w-4 h-4" />
                <span>Close form</span>
              </>
            ) : (
              <>
                <MessageSquarePlus className="w-4 h-4" />
                <span>Write a review</span>
              </>
            )}
          </button>
        </div>

        {/* Rating Overview + Dish Filter Bar */}
        <div className="mt-8 rounded-xl bg-canvas border border-hairline p-6 sm:p-7 grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
          <div className="lg:col-span-4 flex items-center gap-5">
            <div>
              <p className="font-display text-4xl sm:text-5xl font-semibold text-ink tabular-nums leading-none">
                {stats.total > 0 ? stats.average.toFixed(1) : '—'}
              </p>
              <p className="mt-1.5 text-xs text-ink-muted tabular-nums">
                out of 5.0
              </p>
            </div>
            <div className="border-l border-hairline pl-5">
              <StarRow rating={stats.average} size="md" />
              <p className="mt-1.5 text-sm font-medium text-ink tabular-nums">
                {stats.total} {stats.total === 1 ? 'diner review' : 'diner reviews'}
              </p>
              <p className="text-xs text-ink-secondary">
                Verified customer &amp; walk-in feedback
              </p>
            </div>
          </div>

          <div className="lg:col-span-5 space-y-1.5">
            {stats.breakdown.map((row) => (
              <div
                key={row.stars}
                className="flex items-center gap-3 text-xs text-ink-secondary tabular-nums"
              >
                <span className="w-8 font-medium text-ink shrink-0">
                  {row.stars} ★
                </span>
                <div className="flex-1 h-2 rounded-full bg-surface-muted overflow-hidden border border-hairline">
                  <div
                    className="h-full bg-gold transition-all duration-300"
                    style={{ width: `${row.pct}%` }}
                  />
                </div>
                <span className="w-8 text-right text-ink-muted shrink-0">
                  {row.count}
                </span>
              </div>
            ))}
          </div>

          <div className="lg:col-span-3">
            <label
              htmlFor="reviews-dish-filter"
              className="block text-xs font-semibold text-ink mb-1.5"
            >
              Filter by dish
            </label>
            <select
              id="reviews-dish-filter"
              value={dishFilter}
              onChange={(e) => {
                setDishFilter(e.target.value);
                setShowAll(false);
              }}
              className="w-full h-11 px-3 rounded-lg bg-surface border border-hairline-strong text-sm text-ink focus:outline-none focus:border-crimson"
            >
              <option value="all">All dishes ({reviews.length})</option>
              {reviewedDishOptions.map((opt) => (
                <option key={opt.id} value={String(opt.id)}>
                  {opt.name}
                </option>
              ))}
              {reviews.some((r) => !r.dishId) && (
                <option value="general">General experience</option>
              )}
            </select>
          </div>
        </div>

        {/* Inline Review Composer */}
        {formOpen && (
          <form
            onSubmit={handleSubmit}
            className="mt-6 rounded-xl bg-canvas border border-crimson/25 p-6 sm:p-7 space-y-5"
          >
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-4 border-b border-hairline">
              <div>
                <h3 className="font-display text-xl font-semibold text-ink">
                  Share your feedback
                </h3>
                <p className="text-xs text-ink-secondary mt-0.5">
                  {authUser
                    ? `Posting as signed-in diner (${authUser.name}).`
                    : 'Rate a dish or your visit to Sadhana Foods.'}
                </p>
              </div>
              <span className="text-xs font-semibold text-gold-deep tabular-nums">
                {RATING_LABELS[rating]}
              </span>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div>
                <span className="block text-xs font-semibold text-ink mb-2">
                  Your rating
                </span>
                <div
                  role="radiogroup"
                  aria-label="Star rating"
                  className="inline-flex items-center gap-1.5 bg-surface border border-hairline-strong rounded-lg px-3 h-11"
                >
                  {([1, 2, 3, 4, 5] as const).map((starValue) => {
                    const active = starValue <= rating;
                    return (
                      <button
                        key={starValue}
                        type="button"
                        role="radio"
                        aria-checked={rating === starValue}
                        aria-label={`${starValue} ${starValue === 1 ? 'star' : 'stars'}`}
                        onClick={() => setRating(starValue)}
                        className="p-1 rounded hover:scale-110 transition-transform"
                      >
                        <Star
                          className={`w-5 h-5 ${
                            active
                              ? 'text-gold-deep fill-gold'
                              : 'text-hairline-strong fill-transparent'
                          }`}
                          strokeWidth={1.75}
                        />
                      </button>
                    );
                  })}
                </div>
              </div>

              <div>
                <label
                  htmlFor="review-dish-select"
                  className="block text-xs font-semibold text-ink mb-2"
                >
                  Dish tried <span className="font-normal text-ink-muted">(optional)</span>
                </label>
                <select
                  id="review-dish-select"
                  value={selectedDishId}
                  onChange={(e) => setSelectedDishId(e.target.value)}
                  className="w-full h-11 px-3 rounded-lg bg-surface border border-hairline-strong text-sm text-ink focus:outline-none focus:border-crimson"
                >
                  <option value="">General Sadhana Foods experience</option>
                  {menu.map((dish) => (
                    <option key={dish.id} value={String(dish.id)}>
                      {dish.name}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <span className="block text-xs font-semibold text-ink mb-2">
                  Order mode
                </span>
                <div className="grid grid-cols-3 gap-1.5 h-11 p-1 bg-surface border border-hairline-strong rounded-lg">
                  {ORDER_MODES.map((mode) => (
                    <button
                      key={mode}
                      type="button"
                      onClick={() => setOrderMode(mode)}
                      className={`rounded-md text-xs font-semibold transition-colors ${
                        orderMode === mode
                          ? 'bg-crimson text-white'
                          : 'text-ink-secondary hover:text-ink'
                      }`}
                    >
                      {mode}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div className="space-y-3">
                <div>
                  <label
                    htmlFor="review-author-name"
                    className="block text-xs font-semibold text-ink mb-1.5"
                  >
                    Your full name <span className="text-crimson">*</span>
                  </label>
                  <input
                    id="review-author-name"
                    type="text"
                    maxLength={80}
                    value={authorName}
                    onChange={(e) => setAuthorName(e.target.value)}
                    placeholder="e.g. Ananya Rao"
                    required
                    className="w-full h-11 px-3.5 rounded-lg bg-surface border border-hairline-strong text-sm text-ink focus:outline-none focus:border-crimson"
                  />
                </div>

                {!authUser?.phone && (
                  <div>
                    <label
                      htmlFor="review-author-phone"
                      className="block text-xs font-semibold text-ink mb-1.5"
                    >
                      Mobile number <span className="text-crimson">*</span>
                    </label>
                    <input
                      id="review-author-phone"
                      type="tel"
                      inputMode="numeric"
                      autoComplete="tel"
                      value={authorPhone}
                      onChange={(e) => setAuthorPhone(e.target.value)}
                      placeholder="e.g. 98450 12345"
                      required
                      className="w-full h-11 px-3.5 rounded-lg bg-surface border border-hairline-strong text-sm text-ink focus:outline-none focus:border-crimson tabular-nums"
                    />
                    <p className="mt-1 text-[11px] text-ink-muted">
                      Verified privately · never shown publicly
                    </p>
                  </div>
                )}
              </div>

              <div className="md:col-span-2">
                <div className="flex items-center justify-between mb-1.5">
                  <label
                    htmlFor="review-comment"
                    className="block text-xs font-semibold text-ink"
                  >
                    Your review
                  </label>
                  <span className="text-[11px] text-ink-muted tabular-nums">
                    {comment.trim().length}/420
                  </span>
                </div>
                <textarea
                  id="review-comment"
                  rows={3}
                  maxLength={420}
                  value={comment}
                  onChange={(e) => setComment(e.target.value)}
                  placeholder="Tell fellow diners what stood out — spice balance, portion size, freshness, or service…"
                  required
                  className="w-full p-3.5 rounded-lg bg-surface border border-hairline-strong text-sm text-ink resize-none focus:outline-none focus:border-crimson"
                />
              </div>
            </div>

            {formError && (
              <p className="text-xs font-medium text-crimson" role="alert">
                {formError}
              </p>
            )}

            <div className="flex flex-wrap items-center justify-end gap-3 pt-1">
              <button
                type="button"
                onClick={() => setFormOpen(false)}
                className="px-4 py-2.5 min-h-[42px] rounded-lg border border-hairline-strong bg-surface text-sm font-medium text-ink hover:bg-surface-muted transition-colors"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={submitting}
                className="px-5 py-2.5 min-h-[42px] rounded-lg bg-crimson text-white text-sm font-semibold hover:bg-crimson-hover disabled:opacity-60 transition-colors"
              >
                {submitting ? 'Posting review…' : 'Post review'}
              </button>
            </div>
          </form>
        )}

        {/* Testimonials Grid */}
        {visibleReviews.length === 0 ? (
          <div className="mt-8 py-14 px-6 rounded-xl bg-canvas border border-hairline text-center">
            <p className="font-display text-xl font-semibold text-ink">
              No reviews match this filter yet
            </p>
            <p className="mt-2 text-sm text-ink-muted">
              Be the first diner to review this dish or switch back to all reviews.
            </p>
          </div>
        ) : (
          <div className="mt-8 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {visibleReviews.map((review) => {
              const linkedDish = review.dishId ? dishById.get(review.dishId) : undefined;
              return (
                <article
                  key={review.id}
                  className="rounded-xl bg-canvas border border-hairline p-6 flex flex-col justify-between"
                >
                  <div>
                    <div className="flex items-center justify-between gap-3">
                      <StarRow rating={review.rating} />
                      <span className="text-xs text-ink-muted tabular-nums">
                        {review.dateLabel}
                      </span>
                    </div>

                    {(review.dishName || review.orderMode) && (
                      <p className="mt-3 text-xs text-ink-secondary">
                        {review.dishName &&
                          (linkedDish && onSelectDish ? (
                            <button
                              type="button"
                              onClick={() => onSelectDish(linkedDish)}
                              className="font-semibold text-crimson hover:underline underline-offset-2 text-left"
                            >
                              {review.dishName}
                            </button>
                          ) : (
                            <span className="font-semibold text-ink">
                              {review.dishName}
                            </span>
                          ))}
                        {review.dishName && review.orderMode && (
                          <span aria-hidden="true" className="mx-1.5 text-hairline-strong">
                            ·
                          </span>
                        )}
                        {review.orderMode && <span>{review.orderMode}</span>}
                      </p>
                    )}

                    <p className="mt-3 text-sm text-ink leading-relaxed">
                      “{review.comment}”
                    </p>
                  </div>

                  <div className="mt-5 pt-3.5 border-t border-hairline flex items-center justify-between gap-2 text-xs">
                    <span className="font-semibold text-ink">{review.authorName}</span>
                    {review.verifiedCustomer && (
                      <span className="inline-flex items-center gap-1 font-medium text-forest">
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        <span>Verified diner</span>
                      </span>
                    )}
                  </div>
                </article>
              );
            })}
          </div>
        )}

        {filteredReviews.length > 6 && (
          <div className="mt-8 text-center">
            <button
              type="button"
              onClick={() => setShowAll((prev) => !prev)}
              className="px-5 py-2.5 min-h-[42px] rounded-lg border border-hairline-strong bg-surface text-sm font-semibold text-ink hover:border-crimson hover:text-crimson transition-colors"
            >
              {showAll
                ? 'Show fewer reviews'
                : `Show all ${filteredReviews.length} reviews`}
            </button>
          </div>
        )}
      </div>
    </section>
  );
}
