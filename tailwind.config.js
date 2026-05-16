/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx,ts,tsx}'],
  theme: {
    extend: {
      colors: {
        bg: '#0a0a0a',
        surface: '#111111',
        surface2: '#1a1a1a',
        border: '#242424',
        accent: '#f97316',
        'accent-dim': '#7c3d11',
        green: '#22c55e',
        'green-dim': '#14532d',
        red: '#ef4444',
        muted: '#525252',
        text: '#e5e5e5',
        'text-dim': '#a3a3a3',
      },
      fontFamily: {
        sans: ['DM Sans', 'sans-serif'],
        display: ['Syne', 'sans-serif'],
        mono: ['IBM Plex Mono', 'monospace'],
      },
    },
  },
  plugins: [],
};
