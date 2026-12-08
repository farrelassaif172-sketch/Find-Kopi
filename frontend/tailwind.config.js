/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      colors: {
        forest: '#183c32',
        leaf: '#335b48',
        cream: '#f7f5ef',
        ink: '#1e2923',
        muted: '#78817a',
        lime: '#d9ed9b'
      },
      boxShadow: {
        card: '0 12px 40px rgba(27, 45, 34, 0.08)'
      }
    }
  },
  plugins: []
};

