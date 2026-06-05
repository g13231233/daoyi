/** @type {import('tailwindcss').Config} */
function withOpacity(variable) {
  return ({ opacityValue }) => {
    if (opacityValue !== undefined) {
      return `rgba(var(${variable}), ${opacityValue})`
    }
    return `rgb(var(${variable}))`
  }
}

export default {
  content: [
    "./index.html",
    "./src/**/*.{vue,js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        'jade': {
          300: withOpacity('--color-jade-300-rgb'),
          400: withOpacity('--color-jade-400-rgb'),
          500: withOpacity('--color-jade-500-rgb'),
          600: withOpacity('--color-jade-600-rgb'),
          700: withOpacity('--color-jade-700-rgb'),
        },
        'gold': {
          300: withOpacity('--color-gold-300-rgb'),
          400: withOpacity('--color-gold-400-rgb'),
          500: withOpacity('--color-gold-500-rgb'),
          600: withOpacity('--color-gold-600-rgb'),
          700: withOpacity('--color-gold-700-rgb'),
        },
        'crimson': {
          400: withOpacity('--color-crimson-400-rgb'),
          500: withOpacity('--color-crimson-500-rgb'),
        },
        'depth': {
          50: withOpacity('--color-depth-50-rgb'),
          100: withOpacity('--color-depth-100-rgb'),
          200: withOpacity('--color-depth-200-rgb'),
          300: withOpacity('--color-depth-300-rgb'),
          400: withOpacity('--color-depth-400-rgb'),
          500: withOpacity('--color-depth-500-rgb'),
          600: withOpacity('--color-depth-600-rgb'),
          700: withOpacity('--color-depth-700-rgb'),
          800: withOpacity('--color-depth-800-rgb'),
          900: withOpacity('--color-depth-900-rgb'),
          950: withOpacity('--color-depth-950-rgb'),
        },
        'xiuxian': {
          50: withOpacity('--color-xiuxian-50-rgb'),
          100: withOpacity('--color-xiuxian-100-rgb'),
          200: withOpacity('--color-xiuxian-200-rgb'),
          300: withOpacity('--color-xiuxian-300-rgb'),
          400: withOpacity('--color-xiuxian-400-rgb'),
          500: withOpacity('--color-xiuxian-500-rgb'),
          600: withOpacity('--color-xiuxian-600-rgb'),
          700: withOpacity('--color-xiuxian-700-rgb'),
          800: withOpacity('--color-xiuxian-800-rgb'),
          900: withOpacity('--color-xiuxian-900-rgb'),
        },
      },
      fontFamily: {
        'game': ['STSong', 'SimSun', 'STSongti', '"Noto Serif CJK SC"', '"Noto Serif SC"', '"Source Han Serif SC"', 'serif'],
        'ink': ['STKaiti', 'KaiTi', '"ZCOOL XiaoWei"', '"Ma Shan Zheng"', '"Noto Serif SC"', 'serif'],
        'title': ['STKaiti', 'KaiTi', '"ZCOOL XiaoWei"', '"Noto Serif SC"', 'serif'],
      },
      boxShadow: {
        'card': '0 2px 8px rgba(0,0,0,0.15)',
        'card-hover': '0 4px 16px rgba(0,0,0,0.15), 0 0 0 1px rgba(212,165,116,0.08)',
        'card-lg': '0 8px 32px rgba(0,0,0,0.15), 0 0 0 1px rgba(212,165,116,0.05)',
      },
      borderRadius: {
        'brush': '0.625rem',
      },
    },
  },
  plugins: [],
}
