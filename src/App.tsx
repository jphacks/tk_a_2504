import { useState, useEffect } from 'react';
import { Header } from './components/Header';
import { AuthModal } from './components/AuthModal';
import { HomeTimeline } from './pages/HomeTimeline';
import { MapPage } from './pages/MapPage';
import { PostDetail } from './pages/PostDetail';
import { PostEditor } from './pages/PostEditor';
import { Chat } from './pages/Chat';
import { Profile } from './pages/Profile';
import { ProfileEdit } from './pages/ProfileEdit';

type View =
  | { type: 'home' }
  | { type: 'map' }
  | { type: 'detail'; postId: string }
  | { type: 'editor' }
  | { type: 'chat'; postId: string }
  | { type: 'profile' }
  | { type: 'profileEdit' };

function App() {
  const [view, setView] = useState<View>({ type: 'home' });
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [isAuthenticated, setIsAuthenticated] = useState(false);

  useEffect(() => {
    const token = localStorage.getItem('access_token');
    setIsAuthenticated(!!token);
  }, []);

  const handleNavigate = (path: string) => {
    if (path === '/') {
      setView({ type: 'home' });
    } else if (path === '/map') {
      setView({ type: 'map' });
    }
  };

  const handlePostClick = (postId: string) => {
    setView({ type: 'detail', postId });
  };

  const handleCreateClick = () => {
    if (!isAuthenticated) {
      setAuthModalOpen(true);
      return;
    }
    setView({ type: 'editor' });
  };

  const handleChatClick = (postId: string) => {
    setView({ type: 'chat', postId });
  };

  const handleAuthRequired = () => {
    setAuthModalOpen(true);
  };

  const getCurrentPath = () => {
    if (view.type === 'home') return '/';
    if (view.type === 'map') return '/map';
    return '/';
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-teal-50 via-blue-50 to-purple-50">
      <Header
        onAuthClick={() => setAuthModalOpen(true)}
        onCreateClick={handleCreateClick}
        onProfileClick={() => setView({ type: 'profile' })}
        currentPath={getCurrentPath()}
        onNavigate={handleNavigate}
      />

      <main className="pb-12">
        {view.type === 'home' && <HomeTimeline onPostClick={handlePostClick} />}
        {view.type === 'map' && <MapPage onPostClick={handlePostClick} />}
        {view.type === 'profile' && (
          <Profile
            onBack={() => setView({ type: 'home' })}
            onChatClick={(postId) => setView({ type: 'chat', postId })}
            onEdit={() => setView({ type: 'profileEdit' })}
          />
        )}
        {view.type === 'detail' && (
          <PostDetail
            postId={view.postId}
            onBack={() => setView({ type: 'home' })}
            onChatClick={handleChatClick}
            onAuthRequired={handleAuthRequired}
          />
        )}
        {view.type === 'editor' && (
          <PostEditor
            onBack={() => setView({ type: 'home' })}
            onSuccess={() => setView({ type: 'home' })}
          />
        )}
        {view.type === 'chat' && (
          <Chat
            postId={view.postId}
            onBack={() => setView({ type: 'profile' })}  // ← ここを profile に
          />
        )}
        {view.type === 'profileEdit' && (
          <ProfileEdit onBack={() => setView({ type: 'profile' })} />
        )}
      </main>

      <AuthModal
        isOpen={authModalOpen}
        onClose={() => setAuthModalOpen(false)}
        onSuccess={() => window.location.reload()}
      />
    </div>
  );
}

export default App;
