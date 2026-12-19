import { useState } from 'react';
import { signInWithEmailAndPassword } from 'firebase/auth';
import { LockKeyhole, X } from 'lucide-react';
import { auth } from '../lib/firebase';

interface LoginModalProps {
  onClose: () => void;
  onError: (message: string) => void;
}

export function LoginModal({ onClose, onError }: LoginModalProps) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    setSubmitting(true);
    onError('');
    try {
      await signInWithEmailAndPassword(auth, email.trim(), password);
      onClose();
    } catch (error) {
      onError(error instanceof Error ? error.message : 'Sign-in failed.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[70] flex items-center justify-center bg-slate-950/60 p-4">
      <section role="dialog" aria-modal="true" aria-labelledby="staff-login-title" className="w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl">
        <div className="mb-5 flex items-start justify-between">
          <div>
            <div className="mb-3 flex h-10 w-10 items-center justify-center rounded-xl bg-blue-50 text-blue-700">
              <LockKeyhole className="h-5 w-5" />
            </div>
            <h2 id="staff-login-title" className="text-xl font-bold text-slate-900">Staff sign in</h2>
            <p className="mt-1 text-sm text-slate-500">Use your Office of the Sub-Collector account.</p>
          </div>
          <button type="button" aria-label="Close login" onClick={onClose} className="rounded-lg p-2 text-slate-500 hover:bg-slate-100">
            <X className="h-5 w-5" />
          </button>
        </div>
        <form onSubmit={submit} className="space-y-4">
          <label className="block text-sm font-medium text-slate-700">
            Email
            <input required type="email" autoComplete="username" value={email} onChange={(event) => setEmail(event.target.value)} className="mt-1.5 w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20" />
          </label>
          <label className="block text-sm font-medium text-slate-700">
            Password
            <input required type="password" autoComplete="current-password" value={password} onChange={(event) => setPassword(event.target.value)} className="mt-1.5 w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20" />
          </label>
          <button disabled={submitting} type="submit" className="w-full rounded-lg bg-[#0b1e36] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#132c4c] disabled:opacity-60">
            {submitting ? 'Signing in…' : 'Sign in'}
          </button>
        </form>
      </section>
    </div>
  );
}
