import { useState, useCallback } from 'react';
import { Review, Problem, ReviewFilters, DEFAULT_FILTERS, StoreType } from '@/types';
import type { AppConfig } from '@/services/api';
import { fetchReviews, analyzeReviews } from '@/services/api';
import UrlInput from '@/components/UrlInput';
import ReviewSection from '@/components/ReviewSection';
import KanbanBoard from '@/components/KanbanBoard';
import SettingsModal from '@/components/SettingsModal';

type Tab = 'reviews' | 'kanban';

export default function App() {
  const [reviews, setReviews] = useState<Review[]>([]);
  const [filters, setFilters] = useState<ReviewFilters>(DEFAULT_FILTERS);
  const [problems, setProblems] = useState<Problem[]>([]);
  const [loading, setLoading] = useState(false);
  const [analyzing, setAnalyzing] = useState(false);
  const [error, setError] = useState('');
  const [activeTab, setActiveTab] = useState<Tab>('reviews');
  const [appName, setAppName] = useState('');
  const [storeType, setStoreType] = useState<StoreType>('unknown');
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [config, setConfig] = useState<AppConfig | null>(null);

  const handleFetchReviews = useCallback(async (url: string, store: StoreType) => {
    setLoading(true);
    setError('');
    setReviews([]);
    setProblems([]);
    setActiveTab('reviews');

    try {
      const result = await fetchReviews(url, store);
      setReviews(result.reviews);
      setAppName(result.appName);
      setStoreType(store);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Не удалось загрузить отзывы. Проверьте ссылку.'
      );
    } finally {
      setLoading(false);
    }
  }, []);

  const handleAnalyze = useCallback(async () => {
    if (reviews.length === 0) return;

    setAnalyzing(true);
    setError('');
    setProblems([]);

    try {
      const result = await analyzeReviews(reviews);
      setProblems(result);
      setActiveTab('kanban');
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Ошибка при анализе.'
      );
    } finally {
      setAnalyzing(false);
    }
  }, [reviews]);

  const handleConfigSaved = useCallback((newConfig: AppConfig) => {
    setConfig(newConfig);
  }, []);

  const isConfigured = (config?.gigaChatToken || '').length > 0;

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 via-gray-50 to-indigo-50/30">
      {/* Header */}
      <header className="bg-white/80 backdrop-blur-md border-b border-gray-100 sticky top-0 z-40">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex items-center justify-between h-16">
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 bg-gradient-to-br from-indigo-500 to-purple-600 rounded-xl flex items-center justify-center shadow-sm">
                <svg className="w-5 h-5 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                </svg>
              </div>
              <div>
                <h1 className="text-lg font-bold text-gray-900">ReviewAI</h1>
                <p className="text-[10px] text-gray-400 -mt-0.5">Анализ отзывов · GigaChat</p>
              </div>
            </div>

            <div className="flex items-center gap-3">
              {reviews.length > 0 && (
                <span className="hidden sm:inline text-xs text-gray-500">
                  {appName} · {reviews.length} отзывов
                </span>
              )}
              {!isConfigured && (
                <span className="text-xs text-amber-600 bg-amber-50 px-2 py-1 rounded-full">
                  ⚠️ Настройте API
                </span>
              )}
              <button
                onClick={() => setSettingsOpen(true)}
                className="w-9 h-9 flex items-center justify-center rounded-xl hover:bg-gray-100 text-gray-400 hover:text-gray-600 transition-colors"
                title="Настройки"
              >
                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10.325 4.317c.426-1.756 2.924-1.756 3.35 0a1.724 1.724 0 002.573 1.066c1.543-.94 3.31.826 2.37 2.37a1.724 1.724 0 001.066 2.573c1.756.426 1.756 2.924 0 3.35a1.724 1.724 0 00-1.066 2.573c.94 1.543-.826 3.31-2.37 2.37a1.724 1.724 0 00-2.573 1.066c-.426 1.756-2.924 1.756-3.35 0a1.724 1.724 0 00-2.573-1.066c-1.543.94-3.31-.826-2.37-2.37a1.724 1.724 0 00-1.066-2.573c-1.756-.426-1.756-2.924 0-3.35a1.724 1.724 0 001.066-2.573c-.94-1.543.826-3.31 2.37-2.37.996.608 2.296.07 2.572-1.065z" />
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
                </svg>
              </button>
            </div>
          </div>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 space-y-6">
        {/* Hero */}
        {!loading && reviews.length === 0 && (
          <div className="text-center py-8">
            <h2 className="text-2xl sm:text-3xl font-bold text-gray-900 mb-3">
              Анализ отзывов вашего приложения
            </h2>
            <p className="text-gray-500 max-w-xl mx-auto mb-2">
              Вставьте ссылку на приложение из App Store или Google Play — ИИ проанализирует отзывы,
              найдёт проблемы и сформирует канбан-доску.
            </p>
            {!isConfigured && (
              <p className="text-sm text-amber-600">
                Перед анализом нажмите ⚙️ и настройте GigaChat API ключ
              </p>
            )}
          </div>
        )}

        {/* URL Input */}
        <UrlInput onSubmit={handleFetchReviews} loading={loading} appName={appName} />

        {/* Error */}
        {error && (
          <div className="bg-red-50 border border-red-200 rounded-xl p-4">
            <div className="flex items-start gap-3">
              <svg className="w-5 h-5 text-red-500 flex-shrink-0 mt-0.5" fill="currentColor" viewBox="0 0 20 20">
                <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zM8.707 7.293a1 1 0 00-1.414 1.414L8.586 10l-1.293 1.293a1 1 0 101.414 1.414L10 11.414l1.293 1.293a1 1 0 001.414-1.414L11.414 10l1.293-1.293a1 1 0 00-1.414-1.414L10 8.586 8.707 7.293z" clipRule="evenodd" />
              </svg>
              <div>
                <p className="text-sm font-medium text-red-800">Ошибка</p>
                <p className="text-sm text-red-600 mt-0.5 whitespace-pre-line">{error}</p>
              </div>
            </div>
          </div>
        )}

        {/* Loading */}
        {loading && (
          <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-12 text-center">
            <div className="inline-flex items-center justify-center w-16 h-16 rounded-full bg-indigo-50 mb-4">
              <svg className="animate-spin h-8 w-8 text-indigo-600" viewBox="0 0 24 24">
                <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" fill="none" />
                <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
              </svg>
            </div>
            <h3 className="text-lg font-semibold text-gray-800 mb-2">Загружаем отзывы...</h3>
            <p className="text-sm text-gray-500">
              Получаем отзывы из {storeType === 'app_store' ? 'App Store' : 'Google Play'}
            </p>
          </div>
        )}

        {/* Analyzing */}
        {analyzing && (
          <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-12 text-center">
            <div className="inline-flex items-center justify-center w-16 h-16 rounded-full bg-purple-50 mb-4">
              <svg className="animate-spin h-8 w-8 text-purple-600" viewBox="0 0 24 24">
                <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" fill="none" />
                <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
              </svg>
            </div>
            <h3 className="text-lg font-semibold text-gray-800 mb-2">Анализируем отзывы с ИИ...</h3>
            <p className="text-sm text-gray-500">
              GigaChat ищет проблемы и формирует канбан-доску (до 30 сек)
            </p>
          </div>
        )}

        {/* Reviews loaded */}
        {reviews.length > 0 && !loading && (
          <>
            <div className="flex items-center gap-1 bg-white rounded-xl p-1 shadow-sm border border-gray-100 w-fit">
              <button
                onClick={() => setActiveTab('reviews')}
                className={`px-4 py-2 rounded-lg text-sm font-medium transition-all ${
                  activeTab === 'reviews'
                    ? 'bg-indigo-100 text-indigo-700 shadow-sm'
                    : 'text-gray-500 hover:text-gray-700'
                }`}
              >
                <span className="flex items-center gap-2">
                  <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 10h.01M12 10h.01M16 10h.01M9 16H5a2 2 0 01-2-2V6a2 2 0 012-2h14a2 2 0 012 2v8a2 2 0 01-2 2h-5l-5 5v-5z" />
                  </svg>
                  Отзывы
                </span>
              </button>
              <button
                onClick={() => setActiveTab('kanban')}
                className={`px-4 py-2 rounded-lg text-sm font-medium transition-all ${
                  activeTab === 'kanban'
                    ? 'bg-indigo-100 text-indigo-700 shadow-sm'
                    : 'text-gray-500 hover:text-gray-700'
                }`}
              >
                <span className="flex items-center gap-2">
                  <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 17V7m0 10a2 2 0 01-2 2H5a2 2 0 01-2-2V7a2 2 0 012-2h2a2 2 0 012 2m0 10a2 2 0 002 2h2a2 2 0 002-2M9 7a2 2 0 012-2h2a2 2 0 012 2m0 10V7" />
                  </svg>
                  Канбан
                  {problems.length > 0 && (
                    <span className="bg-purple-100 text-purple-700 text-[10px] font-bold px-1.5 py-0.5 rounded-full">
                      {problems.length}
                    </span>
                  )}
                </span>
              </button>
            </div>

            {activeTab === 'reviews' ? (
              <ReviewSection
                reviews={reviews}
                filters={filters}
                onFiltersChange={setFilters}
                onAnalyze={handleAnalyze}
                analyzing={analyzing}
                totalReviews={reviews.length}
              />
            ) : (
              <KanbanBoard problems={problems} />
            )}
          </>
        )}

        <footer className="text-center py-8 text-xs text-gray-400">
          ReviewAI — работает полностью в браузере · GigaChat API · {new Date().getFullYear()}
        </footer>
      </main>

      <SettingsModal
        open={settingsOpen}
        onClose={() => setSettingsOpen(false)}
        onSaved={handleConfigSaved}
      />
    </div>
  );
}
