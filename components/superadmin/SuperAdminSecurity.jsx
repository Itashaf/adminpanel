'use client';

import { useEffect, useState } from 'react';
import { FiShield, FiCheckCircle, FiCopy } from 'react-icons/fi';
import Button from '@/components/Button';
import Input from '@/components/Input';
import { getMfaStatus, postMfaStep } from '@/lib/api';

export default function SuperAdminSecurity() {
  const [status, setStatus] = useState(null); // { enabled, recoveryCodesLeft }
  const [error, setError] = useState('');
  const [setup, setSetup] = useState(null); // { secret, qrDataUrl } while turning on
  const [recoveryCodes, setRecoveryCodes] = useState(null); // shown once, right after turning on
  const [code, setCode] = useState('');
  const [password, setPassword] = useState('');
  const [showDisable, setShowDisable] = useState(false);
  const [busy, setBusy] = useState(false);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    let cancelled = false;
    getMfaStatus()
      .then((s) => !cancelled && setStatus(s))
      .catch((err) => !cancelled && setError(err.message));
    return () => {
      cancelled = true;
    };
  }, []);

  const run = async (fn) => {
    setError('');
    setBusy(true);
    try {
      await fn();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  const startSetup = () => run(async () => setSetup(await postMfaStep('setup')));

  const confirmEnable = () =>
    run(async () => {
      const result = await postMfaStep('enable', { code });
      setRecoveryCodes(result.recoveryCodes);
      setStatus({ enabled: true, recoveryCodesLeft: result.recoveryCodes.length });
      setSetup(null);
      setCode('');
    });

  const confirmDisable = () =>
    run(async () => {
      await postMfaStep('disable', { password, code });
      setStatus({ enabled: false, recoveryCodesLeft: 0 });
      setShowDisable(false);
      setPassword('');
      setCode('');
    });

  const copyCodes = async () => {
    try {
      await navigator.clipboard.writeText(recoveryCodes.join('\n'));
      setCopied(true);
    } catch {
      // The codes stay on screen to copy by hand.
    }
  };

  return (
    <div className="space-y-5 pb-12 max-w-2xl">
      <div className="flex items-center gap-3">
        <span className="flex items-center justify-center w-11 h-11 rounded-xl bg-indigo-100 text-indigo-700 shrink-0">
          <FiShield className="w-5 h-5" />
        </span>
        <div>
          <h1 className="text-2xl font-bold text-gray-900 leading-tight">Security</h1>
          <p className="text-sm text-gray-500">Two-step verification for your Super Admin sign-in.</p>
        </div>
      </div>

      {error && <p className="text-sm text-red-500 bg-red-50 border border-red-100 rounded-lg px-4 py-3">{error}</p>}

      {!status && !error && <div className="h-32 bg-gray-100 rounded-2xl animate-pulse" />}

      {recoveryCodes && (
        <div className="bg-amber-50 border border-amber-200 rounded-2xl p-5 space-y-3">
          <p className="text-sm font-semibold text-amber-900">Save your recovery codes now</p>
          <p className="text-sm text-amber-800">
            Each code works once, if you lose your phone. They are shown only this one time. Store them somewhere safe, away from this computer.
          </p>
          <div className="grid grid-cols-2 gap-2 font-mono text-sm text-gray-900">
            {recoveryCodes.map((c) => (
              <span key={c} className="bg-white border border-amber-200 rounded-lg px-3 py-2 text-center">
                {c}
              </span>
            ))}
          </div>
          <div className="flex gap-2">
            <Button label={copied ? 'Copied' : 'Copy codes'} variant="secondary" icon={<FiCopy className="w-4 h-4" />} onClick={copyCodes} />
            <Button label="I have saved them" onClick={() => setRecoveryCodes(null)} />
          </div>
        </div>
      )}

      {status && !status.enabled && !setup && (
        <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-5 space-y-3">
          <p className="text-sm text-gray-600">
            Two-step verification is <span className="font-semibold text-gray-900">off</span>. Turning it on asks for a 6-digit code from an authenticator app (Google
            Authenticator, Microsoft Authenticator, Authy) every time you sign in, after your password.
          </p>
          <Button label={busy ? 'Starting...' : 'Turn on'} onClick={startSetup} disabled={busy} />
        </div>
      )}

      {setup && (
        <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-5 space-y-4">
          <p className="text-sm font-semibold text-gray-900">1. Scan this with your authenticator app</p>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={setup.qrDataUrl} alt="QR code for your authenticator app" width={220} height={220} className="rounded-lg border border-gray-100" />
          <p className="text-xs text-gray-500">
            Cannot scan? Enter this key in the app instead: <span className="font-mono text-gray-900 break-all">{setup.secret}</span>
          </p>
          <p className="text-sm font-semibold text-gray-900">2. Enter the 6-digit code it shows</p>
          <Input type="text" inputMode="numeric" placeholder="123456" value={code} onChange={(e) => setCode(e.target.value)} />
          <div className="flex gap-2">
            <Button
              label="Cancel"
              variant="secondary"
              onClick={() => {
                setSetup(null);
                setCode('');
                setError('');
              }}
            />
            <Button label={busy ? 'Checking...' : 'Turn on'} onClick={confirmEnable} disabled={busy || !code.trim()} />
          </div>
        </div>
      )}

      {status?.enabled && (
        <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-5 space-y-3">
          <p className="flex items-center gap-2 text-sm text-gray-600">
            <FiCheckCircle className="w-4 h-4 text-emerald-600" />
            Two-step verification is <span className="font-semibold text-gray-900">on</span>. Recovery codes left:{' '}
            <span className="font-semibold text-gray-900">{status.recoveryCodesLeft}</span>
          </p>
          {!showDisable ? (
            <Button label="Turn off" variant="secondary" onClick={() => setShowDisable(true)} />
          ) : (
            <div className="space-y-3">
              <p className="text-sm text-gray-500">Enter your password and a current code (or a recovery code) to turn it off.</p>
              <Input type="password" placeholder="Password" value={password} onChange={(e) => setPassword(e.target.value)} />
              <Input type="text" placeholder="Code" value={code} onChange={(e) => setCode(e.target.value)} />
              <div className="flex gap-2">
                <Button
                  label="Cancel"
                  variant="secondary"
                  onClick={() => {
                    setShowDisable(false);
                    setPassword('');
                    setCode('');
                    setError('');
                  }}
                />
                <Button label={busy ? 'Turning off...' : 'Turn off'} onClick={confirmDisable} disabled={busy || !password || !code.trim()} />
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
