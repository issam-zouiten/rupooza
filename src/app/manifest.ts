import type { MetadataRoute } from 'next';

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: 'روبوزا جيمز | Rupooza Arcade',
    short_name: 'Rupooza',
    description: 'منصة تحديات الذكاء والسرعة — 9 ألعاب متجددة ولوحة صدارة عربية.',
    start_url: '/',
    display: 'standalone',
    dir: 'rtl',
    lang: 'ar',
    background_color: '#0D042B',
    theme_color: '#0D042B',
    icons: [
      {
        src: '/icons/icon-192.png',
        sizes: '192x192',
        type: 'image/png',
      },
      {
        src: '/icons/icon-512.png',
        sizes: '512x512',
        type: 'image/png',
      },
    ],
  };
}
