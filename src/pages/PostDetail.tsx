import { useState, useEffect } from 'react';
import {
  Calendar,
  MapPin,
  Coins,
  Star,
  User as UserIcon,
  MessageCircle,
  ArrowLeft,
} from 'lucide-react';
import { fetchPostById, applyToPost, fetchApplications, approveApplication } from '../lib/api';
import { getCurrentUser } from '../lib/auth';
import type { Post, Application, AuthResponse } from '../types';

interface PostDetailProps {
  postId: string;
  onBack: () => void;
  onChatClick: (postId: string) => void;
  onAuthRequired: () => void;
}

export function PostDetail({ postId, onBack, onChatClick, onAuthRequired }: PostDetailProps) {
  const [post, setPost] = useState<Post | null>(null);
  const [applications, setApplications] = useState<Application[]>([]);
  const [user, setUser] = useState<AuthResponse | null>(null);
  const [applicationMessage, setApplicationMessage] = useState('');
  const [applying, setApplying] = useState(false);

  // 投稿とユーザー情報を取得
  useEffect(() => {
    fetchPostById(postId).then(setPost).catch(console.error);
    getCurrentUser().then(setUser).catch(console.error);
  }, [postId]);

  // 応募情報を取得（投稿主のみ）
  useEffect(() => {
    console.log("DEBUG:", { post, user });
    if (post && user?.user?.id && post.owner_id === user.user.id) {
      fetchApplications(postId).then(setApplications).catch(console.error);
    }
  }, [post, user, postId]);

  const handleApply = async () => {
    if (!user) {
      onAuthRequired();
      return;
    }

    setApplying(true);
    try {
      await applyToPost(postId, applicationMessage);
      alert('応募しました！');
      setApplicationMessage('');
    } catch (error: any) {
      alert(error.message || '応募に失敗しました');
    } finally {
      setApplying(false);
    }
  };

  const handleApprove = async (appId: string) => {
    if (!confirm('この応募者を承認しますか？')) return;

    try {
      await approveApplication(appId);
      alert('承認しました！チャットが開始されました。');
      window.location.reload();
    } catch (error: any) {
      alert(error.message || '承認に失敗しました');
    }
  };

  // ✅ postがまだ取得されていない場合は安全にスキップ
  if (!post) {
    return (
      <div className="max-w-4xl mx-auto px-4 py-8">
        <p className="text-center text-gray-600">読み込み中...</p>
      </div>
    );
  }

  // ✅ userが未ロードでも安全にアクセス
  const totalReward = (post.min_reward || 0) + (post.extra_reward || 0);
  const isOwner = user?.user?.id === post.owner_id;
  const canChat = post.status === 'MATCHED' || post.status === 'IN_PROGRESS';

  return (
    <div className="max-w-4xl mx-auto px-4 py-8">
      <button
        onClick={onBack}
        className="flex items-center gap-2 text-gray-600 hover:text-gray-900 mb-6"
      >
        <ArrowLeft className="w-5 h-5" />
        戻る
      </button>

      <div className="bg-white rounded-2xl p-8 shadow-sm border border-gray-100">
        <div className="flex items-start gap-4 mb-6">
          <img
            src={
              post.owner?.icon_url ||
              `https://api.dicebear.com/7.x/avataaars/svg?seed=${post.owner_id}`
            }
            alt={post.owner?.name || 'ユーザーアイコン'}
            className="w-16 h-16 rounded-full bg-gray-100"
          />

          <div className="flex-1">
            <h1 className="text-2xl font-bold text-gray-900 mb-2">{post.title}</h1>

            <div className="flex items-center gap-4 text-sm text-gray-600">
              <span className="flex items-center gap-1">
                <UserIcon className="w-4 h-4" />
                {post.owner?.name || '不明なユーザー'}
              </span>
              <span className="flex items-center gap-1">
                <Star className="w-4 h-4 fill-amber-400 text-amber-400" />
                信頼Lv.{post.owner?.trust_level ?? 0}
              </span>
            </div>
          </div>

          {post.is_meet && (
            <span className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-blue-50 text-blue-700 text-sm font-medium">
              <MapPin className="w-4 h-4" />
              対面
            </span>
          )}
        </div>

        <div className="space-y-6">
          <div>
            <h2 className="font-semibold text-gray-900 mb-2">依頼内容</h2>
            <p className="text-gray-700 whitespace-pre-wrap">{post.description}</p>
          </div>

          {Array.isArray(post.genres) && post.genres.length > 0 && (
            <div>
              <h2 className="font-semibold text-gray-900 mb-2">ジャンル</h2>
              <div className="flex flex-wrap gap-2">
                {post.genres.map((genre) => (
                  <span
                    key={genre.id}
                    className="px-3 py-1 rounded-full bg-gray-100 text-gray-700 text-sm font-medium"
                  >
                    {genre.name}
                  </span>
                ))}
              </div>
            </div>
          )}

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 p-4 bg-gray-50 rounded-xl">
            <div>
              <p className="text-sm text-gray-600 mb-1">締切</p>
              <p className="flex items-center gap-2 font-semibold text-gray-900">
                <Calendar className="w-4 h-4" />
                {post.deadline}
              </p>
            </div>

            <div>
              <p className="text-sm text-gray-600 mb-1">報酬</p>
              <p className="flex items-center gap-2 font-semibold text-amber-600">
                <Coins className="w-4 h-4" />
                {totalReward}pt
              </p>
            </div>

            {post.is_meet && post.address && (
              <div>
                <p className="text-sm text-gray-600 mb-1">場所</p>
                <p className="flex items-center gap-2 font-semibold text-gray-900">
                  <MapPin className="w-4 h-4" />
                  {post.address}
                </p>
              </div>
            )}
          </div>

          {/* --- 応募フォーム --- */}
          {post.status === 'OPEN' && !isOwner && (
            <div className="border-t border-gray-200 pt-6">
              <h2 className="font-semibold text-gray-900 mb-3">応募する</h2>
              <textarea
                value={applicationMessage}
                onChange={(e) => setApplicationMessage(e.target.value)}
                placeholder="応募メッセージを入力してください..."
                rows={4}
                className="w-full px-4 py-3 border border-gray-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-teal-500 mb-3"
              />
              <button
                onClick={handleApply}
                disabled={applying}
                className="w-full py-3 bg-teal-600 text-white rounded-xl font-medium hover:bg-teal-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
              >
                {applying ? '応募中...' : '応募する'}
              </button>
            </div>
          )}

          {/* --- チャットボタン --- */}
          {canChat && !isOwner && post?.id && (
            <button
              onClick={() => onChatClick(post.id)}
              className="w-full flex items-center justify-center gap-2 py-3 bg-teal-600 text-white rounded-xl font-medium hover:bg-teal-700 transition-colors"
            >
              <MessageCircle className="w-5 h-5" />
              チャットを開く
            </button>
          )}

          {/* --- 応募者リスト（依頼主） --- */}
          {isOwner && applications.length > 0 && (
            <div className="border-t border-gray-200 pt-6">
              <h2 className="font-semibold text-gray-900 mb-3">
                応募者一覧 ({applications.length}件)
              </h2>
              <div className="space-y-3">
                {applications.map((app) => (
                  <div key={app.id} className="p-4 bg-gray-50 rounded-xl">
                    <div className="flex items-start justify-between mb-2">
                      <div className="flex items-center gap-3">
                        <img
                          src={
                            app.applicant?.icon_url ||
                            `https://api.dicebear.com/7.x/avataaars/svg?seed=${app.applicant_id}`
                          }
                          alt={app.applicant?.name}
                          className="w-10 h-10 rounded-full"
                        />
                        <div>
                          <p className="font-medium text-gray-900">{app.applicant?.name}</p>
                          <p className="text-sm text-gray-600">
                            信頼Lv.{app.applicant?.trust_level ?? 0}
                          </p>
                        </div>
                      </div>
                      {app.status === 'PENDING' && (
                        <button
                          onClick={() => handleApprove(app.id)}
                          className="px-4 py-2 bg-teal-600 text-white rounded-lg text-sm font-medium hover:bg-teal-700 transition-colors"
                        >
                          承認
                        </button>
                      )}
                      {app.status === 'APPROVED' && (
                        <span className="px-4 py-2 bg-green-50 text-green-700 rounded-lg text-sm font-medium">
                          承認済み
                        </span>
                      )}
                    </div>
                    {app.message && <p className="text-sm text-gray-700">{app.message}</p>}
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* --- 依頼主のチャットボタン --- */}
          {canChat && isOwner && post?.id && (
            <button
              onClick={() => onChatClick(post.id)}
              className="w-full flex items-center justify-center gap-2 py-3 bg-teal-600 text-white rounded-xl font-medium hover:bg-teal-700 transition-colors"
            >
              <MessageCircle className="w-5 h-5" />
              チャットを開く
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
