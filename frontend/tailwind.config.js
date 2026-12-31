/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      colors: {
        obsidian: '#05070D',
        midnight: '#0B1020',
        slateDeep: '#10162B',
        violetGlow: '#7C5CFF',
        violetSoft: '#A78BFA',
        mist: '#E6E9F2',
      },
      fontFamily: {
        display: ['"Cormorant Garamond"', 'Georgia', 'serif'],
        sans: ['"Inter"', 'system-ui', 'sans-serif'],
      },
    },
  },
  plugins: [],
}
