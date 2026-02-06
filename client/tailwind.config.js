/** @type {import('tailwindcss').Config} */
export default {
  darkMode: ["class"],
  content: [
    './pages/**/*.{ts,tsx}',
    './components/**/*.{ts,tsx}',
    './app/**/*.{ts,tsx}',
    './src/**/*.{ts,tsx}',
  ],
  theme: {
    extend: {
      colors: {
        discord: {
          dark: '#36393f',
          darker: '#2f3136',
          darkest: '#202225',
          primary: '#5865F2',
          success: '#3ba55d',
          warning: '#faa61a',
          danger: '#ed4245',
          gray: '#99aab5',
          light: '#dcddde',
        }
      }
    },
  },
  plugins: [],
}