import { useEffect, useState } from 'react';
import { Sparkles } from 'lucide-react';
import { fetchAIRecommendations } from '../lib/api';
import { PostCard } from './PostCard';
import type { AIRecommendation } from '../types';

interface AiRecommendationsProps {
  onPostClick: (postId: string) => void;
}

export function AiRecommendations({ onPostClick }: AiRecommendationsProps) {
  const [recommendations, setRecommendations] = useState<AIRecommendation[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchAIRecommendations()
      .then(setRecommendations)
      .finally(() => setLoading(false));
  }, []);

  if (loading) {
    return (
      <div className="bg-gradient-to-r from-teal-50 to-blue-50 rounded-2xl p-8 border border-teal-100">
        <div className="flex items-center gap-2 mb-6">
          <Sparkles className="w-6 h-6 text-teal-600" />
          <h2 className="text-xl font-bold text-gray-900">AIおすすめ依頼</h2>
        </div>
        <p className="text-gray-600">読み込み中...</p>
      </div>
    );
  }

  if (recommendations.length === 0) {
    return null;
  }

  return (
    <div className="bg-gradient-to-r from-teal-50 to-blue-50 rounded-2xl p-8 border border-teal-100">
      <div className="flex items-center gap-2 mb-6">
        <Sparkles className="w-6 h-6 text-teal-600" />
        <h2 className="text-xl font-bold text-gray-900">AIおすすめ依頼</h2>
        <span className="text-sm text-gray-600 ml-2">
          あなたにぴったりの依頼をAIが提案
        </span>
      </div>

      <div className="space-y-4">
        {recommendations.map(rec => (
          <div key={rec.post_id}>
            <PostCard post={rec.post} onClick={() => onPostClick(rec.post_id)} />
            <p className="text-sm text-teal-700 mt-2 ml-4 flex items-center gap-2">
              <Sparkles className="w-4 h-4" />
              おすすめ理由: {rec.reason}
            </p>
          </div>
        ))}
      </div>
    </div>
  );
}
