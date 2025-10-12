import { useEffect, useMemo, useState } from 'react';
import { Heart, Plus, User, LogOut, Coins } from 'lucide-react';
import { supabase } from '../lib/supabase';
import { getCurrentUser, signOut } from '../lib/auth';
import { fetchProfile } from '../lib/api';
import type { AuthResponse, NotificationRow } from '../types';
import type { RealtimePostgresInsertPayload } from '@supabase/supabase-js';

type HeaderProps = {
  onAuthClick: () => void;
  onCreateClick: () => void;
  onProfileClick?: () => void;
  currentPath: string;
  onNavigate: (path: string) => void;
};

/* ---------- 型ガード（AuthResponseの揺れ対策） ---------- */
function isObject(v: unknown): v is Record<string, unknown> {
  return typeof v === 'object' && v !== null;
}
function hasStringId(v: unknown): v is { id: string } {
  return isObject(v) && typeof (v as { id?: unknown }).id === 'string';
}
function hasUserWithStringId(v: unknown): v is { user: { id: string } } {
  return (
    isObject(v) &&
    isObject((v as { user?: unknown }).user) &&
    typeof ((v as { user: { id?: unknown } }).user.id) === 'string'
  );
}
/** AuthResponse かもしれない値から userId を安全に取り出す */
function getUserIdSafe(u: unknown): string | null {
  if (hasUserWithStringId(u)) return (u as { user: { id: string } }).user.id;
  if (hasStringId(u)) return (u as { id: string }).id;
  return null;
}
/* -------------------------------------------------------- */

export function Header({
  onAuthClick,
  onCreateClick,
  onProfileClick,
  currentPath,
  onNavigate,
}: HeaderProps) {
  const [user, setUser] = useState<AuthResponse | null>(null);
  const [profile, setProfile] = useState<any | null>(null);
  const [notifCount, setNotifCount] = useState<number>(0);

  // ログインユーザー取得
  useEffect(() => {
    let mounted = true;
    getCurrentUser()
      .then((u) => {
        if (mounted) setUser(u);
      })
      .catch(() => {
        if (mounted) setUser(null);
      });
    return () => {
      mounted = false;
    };
  }, []);

  // fetch full profile (to get latest points) when we have user id
  useEffect(() => {
    let mounted = true;
    const myId = getUserIdSafe(user);
    if (!myId) return;
    (async () => {
      try {
        const p = await fetchProfile(myId).catch(() => null);
        if (!mounted) return;
        setProfile(p);
      } catch {
        if (mounted) setProfile(null);
      }
    })();
    return () => { mounted = false; };
  }, [user]);

  // userId をメモ化（キャストなし）
  const myId = useMemo<string | null>(() => getUserIdSafe(user), [user]);

  // 通知リアルタイム購読（payload 型を明示）
  useEffect(() => {
    if (!myId) return;

    const channel = supabase
      .channel(`notif-${myId}`)
      .on(
        'postgres_changes',
        {
          event: 'INSERT',
          schema: 'public',
          table: 'notifications',
          filter: `user_id=eq.${myId}`,
        },
        (payload: RealtimePostgresInsertPayload<NotificationRow>) => {
          const n = payload.new;
          setNotifCount((c) => c + 1);
          alert(n.title ?? '新しい通知');
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [myId]);

  const handleSignOut = async (): Promise<void> => {
    try {
      await signOut();
    } finally {
      setUser(null);
      window.location.reload();
    }
  };

  return (
    <header className="bg-white border-b border-gray-200 sticky top-0 z-40">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between h-16">
          <div className="flex items-center gap-8">
            <button
              onClick={() => onNavigate('/')}
              className="flex items-center gap-2 text-xl font-bold text-teal-600"
            >
              <Heart className="w-6 h-6 fill-teal-600" />
              TasukeAi
            </button>

            <nav className="hidden md:flex items-center gap-1">
              <button
                onClick={() => onNavigate('/')}
                className={`px-4 py-2 rounded-lg font-medium transition-colors ${
                  currentPath === '/'
                    ? 'bg-teal-50 text-teal-700'
                    : 'text-gray-600 hover:bg-gray-50'
                }`}
              >
                依頼一覧
              </button>
              <button
                onClick={() => onNavigate('/map')}
                className={`px-4 py-2 rounded-lg font-medium transition-colors ${
                  currentPath === '/map'
                    ? 'bg-teal-50 text-teal-700'
                    : 'text-gray-600 hover:bg-gray-50'
                }`}
              >
                マップ
              </button>
            </nav>
          </div>

          <div className="flex items-center gap-3">
            {user ? (
              <>
                <div className="flex items-center gap-2 px-4 py-2 bg-amber-50 rounded-lg">
                  <Coins className="w-5 h-5 text-amber-600" />
                  <span className="font-semibold text-amber-900">
                    {profile?.points ?? user?.profile?.points ?? 0} pt
                  </span>
                </div>

                {notifCount > 0 && (
                  <span className="px-2 py-1 text-xs rounded-full bg-red-100 text-red-700">
                    新着 {notifCount}
                  </span>
                )}

                <button
                  onClick={onCreateClick}
                  className="flex items-center gap-2 px-4 py-2 bg-teal-600 text-white rounded-lg font-medium hover:bg-teal-700 transition-colors"
                >
                  <Plus className="w-5 h-5" />
                  <span className="hidden sm:inline">依頼作成</span>
                </button>

                <button
                  onClick={onProfileClick}
                  className="p-2 text-gray-600 hover:bg-gray-50 rounded-lg transition-colors"
                >
                  <User className="w-5 h-5" />
                </button>

                <button
                  onClick={handleSignOut}
                  className="p-2 text-gray-600 hover:bg-gray-50 rounded-lg transition-colors"
                >
                  <LogOut className="w-5 h-5" />
                </button>
              </>
            ) : (
              <button
                onClick={onAuthClick}
                className="px-6 py-2 bg-teal-600 text-white rounded-lg font-medium hover:bg-teal-700 transition-colors"
              >
                ログイン
              </button>
            )}
          </div>
        </div>
      </div>
    </header>
  );
}