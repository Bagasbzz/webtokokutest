"use client";

import { useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import Script from 'next/script';
import { createClient } from '@/lib/supabase/client';

/**
 * Tombol "Masuk dengan Google" lewat Google Identity Services langsung di domain kita,
 * jadi layar Google menampilkan WebTokoku, bukan *.supabase.co. ID token dari Google
 * diteruskan ke Supabase (signInWithIdToken) untuk membuat sesi.
 */

const GOOGLE_CLIENT_ID = process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID || '';

declare global {
  interface Window {
    google?: any;
  }
}

function randomNonce() {
  const bytes = new Uint8Array(32);
  crypto.getRandomValues(bytes);
  return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
}

async function sha256Hex(value: string) {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(value));
  return Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, '0')).join('');
}

type Props = {
  text?: 'signin_with' | 'signup_with' | 'continue_with';
  onError?: (message: string | null) => void;
};

export function GoogleSignInButton({ text = 'continue_with', onError }: Props) {
  const router = useRouter();
  const containerRef = useRef<HTMLDivElement>(null);
  const [scriptReady, setScriptReady] = useState(false);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (typeof window !== 'undefined' && window.google?.accounts?.id) setScriptReady(true);
  }, []);

  useEffect(() => {
    if (!scriptReady || !GOOGLE_CLIENT_ID || !containerRef.current) return;
    let cancelled = false;

    (async () => {
      const rawNonce = randomNonce();
      const hashedNonce = await sha256Hex(rawNonce);
      if (cancelled || !containerRef.current) return;

      window.google.accounts.id.initialize({
        client_id: GOOGLE_CLIENT_ID,
        nonce: hashedNonce,
        ux_mode: 'popup',
        use_fedcm_for_button: true,
        callback: async (response: { credential?: string }) => {
          if (!response?.credential) return;
          setBusy(true);
          onError?.(null);
          try {
            const supabase = createClient();
            // Buang sesi lama (mis. akun lain) dulu supaya cookie-nya tidak tercampur.
            await supabase.auth.signOut({ scope: 'local' }).catch(() => null);
            const { data, error } = await supabase.auth.signInWithIdToken({
              provider: 'google',
              token: response.credential,
              nonce: rawNonce,
            });
            if (error) {
              console.error('Google sign-in error:', error.message);
              onError?.('Gagal masuk dengan Google. Coba lagi atau pakai email dan password.');
              return;
            }
            const accessToken = data?.session?.access_token;
            const res = await fetch('/api/auth/google/complete', {
              method: 'POST',
              headers: accessToken ? { Authorization: `Bearer ${accessToken}` } : undefined,
            });
            const json = await res.json().catch(() => ({}));
            router.push(json?.has_store ? '/dashboard' : '/onboarding');
            router.refresh();
          } catch (err) {
            console.error('Google sign-in error:', err);
            onError?.('Gagal masuk dengan Google. Coba lagi.');
          } finally {
            setBusy(false);
          }
        },
      });

      const width = Math.min(containerRef.current.offsetWidth || 360, 400);
      window.google.accounts.id.renderButton(containerRef.current, {
        type: 'standard',
        theme: 'outline',
        size: 'large',
        shape: 'rectangular',
        text,
        logo_alignment: 'center',
        locale: 'id',
        width,
      });
    })();

    return () => {
      cancelled = true;
    };
  }, [scriptReady, text, onError, router]);

  if (!GOOGLE_CLIENT_ID) return null;

  return (
    <div style={{ width: '100%' }}>
      <Script
        src="https://accounts.google.com/gsi/client"
        strategy="afterInteractive"
        onLoad={() => setScriptReady(true)}
        onReady={() => setScriptReady(true)}
      />
      <div
        ref={containerRef}
        style={{ width: '100%', minHeight: 44, display: 'flex', justifyContent: 'center', opacity: busy ? 0.6 : 1 }}
        aria-busy={busy}
      />
      <div style={{ display: 'flex', alignItems: 'center', gap: 12, margin: '16px 0 4px', color: '#78716c', fontSize: 13 }}>
        <span style={{ flex: 1, height: 1, background: '#e7e5e4' }} />
        atau pakai email
        <span style={{ flex: 1, height: 1, background: '#e7e5e4' }} />
      </div>
    </div>
  );
}
