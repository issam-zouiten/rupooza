import type { Config } from 'tailwindcss';

const config: Config = {
  content: [
    './src/pages/**/*.{js,ts,jsx,tsx,mdx}',
    './src/components/**/*.{js,ts,jsx,tsx,mdx}',
    './src/app/**/*.{js,ts,jsx,tsx,mdx}',
  ],
  theme: {
    extend: {
      colors: {
        arcade: {
          center: '#5B18FF',
          mid: '#2C0D82',
          edge: '#110538',
          dark: '#0D0624',
          yellow: '#FFE600',
          cyan: '#00E5FF',
          pink: '#FF1E8E',
          green: '#00FF87',
        },
      },
      fontFamily: {
        arabic: ['var(--font-cairo)', 'sans-serif'],
        nums: ['var(--font-outfit)', 'sans-serif'],
      },
      boxShadow: {
        arcade: '0 6px 0 #0D0624, 0 12px 28px rgba(0, 0, 0, 0.5)',
        'arcade-lg': '0 10px 0 #0D0624, 0 20px 44px rgba(0, 0, 0, 0.65)',
        'neon-cyan': '0 0 24px rgba(0, 229, 255, 0.45)',
        'neon-pink': '0 0 24px rgba(255, 30, 142, 0.5)',
        'neon-yellow': '0 0 24px rgba(255, 230, 0, 0.5)',
        'neon-green': '0 0 24px rgba(0, 255, 135, 0.5)',
      },
    },
  },
  plugins: [],
};

export default config;
