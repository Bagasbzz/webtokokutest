'use client'

/** Banner kecil di kiri bawah untuk toko demo. */
export function DemoBanner() {
  return (
    <div style={{
      // Fixed di kiri bawah: banner sticky di atas menutupi navbar fixed milik template,
      // sedangkan tombol keranjang/chat ada di kanan bawah.
      position: 'fixed',
      bottom: '16px',
      left: '16px',
      maxWidth: 'calc(100% - 104px)',
      background: 'linear-gradient(90deg, #F59E0B 0%, #D97706 100%)',
      color: '#FFFFFF',
      textAlign: 'left',
      padding: '8px 12px',
      borderRadius: '14px',
      fontSize: '12px',
      lineHeight: 1.35,
      fontWeight: '600',
      zIndex: 99999,
      boxShadow: '0 6px 20px rgba(0,0,0,0.18)',
      fontFamily: 'system-ui, -apple-system, BlinkMacSystemFont, sans-serif',
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'flex-start',
      gap: '10px',
      flexWrap: 'wrap'
    }}>
      <span><i className="fa-solid fa-circle-info" style={{ marginRight: '6px' }}></i> <strong>Toko demo</strong>, produk &amp; transaksi hanya simulasi.</span>
      <a href="https://www.webtokoku.com" style={{
        background: '#FFFFFF',
        color: '#D97706',
        padding: '4px 12px',
        borderRadius: '20px',
        textDecoration: 'none',
        fontSize: '11px',
        fontWeight: '700',
        boxShadow: '0 1px 3px rgba(0,0,0,0.05)',
        transition: 'all 0.2s'
      }} onMouseEnter={(e) => {
        e.currentTarget.style.transform = 'scale(1.05)'
      }} onMouseLeave={(e) => {
        e.currentTarget.style.transform = 'scale(1)'
      }}>
        Buat toko gratis
      </a>
    </div>
  )
}
