/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        olive: { 50: '#F3F6F0', 100: '#E3EADD', 200: '#C6D4BB', 300: '#9FB490', 400: '#7A9269', 500: '#526B45', 600: '#45593A', 700: '#38482F', 800: '#2B3725', 900: '#1E271A' },
        cream: { DEFAULT: '#FAF7EF', 100: '#F5F0E3', 200: '#EDE5D2' },
        terra: { 50: '#FBF1EB', 100: '#F6DECF', 300: '#E3A27E', 400: '#D98C62', 500: '#CF7849', 600: '#B6623A', 700: '#924D2E' },
        ink: { DEFAULT: '#23261F', 700: '#3A3D35', 500: '#61655B', 300: '#9A9D93' },
      },
      fontFamily: { sans: ['"Plus Jakarta Sans Variable"', '"Plus Jakarta Sans"', 'system-ui', 'sans-serif'] },
      borderRadius: { '4xl': '2rem' },
      boxShadow: { card: '0 1px 2px rgba(35,38,31,.04), 0 8px 24px -12px rgba(35,38,31,.18)', lift: '0 18px 40px -18px rgba(35,38,31,.35)' },
      keyframes: {
        rise: { '0%': { opacity: '0', transform: 'translateY(8px)' }, '100%': { opacity: '1', transform: 'none' } },
      },
      animation: { rise: 'rise .35s cubic-bezier(.2,.8,.2,1) both' },
    },
  },
  plugins: [],
};
