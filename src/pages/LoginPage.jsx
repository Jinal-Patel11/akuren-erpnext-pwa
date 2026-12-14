import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Eye, EyeOff, Share2, Smartphone } from 'lucide-react';
import { useAuth } from '../hooks/useAuth';
import { sendEmailLoginLink } from '../api/auth';
import { usePwaInstall } from '../hooks/usePwaInstall';
import InstallShareModal from '../components/InstallShareModal';
import { AkurenLogoMark } from '../components/AkurenLoader';

const LANGUAGES = [
  { code: 'en', label: 'English' },
  { code: 'gu', label: 'ગુજરાતી' },
  { code: 'hi', label: 'हिन्दी' },
];

export default function LoginPage() {
  const { t, i18n } = useTranslation();
  const { signIn } = useAuth();
  const navigate = useNavigate();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [sendingLink, setSendingLink] = useState(false);
  const [error, setError] = useState('');
  const [infoMsg, setInfoMsg] = useState('');
  const [installModalOpen, setInstallModalOpen] = useState(false);
  const { isIos, isStandalone } = usePwaInstall();

  const handleLangChange = (e) => {
    const lang = e.target.value;
    i18n.changeLanguage(lang);
    localStorage.setItem('akuren_pwa_lang', lang);
  };

  const handleLogin = async (e) => {
    e.preventDefault();
    setError('');
    setInfoMsg('');
    if (!email.trim() || !password) {
      setError(t('auth.enterCredentials'));
      return;
    }
    setSubmitting(true);
    try {
      await signIn(email.trim(), password);
      navigate('/', { replace: true });
    } catch (err) {
      setError(err?.message || t('auth.loginFailed'));
    } finally {
      setSubmitting(false);
    }
  };

  const handleEmailLink = async () => {
    setError('');
    setInfoMsg('');
    const target = email.trim();
    if (!target) {
      setError(t('auth.enterEmailFirst'));
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(target)) {
      setError(t('auth.enterValidEmail'));
      return;
    }
    setSendingLink(true);
    try {
      await sendEmailLoginLink(target);
      setInfoMsg(t('auth.emailLinkSent'));
    } catch (err) {
      setError(err?.message || t('auth.emailLinkFailed'));
    } finally {
      setSendingLink(false);
    }
  };

  return (
    <div className="login-page">
      <div className="login-top-bar">
        <select
          aria-label={t('settings.language')}
          className="lang-pill"
          value={i18n.language}
          onChange={handleLangChange}
        >
          {LANGUAGES.map((l) => (
            <option key={l.code} value={l.code}>
              {l.label}
            </option>
          ))}
        </select>
      </div>

      <div className="login-card">
        <div className="login-brand-row">
          <AkurenLogoMark size={64} active={submitting || sendingLink} alt="Akuren Crane Manufacturing" />
          <div className="login-brand-meta">
            <div className="login-brand-title">Akuren ERP</div>
            <div className="login-brand-sub">Akuren Crane Manufacturing</div>
          </div>
        </div>

        <h1 className="login-title">{t('auth.signIn')}</h1>
        <p className="login-subtitle">{t('auth.welcomeSubtitle')}</p>

        {error && (
          <div className="banner banner-danger" role="alert">
            <span>{error}</span>
          </div>
        )}
        {infoMsg && (
          <div className="banner banner-success" role="status">
            <span>{infoMsg}</span>
          </div>
        )}

        <form onSubmit={handleLogin}>
          <div className="form-group">
            <label className="form-label" htmlFor="login-email">
              {t('auth.email')}
            </label>
            <input
              id="login-email"
              type="text"
              autoComplete="username"
              className="form-input"
              placeholder="jane@example.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
          </div>

          <div className="form-group" style={{ marginBottom: 8 }}>
            <label className="form-label" htmlFor="login-password">
              {t('auth.password')}
            </label>
            <div className="input-with-icon">
              <input
                id="login-password"
                type={showPassword ? 'text' : 'password'}
                autoComplete="current-password"
                className="form-input"
                placeholder="••••••••"
                style={{ paddingRight: 44 }}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />
              <button
                type="button"
                className="input-icon-btn"
                onClick={() => setShowPassword((v) => !v)}
                aria-label={showPassword ? t('auth.hidePassword') : t('auth.showPassword')}
              >
                {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
              </button>
            </div>
          </div>

          <div style={{ textAlign: 'right', marginBottom: 18 }}>
            <button
              type="button"
              onClick={() => setInfoMsg(t('auth.forgotHelp'))}
              style={{
                background: 'none',
                border: 'none',
                padding: 0,
                fontSize: 13,
                color: '#4B5563',
                cursor: 'pointer',
              }}
            >
              {t('auth.forgotPassword')}
            </button>
          </div>

          <div className="stack-sm">
            <button type="submit" className="btn btn-primary btn-block" disabled={submitting}>
              {submitting ? t('common.loading') : t('auth.continue')}
            </button>

            <button
              type="button"
              className="btn btn-secondary btn-block"
              disabled={sendingLink}
              onClick={handleEmailLink}
            >
              {sendingLink ? t('common.loading') : t('auth.loginWithEmailLink')}
            </button>
          </div>
        </form>

        <div style={{ marginTop: 14, paddingTop: 12, borderTop: '1px solid var(--border-color)' }}>
          {isIos && !isStandalone && (
            <div style={{ fontSize: 12, color: 'var(--akuren-maroon)', fontWeight: 600, marginBottom: 8 }}>
              {t('pwa.iosBannerShort')}
            </div>
          )}
          <button
            type="button"
            className="btn btn-outline btn-block btn-sm"
            onClick={() => setInstallModalOpen(true)}
          >
            {isIos ? <Smartphone size={15} /> : <Share2 size={15} />}
            <span>{t('pwa.shareAndInstall')}</span>
          </button>
        </div>
      </div>

      <InstallShareModal isOpen={installModalOpen} onClose={() => setInstallModalOpen(false)} />
    </div>
  );
}
