"use client";

import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import styles from '../login/page.module.css';

type Step = 'email' | 'code' | 'link-sent';

export default function ForgotPasswordPage() {
  const [step, setStep] = useState<Step>('email');
  const [email, setEmail] = useState('');
  const [code, setCode] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const router = useRouter();

  const requestCode = async () => {
    setIsLoading(true);
    setError(null);
    setMessage(null);
    try {
      const res = await fetch('/api/auth/password/forgot', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(json.error || 'Gagal mengirim kode.');
        return;
      }
      if (json.mode === 'link') {
        setStep('link-sent');
        setMessage('Kalau email terdaftar, link reset password sudah dikirim ke email kamu.');
        return;
      }
      setStep('code');
      setMessage('Kalau email terdaftar, kode 6 digit sudah dikirim. Cek kotak masuk atau folder spam.');
    } catch {
      setError('Koneksi bermasalah. Coba lagi.');
    } finally {
      setIsLoading(false);
    }
  };

  const handleEmailSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    requestCode();
  };

  const handleResetSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setMessage(null);
    if (password !== confirmPassword) {
      setError('Konfirmasi password tidak sama.');
      return;
    }
    setIsLoading(true);
    try {
      const res = await fetch('/api/auth/password/reset', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, code, password }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(json.error || 'Gagal menyimpan password.');
        return;
      }
      setMessage('Password berhasil diganti. Silakan masuk dengan password baru.');
      setTimeout(() => router.push('/auth/login'), 1500);
    } catch {
      setError('Koneksi bermasalah. Coba lagi.');
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className={styles.container}>
      <div className={styles.card}>
        <h1 className={styles.title}>Lupa Password</h1>
        <p className={styles.subtitle}>
          {step === 'code'
            ? <>Masukkan kode yang dikirim ke <strong>{email}</strong> dan password baru kamu.</>
            : 'Masukkan email akun kamu untuk menerima kode reset password.'}
        </p>

        {error && <div className={styles.error}>{error}</div>}
        {message && <div className={styles.success}>{message}</div>}

        {step === 'email' && (
          <form className={styles.form} onSubmit={handleEmailSubmit}>
            <div className={styles.inputGroup}>
              <label htmlFor="email" className={styles.label}>Email</label>
              <input
                id="email"
                type="email"
                required
                className={styles.input}
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="nama@email.com"
              />
            </div>
            <button type="submit" className={styles.button} disabled={isLoading}>
              {isLoading ? 'Mengirim...' : 'Kirim Kode'}
            </button>
          </form>
        )}

        {step === 'code' && (
          <form className={styles.form} onSubmit={handleResetSubmit}>
            <div className={styles.inputGroup}>
              <label htmlFor="otp" className={styles.label}>Kode dari email</label>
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
            <div className={styles.inputGroup}>
              <label htmlFor="password" className={styles.label}>Password baru</label>
              <input
                id="password"
                type={showPassword ? 'text' : 'password'}
                autoComplete="new-password"
                required
                className={styles.input}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Minimal 8 karakter"
              />
            </div>
            <div className={styles.inputGroup}>
              <label htmlFor="confirm" className={styles.label}>Ulangi password baru</label>
              <input
                id="confirm"
                type={showPassword ? 'text' : 'password'}
                autoComplete="new-password"
                required
                className={styles.input}
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
              />
            </div>
            <label className={styles.label} style={{ display: 'flex', gap: '8px', alignItems: 'center', fontWeight: 400 }}>
              <input type="checkbox" checked={showPassword} onChange={(e) => setShowPassword(e.target.checked)} />
              Tampilkan password
            </label>
            <button type="submit" className={styles.button} disabled={isLoading || code.length !== 6}>
              {isLoading ? 'Menyimpan...' : 'Simpan Password Baru'}
            </button>
            <p className={styles.linkText} style={{ marginTop: 0 }}>
              Belum dapat kode?{' '}
              <button
                type="button"
                onClick={requestCode}
                disabled={isLoading}
                style={{ background: 'none', border: 'none', padding: 0, font: 'inherit', cursor: 'pointer', color: 'var(--primary-color)', fontWeight: 600 }}
              >
                Kirim ulang
              </button>
            </p>
          </form>
        )}

        <p className={styles.linkText}>
          Ingat password?{' '}
          <Link href="/auth/login" className={styles.link}>
            Kembali ke Login
          </Link>
        </p>
      </div>
    </div>
  );
}
