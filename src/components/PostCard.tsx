import { Calendar, MapPin, Coins, Star } from 'lucide-react';
import type { Post } from '../types';

interface PostCardProps {
  post: Post;
  onClick: () => void;
}

export function PostCard({ post, onClick }: PostCardProps) {
  const totalReward = post.min_reward + post.extra_reward;
  const deadlineDate = new Date(post.deadline);
  const daysUntil = Math.ceil((deadlineDate.getTime() - Date.now()) / (1000 * 60 * 60 * 24));

  return (
    <div
      onClick={onClick}
      className="bg-white rounded-2xl p-6 shadow-sm hover:shadow-md transition-shadow cursor-pointer border border-gray-100"
    >
      <div className="flex items-start gap-4">
        <img
          src={post.owner?.icon_url || `https://api.dicebear.com/7.x/avataaars/svg?seed=${post.owner_id}`}
          alt={post.owner?.name}
          className="w-12 h-12 rounded-full bg-gray-100"
        />

        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 mb-1">
            <h3 className="font-semibold text-gray-900 text-lg truncate">
              {post.title}
            </h3>
            {post.is_meet && (
              <span className="inline-flex items-center gap-1 px-2 py-1 rounded-full bg-blue-50 text-blue-700 text-xs font-medium">
                <MapPin className="w-3 h-3" />
                対面
              </span>
            )}
          </div>

          <p className="text-gray-600 text-sm mb-3 line-clamp-2">
            {post.description}
          </p>

          <div className="flex flex-wrap items-center gap-3 text-sm text-gray-500">
            <span className="flex items-center gap-1">
              <Calendar className="w-4 h-4" />
              {daysUntil > 0 ? `${daysUntil}日後` : '本日締切'}
            </span>

            <span className="flex items-center gap-1 text-amber-600 font-medium">
              <Coins className="w-4 h-4" />
              {totalReward}pt
            </span>

            {post.owner && (
              <span className="flex items-center gap-1">
                <Star className="w-4 h-4 fill-amber-400 text-amber-400" />
                Lv.{post.owner.trust_level}
              </span>
            )}
          </div>

          {post.genres && post.genres.length > 0 && (
            <div className="flex flex-wrap gap-2 mt-3">
              {post.genres.slice(0, 3).map(genre => (
                <span
                  key={genre.id}
                  className="px-3 py-1 rounded-full bg-gray-100 text-gray-700 text-xs font-medium"
                >
                  {genre.name}
                </span>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
