export interface Review {
  id: string;
  author: string;
  rating: number;
  text: string;
  date: string;
  store: 'google_play' | 'app_store';
  version?: string;
  title?: string;
}

export interface Problem {
  id: string;
  title: string;
  description: string;
  criticality: 'critical' | 'high' | 'medium' | 'low';
  mentionCount: number;
  exampleReviews: string[];
}

export interface ReviewFilters {
  minRating: number;
  maxRating: number;
  dateFrom: string;
  dateTo: string;
  searchQuery: string;
  sortBy: 'date' | 'rating';
  sortOrder: 'asc' | 'desc';
}

export type StoreType = 'google_play' | 'app_store' | 'unknown';

export const DEFAULT_FILTERS: ReviewFilters = {
  minRating: 1,
  maxRating: 5,
  dateFrom: '',
  dateTo: '',
  searchQuery: '',
  sortBy: 'date',
  sortOrder: 'desc',
};

export const CRITICALITY_CONFIG = {
  critical: {
    label: 'Критический',
    emoji: '🔴',
    bgColor: 'bg-red-50',
    borderColor: 'border-red-200',
    textColor: 'text-red-700',
    badgeColor: 'bg-red-100 text-red-800',
    headerBg: 'bg-red-500',
    icon: '🔥',
  },
  high: {
    label: 'Высокий',
    emoji: '🟠',
    bgColor: 'bg-orange-50',
    borderColor: 'border-orange-200',
    textColor: 'text-orange-700',
    badgeColor: 'bg-orange-100 text-orange-800',
    headerBg: 'bg-orange-500',
    icon: '⚠️',
  },
  medium: {
    label: 'Средний',
    emoji: '🟡',
    bgColor: 'bg-amber-50',
    borderColor: 'border-amber-200',
    textColor: 'text-amber-700',
    badgeColor: 'bg-amber-100 text-amber-800',
    headerBg: 'bg-amber-500',
    icon: '📋',
  },
  low: {
    label: 'Низкий',
    emoji: '🟢',
    bgColor: 'bg-green-50',
    borderColor: 'border-green-200',
    textColor: 'text-green-700',
    badgeColor: 'bg-green-100 text-green-800',
    headerBg: 'bg-green-500',
    icon: '💡',
  },
} as const;

export type Criticality = keyof typeof CRITICALITY_CONFIG;
