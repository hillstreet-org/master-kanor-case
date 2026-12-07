import React, { useEffect } from 'react';
import { useLocation } from 'wouter';
import { supabase } from '@/lib/supabaseClient';
import { Loader2 } from 'lucide-react';

function getPostAuthPath() {
  const audience = typeof window !== 'undefined' ? sessionStorage.getItem('mk-auth-audience') : null;
  if (typeof window !== 'undefined') sessionStorage.removeItem('mk-auth-audience');
  if (audience === 'admin' || window.location.hostname === 'admin.masterkanorcase.online') return '/admin';
  if (audience === 'client') return '/client';
  return '/dashboard';
}

export default function AuthCallback() {
  const [, setLocation] = useLocation();

  useEffect(() => {
    const finish = (hasSession: boolean) => setLocation(hasSession ? getPostAuthPath() : '/login');
    supabase.auth.getSession().then(({ data: { session } }) => finish(Boolean(session)));
    const { data: { subscription } } = supabase.auth.onAuthStateChange((event, session) => {
      if (session || event === 'SIGNED_IN') finish(true);
      else if (event === 'SIGNED_OUT') finish(false);
    });
    return () => subscription.unsubscribe();
  }, [setLocation]);

  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-slate-900 text-white">
      <Loader2 className="mb-4 h-10 w-10 animate-spin text-amber-500" />
      <h2 className="text-xl font-semibold">Completing secure authentication…</h2>
      <p className="mt-2 text-sm text-slate-400">Verifying your account and assigned portal permissions.</p>
    </div>
  );
}
