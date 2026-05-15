import { useState } from 'react';
import { StoreType } from '@/types';

interface UrlInputProps {
  onSubmit: (url: string, storeType: StoreType) => void;
  loading: boolean;
  appName: string;
}

function detectStoreType(url: string): StoreType {
  if (url.includes('apps.apple.com') || url.includes('itunes.apple.com')) {
    return 'app_store';
  }
  if (url.includes('play.google.com')) {
    return 'google_play';
  }
  return 'unknown';
}

export default function UrlInput({ onSubmit, loading, appName }: UrlInputProps) {
  const [url, setUrl] = useState('');
  const [storeType, setStoreType] = useState<StoreType>('unknown');

  const handleChange = (value: string) => {
    setUrl(value);
    setStoreType(detectStoreType(value));
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (url.trim() && storeType !== 'unknown') {
      onSubmit(url.trim(), storeType);
    }
  };

  const storeBadge = () => {
    switch (storeType) {
      case 'app_store':
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-medium bg-blue-100 text-blue-800">
            🍎 App Store
          </span>
        );
      case 'google_play':
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-medium bg-emerald-100 text-emerald-800">
            🤖 Google Play
          </span>
        );
      default:
        return null;
    }
  };

  return (
    <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-6">
      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label className="block text-sm font-semibold text-gray-700 mb-2">
            Ссылка на приложение
          </label>
          <div className="flex gap-3">
            <div className="flex-1 relative">
              <input
                type="url"
                value={url}
                onChange={(e) => handleChange(e.target.value)}
                placeholder="https://apps.apple.com/app/... или https://play.google.com/store/apps/..."
                className="w-full px-4 py-3 border border-gray-200 rounded-xl text-sm focus:ring-2 focus:ring-indigo-500 focus:border-transparent outline-none transition-all placeholder:text-gray-400"
                disabled={loading}
              />
              {storeType !== 'unknown' && (
                <div className="absolute right-3 top-1/2 -translate-y-1/2">
                  {storeBadge()}
                </div>
              )}
            </div>
            <button
              type="submit"
              disabled={loading || !url.trim() || storeType === 'unknown'}
              className="px-6 py-3 bg-indigo-600 text-white rounded-xl font-medium text-sm hover:bg-indigo-700 disabled:opacity-50 disabled:cursor-not-allowed transition-all flex items-center gap-2 whitespace-nowrap"
            >
              {loading ? (
                <>
                  <svg className="animate-spin h-4 w-4" viewBox="0 0 24 24">
                    <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" fill="none" />
                    <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
                  </svg>
                  Загрузка...
                </>
              ) : (
                <>
                  <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4" />
                  </svg>
                  Загрузить отзывы
                </>
              )}
            </button>
          </div>
        </div>

        {appName && (
          <div className="flex items-center gap-2 text-sm text-gray-600 bg-gray-50 rounded-lg px-3 py-2">
            <svg className="w-4 h-4 text-green-500" fill="currentColor" viewBox="0 0 20 20">
              <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.707-9.293a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z" clipRule="evenodd" />
            </svg>
            Приложение: <span className="font-medium">{appName}</span>
            {storeBadge()}
          </div>
        )}

        <div className="flex items-center gap-4 text-xs text-gray-400">
          <span>Поддерживаемые источники:</span>
          <span className="flex items-center gap-1">
            <span className="w-2 h-2 rounded-full bg-blue-400"></span>
            App Store
          </span>
          <span className="flex items-center gap-1">
            <span className="w-2 h-2 rounded-full bg-emerald-400"></span>
            Google Play
          </span>
        </div>
      </form>
    </div>
  );
}
