import React, { useState, useEffect } from 'react';
import { COPY, Lang, ModalType } from '../data/businessData';
import { useAuth } from '../context/AuthContext';

interface HeroSectionProps {
  lang: Lang;
  onSignInSuccess: () => void;
  onOpenModal: (modal: ModalType) => void;
  usernameInputRef: React.RefObject<HTMLInputElement | null>;
}

export const HeroSection: React.FC<HeroSectionProps> = ({
  lang,
  onSignInSuccess,
  onOpenModal,
  usernameInputRef,
}) => {
  const t = COPY[lang];
  const { user, signInWithGoogle, authError, clearAuthError } = useAuth();
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [saveUsername, setSaveUsername] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    const saved = localStorage.getItem('wf_saved_username');
    if (saved) {
      setUsername(saved);
      setSaveUsername(true);
    }
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    clearAuthError();
    const cleanUser = username.trim();
    if (saveUsername && cleanUser) {
      localStorage.setItem('wf_saved_username', cleanUser);
    } else if (!saveUsername) {
      localStorage.removeItem('wf_saved_username');
    }

    if (user) {
      onSignInSuccess();
      return;
    }

    setSubmitting(true);
    const signedIn = await signInWithGoogle();
    setSubmitting(false);
    if (signedIn) {
      onSignInSuccess();
    }
  };

  return (
    <section className="w-full wf-hero-backdrop border-b border-[#E5E2E0]">
      <div className="max-w-[1160px] mx-auto px-4 sm:px-6 py-8 md:py-10">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-6 items-center">
          {/* Left Column: Floating Wells Fargo Sign On Card */}
          <div className="lg:col-span-4 xl:col-span-3 flex justify-center lg:justify-start">
            <div className="w-full max-w-[300px] bg-white rounded-[12px] overflow-hidden wf-signon-card border border-[#E5E1DE]/80">
              <form onSubmit={handleSubmit} className="p-5 pb-4" noValidate>
                <h2 className="text-[21px] font-normal text-[#141414] leading-tight">
                  {t.greeting}
                </h2>
                <p className="text-[12.5px] text-[#3B3331] mt-1 mb-4">
                  {t.signOnSubtitle}
                </p>

                {/* Username Field */}
                <div className="mb-3.5">
                  <label
                    htmlFor="wf-username"
                    className="block text-[11px] text-[#665E5C] leading-none mb-0.5"
                  >
                    {username ? t.username : '\u00A0'}
                  </label>
                  <input
                    ref={usernameInputRef}
                    id="wf-username"
                    type="text"
                    autoComplete="username"
                    value={username}
                    onChange={(e) => {
                      setUsername(e.target.value);
                      if (authError) clearAuthError();
                    }}
                    placeholder={t.username}
                    className="w-full pb-1.5 pt-0.5 px-1 text-[14.5px] text-[#141414] placeholder:text-[#665E5C] bg-transparent border-b border-[#75706E] focus:border-[#5A469B] focus:border-b-2 focus:outline-none transition-colors"
                  />
                </div>

                {/* Password Field with Show/Hide */}
                <div className="mb-4 relative">
                  <label
                    htmlFor="wf-password"
                    className="block text-[11px] text-[#665E5C] leading-none mb-0.5"
                  >
                    {password ? t.password : '\u00A0'}
                  </label>
                  <div className="relative flex items-center border-b border-[#75706E] focus-within:border-[#5A469B] focus-within:border-b-2 transition-colors">
                    <input
                      id="wf-password"
                      type={showPassword ? 'text' : 'password'}
                      autoComplete="current-password"
                      value={password}
                      onChange={(e) => {
                        setPassword(e.target.value);
                        if (authError) clearAuthError();
                      }}
                      placeholder={t.password}
                      className="w-full pb-1.5 pt-0.5 px-1 pr-12 text-[14.5px] text-[#141414] placeholder:text-[#665E5C] bg-transparent focus:outline-none"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((prev) => !prev)}
                      className="absolute right-0.5 bottom-1.5 text-[12px] font-medium text-[#5A469B] hover:text-[#3F2F75] underline cursor-pointer"
                    >
                      {showPassword ? t.hide : t.show}
                    </button>
                  </div>
                </div>

                {/* Save Username Checkbox */}
                <label className="inline-flex items-center gap-2.5 text-[12.5px] text-[#3B3331] cursor-pointer select-none mb-4">
                  <input
                    type="checkbox"
                    checked={saveUsername}
                    onChange={(e) => setSaveUsername(e.target.checked)}
                    className="w-[16px] h-[16px] rounded-[2px] border border-[#75706E] accent-[#D71E28] cursor-pointer"
                  />
                  <span>{t.saveUsername}</span>
                </label>

                {authError && (
                  <p className="text-[12px] text-[#B31B24] mb-3 leading-snug" role="alert">
                    {authError}
                  </p>
                )}

                {/* Sign On + Enroll Row */}
                <div className="flex items-center gap-4">
                  <button
                    type="submit"
                    disabled={submitting}
                    className="bg-[#D71E28] hover:bg-[#B31B24] disabled:opacity-70 text-white text-[14px] font-semibold px-8 py-2 rounded-full transition-colors cursor-pointer whitespace-nowrap shadow-xs"
                  >
                    {submitting ? 'Signing on...' : user ? 'Open Dashboard' : t.signOn}
                  </button>
                  <button
                    type="button"
                    onClick={() => onOpenModal('enroll')}
                    className="text-[13.5px] font-normal text-[#141414] hover:text-[#5A469B] hover:underline cursor-pointer whitespace-nowrap"
                  >
                    {t.enroll}
                  </button>
                </div>
              </form>

              {/* Sign On Card Footer */}
              <div className="bg-[#F4F0ED] px-5 py-3.5 border-t border-[#E6E1DD] flex flex-col gap-1.5 text-[12px] text-[#3B3331]">
                <button
                  type="button"
                  onClick={() => onOpenModal('passkey')}
                  className="text-left hover:text-[#5A469B] hover:underline cursor-pointer w-fit"
                >
                  {t.passkey}
                </button>
                <button
                  type="button"
                  onClick={() => onOpenModal('forgot')}
                  className="text-left hover:text-[#5A469B] hover:underline cursor-pointer w-fit"
                >
                  {t.forgot}
                </button>
                <button
                  type="button"
                  onClick={() => onOpenModal('security-center')}
                  className="text-left hover:text-[#5A469B] hover:underline cursor-pointer w-fit"
                >
                  {t.securityCenter}
                </button>
              </div>
            </div>
          </div>

          {/* Center Column: Hero Copy & CTA */}
          <div className="lg:col-span-5 xl:col-span-6 lg:pl-4 text-left">
            <h1 className="text-[36px] sm:text-[44px] lg:text-[48px] font-normal text-[#141414] leading-[1.12] tracking-[-0.015em] text-balance">
              {t.heroTitle}
            </h1>
            <p className="text-[17px] sm:text-[18px] text-[#2B2523] mt-4 max-w-[460px] leading-[1.45]">
              {t.heroSubtitle}
            </p>
            <div className="mt-6">
              <button
                type="button"
                onClick={() => onOpenModal('checking-bonus')}
                className="bg-white hover:bg-[#F4F0ED] text-[#141414] text-[14.5px] font-semibold px-9 py-2.5 rounded-full border border-[#3B3331] transition-colors cursor-pointer whitespace-nowrap"
              >
                {t.getStarted}
              </button>
            </div>
          </div>

          {/* Right Column: Iconic $825 Cash Bonus Promo Graphic */}
          <div className="lg:col-span-3 flex flex-col items-start lg:items-center justify-center select-none">
            <button
              type="button"
              onClick={() => onOpenModal('checking-bonus')}
              className="group text-center cursor-pointer focus-visible:outline-[#5A469B] rounded-xl p-2 transition-transform duration-150 hover:scale-[1.02]"
              aria-label="Learn how to earn up to an $825 cash bonus"
            >
              <div className="text-[22px] sm:text-[24px] font-normal text-[#9E1B24] leading-tight tracking-[-0.01em]">
                {t.earnUpTo}
              </div>
              <div className="flex items-start justify-center text-[#9E1B24] leading-[0.88] my-1 tabular-nums">
                <span className="text-[42px] sm:text-[48px] font-semibold mt-1 mr-0.5">$</span>
                <span className="text-[84px] sm:text-[98px] font-bold tracking-[-0.04em]">825</span>
              </div>
              <div className="text-[25px] sm:text-[27px] font-semibold text-[#9E1B24] leading-tight tracking-[-0.01em]">
                {t.cashBonus}
              </div>
            </button>
          </div>
        </div>
      </div>
    </section>
  );
};
