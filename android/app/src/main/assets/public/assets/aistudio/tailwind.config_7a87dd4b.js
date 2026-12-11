/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        navy: {
          DEFAULT: '#1a2670',
          50: '#f0f3ff',
          100: '#e0e7ff',
          200: '#c7d2fe',
          600: '#24338c',
          700: '#1a2670',
          800: '#121b52',
          900: '#0e1645',
          950: '#070b24',
        },
        caringPink: {
          DEFAULT: '#d0176c',
          50: '#fdf2f8',
          100: '#fde8f2',
          400: '#f43f8e',
          500: '#e6338a',
          600: '#d0176c',
          700: '#b00f57',
          900: '#730937',
        },
        medicalTeal: {
          DEFAULT: '#0284c7',
          50: '#f0f9ff',
          100: '#e0f2fe',
          500: '#0ea5e9',
          600: '#0284c7',
        },
        medicalGreen: {
          DEFAULT: '#12a170',
          50: '#ecfdf5',
          600: '#12a170',
          700: '#0d7f57',
        }
      },
      fontFamily: {
        sans: ['Plus Jakarta Sans', 'Inter', 'system-ui', '-apple-system', 'sans-serif'],
      },
      boxShadow: {
        'card': '0 4px 20px -2px rgba(26, 38, 112, 0.08), 0 2px 6px -1px rgba(0, 0, 0, 0.04)',
        'card-hover': '0 20px 35px -5px rgba(26, 38, 112, 0.16), 0 10px 10px -5px rgba(0, 0, 0, 0.04)',
        'glow-pink': '0 0 25px -5px rgba(208, 23, 108, 0.4)',
        'glow-navy': '0 0 30px -5px rgba(26, 38, 112, 0.35)',
      }
    },
  },
  plugins: [],
}
