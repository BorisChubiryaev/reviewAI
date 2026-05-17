import { useState, useEffect } from 'react';
import { getConfig, saveConfig, DEFAULT_CONFIG, type AppConfig } from '@/services/api';

interface SettingsModalProps {
  open: boolean;
  onClose: () => void;
  onSaved: (config: AppConfig) => void;
}

export default function SettingsModal({ open, onClose, onSaved }: SettingsModalProps) {
  const [form, setForm] = useState<AppConfig>(DEFAULT_CONFIG);
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    if (open) {
      setForm(getConfig());
      setSaved(false);
    }
  }, [open]);

  if (!open) return null;

  const handleChange = (key: keyof AppConfig, value: string) => {
    setForm((prev) => ({ ...prev, [key]: value }));
    setSaved(false);
  };

  const handleSave = () => {
    const updated = saveConfig(form);
    setSaved(true);
    onSaved(updated);
    setTimeout(() => onClose(), 800);
  };

  const handleReset = () => {
    setForm(DEFAULT_CONFIG);
    localStorage.removeItem('reviewai_config');
    onSaved(DEFAULT_CONFIG);
    setSaved(false);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-black/40 backdrop-blur-sm" onClick={onClose} />

      <div className="relative bg-white rounded-2xl shadow-2xl max-w-lg w-full max-h-[90vh] overflow-y-auto">
        <div className="flex items-center justify-between px-6 py-4 border-b border-gray-100">
          <h2 className="text-lg font-bold text-gray-900">⚙️ Настройки GigaChat</h2>
          <button onClick={onClose} className="w-8 h-8 flex items-center justify-center rounded-lg hover:bg-gray-100 text-gray-400 hover:text-gray-600">✕</button>
        </div>

        <div className="px-6 py-5 space-y-4">
          <div>
            <label className="block text-xs font-medium text-gray-500 mb-1">
              Ключ авторизации (Authorization key)
            </label>
            <input
              type="password"
              value={form.gigaChatToken}
              onChange={(e) => handleChange('gigaChatToken', e.target.value)}
              placeholder="Base64-ключ из личного кабинета GigaChat..."
              className="w-full px-3 py-2 border border-gray-200 rounded-lg text-sm focus:ring-2 focus:ring-indigo-500 focus:border-transparent outline-none"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-gray-500 mb-1">URL авторизации</label>
            <input
              type="url"
              value={form.gigaChatAuthUrl}
              onChange={(e) => handleChange('gigaChatAuthUrl', e.target.value)}
              className="w-full px-3 py-2 border border-gray-200 rounded-lg text-sm focus:ring-2 focus:ring-indigo-500 focus:border-transparent outline-none"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-gray-500 mb-1">Scope</label>
              <input
                type="text"
                value={form.gigaChatScope}
                onChange={(e) => handleChange('gigaChatScope', e.target.value)}
                className="w-full px-3 py-2 border border-gray-200 rounded-lg text-sm focus:ring-2 focus:ring-indigo-500 focus:border-transparent outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-gray-500 mb-1">Модель</label>
              <input
                type="text"
                value={form.gigaChatModel}
                onChange={(e) => handleChange('gigaChatModel', e.target.value)}
                className="w-full px-3 py-2 border border-gray-200 rounded-lg text-sm focus:ring-2 focus:ring-indigo-500 focus:border-transparent outline-none"
              />
            </div>
          </div>

          <div className="bg-blue-50 border border-blue-200 rounded-lg p-3">
            <p className="text-xs text-blue-800">
              <strong>Где взять ключ:</strong> Зайдите на <a href="https://developers.sber.ru/gigachat" target="_blank" rel="noreferrer" className="underline">developers.sber.ru/gigachat</a>,
              создайте проект, скопируйте «Authorization key» из раздела «Данные для авторизации запросов к API».
            </p>
          </div>
        </div>

        <div className="flex items-center justify-between px-6 py-4 border-t border-gray-100 bg-gray-50 rounded-b-2xl">
          <button onClick={handleReset} className="px-3 py-1.5 text-xs text-gray-500 hover:text-gray-700 hover:bg-gray-100 rounded-lg">
            Сбросить
          </button>
          <div className="flex items-center gap-2">
            {saved && <span className="text-xs text-green-600 font-medium">✓ Сохранено</span>}
            <button onClick={onClose} className="px-4 py-2 text-sm text-gray-600 hover:bg-gray-100 rounded-lg">Закрыть</button>
            <button onClick={handleSave} className="px-4 py-2 bg-indigo-600 text-white text-sm font-medium rounded-lg hover:bg-indigo-700">Сохранить</button>
          </div>
        </div>
      </div>
    </div>
  );
}
