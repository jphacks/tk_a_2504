import { useState, useEffect } from 'react';
import { MapPin } from 'lucide-react';
import { fetchPosts } from '../lib/api';
import { PostCard } from '../components/PostCard';
import type { Post } from '../types';

interface MapPageProps {
  onPostClick: (postId: string) => void;
}

export function MapPage({ onPostClick }: MapPageProps) {
  const [posts, setPosts] = useState<Post[]>([]);

  useEffect(() => {
    fetchPosts({ isMeet: true }).then(setPosts);
  }, []);

  return (
    <div className="max-w-7xl mx-auto px-4 py-8">
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
        <div className="bg-white rounded-2xl p-8 shadow-sm border border-gray-100">
          <div className="flex items-center gap-2 mb-6">
            <MapPin className="w-6 h-6 text-blue-600" />
            <h2 className="text-xl font-bold text-gray-900">対面依頼マップ</h2>
          </div>

          <div className="bg-gradient-to-br from-blue-50 to-teal-50 rounded-xl p-8 flex items-center justify-center h-[400px]">
            <div className="text-center">
              <MapPin className="w-16 h-16 text-blue-400 mx-auto mb-4" />
              <p className="text-gray-600">
                地図機能は開発中です
                <br />
                MapLibre GL JSを統合予定
              </p>
            </div>
          </div>

          <div className="mt-6">
            <p className="text-sm text-gray-600">
              対面依頼の位置情報を地図上に表示します。
              <br />
              現在地周辺の依頼を簡単に見つけることができます。
            </p>
          </div>
        </div>

        <div>
          <h2 className="text-xl font-bold text-gray-900 mb-4">
            対面依頼一覧 ({posts.length}件)
          </h2>

          {posts.length === 0 ? (
            <div className="text-center py-12 bg-white rounded-2xl border border-gray-100">
              <p className="text-gray-600">対面依頼はありません</p>
            </div>
          ) : (
            <div className="space-y-4">
              {posts.map(post => (
                <PostCard key={post.id} post={post} onClick={() => onPostClick(post.id)} />
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
