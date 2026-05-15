import { useMemo } from 'react';
import { Review, ReviewFilters, DEFAULT_FILTERS } from '@/types';

interface ReviewSectionProps {
  reviews: Review[];
  filters: ReviewFilters;
  onFiltersChange: (filters: ReviewFilters) => void;
  onAnalyze: () => void;
  analyzing: boolean;
  totalReviews: number;
}

function StarRating({ rating }: { rating: number }) {
  return (
    <div className="flex items-center gap-0.5">
      {[1, 2, 3, 4, 5].map((star) => (
        <svg
          key={star}
          className={`w-4 h-4 ${star <= rating ? 'text-yellow-400' : 'text-gray-200'}`}
          fill="currentColor"
          viewBox="0 0 20 20"
        >
          <path d="M9.049 2.927c.3-.921 1.603-.921 1.902 0l1.07 3.292a1 1 0 00.95.69h3.462c.969 0 1.371 1.24.588 1.81l-2.8 2.034a1 1 0 00-.364 1.118l1.07 3.292c.3.921-.755 1.688-1.54 1.118l-2.8-2.034a1 1 0 00-1.175 0l-2.8 2.034c-.784.57-1.838-.197-1.539-1.118l1.07-3.292a1 1 0 00-.364-1.118L2.98 8.72c-.783-.57-.38-1.81.588-1.81h3.461a1 1 0 00.951-.69l1.07-3.292z" />
        </svg>
      ))}
    </div>
  );
}

function formatDate(dateStr: string): string {
  try {
    const date = new Date(dateStr);
    return date.toLocaleDateString('ru-RU', { day: 'numeric', month: 'long', year: 'numeric' });
  } catch {
    return dateStr;
  }
}

export default function ReviewSection({
  reviews,
  filters,
  onFiltersChange,
  onAnalyze,
  analyzing,
  totalReviews,
}: ReviewSectionProps) {
  const filteredReviews = useMemo(() => {
    let result = [...reviews];

    // Rating filter
    result = result.filter(
      (r) => r.rating >= filters.minRating && r.rating <= filters.maxRating
    );

    // Date filter
    if (filters.dateFrom) {
      result = result.filter((r) => new Date(r.date) >= new Date(filters.dateFrom));
    }
    if (filters.dateTo) {
      result = result.filter((r) => new Date(r.date) <= new Date(filters.dateTo + 'T23:59:59'));
    }

    // Search query
    if (filters.searchQuery) {
      const query = filters.searchQuery.toLowerCase();
      result = result.filter(
        (r) =>
          r.text.toLowerCase().includes(query) ||
          (r.title && r.title.toLowerCase().includes(query)) ||
          r.author.toLowerCase().includes(query)
      );
    }

    // Sort
    result.sort((a, b) => {
      let cmp = 0;
      if (filters.sortBy === 'date') {
        cmp = new Date(a.date).getTime() - new Date(b.date).getTime();
      } else {
        cmp = a.rating - b.rating;
      }
      return filters.sortOrder === 'desc' ? -cmp : cmp;
    });

    return result;
  }, [reviews, filters]);

  const ratingDistribution = useMemo(() => {
    const dist = [0, 0, 0, 0, 0];
    reviews.forEach((r) => {
      if (r.rating >= 1 && r.rating <= 5) dist[r.rating - 1]++;
    });
    return dist;
  }, [reviews]);

  const updateFilter = (key: keyof ReviewFilters, value: string | number) => {
    onFiltersChange({ ...filters, [key]: value });
  };

  const resetFilters = () => {
    onFiltersChange(DEFAULT_FILTERS);
  };

  const hasActiveFilters =
    filters.minRating !== 1 ||
    filters.maxRating !== 5 ||
    filters.dateFrom !== '' ||
    filters.dateTo !== '' ||
    filters.searchQuery !== '';

  return (
    <div className="space-y-4">
      {/* Filters */}
      <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-6">
        <div className="flex items-center justify-between mb-4">
          <h3 className="text-sm font-semibold text-gray-700">Фильтры и поиск</h3>
          {hasActiveFilters && (
            <button
              onClick={resetFilters}
              className="text-xs text-indigo-600 hover:text-indigo-800 font-medium"
            >
              Сбросить фильтры
            </button>
          )}
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
          {/* Rating filter */}
          <div>
            <label className="block text-xs font-medium text-gray-500 mb-2">Оценка</label>
            <div className="flex gap-1">
              {[1, 2, 3, 4, 5].map((rating) => {
                const isSelected =
                  rating >= filters.minRating && rating <= filters.maxRating;
                return (
                  <button
                    key={rating}
                    onClick={() => {
                      onFiltersChange({
                        ...filters,
                        minRating: rating,
                        maxRating: rating,
                      });
                    }}
                    className={`px-2 py-1 rounded-lg text-xs font-medium transition-all ${
                      isSelected
                        ? 'bg-indigo-100 text-indigo-700 ring-1 ring-indigo-300'
                        : 'bg-gray-50 text-gray-500 hover:bg-gray-100'
                    }`}
                  >
                    {rating}★
                    <span className="ml-0.5 text-[10px] opacity-60">({ratingDistribution[rating - 1]})</span>
                  </button>
                );
              })}
              <button
                onClick={() => onFiltersChange({ ...filters, minRating: 1, maxRating: 5 })}
                className={`px-2 py-1 rounded-lg text-xs font-medium transition-all ${
                  filters.minRating === 1 && filters.maxRating === 5
                    ? 'bg-indigo-100 text-indigo-700 ring-1 ring-indigo-300'
                    : 'bg-gray-50 text-gray-500 hover:bg-gray-100'
                }`}
              >
                Все
              </button>
            </div>
          </div>

          {/* Date range */}
          <div>
            <label className="block text-xs font-medium text-gray-500 mb-2">Дата (с — по)</label>
            <div className="flex gap-2">
              <input
                type="date"
                value={filters.dateFrom}
                onChange={(e) => updateFilter('dateFrom', e.target.value)}
                className="flex-1 px-2 py-1 border border-gray-200 rounded-lg text-xs focus:ring-1 focus:ring-indigo-500 outline-none"
              />
              <input
                type="date"
                value={filters.dateTo}
                onChange={(e) => updateFilter('dateTo', e.target.value)}
                className="flex-1 px-2 py-1 border border-gray-200 rounded-lg text-xs focus:ring-1 focus:ring-indigo-500 outline-none"
              />
            </div>
          </div>

          {/* Sort */}
          <div>
            <label className="block text-xs font-medium text-gray-500 mb-2">Сортировка</label>
            <select
              value={`${filters.sortBy}-${filters.sortOrder}`}
              onChange={(e) => {
                const [sortBy, sortOrder] = e.target.value.split('-') as [
                  ReviewFilters['sortBy'],
                  ReviewFilters['sortOrder']
                ];
                onFiltersChange({ ...filters, sortBy, sortOrder });
              }}
              className="w-full px-2 py-1 border border-gray-200 rounded-lg text-xs focus:ring-1 focus:ring-indigo-500 outline-none"
            >
              <option value="date-desc">Дата (новые)</option>
              <option value="date-asc">Дата (старые)</option>
              <option value="rating-asc">Оценка (низкие)</option>
              <option value="rating-desc">Оценка (высокие)</option>
            </select>
          </div>

          {/* Search */}
          <div>
            <label className="block text-xs font-medium text-gray-500 mb-2">Поиск</label>
            <div className="relative">
              <input
                type="text"
                value={filters.searchQuery}
                onChange={(e) => updateFilter('searchQuery', e.target.value)}
                placeholder="Поиск по отзывам..."
                className="w-full px-3 py-1 pl-8 border border-gray-200 rounded-lg text-xs focus:ring-1 focus:ring-indigo-500 outline-none"
              />
              <svg className="w-3.5 h-3.5 text-gray-400 absolute left-2 top-1/2 -translate-y-1/2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
              </svg>
            </div>
          </div>
        </div>
      </div>

      {/* Results header */}
      <div className="flex items-center justify-between">
        <div className="text-sm text-gray-600">
          Показано <span className="font-semibold">{filteredReviews.length}</span> из{' '}
          <span className="font-semibold">{totalReviews}</span> отзывов
        </div>
        <button
          onClick={onAnalyze}
          disabled={analyzing || filteredReviews.length === 0}
          className="px-5 py-2.5 bg-gradient-to-r from-indigo-600 to-purple-600 text-white rounded-xl font-medium text-sm hover:from-indigo-700 hover:to-purple-700 disabled:opacity-50 disabled:cursor-not-allowed transition-all flex items-center gap-2 shadow-sm"
        >
          {analyzing ? (
            <>
              <svg className="animate-spin h-4 w-4" viewBox="0 0 24 24">
                <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" fill="none" />
                <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
              </svg>
              Анализирую...
            </>
          ) : (
            <>
              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9.663 17h4.673M12 3v1m6.364 1.636l-.707.707M21 12h-1M4 12H3m3.343-5.657l-.707-.707m2.828 9.9a5 5 0 117.072 0l-.548.547A3.374 3.374 0 0014 18.469V19a2 2 0 11-4 0v-.531c0-.895-.356-1.754-.988-2.386l-.548-.547z" />
              </svg>
              Анализировать с ИИ
            </>
          )}
        </button>
      </div>

      {/* Review list */}
      <div className="space-y-3 max-h-[600px] overflow-y-auto pr-1">
        {filteredReviews.length === 0 ? (
          <div className="text-center py-12 text-gray-400">
            <svg className="w-12 h-12 mx-auto mb-3 opacity-50" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M9.172 16.172a4 4 0 015.656 0M9 10h.01M15 10h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
            </svg>
            <p className="text-sm">Нет отзывов по выбранным фильтрам</p>
          </div>
        ) : (
          filteredReviews.map((review) => (
            <div
              key={review.id}
              className="bg-white rounded-xl border border-gray-100 p-4 hover:shadow-sm transition-shadow"
            >
              <div className="flex items-start justify-between gap-3">
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 mb-1">
                    <StarRating rating={review.rating} />
                    <span className="text-xs text-gray-400">•</span>
                    <span className="text-xs font-medium text-gray-700">{review.author}</span>
                    {review.version && (
                      <>
                        <span className="text-xs text-gray-400">•</span>
                        <span className="text-xs text-gray-400">v{review.version}</span>
                      </>
                    )}
                  </div>
                  {review.title && (
                    <p className="text-sm font-medium text-gray-800 mb-1">{review.title}</p>
                  )}
                  <p className="text-sm text-gray-600 leading-relaxed">{review.text}</p>
                </div>
                <div className="text-right flex-shrink-0">
                  <p className="text-xs text-gray-400">{formatDate(review.date)}</p>
                  <span
                    className={`inline-block mt-1 text-[10px] px-1.5 py-0.5 rounded ${
                      review.store === 'app_store'
                        ? 'bg-blue-50 text-blue-600'
                        : 'bg-emerald-50 text-emerald-600'
                    }`}
                  >
                    {review.store === 'app_store' ? 'iOS' : 'Android'}
                  </span>
                </div>
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
}
