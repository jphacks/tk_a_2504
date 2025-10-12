import { useState, useEffect } from 'react';
import { ArrowLeft, Send, Star } from 'lucide-react';
import {
  fetchChatMessages,
  sendMessage,
  fetchPostById,
  completePost,
  submitRating,
} from '../lib/api';
import { getCurrentUser } from '../lib/auth';
import type { Message, Post, AuthResponse } from '../types';

interface ChatProps {
  postId: string;
  onBack: () => void;
}

/* --- 安全ユーティリティ --- */
function isObject(v: unknown): v is Record<string, unknown> {
  return typeof v === 'object' && v !== null;
}
function getUserIdSafe(u: AuthResponse | null): string | null {
  if (!u) return null;
  const anyU = u as unknown;
  if (!isObject(anyU)) return null;
  const obj = anyU as Record<string, unknown>;
  const maybeUser = obj.user;
  if (isObject(maybeUser) && typeof (maybeUser as Record<string, unknown>).id === 'string') {
    return (maybeUser as { id: string }).id;
  }
  if (typeof obj.id === 'string') return obj.id as string;
  return null;
}
function getErrorMessage(err: unknown): string {
  if (err instanceof Error) return err.message;
  if (typeof err === 'string') return err;
  try { return JSON.stringify(err); } catch { return 'エラーが発生しました'; }
}

export function Chat({ postId, onBack }: ChatProps) {
  const [messages, setMessages] = useState<Message[]>([]);
  const [post, setPost] = useState<Post | null>(null);
  const [user, setUser] = useState<AuthResponse | null>(null);
  const [newMessage, setNewMessage] = useState('');
  const [sending, setSending] = useState(false);
  const [showRating, setShowRating] = useState(false);
  const [ratingScore, setRatingScore] = useState(5);
  const [ratingComment, setRatingComment] = useState('');

  const userId = getUserIdSafe(user);

  useEffect(() => {
    getCurrentUser().then(setUser).catch(() => setUser(null));
    fetchPostById(postId).then(setPost).catch(() => setPost(null));
    loadMessages();
    // 任意: ポーリングしたければここで setInterval(loadMessages, 10_000)
  }, [postId]);

  const loadMessages = () => {
    fetchChatMessages(postId)
      .then(setMessages)
      .catch(() => setMessages([])); // 404等でも落とさない
  };

  const handleSend = async () => {
    if (!newMessage.trim() || sending) return;
    setSending(true);
    try {
      await sendMessage(postId, newMessage);
      setNewMessage('');
      loadMessages();
    } catch (e) {
      alert(getErrorMessage(e) || 'メッセージの送信に失敗しました');
    } finally {
      setSending(false);
    }
  };

  const handleComplete = async () => {
    if (!confirm('依頼を完了しますか？')) return;
    try {
      await completePost(postId);
      setShowRating(true);
    } catch (e) {
      alert(getErrorMessage(e) || '完了処理に失敗しました');
    }
  };

  const handleSubmitRating = async () => {
    if (!post || !userId) return;

    // 依頼主なら最初の送信者（相手）を、受け手なら依頼主を評価
    const rateeId =
      post.owner_id === userId ? messages[0]?.sender_id ?? null : post.owner_id;

    if (!rateeId) {
      alert('評価対象が見つかりません');
      return;
    }
    try {
      await submitRating(postId, rateeId, ratingScore, ratingComment);
      alert('評価を送信しました！');
      setShowRating(false);
      window.location.reload();
    } catch (e) {
      alert(getErrorMessage(e) || '評価の送信に失敗しました');
    }
  };

  if (!post || !userId) {
    return (
      <div className="max-w-4xl mx-auto px-4 py-8">
        <p className="text-center text-gray-600">読み込み中...</p>
      </div>
    );
  }

  const isOwner = userId === post.owner_id;
  const isClosed = post.status === 'COMPLETED';

  return (
    <div className="max-w-4xl mx-auto px-4 py-8">
      <button
        onClick={onBack}
        className="flex items-center gap-2 text-gray-600 hover:text-gray-900 mb-6"
      >
        <ArrowLeft className="w-5 h-5" />
        戻る
      </button>

      <div className="bg-white rounded-2xl shadow-sm border border-gray-100 overflow-hidden">
        <div className="p-6 border-b border-gray-100">
          <h1 className="text-xl font-bold text-gray-900 mb-2">{post.title}</h1>
          <p className="text-sm text-gray-600">{isOwner ? '受け手' : '依頼主'}とのチャット</p>
        </div>

        <div className="h-[500px] overflow-y-auto p-6 space-y-4">
          {messages.length === 0 ? (
            <p className="text-center text-gray-600">メッセージはまだありません</p>
          ) : (
            messages.map((message) => {
              const isMine = message.sender_id === userId;
              return (
                <div key={message.id} className={`flex ${isMine ? 'justify-end' : 'justify-start'}`}>
                  <div className={`flex gap-3 max-w-[70%] ${isMine ? 'flex-row-reverse' : ''}`}>
                    <img
                      src={
                        message.sender?.icon_url ||
                        `https://api.dicebear.com/7.x/avataaars/svg?seed=${message.sender_id}`
                      }
                      alt={message.sender?.name ?? 'ユーザー'}
                      className="w-10 h-10 rounded-full flex-shrink-0"
                    />
                    <div>
                      <div
                        className={`px-4 py-3 rounded-2xl ${
                          isMine ? 'bg-teal-600 text-white' : 'bg-gray-100 text-gray-900'
                        }`}
                      >
                        <p className="text-sm">{message.text}</p>
                      </div>
                      <p className="text-xs text-gray-500 mt-1 px-2">
                        {new Date(message.created_at).toLocaleTimeString('ja-JP', {
                          hour: '2-digit',
                          minute: '2-digit',
                        })}
                      </p>
                    </div>
                  </div>
                </div>
              );
            })
          )}
        </div>

        {!isClosed && (
          <div className="p-6 border-t border-gray-100">
            <div className="flex gap-3 mb-4">
              <input
                type="text"
                value={newMessage}
                onChange={(e) => setNewMessage(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && handleSend()}
                placeholder="メッセージを入力..."
                className="flex-1 px-4 py-3 border border-gray-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-teal-500"
              />
              <button
                onClick={handleSend}
                disabled={sending || !newMessage.trim()}
                className="px-6 py-3 bg-teal-600 text-white rounded-xl font-medium hover:bg-teal-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
              >
                <Send className="w-5 h-5" />
              </button>
            </div>

            <button
              onClick={handleComplete}
              className="w-full py-3 bg-green-600 text-white rounded-xl font-medium hover:bg-green-700 transition-colors"
            >
              依頼を完了する
            </button>
          </div>
        )}

        {isClosed && (
          <div className="p-6 border-t border-gray-100 bg-gray-50">
            <p className="text-center text-gray-600">このチャットは完了しました</p>
          </div>
        )}
      </div>

      {showRating && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-2xl max-w-md w-full p-8">
            <h2 className="text-2xl font-bold text-gray-900 mb-6">相手を評価</h2>

            <div className="mb-6">
              <label className="block text-sm font-medium text-gray-700 mb-3">評価 (1-5)</label>
              <div className="flex gap-2 justify-center">
                {[1, 2, 3, 4, 5].map((score) => (
                  <button key={score} onClick={() => setRatingScore(score)} className="p-2">
                    <Star
                      className={`w-8 h-8 ${
                        score <= ratingScore ? 'fill-amber-400 text-amber-400' : 'text-gray-300'
                      }`}
                    />
                  </button>
                ))}
              </div>
            </div>

            <div className="mb-6">
              <label className="block text-sm font-medium text-gray-700 mb-2">コメント</label>
              <textarea
                value={ratingComment}
                onChange={(e) => setRatingComment(e.target.value)}
                rows={4}
                className="w-full px-4 py-3 border border-gray-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-teal-500"
              />
            </div>

            <button
              onClick={handleSubmitRating}
              className="w-full py-3 bg-teal-600 text-white rounded-xl font-medium hover:bg-teal-700 transition-colors"
            >
              評価を送信
            </button>
          </div>
        </div>
      )}
    </div>
  );
}