/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  future: { hoverOnlyWhenSupported: true },
  theme: {
    extend: {
      colors: {
        olive: { 50: '#F2F5EE', 100: '#E2E9DA', 200: '#C5D3B9', 300: '#9DB08D', 400: '#768E67', 500: '#526B45', 600: '#45593A', 700: '#3A4B31', 800: '#2F3D28', 900: '#222C1D' },
        cream: { DEFAULT: '#FAF7EF', 100: '#F5F0E3', 200: '#EDE4CF' },
        sand: { DEFAULT: '#F1EADB', 300: '#E4D9C2' },
        terra: { 50: '#FBF1EB', 100: '#F6DECF', 300: '#E3A27E', 400: '#D98C62', 500: '#CF7849', 600: '#B6623A', 700: '#9E4B22' },
        ink: { DEFAULT: '#22261F', 700: '#3A3D35', 500: '#5E6656', 300: '#9A9D93' },
      },
      fontFamily: { sans: ['"Plus Jakarta Sans Variable"', '"Plus Jakarta Sans"', 'system-ui', 'sans-serif'] },
      fontSize: {
        display: ['clamp(2.15rem, 1.2rem + 4.8vw, 5.2rem)', { lineHeight: '1.02', letterSpacing: '-0.035em', fontWeight: '800' }],
        title: ['clamp(1.7rem, 3.4vw, 2.6rem)', { lineHeight: '1.08', letterSpacing: '-0.025em', fontWeight: '800' }],
      },
      borderRadius: { photo: '1.75rem', panel: '1.25rem', field: '0.875rem' },
      boxShadow: {
        float: '0 1px 0 rgba(255,255,255,.5) inset, 0 10px 30px -12px rgba(34,38,31,.28)',
        sheet: '0 -12px 40px -16px rgba(34,38,31,.35)',
      },
      transitionTimingFunction: {
        out: 'cubic-bezier(0.23, 1, 0.32, 1)',
        'in-out': 'cubic-bezier(0.77, 0, 0.175, 1)',
        drawer: 'cubic-bezier(0.32, 0.72, 0, 1)',
      },
      keyframes: {
        enter: { '0%': { opacity: '0', transform: 'translateY(var(--rise, 14px))' }, '100%': { opacity: '1', transform: 'none' } },
        fade: { '0%': { opacity: '0' }, '100%': { opacity: '1' } },
      },
    },
  },
  plugins: [],
};
