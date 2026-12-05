import { useEffect, useState } from 'react';
import { signInWithPopup } from 'firebase/auth';
import { AlertCircle, LogOut, ShieldCheck } from 'lucide-react';
import { auth, googleProvider } from '../lib/firebase';
import { useRouter } from '../lib/router';
import { useStore } from '../context/StoreContext';
import { applySeoMeta } from '../lib/seo';

export function AdminLoginPage() {
  const { user, authReady, isAdmin, logoutAdmin } = useStore();
  const { navigate } = useRouter();
  const [signingIn, setSigningIn] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    applySeoMeta({
      title: 'Admin Login | ASH STORE',
      description: 'Protected administrator sign-in for ASH STORE.',
      path: '/admin/login',
      noIndex: true,
    });
  }, []);

  useEffect(() => {
    if (authReady && user && isAdmin) {
      navigate('/admin', { replace: true });
    }
  }, [authReady, user, isAdmin, navigate]);

  const handleGoogleSignIn = async () => {
    setError(null);
    setSigningIn(true);
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Google sign-in could not be completed. Please try again.'
      );
    } finally {
      setSigningIn(false);
    }
  };

  return (
    <div className="max-w-md mx-auto px-4 sm:px-6 py-16">
      <div className="bg-white border border-slate-200 rounded-2xl p-8 space-y-6">
        <div className="space-y-2">
          <div className="w-11 h-11 rounded-xl bg-teal-50 text-teal-700 flex items-center justify-center">
            <ShieldCheck className="w-6 h-6" />
          </div>
          <h1 className="font-display text-2xl font-bold text-slate-900">
            ASH STORE Admin Console
          </h1>
          <p className="text-sm text-slate-600 leading-relaxed">
            Sign in with your verified administrator Google account to manage apps, upload
            authorized APKs, and review submissions.
          </p>
        </div>

        {error && (
          <div className="p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-sm text-rose-800 flex items-start gap-2.5">
            <AlertCircle className="w-4 h-4 mt-0.5 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        {authReady && user && !isAdmin ? (
          <div className="space-y-4">
            <div className="p-4 rounded-xl bg-amber-50 border border-amber-200 text-sm text-amber-900 space-y-1">
              <p className="font-semibold">Unauthorized Account</p>
              <p>
                Signed in as <span className="font-mono text-xs">{user.email}</span>, which does
                not have administrator privileges on ASH STORE.
              </p>
            </div>
            <button
              type="button"
              onClick={logoutAdmin}
              className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl border border-slate-200 text-slate-700 text-sm font-medium hover:bg-slate-50 cursor-pointer"
            >
              <LogOut className="w-4 h-4" />
              Sign Out and Switch Account
            </button>
          </div>
        ) : (
          <button
            type="button"
            disabled={signingIn || !authReady}
            onClick={handleGoogleSignIn}
            className="w-full inline-flex items-center justify-center gap-2.5 px-5 py-3 rounded-xl bg-slate-900 text-white text-sm font-semibold hover:bg-slate-800 disabled:opacity-60 transition-colors cursor-pointer"
          >
            <ShieldCheck className="w-4 h-4" />
            {signingIn ? 'Verifying Credentials...' : 'Sign in with Google'}
          </button>
        )}

        <p className="text-xs text-slate-500 leading-relaxed">
          Authentication is handled securely via Firebase Authentication. No admin credentials or
          private keys are exposed in frontend source files.
        </p>
      </div>
    </div>
  );
}
