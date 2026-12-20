/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      fontFamily: {
        sans: ['"Plus Jakarta Sans"', '"Noto Sans Telugu"', 'system-ui', 'sans-serif'],
      },
      colors: {
        market: {
          50: '#f0fdf4',
          100: '#dcfce7',
          200: '#bbf7d0',
          500: '#22c55e',
          600: '#16a34a',
          700: '#15803d',
          800: '#166534',
          900: '#14532d',
        },
        cream: '#fafbf8',
      },
      boxShadow: {
        soft: '0 2px 12px -2px rgba(20, 83, 45, 0.08), 0 1px 3px rgba(0, 0, 0, 0.04)',
        card: '0 1px 4px rgba(20, 83, 45, 0.06), 0 4px 16px -4px rgba(20, 83, 45, 0.06)',
      },
    },
  },
  plugins: [],
};

