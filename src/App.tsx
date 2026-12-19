import { useState, useRef } from 'react';
import { Header, DashboardNavTarget } from './components/Header';
import { HeroSection } from './components/HeroSection';
import { BusinessSections } from './components/BusinessSections';
import { Footer } from './components/Footer';
import { InteractiveModals } from './components/InteractiveModals';
import { BusinessOnlineDashboard, DashboardNavRequest } from './components/BusinessOnlineDashboard';
import { useAuth } from './context/AuthContext';
import { Lang, ModalType } from './data/businessData';

export default function App() {
  const { user, loading: authLoading, signOutUser, signInWithGoogle } = useAuth();
  const [lang, setLang] = useState<Lang>('en');
  const [activeModal, setActiveModal] = useState<ModalType>(null);
  const [activeDashboardTab, setActiveDashboardTab] = useState<
    'overview' | 'manage' | 'routing-balance' | 'brokerage'
  >(() =>
    typeof window !== 'undefined' && window.location.hash.includes('/services/home/brokerage')
      ? 'brokerage'
      : 'overview'
  );
  const [dashboardNavRequest, setDashboardNavRequest] = useState<DashboardNavRequest | null>(null);
  const [refreshNonce, setRefreshNonce] = useState(0);
  const usernameInputRef = useRef<HTMLInputElement | null>(null);

  const isSignedIn = Boolean(user);
  const showDashboard = isSignedIn;
  const displayName = user?.displayName || user?.email || 'Business Owner';

  const handleFocusSignOn = () => {
    if (isSignedIn) {
      setActiveDashboardTab('overview');
      setDashboardNavRequest({ tab: 'overview', nonce: Date.now() });
      setRefreshNonce((n) => n + 1);
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
    setTimeout(() => {
      usernameInputRef.current?.focus();
    }, 250);
  };

  const handleSignInSuccess = () => {
    setActiveModal(null);
    setActiveDashboardTab('overview');
    setDashboardNavRequest({ tab: 'overview', nonce: Date.now() });
    setRefreshNonce((n) => n + 1);
    if (typeof window !== 'undefined') {
      window.history.replaceState(null, '', '#/accounts/home/accountsummary');
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleSignOff = async () => {
    await signOutUser();
    setActiveDashboardTab('overview');
    setDashboardNavRequest(null);
    if (typeof window !== 'undefined' && window.location.hash) {
      window.history.replaceState(null, '', window.location.pathname + window.location.search);
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleDashboardNavigate = (target: DashboardNavTarget) => {
    setActiveDashboardTab(target.tab);
    setDashboardNavRequest({ ...target, nonce: Date.now() });
    if (target.tab !== 'overview' || (!('scrollTo' in target) && !('action' in target))) {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  return (
    <div className="min-h-screen flex flex-col bg-white text-[#141414]">
      <Header
        lang={lang}
        onToggleLang={() => setLang((prev) => (prev === 'en' ? 'es' : 'en'))}
        onOpenModal={(modal) => setActiveModal(modal)}
        onFocusSignOn={handleFocusSignOn}
        isSignedIn={isSignedIn}
        isDashboardView={showDashboard}
        activeDashboardTab={activeDashboardTab}
        onDashboardNavigate={handleDashboardNavigate}
        username={displayName}
        onSignOff={handleSignOff}
        onGoHome={() => {
          if (isSignedIn) {
            setActiveDashboardTab('overview');
            setDashboardNavRequest({ tab: 'overview', nonce: Date.now() });
            setRefreshNonce((n) => n + 1);
          }
          window.scrollTo({ top: 0, behavior: 'smooth' });
        }}
      />

      {authLoading ? (
        <main className="flex-1 bg-[#F2F0EE] flex items-center justify-center py-20">
          <div className="w-8 h-8 border-2 border-[#D71E28] border-t-transparent rounded-full animate-spin" />
        </main>
      ) : showDashboard ? (
        <BusinessOnlineDashboard
          username={displayName}
          refreshNonce={refreshNonce}
          navRequest={dashboardNavRequest}
          onTabChange={setActiveDashboardTab}
          onSignOff={handleSignOff}
          onOpenModal={(modal) => setActiveModal(modal)}
          onExploreProducts={() => {
            setActiveDashboardTab('overview');
            setDashboardNavRequest({ tab: 'overview', nonce: Date.now() });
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
        isDashboardView={showDashboard}
        onSignOff={handleSignOff}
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
