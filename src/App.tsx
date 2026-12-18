import { useState, useRef } from 'react';
import { Header } from './components/Header';
import { HeroSection } from './components/HeroSection';
import { BusinessSections } from './components/BusinessSections';
import { Footer } from './components/Footer';
import { InteractiveModals } from './components/InteractiveModals';
import { BusinessOnlineDashboard } from './components/BusinessOnlineDashboard';
import { useAuth } from './context/AuthContext';
import { Lang, ModalType } from './data/businessData';

export default function App() {
  const { user, signOutUser, signInWithGoogle } = useAuth();
  const [lang, setLang] = useState<Lang>('en');
  const [activeModal, setActiveModal] = useState<ModalType>(null);
  const [viewingHomeWhileSignedIn, setViewingHomeWhileSignedIn] = useState(false);
  const [refreshNonce, setRefreshNonce] = useState(0);
  const usernameInputRef = useRef<HTMLInputElement | null>(null);

  const isSignedIn = Boolean(user);
  const showDashboard = isSignedIn && !viewingHomeWhileSignedIn;
  const displayName = user?.displayName || user?.email || 'Business Owner';

  const handleFocusSignOn = () => {
    if (isSignedIn) {
      setViewingHomeWhileSignedIn(false);
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
    setTimeout(() => {
      usernameInputRef.current?.focus();
    }, 250);
  };

  const handleSignInSuccess = () => {
    setViewingHomeWhileSignedIn(false);
    setActiveModal(null);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleSignOff = async () => {
    await signOutUser();
    setViewingHomeWhileSignedIn(false);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  return (
    <div className="min-h-screen flex flex-col bg-white text-[#141414]">
      <Header
        lang={lang}
        onToggleLang={() => setLang((prev) => (prev === 'en' ? 'es' : 'en'))}
        onOpenModal={(modal) => setActiveModal(modal)}
        onFocusSignOn={handleFocusSignOn}
        isSignedIn={isSignedIn}
        username={displayName}
        onSignOff={handleSignOff}
        onGoHome={() => {
          if (isSignedIn) {
            setViewingHomeWhileSignedIn((prev) => !prev);
          }
          window.scrollTo({ top: 0, behavior: 'smooth' });
        }}
      />

      {showDashboard ? (
        <BusinessOnlineDashboard
          username={displayName}
          refreshNonce={refreshNonce}
          onSignOff={handleSignOff}
          onOpenModal={(modal) => setActiveModal(modal)}
          onExploreProducts={() => {
            setViewingHomeWhileSignedIn(true);
            window.scrollTo({ top: 0, behavior: 'smooth' });
          }}
        />
      ) : (
        <>
          <HeroSection
            lang={lang}
            onSignInSuccess={handleSignInSuccess}
            onOpenModal={(modal) => setActiveModal(modal)}
            usernameInputRef={usernameInputRef}
          />
          <BusinessSections
            lang={lang}
            onOpenModal={(modal) => setActiveModal(modal)}
          />
        </>
      )}

      <Footer
        lang={lang}
        onOpenModal={(modal) => setActiveModal(modal)}
        onRecordSaved={() => setRefreshNonce((n) => n + 1)}
      />

      <InteractiveModals
        activeModal={activeModal}
        onClose={() => setActiveModal(null)}
        onOpenModal={(modal) => setActiveModal(modal)}
        onGoogleSignIn={async () => {
          const signedIn = await signInWithGoogle();
          if (signedIn) handleSignInSuccess();
        }}
        onRecordSaved={() => setRefreshNonce((n) => n + 1)}
      />
    </div>
  );
}
