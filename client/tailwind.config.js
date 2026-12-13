/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      colors: {
        canvas: '#F7F8FA',
        surface: '#FFFFFF',
        ink: {
          DEFAULT: '#20242C',
          secondary: '#697386',
          muted: '#8792A2',
        },
        accent: {
          DEFAULT: '#3157D5',
          hover: '#2647B8',
          subtle: '#EEF2FF',
        },
        border: {
          DEFAULT: '#E5E7EB',
          subtle: '#ECEEF2',
        },
        status: {
          successText: '#166534',
          successBg: '#ECFDF5',
          successBorder: '#BBF7D0',
          warningText: '#92400E',
          warningBg: '#FFFBEB',
          warningBorder: '#FDE68A',
          errorText: '#991B1B',
          errorBg: '#FEF2F2',
          errorBorder: '#FECACA',
        },
      },
      fontFamily: {
        sans: ['Inter', 'system-ui', '-apple-system', 'BlinkMacSystemFont', 'Segoe UI', 'sans-serif'],
        mono: ['JetBrains Mono', 'ui-monospace', 'SFMono-Regular', 'Menlo', 'monospace'],
      },
      boxShadow: {
        subtle: '0 1px 2px 0 rgba(16, 24, 40, 0.04)',
        popover: '0 4px 12px -2px rgba(16, 24, 40, 0.08), 0 2px 4px -2px rgba(16, 24, 40, 0.04)',
      },
    },
  },
  plugins: [],
};
