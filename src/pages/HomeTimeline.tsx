import { useState, useEffect } from 'react';
import { fetchPosts } from '../lib/api';
import { PostCard } from '../components/PostCard';
import { FilterBar } from '../components/FilterBar';
import { AiRecommendations } from '../components/AiRecommendations';
import type { Post, PostFilters } from '../types';

interface HomeTimelineProps {
  onPostClick: (postId: string) => void;
}

export function HomeTimeline({ onPostClick }: HomeTimelineProps) {
  const [posts, setPosts] = useState<Post[]>([]);
  const [filters, setFilters] = useState<PostFilters>({ sort: 'new' });
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setLoading(true);
    fetchPosts(filters)
      .then(setPosts)
      .finally(() => setLoading(false));
  }, [filters]);

  return (
    <div className="max-w-4xl mx-auto px-4 py-8 space-y-8">
      <AiRecommendations onPostClick={onPostClick} />

      <FilterBar filters={filters} onFiltersChange={setFilters} />

      {loading ? (
        <div className="text-center py-12">
          <p className="text-gray-600">読み込み中...</p>
        </div>
      ) : posts.length === 0 ? (
        <div className="text-center py-12">
          <p className="text-gray-600">該当する依頼が見つかりませんでした</p>
        </div>
      ) : (
        <div className="space-y-4">
          {posts.map(post => (
            <PostCard key={post.id} post={post} onClick={() => onPostClick(post.id)} />
          ))}
        </div>
      )}
    </div>
  );
}
