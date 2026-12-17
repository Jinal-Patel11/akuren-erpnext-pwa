import React, { useEffect, useRef, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { LogOut, Monitor, RefreshCw, Settings, Share2 } from 'lucide-react';

/**
 * Shared user avatar button + Frappe-style popover menu (`My Settings`,
 * `Manage Dock`, optional `Share & Install`, `Reload`, `Logout`).
 */
export default function UserAvatarMenu({
  initialChar,
  userLabel,
  wrapperClassName = 'mobile-user-wrap',
  popoverClassName = 'mobile-user-popover',
  avatarStyle,
  showTooltip = false,
  onOpenSettings,
  onOpenManageDock,
  onOpenShare,
  onLogout,
}) {
  const { t } = useTranslation();
  const { pathname, search } = useLocation();
  const [open, setOpen] = useState(false);
  const wrapRef = useRef(null);

  useEffect(() => {
    setOpen(false);
  }, [pathname, search]);

  useEffect(() => {
    if (!open) return undefined;

    const onPointerDown = (e) => {
      if (wrapRef.current && !wrapRef.current.contains(e.target)) {
        setOpen(false);
      }
    };
    const onKeyDown = (e) => {
      if (e.key === 'Escape') {
        setOpen(false);
      }
    };

    document.addEventListener('mousedown', onPointerDown);
    document.addEventListener('touchstart', onPointerDown);
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('mousedown', onPointerDown);
      document.removeEventListener('touchstart', onPointerDown);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [open]);

  return (
    <div ref={wrapRef} className={wrapperClassName}>
      <button
        type="button"
        className="avatar-circle"
        style={avatarStyle}
        onClick={() => setOpen((v) => !v)}
        title={userLabel}
        aria-expanded={open}
        aria-haspopup="menu"
        {...(showTooltip ? { 'data-tooltip': userLabel } : {})}
      >
        {initialChar}
      </button>

      {open && (
        <div className={`popover-menu ${popoverClassName}`} role="menu">
          <button
            type="button"
            className="popover-item"
            role="menuitem"
            onClick={() => {
              setOpen(false);
              onOpenSettings?.();
            }}
          >
            <Settings size={15} />
            <span>{t('desk.mySettings')}</span>
          </button>

          <button
            type="button"
            className="popover-item"
            role="menuitem"
            onClick={() => {
              setOpen(false);
              onOpenManageDock?.();
            }}
          >
            <Monitor size={15} />
            <span>{t('desk.manageDock')}</span>
          </button>

          {onOpenShare && (
            <button
              type="button"
              className="popover-item"
              role="menuitem"
              onClick={() => {
                setOpen(false);
                onOpenShare();
              }}
            >
              <Share2 size={15} />
              <span>{t('pwa.shareAndInstall')}</span>
            </button>
          )}

          <button
            type="button"
            className="popover-item"
            role="menuitem"
            onClick={() => window.location.reload()}
          >
            <RefreshCw size={15} />
            <span>{t('desk.reload')}</span>
          </button>

          <div className="popover-divider" />

          <button
            type="button"
            className="popover-item"
            role="menuitem"
            onClick={async () => {
              setOpen(false);
              await onLogout?.();
            }}
          >
            <LogOut size={15} />
            <span>{t('desk.logout')}</span>
          </button>
        </div>
      )}
    </div>
  );
}
