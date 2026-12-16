'use strict';

// ==================== 2. DYNAMIC PWA ICON & MANIFEST ====================
(function setupPWA() {
  // Ikony jsou soubory v repozitáři (apple-touch-icon.png, icon-192.png, icon-512.png)
  try {
    if (window.location.protocol.startsWith('http')) {
      const abs = f => new URL(f, window.location.href).href;
      const manifest = {
        name: 'Kávový Deník',
        short_name: 'Kávový Deník',
        description: 'Osobní kávový deník pro ladění V60 a termosky',
        start_url: window.location.href.split('#')[0],
        scope: window.location.origin + window.location.pathname,
        display: 'standalone',
        background_color: '#2d1f0b',
        theme_color: '#2d1f0b',
        icons: [
          { src: abs('icon-192.png'), sizes: '192x192', type: 'image/png', purpose: 'any' },
          { src: abs('icon-512.png'), sizes: '512x512', type: 'image/png', purpose: 'any maskable' }
        ]
      };
      const blob = new Blob([JSON.stringify(manifest)], { type: 'application/manifest+json' });
      const link = document.createElement('link');
      link.rel = 'manifest';
      link.href = URL.createObjectURL(blob);
      document.head.appendChild(link);
    }
  } catch (e) {}
})();
