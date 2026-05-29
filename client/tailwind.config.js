/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{vue,js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        'jade': {
          300: '#7ee7b7',
          400: '#6ee7b7',
          500: '#4ad1a0',
          600: '#3ab890',
          700: '#2a9a78',
        },
        'gold': {
          300: '#e4b57a',
          400: '#d4a574',
          500: '#c09060',
          600: '#a07848',
          700: '#806038',
        },
        'crimson': {
          400: '#dc4c3c',
          500: '#c0392b',
        },
        'depth': {
          50: '#f0efed',
          100: '#d4d2ce',
          200: '#a8a5a0',
          300: '#7c7974',
          400: '#565350',
          500: '#3a3836',
          600: '#252530',
          700: '#1a1a24',
          800: '#111118',
          900: '#0a0a0f',
          950: '#050508',
        },
        'xiuxian': {
          50: '#f5f0e8',
          100: '#e8dcc0',
          200: '#d4c8a0',
          300: '#c0b080',
          400: '#d4a574',
          500: '#c09060',
          600: '#a07848',
          700: '#806038',
          800: '#604828',
          900: '#403018',
        },
      },
      fontFamily: {
        'game': ['"Noto Serif SC"', '"Source Han Serif SC"', 'serif'],
        'ink': ['"ZCOOL XiaoWei"', '"Ma Shan Zheng"', '"Noto Serif SC"', 'serif'],
        'title': ['"ZCOOL XiaoWei"', '"Noto Serif SC"', 'serif'],
      },
      boxShadow: {
        'card': '0 2px 8px rgba(0,0,0,0.4)',
        'card-hover': '0 4px 16px rgba(0,0,0,0.5), 0 0 0 1px rgba(212,165,116,0.08)',
        'card-lg': '0 8px 32px rgba(0,0,0,0.5), 0 0 0 1px rgba(212,165,116,0.05)',
      },
      borderRadius: {
        'brush': '0.625rem',
      },
    },
  },
  plugins: [],
}
