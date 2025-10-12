import { useState, useEffect } from 'react';
import { ArrowLeft } from 'lucide-react';
import { createPost, fetchGenres } from '../lib/api';
import { AiWritingPanel } from '../components/AiWritingPanel';
import AddressInput from '../components/AddressInput';
import type { Genre } from '../types';

interface PostEditorProps {
  onBack: () => void;
  onSuccess: () => void;
}

export function PostEditor({ onBack, onSuccess }: PostEditorProps) {
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [isMeet, setIsMeet] = useState(false);
  const [address, setAddress] = useState('');
  const [deadline, setDeadline] = useState('');
  const [extraReward, setExtraReward] = useState(0);
  const [genderDisplay, setGenderDisplay] = useState('hidden');
  const [genres, setGenres] = useState<Genre[]>([]);
  const [selectedGenres, setSelectedGenres] = useState<string[]>([]);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [lat, setLat] = useState<number | null>(null);
  const [lng, setLng] = useState<number | null>(null);

  useEffect(() => {
    fetchGenres().then(setGenres);

    const tomorrow = new Date();
    tomorrow.setDate(tomorrow.getDate() + 1);
    setDeadline(tomorrow.toISOString().split('T')[0]);
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setError('');

    try {
      if (title.length < 1 || title.length > 80) {
        throw new Error('タイトルは1〜80文字で入力してください');
      }
      if (description.length < 10 || description.length > 2000) {
        throw new Error('説明は10〜2000文字で入力してください');
      }
      if (isMeet && !address) {
        throw new Error('対面の場合は住所を入力してください');
      }
      if (isMeet && (lat == null || lng == null)) {
        throw new Error('住所候補から選択して位置を確定してください')
      }
      if (selectedGenres.length === 0) {
        throw new Error('ジャンルを1つ以上選択してください');
      }

      await createPost({
        title,
        description,
        is_meet: isMeet,
        address: isMeet ? address : undefined,
        lat: isMeet ? lat! : undefined,
        lng: isMeet ? lng! : undefined,
        deadline,
        extra_reward: extraReward,
        gender_display: genderDisplay,
        genreIds: selectedGenres,
      });

      alert('依頼を作成しました！');
      onSuccess();
    } catch (err: unknown) {
      const msg =
        err instanceof Error
         ? err.message
         : typeof err === 'string'
         ? err
         : '作成に失敗しました';
      setError(msg);
    } finally {
      setSubmitting(false);
    }
  };
  const meetInvalid = isMeet && (!address || lat == null || lng == null);

  return (
    <div className="max-w-6xl mx-auto px-4 py-8">
      <button
        onClick={onBack}
        className="flex items-center gap-2 text-gray-600 hover:text-gray-900 mb-6"
      >
        <ArrowLeft className="w-5 h-5" />
        戻る
      </button>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2">
          <div className="bg-white rounded-2xl p-8 shadow-sm border border-gray-100">
            <h1 className="text-2xl font-bold text-gray-900 mb-6">新しい依頼を作成</h1>

            <form onSubmit={handleSubmit} className="space-y-6">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  タイトル <span className="text-red-500">*</span>
                </label>
                <input
                  type="text"
                  value={title}
                  onChange={e => setTitle(e.target.value)}
                  placeholder="例：引越しの手伝いをお願いします"
                  maxLength={80}
                  required
                  className="w-full px-4 py-3 border border-gray-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-teal-500"
                />
                <p className="text-sm text-gray-500 mt-1">{title.length}/80文字</p>
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  説明 <span className="text-red-500">*</span>
                </label>
                <textarea
                  value={description}
                  onChange={e => setDescription(e.target.value)}
                  placeholder="依頼の詳細を記入してください..."
                  rows={8}
                  maxLength={2000}
                  required
                  className="w-full px-4 py-3 border border-gray-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-teal-500"
                />
                <p className="text-sm text-gray-500 mt-1">{description.length}/2000文字</p>
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  ジャンル <span className="text-red-500">*</span>
                </label>
                <div className="flex flex-wrap gap-2">
                  {genres.map(genre => {
                    const isSelected = selectedGenres.includes(genre.id);
                    return (
                      <button
                        key={genre.id}
                        type="button"
                        onClick={() => {
                          setSelectedGenres(
                            isSelected
                              ? selectedGenres.filter(id => id !== genre.id)
                              : [...selectedGenres, genre.id]
                          );
                        }}
                        className={`px-4 py-2 rounded-full text-sm font-medium transition-colors ${
                          isSelected
                            ? 'bg-teal-100 text-teal-700'
                            : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
                        }`}
                      >
                        {genre.name}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    形式
                  </label>
                  <div className="flex gap-4">
                    <label className="flex items-center gap-2 cursor-pointer">
                      <input
                        type="radio"
                        checked={!isMeet}
                        onChange={() => setIsMeet(false)}
                        className="w-4 h-4 text-teal-600"
                      />
                      <span className="text-gray-700">非対面</span>
                    </label>
                    <label className="flex items-center gap-2 cursor-pointer">
                      <input
                        type="radio"
                        checked={isMeet}
                        onChange={() => setIsMeet(true)}
                        className="w-4 h-4 text-teal-600"
                      />
                      <span className="text-gray-700">対面</span>
                    </label>
                  </div>
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    性別表示
                  </label>
                  <select
                    value={genderDisplay}
                    onChange={e => setGenderDisplay(e.target.value)}
                    className="w-full px-4 py-3 border border-gray-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-teal-500"
                  >
                    <option value="hidden">非公開</option>
                    <option value="male">男性</option>
                    <option value="female">女性</option>
                  </select>
                </div>
              </div>

              {isMeet && (
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    住所 <span className="text-red-500">*</span>
                  </label>
                  <AddressInput
                    value={address}
                    onChange={(v) => {
                      setAddress(v);
                      setLat(null);
                      setLng(null);
                    }}
                    onSelect={({ formatted, lat, lng }) => {
                      setAddress(formatted);
                      setLat(lat);
                      setLng(lng);
                    }}
                    placeholder="例：東京都渋谷区…（候補から選択）"
                    className="w-full px-4 py-3 border border-gray-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-teal-500"
                  />
                  <p className="text-sm text-gray-500 mt-1">
                    ※ 候補から選択すると位置が確定します
                  </p>
                </div>
              )}

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    締切日 <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="date"
                    value={deadline}
                    onChange={e => setDeadline(e.target.value)}
                    min={new Date().toISOString().split('T')[0]}
                    required
                    className="w-full px-4 py-3 border border-gray-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-teal-500"
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    上乗せ報酬 (0-100pt)
                  </label>
                  <input
                    type="number"
                    value={extraReward}
                    onChange={e => setExtraReward(Math.max(0, Math.min(100, parseInt(e.target.value) || 0)))}
                    min={0}
                    max={100}
                    className="w-full px-4 py-3 border border-gray-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-teal-500"
                  />
                  <p className="text-sm text-gray-500 mt-1">
                    合計報酬: {10 + extraReward}pt (基本10pt + 上乗せ{extraReward}pt)
                  </p>
                </div>
              </div>

              {error && (
                <div className="p-3 bg-red-50 border border-red-200 rounded-lg">
                  <p className="text-sm text-red-800">{error}</p>
                </div>
              )}
              <button
                type="submit"
                disabled={submitting || meetInvalid}
                className="w-full py-3 bg-teal-600 text-white rounded-xl font-medium hover:bg-teal-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
              >
                {submitting ? '作成中...' : '依頼を作成'}
              </button>
            </form>
          </div>
        </div>

        <div className="lg:col-span-1">
          <div className="sticky top-24">
            <AiWritingPanel
              title={title}
              description={description}
              onApply={(field, value) => {
                if (field === 'title') {
                  setTitle(value);
                } else {
                  setDescription(value);
                }
              }}
            />
          </div>
        </div>
      </div>
    </div>
  );
}
