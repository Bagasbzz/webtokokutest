import type { Metadata } from 'next'
import Link from 'next/link'
import { LegalPage, adminWhatsappUrl } from '@/components/legal/LegalPage'

export const metadata: Metadata = {
  title: 'Syarat & Ketentuan | WebTokoku',
  description: 'Aturan pemakaian layanan WebTokoku untuk penjual dan pembeli.',
  alternates: { canonical: '/syarat-ketentuan' },
}

export default function TermsPage() {
  return (
    <LegalPage title="Syarat & Ketentuan">
      <p>
        Dengan membuat akun atau memakai WebTokoku (webtokoku.com), kamu setuju dengan syarat berikut.
        Kalau tidak setuju, mohon tidak memakai layanan ini.
      </p>

      <h2>1. Layanan</h2>
      <p>
        WebTokoku menyediakan alat untuk membuat website toko, menampilkan produk, dan menerima pesanan.
        Transaksi jual beli terjadi langsung antara penjual dan pembeli. WebTokoku bukan pihak penjual,
        tidak memegang uang pembeli, dan tidak menjamin produk yang dijual.
      </p>

      <h2>2. Akun</h2>
      <ul>
        <li>Kamu harus mengisi data yang benar dan menjaga kerahasiaan password serta kode OTP.</li>
        <li>Kamu bertanggung jawab atas semua aktivitas yang terjadi di akun kamu.</li>
        <li>Satu orang atau usaha boleh memakai akun sesuai batas paket yang berlaku.</li>
      </ul>

      <h2>3. Kewajiban penjual</h2>
      <ul>
        <li>Menjual barang atau jasa yang legal menurut hukum Indonesia.</li>
        <li>Menampilkan informasi produk, harga, dan ongkos kirim dengan jujur.</li>
        <li>Memproses pesanan, pengiriman, dan pengembalian dana sesuai yang dijanjikan ke pembeli.</li>
        <li>Menjaga data pembeli yang diterima dan hanya memakainya untuk memproses pesanan.</li>
        <li>Hanya mengunggah foto dan konten yang kamu punya haknya.</li>
      </ul>

      <h2>4. Yang dilarang</h2>
      <ul>
        <li>Menjual barang terlarang, palsu, hasil curian, atau yang melanggar hak cipta/merek.</li>
        <li>Penipuan, phishing, spam, atau menyamar sebagai pihak lain.</li>
        <li>Konten pornografi, perjudian, kekerasan, atau ujaran kebencian.</li>
        <li>Mengganggu, membobol, atau membebani sistem WebTokoku secara sengaja.</li>
      </ul>
      <p>
        Kami berhak menyembunyikan toko, menghapus konten, atau menonaktifkan akun yang melanggar ketentuan ini,
        dengan atau tanpa pemberitahuan sebelumnya.
      </p>

      <h2>5. Paket dan biaya</h2>
      <p>
        Fitur dasar bisa dipakai gratis dengan batasan tertentu. Fitur atau batas tambahan bisa tersedia lewat
        paket berbayar; harga dan isi paket diinformasikan sebelum kamu membayar.
      </p>

      <h2>6. Konten kamu</h2>
      <p>
        Konten toko tetap milik penjual. Kamu memberi WebTokoku izin untuk menyimpan dan menampilkan konten tersebut
        sebatas yang dibutuhkan untuk menjalankan toko kamu.
      </p>

      <h2>7. Ketersediaan layanan</h2>
      <p>
        Kami berusaha menjaga layanan tetap berjalan, tapi bisa ada gangguan, pemeliharaan, atau perubahan fitur.
        Layanan disediakan apa adanya, dan sejauh diizinkan hukum, WebTokoku tidak bertanggung jawab atas kerugian
        tidak langsung, kehilangan keuntungan, atau sengketa antara penjual dan pembeli.
      </p>

      <h2>8. Privasi</h2>
      <p>
        Cara kami mengelola data dijelaskan di <Link href="/kebijakan-privasi">Kebijakan Privasi</Link>.
      </p>

      <h2>9. Perubahan dan hukum yang berlaku</h2>
      <p>
        Syarat ini bisa diperbarui sewaktu-waktu; pemakaian layanan setelah perubahan berarti kamu menyetujuinya.
        Syarat ini tunduk pada hukum Republik Indonesia.
      </p>

      <h2>10. Kontak</h2>
      <p>
        Hubungi admin WebTokoku lewat{' '}
        <a href={adminWhatsappUrl()} target="_blank" rel="noreferrer">WhatsApp</a>.
      </p>
    </LegalPage>
  )
}
