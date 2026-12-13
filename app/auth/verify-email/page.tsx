"use client";

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { createClient } from '@/lib/supabase/client';
import styles from '../login/page.module.css';

export default function VerifyEmailPage() {
  const [email, setEmail] = useState<string | null>(null);
  const [code, setCode] = useState('');
  const [isVerifying, setIsVerifying] = useState(false);
  const [isSending, setIsSending] = useState(false);
  const [cooldown, setCooldown] = useState(0);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const router = useRouter();
  const supabase = createClient();

  useEffect(() => {
    async function load() {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) {
        router.push('/auth/login');
        return;
      }
      if (user.app_metadata?.wt_email_verified !== false) {
        router.push('/onboarding');
        return;
      }
      setEmail(user.email || null);
    }
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (cooldown <= 0) return;
    const timer = setTimeout(() => setCooldown((c) => c - 1), 1000);
    return () => clearTimeout(timer);
  }, [cooldown]);

  const handleVerify = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsVerifying(true);
    setError(null);
    setMessage(null);
    try {
      const res = await fetch('/api/auth/verify-email/confirm', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ code }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(json.error || 'Kode salah.');
        return;
      }
      setMessage('Email terverifikasi. Mengalihkan...');
      await supabase.auth.refreshSession().catch(() => null);
      router.push('/onboarding');
      router.refresh();
    } catch {
      setError('Koneksi bermasalah. Coba lagi.');
    } finally {
      setIsVerifying(false);
    }
  };

  const handleResend = async () => {
    setIsSending(true);
    setError(null);
    setMessage(null);
    try {
      const res = await fetch('/api/auth/verify-email/send', { method: 'POST' });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(json.error || 'Gagal mengirim kode.');
        if (json.retry_after && json.retry_after < 120) setCooldown(json.retry_after);
        return;
      }
      if (json.already_verified) {
        router.push('/onboarding');
        return;
      }
      setMessage('Kode baru sudah dikirim. Cek kotak masuk atau folder spam.');
      setCooldown(60);
    } catch {
      setError('Koneksi bermasalah. Coba lagi.');
    } finally {
      setIsSending(false);
    }
  };

  const handleLogout = async () => {
    await supabase.auth.signOut();
    router.push('/auth/login');
  };

  return (
    <div className={styles.container}>
      <div className={styles.card}>
        <h1 className={styles.title}>Verifikasi Email</h1>
        <p className={styles.subtitle}>
          Kami mengirim kode 6 digit ke <strong>{email || 'email kamu'}</strong>. Masukkan kodenya di bawah.
          Kode berlaku 10 menit.
        </p>

        {error && <div className={styles.error}>{error}</div>}
        {message && <div className={styles.success}>{message}</div>}

        <form className={styles.form} onSubmit={handleVerify}>
          <div className={styles.inputGroup}>
            <label htmlFor="otp" className={styles.label}>Kode verifikasi</label>
            <input
              id="otp"
              inputMode="numeric"
              autoComplete="one-time-code"
              pattern="[0-9]{6}"
              maxLength={6}
              required
              className={styles.input}
              style={{ letterSpacing: '8px', fontSize: '22px', textAlign: 'center' }}
              value={code}
              onChange={(e) => setCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
              placeholder="000000"
            />
          </div>
          <button type="submit" className={styles.button} disabled={isVerifying || code.length !== 6}>
            {isVerifying ? 'Memeriksa...' : 'Verifikasi'}
          </button>
        </form>

        <p className={styles.linkText}>
          Belum dapat kode?{' '}
          <button
            type="button"
            onClick={handleResend}
            disabled={isSending || cooldown > 0}
            style={{ background: 'none', border: 'none', padding: 0, font: 'inherit', cursor: 'pointer', color: 'var(--primary-color)', fontWeight: 600 }}
          >
            {isSending ? 'Mengirim...' : cooldown > 0 ? `Kirim ulang (${cooldown})` : 'Kirim ulang'}
          </button>
        </p>
        <p className={styles.linkText}>
          Salah email?{' '}
          <button
            type="button"
            onClick={handleLogout}
            style={{ background: 'none', border: 'none', padding: 0, font: 'inherit', cursor: 'pointer', color: 'var(--primary-color)', fontWeight: 600 }}
          >
            Keluar dan daftar ulang
          </button>
        </p>
      </div>
    </div>
  );
}
