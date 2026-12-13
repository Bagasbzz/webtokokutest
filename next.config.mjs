/** @type {import('next').NextConfig} */
const nextConfig = {
  // Redirect: jika ada yang akses /index.html langsung, kembalikan ke '/'
  // Ini mencegah [slug] menangkap /index.html dan menampilkan "Toko Tidak Ditemukan"
  async redirects() {
    return [
      {
        source: '/index.html',
        destination: '/',
        permanent: true,
      },
    ];
  },

  async headers() {
    return [
      {
        source: '/:path*',
        headers: [
          // SAMEORIGIN: preview editor memuat halaman toko lewat iframe dari origin yang sama.
          { key: 'X-Frame-Options', value: 'SAMEORIGIN' },
          { key: 'X-Content-Type-Options', value: 'nosniff' },
          { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
          { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=()' },
        ],
      },
    ];
  },

  // Izinkan Next.js Image component load dari domain eksternal
  images: {
    remotePatterns: [
      {
        protocol: 'https',
        hostname: 'images.unsplash.com',
      },
      {
        protocol: 'https',
        hostname: '*.supabase.co',
      },
      {
        protocol: 'https',
        hostname: '*.supabase.com',
      },
      // Uploads saved on the server disk (STORAGE_DRIVER=local), /uploads/...
      {
        protocol: 'https',
        hostname: 'webtokoku.com',
      },
      {
        protocol: 'https',
        hostname: '*.webtokoku.com',
      },
    ],
  },
};

export default nextConfig;
