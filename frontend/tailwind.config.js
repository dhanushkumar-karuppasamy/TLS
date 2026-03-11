/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      colors: {
        arena: '#0d1117',
        panel: '#161b22',
        border: '#30363d',
        accent: '#58a6ff',
      },
      keyframes: {
        pulseRed: {
          '0%, 100%': { boxShadow: '0 0 0 0 rgba(248, 81, 73, 0)' },
          '50%':       { boxShadow: '0 0 20px 6px rgba(248, 81, 73, 0.4)' },
        },
        brilliantPulse: {
          '0%, 100%': { boxShadow: '0 0 0 0 rgba(212, 175, 55, 0)' },
          '50%':       { boxShadow: '0 0 30px 8px rgba(212, 175, 55, 0.6)' },
        },
      },
      animation: {
        'pulse-red':      'pulseRed 1s ease-in-out infinite',
        'brilliant-pulse':'brilliantPulse 0.8s ease-in-out 3',
      },
    },
  },
  plugins: [],
}
