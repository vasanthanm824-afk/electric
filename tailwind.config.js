/** @type {import('tailwindcss').Config} */
export default {
  darkMode: 'class',
  content: [
    './src/app/**/*.{js,ts,jsx,tsx,mdx}',
    './src/components/**/*.{js,ts,jsx,tsx,mdx}',
    './src/features/**/*.{js,ts,jsx,tsx,mdx}',
    './src/lib/**/*.{js,ts,jsx,tsx,mdx}',
    './src/hooks/**/*.{js,ts,jsx,tsx,mdx}',
  ],
  theme: {
    extend: {
      fontFamily: {
        display: ['var(--font-space-grotesk)', '"Space Grotesk"', 'system-ui', 'sans-serif'],
        sans: ['var(--font-inter)', 'Inter', 'system-ui', 'sans-serif'],
        mono: ['var(--font-jetbrains-mono)', '"JetBrains Mono"', 'ui-monospace', 'monospace'],
      },
      colors: {
        volt: {
          navy: '#0B1736',
          deep: '#07112B',
          surface: '#11224D',
          card: '#132654',
          border: '#1E3366',
          orange: '#F97316',
          'orange-hover': '#EA580C',
          blue: '#00D2FF',
          indigo: '#2563EB',
          amber: '#FFB020',
          spark: '#F59E0B',
          emerald: '#16A34A',
          danger: '#EF4444',
        },
      },
      boxShadow: {
        'volt-glow': '0 0 28px -6px rgba(0, 210, 255, 0.35)',
        'orange-glow': '0 8px 24px -6px rgba(249, 115, 22, 0.45)',
        card: '0 2px 12px rgba(11, 23, 54, 0.06)',
        'card-hover': '0 10px 28px rgba(11, 23, 54, 0.12)',
        glass: '0 8px 32px rgba(5, 8, 22, 0.25)',
      },
      backgroundImage: {
        'volt-grid':
          'linear-gradient(to right, rgba(0, 210, 255, 0.06) 1px, transparent 1px), linear-gradient(to bottom, rgba(0, 210, 255, 0.06) 1px, transparent 1px)',
        'volt-hero':
          'radial-gradient(circle at 75% 35%, rgba(37, 99, 235, 0.38), transparent 55%), linear-gradient(115deg, #07112B 0%, #0D1F4B 52%, #112A63 100%)',
      },
    },
  },
  plugins: [],
};
