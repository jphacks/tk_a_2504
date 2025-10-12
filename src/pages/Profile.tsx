import { useEffect, useState, useMemo } from 'react';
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
    fetchNotifications,
    hasApplicants,
    // readNotification, // 既読化したいときは使う
} from '../lib/api';
import type { Profile as ProfileType, Post, AuthResponse, NotificationRow } from '../types';

interface ProfileProps {
    onBack: () => void;
    onChatClick: (postId: string) => void;
    onEdit?: () => void;
}

/* ------ 軽量型（any排除用） ------ */
type RatingRow = { score: number; comment?: string | null };
type BadgeRow = { badge: { id: string; name: string; description?: string | null } };
type ShopItem = { id: string; name: string; description?: string | null; price: number };
type UserItem = { item: { id: string; name: string } };
/* -------------------------------- */

function isObject(v: unknown): v is Record<string, unknown> {
    return typeof v === 'object' && v !== null;
}

/** 安全に userId を取り出す（{ user: { id } } or { id } に対応） */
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

/** 安全に email を取り出す（{ user: { email } } or { email } に対応） */
function getUserEmailSafe(u: AuthResponse | null): string {
    if (!u) return '';
    const anyU = u as unknown;
    if (!isObject(anyU)) return '';

    const obj = anyU as Record<string, unknown>;
    const maybeUser = obj.user;
    if (isObject(maybeUser) && typeof (maybeUser as Record<string, unknown>).email === 'string') {
        return (maybeUser as { email: string }).email;
    }
    if (typeof obj.email === 'string') return obj.email as string;
    return '';
}

function getErrorMessage(err: unknown): string {
    if (err instanceof Error) return err.message;
    if (typeof err === 'string') return err;
    try { return JSON.stringify(err); } catch { return 'エラーが発生しました'; }
}

export function Profile({ onBack, onChatClick, onEdit }: ProfileProps) {
    // ---- state（順序固定）----
    const [auth, setAuth] = useState<AuthResponse | null>(null);
    const [profile, setProfile] = useState<ProfileType | null>(null);
    const [posts, setPosts] = useState<Post[]>([]);
    const [helped, setHelped] = useState<Post[]>([]);
    const [ratings, setRatings] = useState<RatingRow[]>([]);
    const [badges, setBadges] = useState<BadgeRow[]>([]);
    const [shopItems, setShopItems] = useState<ShopItem[]>([]);
    const [myItems, setMyItems] = useState<UserItem[]>([]);
    const [notifications, setNotifications] = useState<NotificationRow[]>([]);
    const [hasApplicantsByPostId, setHasApplicantsByPostId] = useState<Map<string, boolean>>(new Map());
    const [activeTab, setActiveTab] =
        useState<'created' | 'helped' | 'ratings' | 'badges' | 'shop'>('created');
    const [loading, setLoading] = useState(true);

    // ---- データロード ----
    useEffect(() => {
        let mounted = true;
        (async () => {
            try {
                const u = await getCurrentUser();
                if (!mounted) return;
                setAuth(u);

                const userId = getUserIdSafe(u);
                if (!userId) { setLoading(false); return; }

                const [
                    p, created, h, r, b, si, mi, notifList
                ] = await Promise.all([
                    fetchProfile(userId).catch<ProfileType | null>(() => null),
                    fetchUserPosts(userId).catch<Post[]>(() => []),
                    fetchHelpedPosts(userId).catch<Post[]>(() => []),
                    fetchUserRatings(userId).catch<RatingRow[]>(() => []),
                    fetchUserBadges(userId).catch<BadgeRow[]>(() => []),
                    fetchShopItems().catch<ShopItem[]>(() => []),
                    fetchMyItems().catch<UserItem[]>(() => []),
                    fetchNotifications().catch<NotificationRow[]>(() => []),
                ]);

                if (!mounted) return;
                setProfile(p);
                setPosts(created);
                setHelped(h);
                setRatings(r);
                setBadges(b);
                setShopItems(si);
                setMyItems(mi);
                setNotifications(notifList);

                // ← ここで「応募有無」を投稿ごとに調べる
                const pairs = await Promise.all(
                    created.map(async (post) => {
                        const exists = await hasApplicants(post.id);
                        return [post.id, exists] as const;
                    })
                );
                if (!mounted) return;
                setHasApplicantsByPostId(new Map(pairs));
            } finally {
                if (mounted) setLoading(false);
            }
        })();
        return () => { mounted = false; };
    }, []);

    // ---- 派生値（Hookは早期returnの前で）----
    const currentUserId = getUserIdSafe(auth);
    const currentUserEmail = getUserEmailSafe(auth);

    const unreadByPostId = useMemo(() => {
        const map = new Map<string, number>();
        notifications.forEach((n: NotificationRow) => {
            if (!n.is_read && n.type === 'application_received' && n.ref_kind === 'post' && n.ref_id) {
                map.set(n.ref_id, (map.get(n.ref_id) ?? 0) + 1);
            }
        });
        return map;
    }, [notifications]);

    // ---- 早期リターン（全Hookの後）----
    if (loading) {
        return (
            <div className="max-w-4xl mx-auto px-4 py-8">
                <p className="text-gray-600">読み込み中...</p>
            </div>
        );
    }
    if (!auth || !currentUserId) {
        return (
            <div className="max-w-4xl mx-auto px-4 py-8">
                <p className="text-gray-600">ログインが必要です</p>
            </div>
        );
    }

    // ---- UI ----
    return (
        <div className="max-w-4xl mx-auto px-4 py-8 space-y-6">
            <div className="flex items-center justify-between">
                <div className="flex items-center gap-4">
                    <button onClick={onBack} className="text-sm text-gray-600">戻る</button>
                    <h1 className="text-2xl font-bold">プロフィール</h1>
                </div>
                <div>
                    <button
                        className="px-3 py-1 bg-amber-500 text-white text-sm rounded-lg"
                        onClick={() => onEdit?.()}
                    >
                        プロフィールを変更
                    </button>
                </div>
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
                    <div>ポイント: <strong className="text-amber-600">{profile?.points ?? 0} pt</strong></div>
                    <div>信頼Lv: <strong>{profile?.trust_level ?? 1}</strong></div>
                </div>
            </div>

            <div className="bg-white p-6 rounded-2xl border border-gray-100">
                <div className="flex gap-2 mb-4">
                    <button className={`px-3 py-1 rounded ${activeTab === 'created' ? 'bg-amber-100' : 'bg-gray-50'}`} onClick={() => setActiveTab('created')}>出した依頼</button>
                    <button className={`px-3 py-1 rounded ${activeTab === 'helped' ? 'bg-amber-100' : 'bg-gray-50'}`} onClick={() => setActiveTab('helped')}>受けた依頼</button>
                    <button className={`px-3 py-1 rounded ${activeTab === 'ratings' ? 'bg-amber-100' : 'bg-gray-50'}`} onClick={() => setActiveTab('ratings')}>評価</button>
                    <button className={`px-3 py-1 rounded ${activeTab === 'badges' ? 'bg-amber-100' : 'bg-gray-50'}`} onClick={() => setActiveTab('badges')}>バッジ</button>
                    <button className={`px-3 py-1 rounded ${activeTab === 'shop' ? 'bg-amber-100' : 'bg-gray-50'}`} onClick={() => setActiveTab('shop')}>ポイント交換所</button>
                </div>

                {activeTab === 'created' && (
                    <div>
                        <h3 className="text-lg font-semibold mb-4">これまで作成した依頼 ({posts.length})</h3>
                        {posts.length === 0 ? (
                            <div className="text-gray-600">まだ依頼がありません</div>
                        ) : (
                            <div className="space-y-4">
                                {posts.map((p) => {
                                    const unread = unreadByPostId.get(p.id) ?? 0;
                                    const canChat = p.status === 'IN_PROGRESS' || p.status === 'MATCHED';
                                    const hasApps = hasApplicantsByPostId.get(p.id) === true;
                                    return (
                                        <div key={p.id} className="p-4 bg-gray-50 rounded-lg border border-gray-100">
                                            <div className="flex items-center justify-between">
                                                <div>
                                                    <div className="font-semibold flex items-center gap-2">
                                                        {p.title}
                                                        {unread > 0 && (
                                                            <span className="px-2 py-0.5 text-xs rounded-full bg-red-100 text-red-700">
                                                                新着応募 {unread}
                                                            </span>
                                                        )}
                                                    </div>
                                                    <div className="text-sm text-gray-500">{new Date(p.created_at).toLocaleString()}</div>
                                                </div>
                                                <div className="text-right">
                                                    <div className="text-amber-600 font-semibold">{p.min_reward + p.extra_reward} pt</div>
                                                    {(unread > 0 || hasApps || canChat) && (
                                                        <button
                                                            className="mt-2 px-3 py-1 bg-teal-600 text-white rounded"
                                                            onClick={() => onChatClick(p.id)}
                                                            title="チャットを開く"
                                                        >
                                                            チャットを開く
                                                        </button>
                                                    )}
                                                </div>
                                            </div>
                                        </div>
                                    );
                                })}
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
                            {helped.map((p) => {
                            // サーバの状態名に合わせて条件を調整。今は「常にボタン表示」にして確実に遷移できるようにする
                            const canChat = true; // もし制御したければ: ['MATCHED','IN_PROGRESS','COMPLETED'].includes(p.status)

                            return (
                                <div key={p.id} className="p-4 bg-gray-50 rounded-lg border border-gray-100">
                                <div className="flex items-center justify-between">
                                    <div>
                                    <div className="font-semibold">{p.title}</div>
                                    <div className="text-sm text-gray-500">
                                        {new Date(p.created_at).toLocaleString()}
                                    </div>
                                    </div>
                                    <div className="text-right">
                                    <div className="text-xs text-gray-500 mb-2">状態: {p.status}</div>
                                    {canChat && (
                                        <button
                                        className="px-3 py-1 bg-teal-600 text-white rounded"
                                        onClick={() => onChatClick(p.id)}
                                        title="チャットを開く"
                                        >
                                        チャットを開く
                                        </button>
                                    )}
                                    </div>
                                </div>
                                </div>
                            );
                            })}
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
                                        <div className="text-sm text-gray-500">{r.comment ?? ''}</div>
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
                                        <div className="text-sm text-gray-500">{b.badge.description ?? ''}</div>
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
                                            <div className="text-sm text-gray-500">{item.description ?? ''}</div>
                                        </div>
                                        <div className="text-right">
                                            <div className="text-amber-600 font-semibold">{item.price} pt</div>
                                            <button
                                                className="mt-2 px-3 py-1 bg-amber-500 text-white rounded"
                                                onClick={async () => {
                                                    try {
                                                        await exchangeItem(item.id);
                                                        const [p, mi] = await Promise.all([
                                                            fetchProfile(currentUserId as string),
                                                            fetchMyItems(),
                                                        ]);
                                                        setProfile(p);
                                                        setMyItems(mi);
                                                        alert('交換しました');
                                                    } catch (e: unknown) {
                                                        alert(getErrorMessage(e) || '失敗しました');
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