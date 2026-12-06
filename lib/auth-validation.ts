/**
 * Password validation logic for Webtokoku
 * Rules:
 * - Min 8 characters
 * - At least one uppercase letter
 * - At least one lowercase letter
 * - At least one number
 * - At least one symbol (non-alphanumeric)
 */
export function validatePassword(password: string): { isValid: boolean; message: string | null } {
  if (password.length < 8) {
    return { isValid: false, message: 'Password minimal 8 karakter' };
  }

  if (!/[A-Z]/.test(password)) {
    return { isValid: false, message: 'Password harus mengandung minimal satu huruf besar' };
  }

  if (!/[a-z]/.test(password)) {
    return { isValid: false, message: 'Password harus mengandung minimal satu huruf kecil' };
  }

  if (!/[0-9]/.test(password)) {
    return { isValid: false, message: 'Password harus mengandung minimal satu angka' };
  }

  if (!/[^A-Za-z0-9]/.test(password)) {
    return { isValid: false, message: 'Password harus mengandung minimal satu simbol (misal: @, #, $, !)' };
  }

  return { isValid: true, message: null };
}

/**
 * Validasi format email sederhana namun ketat (tanpa spasi, satu @, ada domain+TLD).
 */
export function validateEmail(email: string): { isValid: boolean; message: string | null } {
  const trimmed = (email || '').trim();
  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

  if (!trimmed) {
    return { isValid: false, message: 'Email wajib diisi' };
  }

  if (!emailRegex.test(trimmed)) {
    return { isValid: false, message: 'Format email tidak valid' };
  }

  return { isValid: true, message: null };
}

/**
 * Validasi nomor WhatsApp/HP Indonesia.
 * Menerima format 08xxxxxxxxxx atau 62xxxxxxxxxx (dengan/tanpa +, spasi, strip).
 * Panjang nomor lokal (setelah 0) antara 9-13 digit, sesuai rentang umum nomor seluler Indonesia.
 */
export function validatePhoneNumber(raw: string): { isValid: boolean; message: string | null } {
  const digits = (raw || '').replace(/\D/g, '');

  if (!digits) {
    return { isValid: false, message: 'Nomor WhatsApp wajib diisi' };
  }

  let local = digits;
  if (local.startsWith('62')) {
    local = '0' + local.slice(2);
  }

  if (!local.startsWith('08')) {
    return { isValid: false, message: 'Nomor WhatsApp harus diawali 08 atau 62' };
  }

  // "08" + 9..13 digit berikutnya => total 11-15 digit lokal
  if (local.length < 11 || local.length > 15) {
    return { isValid: false, message: 'Nomor WhatsApp tidak valid. Gunakan 10-14 digit setelah 08' };
  }

  return { isValid: true, message: null };
}
