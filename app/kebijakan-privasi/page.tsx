import type { Metadata } from 'next'
import { LegalPage, adminWhatsappUrl } from '@/components/legal/LegalPage'

export const metadata: Metadata = {
  title: 'Kebijakan Privasi | WebTokoku',
  description: 'Bagaimana WebTokoku mengumpulkan, memakai, dan melindungi data penjual dan pembeli.',
  alternates: { canonical: '/kebijakan-privasi' },
}

export default function PrivacyPolicyPage() {
  return (
    <LegalPage title="Kebijakan Privasi">
      <p>
        WebTokoku (webtokoku.com) adalah layanan pembuat website toko untuk penjual UMKM di Indonesia.
        Halaman ini menjelaskan data apa yang kami kumpulkan, untuk apa dipakai, dan pilihan yang kamu punya.
      </p>

      <h2>1. Data yang kami kumpulkan</h2>
      <p><strong>Dari penjual (pemilik akun):</strong></p>
      <ul>
        <li>Nama lengkap, alamat email, dan nomor WhatsApp yang diisi saat mendaftar.</li>
        <li>
          Kalau masuk dengan Google: nama dan alamat email dari akun Google kamu. Kami tidak mendapat
          password Google kamu dan tidak mengakses data Google lain (Gmail, Drive, kontak, dan sebagainya).
        </li>
        <li>Data toko: nama toko, alamat toko, produk, foto, harga, metode pembayaran, dan pengaturan tampilan.</li>
      </ul>
      <p><strong>Dari pembeli di toko:</strong></p>
      <ul>
        <li>
          Nama, nomor WhatsApp, alamat pengiriman, dan isi pesanan yang diisi pembeli saat checkout,
          serta bukti pembayaran yang diunggah pembeli.
        </li>
        <li>Pesan yang dikirim ke asisten chat toko (kalau penjual mengaktifkannya).</li>
      </ul>
      <p><strong>Data teknis:</strong> alamat IP dan informasi perangkat seperlunya untuk keamanan, pencegahan penyalahgunaan, dan pembatasan jumlah permintaan.</p>

      <h2>2. Untuk apa data dipakai</h2>
      <ul>
        <li>Membuat dan menjaga akun, termasuk verifikasi email dan reset password lewat kode OTP.</li>
        <li>Menampilkan toko online dan meneruskan pesanan pembeli ke penjual yang bersangkutan.</li>
        <li>Menghitung ongkos kirim dan menampilkan alamat pengiriman.</li>
        <li>Menjawab pertanyaan pembeli lewat asisten chat toko.</li>
        <li>Keamanan layanan dan mencegah penipuan atau spam.</li>
      </ul>
      <p>Kami tidak menjual data pribadi dan tidak memakainya untuk iklan pihak ketiga.</p>

      <h2>3. Siapa yang bisa melihat data</h2>
      <ul>
        <li>Data pesanan pembeli hanya bisa dilihat oleh penjual pemilik toko tersebut dan admin WebTokoku untuk keperluan dukungan.</li>
        <li>Informasi toko yang penjual publikasikan (nama toko, produk, harga, kontak toko) bisa dilihat siapa saja.</li>
      </ul>

      <h2>4. Layanan pihak ketiga yang kami pakai</h2>
      <ul>
        <li>Supabase: database dan sistem login.</li>
        <li>Penyedia hosting di Indonesia: menjalankan website, menyimpan foto, dan mengirim email.</li>
        <li>Google: fitur &quot;Masuk dengan Google&quot;.</li>
        <li>RajaOngkir / Komerce: perhitungan ongkos kirim.</li>
        <li>Penyedia AI: memproses pesan ke asisten chat toko untuk membuat jawaban.</li>
      </ul>
      <p>Data hanya dibagikan sebatas yang dibutuhkan layanan tersebut untuk berfungsi.</p>

      <h2>5. Cookie</h2>
      <p>
        Kami memakai cookie yang diperlukan untuk menjaga kamu tetap masuk ke akun. Sebagian data, seperti
        riwayat chat dengan asisten toko, disimpan di browser kamu sendiri. Kami tidak memakai cookie iklan.
      </p>

      <h2>6. Penyimpanan dan keamanan</h2>
      <p>
        Data disimpan selama akun aktif atau selama diperlukan untuk menjalankan layanan. Password disimpan
        dalam bentuk terenkripsi (hash), dan koneksi ke website memakai HTTPS. Tidak ada sistem yang 100% aman,
        tapi kami berusaha melindungi data dengan cara yang wajar.
      </p>

      <h2>7. Hak kamu</h2>
      <p>
        Kamu bisa meminta salinan, perbaikan, atau penghapusan akun dan data kamu. Pembeli yang ingin datanya
        dihapus dari sebuah toko bisa menghubungi penjual toko tersebut atau menghubungi kami.
      </p>

      <h2>8. Perubahan kebijakan</h2>
      <p>Kebijakan ini bisa diperbarui sewaktu-waktu. Tanggal pembaruan terakhir tercantum di bagian atas halaman.</p>

      <h2>9. Kontak</h2>
      <p>
        Pertanyaan atau permintaan terkait data bisa dikirim ke admin WebTokoku lewat{' '}
        <a href={adminWhatsappUrl()} target="_blank" rel="noreferrer">WhatsApp</a>.
      </p>
    </LegalPage>
  )
}
