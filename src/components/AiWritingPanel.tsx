import { useState } from 'react';
import { Sparkles, Loader2 } from 'lucide-react';
import { fetchAIWritingSuggestions } from '../lib/api';

interface AiWritingPanelProps {
  title: string;
  description: string;
  onApply: (field: 'title' | 'description', value: string) => void;
}

export function AiWritingPanel({ title, description, onApply }: AiWritingPanelProps) {
  const [loading, setLoading] = useState(false);
  const [suggestions, setSuggestions] = useState<string[]>([]);
  const [warning, setWarning] = useState<string>();
  const [activeTask, setActiveTask] = useState<string>();

  const handleTask = async (
    task: 'title' | 'summary' | 'polish' | 'shorten',
    tone: 'friendly' | 'polite' | 'casual' = 'polite'
  ) => {
    setLoading(true);
    setActiveTask(task);
    try {
      const result = await fetchAIWritingSuggestions(title, description, task, tone);
      setSuggestions(result.suggestions);
      setWarning(result.warning);
    } catch (error) {
      console.error('AI writing error:', error);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="bg-gradient-to-br from-purple-50 to-pink-50 rounded-2xl p-6 border border-purple-100">
      <div className="flex items-center gap-2 mb-4">
        <Sparkles className="w-5 h-5 text-purple-600" />
        <h3 className="font-semibold text-gray-900">AIで整える</h3>
      </div>

      <div className="space-y-3 mb-4">
        <button
          onClick={() => handleTask('title')}
          disabled={loading || !description}
          className="w-full px-4 py-2 bg-white rounded-lg text-left text-sm font-medium text-gray-700 hover:bg-purple-50 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
        >
          タイトル案を5つ生成
        </button>

        <button
          onClick={() => handleTask('summary')}
          disabled={loading || !description}
          className="w-full px-4 py-2 bg-white rounded-lg text-left text-sm font-medium text-gray-700 hover:bg-purple-50 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
        >
          要約する（140字）
        </button>

        <button
          onClick={() => handleTask('polish', 'polite')}
          disabled={loading || !description}
          className="w-full px-4 py-2 bg-white rounded-lg text-left text-sm font-medium text-gray-700 hover:bg-purple-50 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
        >
          丁寧な表現にする
        </button>

        <button
          onClick={() => handleTask('shorten')}
          disabled={loading || !description}
          className="w-full px-4 py-2 bg-white rounded-lg text-left text-sm font-medium text-gray-700 hover:bg-purple-50 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
        >
          短くする
        </button>
      </div>

      {loading && (
        <div className="flex items-center justify-center py-8">
          <Loader2 className="w-6 h-6 animate-spin text-purple-600" />
        </div>
      )}

      {warning && (
        <div className="mb-4 p-3 bg-amber-50 border border-amber-200 rounded-lg">
          <p className="text-sm text-amber-800">{warning}</p>
        </div>
      )}

      {!loading && suggestions.length > 0 && (
        <div className="space-y-2">
          <p className="text-sm font-medium text-gray-700 mb-2">提案:</p>
          {suggestions.map((suggestion, index) => (
            <button
              key={index}
              onClick={() => {
                const field = activeTask === 'title' ? 'title' : 'description';
                onApply(field, suggestion);
                setSuggestions([]);
              }}
              className="w-full p-3 bg-white rounded-lg text-left text-sm text-gray-700 hover:bg-purple-50 transition-colors border border-gray-200"
            >
              {suggestion}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
