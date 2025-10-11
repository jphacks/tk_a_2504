import { useState, useEffect, useMemo } from 'react';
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

/** 応募返却の applicant フィールド最小型（profiles(*) を想定） */
type ApplicantLite = {
  name?: string | null;
  icon_url?: string | null;
  trust_level?: number | null;
};

/** Application に applicant を足したローカル型（any 不使用） */
type ApplicationWithApplicant = Application & {
  applicant?: ApplicantLite | null;
};

/* ------------------ 型ガード（any/危険なキャスト回避） ------------------ */
function isObject(v: unknown): v is { [k: string]: unknown } {
  return typeof v === 'object' && v !== null;
}

function hasStringId(v: unknown): v is { id: string } {
  return isObject(v) && typeof v.id === 'string';
}

function hasUserWithStringId(v: unknown): v is { user: { id: string } } {
  return isObject(v) && isObject(v.user) && typeof (v.user as { id?: unknown }).id === 'string';
}

/** AuthResponse かもしれないものから userId を安全に取り出す */
function getUserIdSafe(u: unknown): string | null {
  if (hasUserWithStringId(u)) return u.user.id;
  if (hasStringId(u)) return u.id;
  return null;
}
/* ---------------------------------------------------------------------- */

export function PostDetail({ postId, onBack, onChatClick, onAuthRequired }: PostDetailProps) {
  const [post, setPost] = useState<Post | null>(null);
  const [applications, setApplications] = useState<ApplicationWithApplicant[]>([]);
  const [user, setUser] = useState<AuthResponse | null>(null);
  const [applicationMessage, setApplicationMessage] = useState('');
  const [applying, setApplying] = useState(false);

  // 投稿とユーザー情報を取得
  useEffect(() => {
    fetchPostById(postId).then(setPost).catch(console.error);
    getCurrentUser().then(setUser).catch(console.error);
  }, [postId]);

  // userId を堅牢に取得
  const userId = useMemo<string | null>(() => getUserIdSafe(user), [user]);

  // 所有者判定を一箇所に集約
  const isOwner = Boolean(userId && post && userId === post.owner_id);

  // チャット可否（Post.status の型ズレ警告を避けるため、一度 string に寄せて比較）
  const canChat = useMemo(() => {
    const s = (post?.status ?? undefined) as string | undefined;
    return s === 'MATCHED' || s === 'IN_PROGRESS';
  }, [post?.status]);

  // 応募情報を取得（投稿主のみ）＋ 30秒ポーリング
  useEffect(() => {
    if (!isOwner) return;

    let mounted = true;

    const load = async () => {
      try {
        const rows = await fetchApplications(postId);
        if (mounted) setApplications(rows as ApplicationWithApplicant[]);
      } catch {
        if (mounted) setApplications([]);
      }
    };

    load();
    const intervalId = window.setInterval(load, 30_000);
    return () => {
      mounted = false;
      window.clearInterval(intervalId);
    };
  }, [isOwner, postId]);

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
      // 既応募かどうかのUI制御は、必要なら /applications/posts/{post_id}/me を追加して判定
    } catch (error) {
      const msg = error instanceof Error ? error.message : '応募に失敗しました';
      alert(msg);
    } finally {
      setApplying(false);
    }
  };

  const handleApprove = async (appId: string) => {
    if (!confirm('この応募者を承認しますか？')) return;
    try {
      await approveApplication(appId);
      // 承認に伴い post.status が MATCHED/IN_PROGRESS へ。リロードせず差分反映
      const [p, apps] = await Promise.all([fetchPostById(postId), fetchApplications(postId)]);
      setPost(p);
      setApplications(apps as ApplicationWithApplicant[]);
      alert('承認しました！チャットが開始されました。');
    } catch (error) {
      const msg = error instanceof Error ? error.message : '承認に失敗しました';
      alert(msg);
    }
  };

  if (!post) {
    return (
      <div className="max-w-4xl mx-auto px-4 py-8">
        <p className="text-center text-gray-600">読み込み中...</p>
      </div>
    );
  }

  const totalReward = (post.min_reward || 0) + (post.extra_reward || 0);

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

          {/* 応募フォーム（投稿者以外 & OPEN の時のみ） */}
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

          {/* チャットボタン（承認後） */}
          {canChat && !isOwner && post?.id && (
            <button
              onClick={() => onChatClick(post.id)}
              className="w-full flex items-center justify-center gap-2 py-3 bg-teal-600 text-white rounded-xl font-medium hover:bg-teal-700 transition-colors"
            >
              <MessageCircle className="w-5 h-5" />
              チャットを開く
            </button>
          )}

          {/* 応募者リスト（投稿者：0件でも枠を表示） */}
          {isOwner && (
            <div className="border-t border-gray-200 pt-6">
              <h2 className="font-semibold text-gray-900 mb-3">
                応募者一覧 {applications.length > 0 ? `(${applications.length}件)` : ''}
              </h2>

              {applications.length === 0 ? (
                <div className="text-sm text-gray-500">まだ応募はありません</div>
              ) : (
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
                            alt={app.applicant?.name || '応募者'}
                            className="w-10 h-10 rounded-full"
                          />
                          <div>
                            <p className="font-medium text-gray-900">
                              {app.applicant?.name ?? '不明なユーザー'}
                            </p>
                            <p className="text-sm text-gray-600">
                              信頼Lv.{app.applicant?.trust_level ?? 0}
                            </p>
                          </div>
                        </div>

                        {/* status が null/PENDING でも承認可能に（APPROVED の時だけバッジ） */}
                        {app.status !== 'APPROVED' ? (
                          <button
                            onClick={() => handleApprove(app.id)}
                            className="px-4 py-2 bg-teal-600 text-white rounded-lg text-sm font-medium hover:bg-teal-700 transition-colors"
                          >
                            承認
                          </button>
                        ) : (
                          <span className="px-4 py-2 bg-green-50 text-green-700 rounded-lg text-sm font-medium">
                            承認済み
                          </span>
                        )}
                      </div>

                      {app.message && <p className="text-sm text-gray-700">{app.message}</p>}
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* 依頼主のチャットボタン（承認後） */}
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