import { useEffect, useState } from 'react';
import { getCurrentUser } from '../lib/auth';
import {
  fetchProfile,
  fetchUserPosts,
  fetchUserBadges,
  fetchUserRatings,
  fetchHelpedPosts,
  fetchShopItems,
  exchangeItem,
  fetchMyItems,
  fetchUserApplications,
} from '../lib/api';
import type { Profile as ProfileType, Post } from '../types';

interface ProfileProps {
  onBack: () => void;
}

/** 最小限の型（ローカル） */
type AuthLike = { id?: string; email?: string; user?: { id?: string; email?: string } };

type RatingRow = { score: number; comment: string; created_at?: string };
type BadgeRow = { badge: { id: string; name: string; description?: string } };
type ShopItem = { id: string; name: string; description?: string; price: number };
type MyItem = { item: { id: string; name: string } };

type ApplicationRow = {
  id: string;
  post_id: string;
  applicant_id: string;
  message?: string | null;
  status?: string | null; // PENDING/APPROVED/REJECTED など
  created_at: string;
  post?: { id: string; title?: string | null; status?: string | null; owner_id: string } | null;
};

export function Profile({ onBack }: ProfileProps) {
  // getCurrentUser は shape が色々なので、緩めの型で受ける
  const [auth, setAuth] = useState<AuthLike | null>(null);
  const [profile, setProfile] = useState<ProfileType | null>(null);

  const [posts, setPosts] = useState<Post[]>([]);
  const [helped, setHelped] = useState<Post[]>([]);
  const [ratings, setRatings] = useState<RatingRow[]>([]);
  const [badges, setBadges] = useState<BadgeRow[]>([]);
  const [shopItems, setShopItems] = useState<ShopItem[]>([]);
  const [myItems, setMyItems] = useState<MyItem[]>([]);
  const [applications, setApplications] = useState<ApplicationRow[]>([]);

  const [activeTab, setActiveTab] = useState<'created' | 'helped' | 'applied' | 'ratings' | 'badges' | 'shop'>('created');
  const [loading, setLoading] = useState<boolean>(true);

  useEffect(() => {
    let mounted = true;
    getCurrentUser().then((u: AuthLike | null) => {
      if (!mounted) return;
      setAuth(u);

      const userId = u?.user?.id ?? u?.id ?? null;
      if (userId) {
        // プロフィール
        fetchProfile(userId)
          .then((p) => setProfile(p))
          .catch(() => setProfile(null));

        // 並列取得
        Promise.all([
          fetchUserPosts(userId).then(setPosts).catch(() => setPosts([])),
          fetchHelpedPosts(userId).then(setHelped).catch(() => setHelped([])),
          fetchUserRatings(userId).then((rows) => setRatings(rows as RatingRow[])).catch(() => setRatings([])),
          fetchUserBadges(userId).then((rows) => setBadges(rows as BadgeRow[])).catch(() => setBadges([])),
          fetchShopItems().then((rows) => setShopItems(rows as ShopItem[])).catch(() => setShopItems([])),
          fetchMyItems().then((rows) => setMyItems(rows as MyItem[])).catch(() => setMyItems([])),
          fetchUserApplications(userId).then((rows) => setApplications(rows as ApplicationRow[])).catch(() => setApplications([])),
        ]).finally(() => setLoading(false));
      } else {
        setLoading(false);
      }
    });

    return () => {
      mounted = false;
    };
  }, []);

  if (loading) {
    return (
      <div className="max-w-4xl mx-auto px-4 py-8">
        <p className="text-gray-600">読み込み中...</p>
      </div>
    );
  }

  const currentUserId = auth?.user?.id ?? auth?.id ?? null;
  const currentUserEmail = auth?.user?.email ?? auth?.email ?? '';

  if (!auth || !currentUserId) {
    return (
      <div className="max-w-4xl mx-auto px-4 py-8">
        <p className="text-gray-600">ログインが必要です</p>
      </div>
    );
  }

  return (
    <div className="max-w-4xl mx-auto px-4 py-8 space-y-6">
      <div className="flex items-center gap-4">
        <button onClick={onBack} className="text-sm text-gray-600">
          戻る
        </button>
        <h1 className="text-2xl font-bold">プロフィール</h1>
      </div>

      <div className="bg-white p-6 rounded-2xl border border-gray-100">
        <div className="flex items-center gap-4">
          <img
            src={profile?.icon_url || `https://api.dicebear.com/7.x/avataaars/svg?seed=${currentUserId}`}
            className="w-20 h-20 rounded-full bg-gray-100"
          />
          <div>
            <h2 className="text-lg font-semibold">{profile?.name ?? currentUserEmail}</h2>
            <p className="text-sm text-gray-500">{currentUserEmail}</p>
            <div className="mt-2 text-sm text-gray-600">
              性別: {profile?.gender ?? '未設定'} / 年代: {profile?.age_band ?? '未設定'}
            </div>
          </div>
        </div>

        <div className="mt-4">
          <label className="block text-sm font-medium text-gray-700">自己紹介</label>
          <p className="mt-1 text-sm text-gray-600">{profile?.bio ?? 'まだ自己紹介が登録されていません'}</p>
        </div>
        <div className="mt-4 flex gap-2 text-sm text-gray-600">
          <div>
            ポイント: <strong className="text-amber-600">{profile?.points ?? 0} pt</strong>
          </div>
          <div>
            信頼Lv: <strong>{profile?.trust_level ?? 1}</strong>
          </div>
        </div>
      </div>

      <div className="bg-white p-6 rounded-2xl border border-gray-100">
        <div className="flex gap-2 mb-4">
          <button
            className={`px-3 py-1 rounded ${activeTab === 'created' ? 'bg-amber-100' : 'bg-gray-50'}`}
            onClick={() => setActiveTab('created')}
          >
            出した依頼
          </button>
          <button
            className={`px-3 py-1 rounded ${activeTab === 'helped' ? 'bg-amber-100' : 'bg-gray-50'}`}
            onClick={() => setActiveTab('helped')}
          >
            受けた依頼
          </button>
          <button
            className={`px-3 py-1 rounded ${activeTab === 'applied' ? 'bg-amber-100' : 'bg-gray-50'}`}
            onClick={() => setActiveTab('applied')}
          >
            応募中
          </button>
          <button
            className={`px-3 py-1 rounded ${activeTab === 'ratings' ? 'bg-amber-100' : 'bg-gray-50'}`}
            onClick={() => setActiveTab('ratings')}
          >
            評価
          </button>
          <button
            className={`px-3 py-1 rounded ${activeTab === 'badges' ? 'bg-amber-100' : 'bg-gray-50'}`}
            onClick={() => setActiveTab('badges')}
          >
            バッジ
          </button>
          <button
            className={`px-3 py-1 rounded ${activeTab === 'shop' ? 'bg-amber-100' : 'bg-gray-50'}`}
            onClick={() => setActiveTab('shop')}
          >
            ポイント交換所
          </button>
        </div>

        {activeTab === 'created' && (
          <div>
            <h3 className="text-lg font-semibold mb-4">これまで作成した依頼 ({posts.length})</h3>
            {posts.length === 0 ? (
              <div className="text-gray-600">まだ依頼がありません</div>
            ) : (
              <div className="space-y-4">
                {posts.map((p) => (
                  <div key={p.id} className="p-4 bg-gray-50 rounded-lg border border-gray-100">
                    <div className="flex items-center justify-between">
                      <div>
                        <div className="font-semibold">{p.title}</div>
                        <div className="text-sm text-gray-500">{new Date(p.created_at).toLocaleString()}</div>
                      </div>
                      <div className="text-amber-600 font-semibold">{p.min_reward + p.extra_reward} pt</div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {activeTab === 'helped' && (
          <div>
            <h3 className="text-lg font-semibold mb-4">受けた依頼 ({helped.length})</h3>
            {helped.length === 0 ? (
              <div className="text-gray-600">まだヘルプしていません</div>
            ) : (
              <div className="space-y-4">
                {helped.map((p) => (
                  <div key={p.id} className="p-4 bg-gray-50 rounded-lg border border-gray-100">
                    <div className="font-semibold">{p.title}</div>
                    <div className="text-sm text-gray-500">{new Date(p.created_at).toLocaleString()}</div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {activeTab === 'applied' && (
          <div>
            <h3 className="text-lg font-semibold mb-4">応募中 ({applications.length})</h3>
            {applications.length === 0 ? (
              <div className="text-gray-600">まだ応募はありません</div>
            ) : (
              <div className="space-y-4">
                {applications.map((a) => (
                  <div key={a.id} className="p-4 bg-gray-50 rounded-lg border border-gray-100">
                    <div className="flex items-center justify-between">
                      <div>
                        <div className="font-semibold">{a.post?.title ?? '(タイトル未設定)'}</div>
                        <div className="text-sm text-gray-500">状態: {a.status ?? 'PENDING'}</div>
                        <div className="text-xs text-gray-500">{new Date(a.created_at).toLocaleString()}</div>
                      </div>
                      {/* 何かアクションが必要ならここにボタン追加 */}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {activeTab === 'ratings' && (
          <div>
            <h3 className="text-lg font-semibold mb-4">評価 ({ratings.length})</h3>
            {ratings.length === 0 ? (
              <div className="text-gray-600">まだ評価がありません</div>
            ) : (
              <div className="space-y-4">
                {ratings.map((r, i) => (
                  <div key={i} className="p-4 bg-gray-50 rounded-lg border border-gray-100">
                    <div className="font-semibold">{r.score} / 5</div>
                    <div className="text-sm text-gray-500">{r.comment}</div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {activeTab === 'badges' && (
          <div>
            <h3 className="text-lg font-semibold mb-4">バッジ ({badges.length})</h3>
            {badges.length === 0 ? (
              <div className="text-gray-600">バッジはまだありません</div>
            ) : (
              <div className="flex gap-3 flex-wrap">
                {badges.map((b) => (
                  <div key={b.badge.id} className="p-3 bg-gray-50 rounded-lg border border-gray-100">
                    <div className="font-semibold">{b.badge.name}</div>
                    <div className="text-sm text-gray-500">{b.badge.description}</div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {activeTab === 'shop' && (
          <div>
            <h3 className="text-lg font-semibold mb-4">ポイント交換所</h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {shopItems.map((item) => (
                <div key={item.id} className="p-4 bg-gray-50 rounded-lg border border-gray-100">
                  <div className="flex justify-between items-center">
                    <div>
                      <div className="font-semibold">{item.name}</div>
                      <div className="text-sm text-gray-500">{item.description}</div>
                    </div>
                    <div className="text-right">
                      <div className="text-amber-600 font-semibold">{item.price} pt</div>
                      <button
                        className="mt-2 px-3 py-1 bg-amber-500 text-white rounded"
                        onClick={async () => {
                          try {
                            await exchangeItem(item.id);
                            const [p, mi] = await Promise.all([fetchProfile(currentUserId), fetchMyItems()]);
                            setProfile(p);
                            setMyItems(mi);
                            alert('交換しました');
                          } catch (e) {
                            const msg = e instanceof Error ? e.message : '失敗しました';
                            alert(msg);
                          }
                        }}
                      >
                        交換
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>

            <div className="mt-6">
              <h4 className="font-semibold">所持アイテム</h4>
              {myItems.length === 0 ? (
                <div className="text-gray-600">所持アイテムはありません</div>
              ) : (
                <div className="flex gap-3 flex-wrap">
                  {myItems.map((ui) => (
                    <div key={ui.item.id} className="p-2 bg-gray-50 rounded border">
                      {ui.item.name}
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}