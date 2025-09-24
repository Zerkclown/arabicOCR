/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      fontFamily: {
        'arabic': ['Noto Naskh Arabic', 'Amiri', 'Scheherazade New', 'serif'],
        'arabic-modern': ['Cairo', 'Tajawal', 'IBM Plex Sans Arabic', 'sans-serif'],
      },
      colors: {
        'reading-bg': {
          light: '#ffffff',
          dark: '#1a1a1a',
          sepia: '#f4f1ea',
        },
        'text': {
          light: '#1a1a1a',
          dark: '#e5e5e5',
          sepia: '#5c4b37',
        }
      },
      spacing: {
        'reading': '2rem',
      }
    },
  },
  plugins: [
    require('@tailwindcss/typography'),
  ],
}