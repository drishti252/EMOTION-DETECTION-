/** Design tokens from spec section 11. */
/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    screens: {
      // 1 column below 768 px, 2 columns from 768 px, full grid from 1280 px.
      sm: '640px',
      md: '768px',
      lg: '1024px',
      xl: '1280px',
      '2xl': '1440px',
    },
    extend: {
      colors: {
        navy: {
          700: '#24407A',
          800: '#1A3263',
          900: '#13274F', // navbar, hero, table headers, evaluation bar
          950: '#0D1C3A',
        },
        brand: {
          50: '#EEF3FC',
          100: '#DDE8FB',
          300: '#8FB4F5', // hero highlight, chart secondary
          600: '#2B5CB8', // primary buttons, links, facial accent
          700: '#234C99',
        },
        accent: {
          50: '#FDF0E8', // research-gap / warning callout background
          100: '#FBE0CF',
          500: '#E8763A', // text-branch accent, highlights (borders, bars; 2.96:1 on white, so not for text)
          600: '#B8541D', // buttons and small orange text: 4.86:1 with white
          700: '#9A4318',
        },
        slate: {
          50: '#F4F6FB', // page background
        },
        sdg: {
          3: '#4C9F38',
          4: '#C5192D',
          9: '#FD6925',
        },
      },
      fontFamily: {
        sans: ['Inter', 'system-ui', '-apple-system', 'Segoe UI', 'Roboto', 'sans-serif'],
      },
      boxShadow: {
        card: '0 1px 2px rgba(19, 39, 79, 0.04), 0 4px 16px rgba(19, 39, 79, 0.06)',
        'card-hover': '0 2px 4px rgba(19, 39, 79, 0.06), 0 12px 28px rgba(19, 39, 79, 0.10)',
      },
      keyframes: {
        'fade-up': {
          '0%': { opacity: '0', transform: 'translateY(6px)' },
          '100%': { opacity: '1', transform: 'translateY(0)' },
        },
      },
      animation: {
        'fade-up': 'fade-up 0.35s ease-out both',
      },
    },
  },
  plugins: [],
}
