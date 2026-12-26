import React, { useState } from 'react';
import { Lock } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { verifyPin } from '../utils/crypto';
import { APP_NAME } from '../constants/defaults';

export const LockScreen: React.FC = () => {
  const { appLock, unlockApp } = useApp();
  const [pin, setPin] = useState('');
  const [error, setError] = useState('');
  const [checking, setChecking] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!appLock) {
      unlockApp();
      return;
    }
    setChecking(true);
    setError('');
    try {
      const ok = await verifyPin(pin, appLock.saltHex, appLock.hashHex, appLock.iterations);
      if (ok) {
        unlockApp();
      } else {
        setError('Incorrect PIN. Please try again.');
        setPin('');
      }
    } catch {
      setError('Could not verify PIN on this device.');
    } finally {
      setChecking(false);
    }
  };

  return (
    <div className="lock-screen" role="dialog" aria-modal="true" aria-label="Application Locked">
      <div className="lock-card stack">
        <div style={{ display: 'flex', justifyContent: 'center' }}>
          <img src="./icons/icon-192.png" alt={APP_NAME} style={{ width: 64, height: 64, borderRadius: 14 }} />
        </div>
        <div>
          <h1 style={{ fontSize: '1.35rem' }}>{APP_NAME}</h1>
          <p className="text-muted text-sm" style={{ marginTop: '0.25rem' }}>
            Enter your PIN to unlock your local diary.
          </p>
        </div>
        <form onSubmit={handleSubmit} className="stack">
          <div className="form-field">
            <label htmlFor="unlock-pin" className="sr-only">
              PIN
            </label>
            <input
              id="unlock-pin"
              type="password"
              inputMode="numeric"
              autoFocus
              className="input"
              placeholder="Enter PIN"
              value={pin}
              onChange={(e) => setPin(e.target.value)}
              style={{ textAlign: 'center', letterSpacing: '0.25em', fontSize: '1.2rem' }}
            />
          </div>
          {error && <div className="alert alert-danger text-sm">{error}</div>}
          <button type="submit" className="btn btn-primary btn-lg" disabled={!pin || checking}>
            <Lock size={17} /> {checking ? 'Verifying…' : 'Unlock'}
          </button>
        </form>
        <p className="text-xs text-muted">
          Note: App PIN restricts on-screen UI access. It does not encrypt the browser&apos;s IndexedDB database. Use password-protected backups in Settings for AES-256-GCM encryption.
        </p>
      </div>
    </div>
  );
};
