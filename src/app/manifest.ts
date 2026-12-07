import type { MetadataRoute } from 'next';

export default function manifest(): MetadataRoute.Manifest {
  return {
    id: '/',
    name: 'روبوزا جيمز | Rupooza Arcade',
    short_name: 'Rupooza',
    description: 'منصة تحديات الذكاء والسرعة — 9 ألعاب متجددة ولوحة صدارة عربية.',
    start_url: '/',
    display: 'standalone',
    orientation: 'portrait-primary',
    dir: 'rtl',
    lang: 'ar',
    background_color: '#0D042B',
    theme_color: '#0D042B',
    categories: ['games', 'entertainment'],
    icons: [
      {
        src: '/icons/icon-192.png',
        sizes: '192x192',
        type: 'image/png',
        purpose: 'any',
      },
      {
        src: '/icons/icon-512.png',
        sizes: '512x512',
        type: 'image/png',
        purpose: 'any',
      },
      {
        src: '/icons/icon-512-maskable.png',
        sizes: '512x512',
        type: 'image/png',
        purpose: 'maskable',
      },
    ],
    shortcuts: [
      {
        name: 'جدول شولت السريع',
        short_name: 'شولت',
        url: '/play/schulte-table',
        icons: [{ src: '/icons/icon-192.png', sizes: '192x192', type: 'image/png' }],
      },
      {
        name: 'أفخاخ الذكاء والمنطق',
        short_name: 'ألغاز المنطق',
        url: '/play/logic-riddles',
        icons: [{ src: '/icons/icon-192.png', sizes: '192x192', type: 'image/png' }],
      },
      {
        name: 'لوحة الصدارة',
        short_name: 'الصدارة',
        url: '/leaderboard',
        icons: [{ src: '/icons/icon-192.png', sizes: '192x192', type: 'image/png' }],
      },
    ],
  };
}
