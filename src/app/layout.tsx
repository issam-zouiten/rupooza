import type { Metadata, Viewport } from 'next';
import { Analytics } from '@vercel/analytics/next';
import { SpeedInsights } from '@vercel/speed-insights/next';
import './globals.css';
import { ArcadeBackground } from '@/components/ArcadeBackground';
import { Navbar } from '@/components/Navbar';
import { ArenaAuthProvider } from '@/components/arena/ArenaAuthContext';

const SITE_URL = process.env.NEXT_PUBLIC_SITE_URL || 'https://rupooza.com';

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  themeColor: '#0D042B',
  colorScheme: 'dark',
};

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: {
    default: 'روبوزا جيمز | Rupooza Arcade — تحديات الذكاء والسرعة',
    template: '%s | Rupooza Arcade',
  },
  description:
    'العب تحديات روبوزا التفاعلية: 9 ألعاب ذكاء وسرعة متجددة، أسئلة غير مكررة، ولوحة صدارة عالمية لأبطال العالم العربي.',
  keywords: [
    'روبوزا',
    'Rupooza',
    'ألعاب ذكاء',
    'تحديات السرعة',
    'جدول شولت',
    'اختبار الألوان',
    'ألغاز منطقية',
  ],
  applicationName: 'Rupooza Arcade',
  appleWebApp: {
    capable: true,
    title: 'Rupooza',
    statusBarStyle: 'black-translucent',
  },
  formatDetection: {
    telephone: false,
  },
  icons: {
    icon: [
      { url: '/favicon.ico', sizes: 'any' },
      { url: '/favicon.svg', type: 'image/svg+xml' },
      { url: '/icons/icon-16.png', sizes: '16x16', type: 'image/png' },
      { url: '/icons/icon-32.png', sizes: '32x32', type: 'image/png' },
      { url: '/icons/icon-192.png', sizes: '192x192', type: 'image/png' },
      { url: '/icons/icon-512.png', sizes: '512x512', type: 'image/png' },
    ],
    apple: [{ url: '/apple-touch-icon.png', sizes: '180x180', type: 'image/png' }],
    shortcut: ['/favicon.ico'],
  },
  manifest: '/manifest.webmanifest',
  openGraph: {
    type: 'website',
    locale: 'ar_AR',
    url: SITE_URL,
    siteName: 'Rupooza Arcade Arena',
    title: 'روبوزا جيمز | تحديات الذكاء والسرعة',
    description:
      '9 ألعاب ذكاء وتحديات سرعة متجددة بدون تكرار — نافس وتصدّر الترتيب العربي الآن!',
    images: [
      {
        url: '/og-image.png',
        width: 1200,
        height: 630,
        alt: 'Rupooza Arcade Arena',
      },
    ],
  },
  twitter: {
    card: 'summary_large_image',
    title: 'روبوزا جيمز | Rupooza Arcade',
    description: '9 تحديات ذكاء وسرعة متجددة ولوحة صدارة عربية مباشرة.',
    images: ['/og-image.png'],
  },
  robots: {
    index: true,
    follow: true,
  },
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="ar" dir="rtl">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link
          href="https://fonts.googleapis.com/css2?family=Cairo:wght@600;700;800;900&family=Outfit:wght@700;800;900&display=swap"
          rel="stylesheet"
        />
      </head>
      <body className="font-arabic antialiased selection:bg-arcade-pink selection:text-white">
        <ArcadeBackground />
        <ArenaAuthProvider>
          <div className="relative z-10 flex min-h-screen flex-col">
            <Navbar />
            <main className="mx-auto w-full max-w-6xl flex-1 px-4 pb-12 pt-5 sm:px-6">
              {children}
            </main>
            <footer className="border-t border-white/10 bg-[#0D042B]/80 py-4 text-center text-xs font-bold text-white/60 sm:text-sm">
              <div className="mx-auto flex max-w-6xl flex-col items-center justify-center gap-1 px-4 sm:flex-row sm:gap-3">
                <p className="inline-flex items-center justify-center gap-1.5">
                  <svg viewBox="0 0 24 24" className="h-3.5 w-3.5 fill-arcade-yellow text-arcade-yellow" aria-hidden="true">
                    <path d="M13 2 3 14h9l-1 8 10-12h-9l1-8z" />
                  </svg>
                  <span className="num-western font-black text-arcade-yellow">@Rupooza</span>
                  <span>Arcade Arena — منصة تحديات الذكاء والسرعة</span>
                </p>
                <span className="hidden text-white/25 sm:inline">•</span>
                <p className="text-[11px] font-bold text-white/50">
                  مستوحاة من صيغة تحديات الفئات الكلاسيكية
                </p>
              </div>
            </footer>
          </div>
        </ArenaAuthProvider>
        <Analytics />
        <SpeedInsights />
      </body>
    </html>
  );
}
