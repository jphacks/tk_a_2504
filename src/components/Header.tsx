import { useState, useEffect } from 'react';
import { Heart, Plus, User, LogOut, Coins } from 'lucide-react';
import { getCurrentUser, signOut } from '../lib/auth';
import type { AuthResponse } from '../types';

interface HeaderProps {
  onAuthClick: () => void;
  onCreateClick: () => void;
  onProfileClick?: () => void;
  currentPath: string;
  onNavigate: (path: string) => void;
}

export function Header({
  onAuthClick,
  onCreateClick,
  onProfileClick,
  currentPath,
  onNavigate,
}: HeaderProps) {
  const [user, setUser] = useState<AuthResponse | null>(null);

  useEffect(() => {
    getCurrentUser().then(setUser);
  }, []);

  const handleSignOut = async () => {
    await signOut();
    setUser(null);
    window.location.reload();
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
                className={`px-4 py-2 rounded-lg font-medium transition-colors ${currentPath === '/'
                  ? 'bg-teal-50 text-teal-700'
                  : 'text-gray-600 hover:bg-gray-50'
                  }`}
              >
                依頼一覧
              </button>
              <button
                onClick={() => onNavigate('/map')}
                className={`px-4 py-2 rounded-lg font-medium transition-colors ${currentPath === '/map'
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
                {/* ✅ 安全なオプショナルチェーンに変更 */}
                <div className="flex items-center gap-2 px-4 py-2 bg-amber-50 rounded-lg">
                  <Coins className="w-5 h-5 text-amber-600" />
                  <span className="font-semibold text-amber-900">
                    {user?.profile?.points ?? 0} pt
                  </span>
                </div>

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
