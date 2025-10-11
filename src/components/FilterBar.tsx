import { useState, useEffect } from 'react';
import { Search, SlidersHorizontal } from 'lucide-react';
import { fetchGenres } from '../lib/api';
import type { Genre, PostFilters } from '../types';

interface FilterBarProps {
  filters: PostFilters;
  onFiltersChange: (filters: PostFilters) => void;
}

export function FilterBar({ filters, onFiltersChange }: FilterBarProps) {
  const [genres, setGenres] = useState<Genre[]>([]);
  const [showAdvanced, setShowAdvanced] = useState(false);

  useEffect(() => {
    fetchGenres().then(setGenres);
  }, []);

  return (
    <div className="bg-white rounded-2xl p-6 shadow-sm border border-gray-100">
      <div className="flex gap-4">
        <div className="flex-1 relative">
          <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400 w-5 h-5" />
          <input
            type="text"
            placeholder="キーワードで検索..."
            value={filters.q || ''}
            onChange={e => onFiltersChange({ ...filters, q: e.target.value })}
            className="w-full pl-10 pr-4 py-3 border border-gray-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-teal-500 focus:border-transparent"
          />
        </div>

        <button
          onClick={() => setShowAdvanced(!showAdvanced)}
          className={`px-4 py-3 rounded-xl border transition-colors ${
            showAdvanced
              ? 'bg-teal-50 border-teal-200 text-teal-700'
              : 'border-gray-200 text-gray-700 hover:bg-gray-50'
          }`}
        >
          <SlidersHorizontal className="w-5 h-5" />
        </button>
      </div>

      {showAdvanced && (
        <div className="mt-4 space-y-4 pt-4 border-t border-gray-100">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">
              ジャンル
            </label>
            <div className="flex flex-wrap gap-2">
              {genres.map(genre => {
                const isSelected = filters.genreIds?.includes(genre.id);
                return (
                  <button
                    key={genre.id}
                    onClick={() => {
                      const current = filters.genreIds || [];
                      const updated = isSelected
                        ? current.filter(id => id !== genre.id)
                        : [...current, genre.id];
                      onFiltersChange({ ...filters, genreIds: updated });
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

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                最小報酬
              </label>
              <input
                type="number"
                placeholder="10"
                min="10"
                value={filters.minReward || ''}
                onChange={e =>
                  onFiltersChange({
                    ...filters,
                    minReward: e.target.value ? parseInt(e.target.value) : undefined,
                  })
                }
                className="w-full px-4 py-2 border border-gray-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-teal-500"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                締切日
              </label>
              <input
                type="date"
                value={filters.deadlineTo || ''}
                onChange={e =>
                  onFiltersChange({ ...filters, deadlineTo: e.target.value })
                }
                className="w-full px-4 py-2 border border-gray-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-teal-500"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                並び順
              </label>
              <select
                value={filters.sort || 'new'}
                onChange={e =>
                  onFiltersChange({
                    ...filters,
                    sort: e.target.value as 'new' | 'deadline' | 'reward',
                  })
                }
                className="w-full px-4 py-2 border border-gray-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-teal-500"
              >
                <option value="new">新着順</option>
                <option value="deadline">締切順</option>
                <option value="reward">報酬順</option>
              </select>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
