/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      colors: {
        grid: {
          bg: '#050a14',
          panel: 'rgba(255,255,255,0.07)',
          primary: '#00d4ff',
          secondary: '#00ffcc',
          warning: '#ffaa00',
          critical: '#ff4444',
          success: '#00ff88',
          gold: '#ffd700',
          purple: '#8855ff',
          border: 'rgba(0,212,255,0.2)',
          'border-dim': 'rgba(0,212,255,0.1)',
          text: '#e0f4ff',
          'text-muted': 'rgba(224,244,255,0.45)',
          'text-dim': 'rgba(224,244,255,0.25)',
        },
      },
      fontFamily: {
        display: ['Orbitron', 'monospace'],
        mono: ['Orbitron', 'monospace'],
        body: ['Inter', 'sans-serif'],
      },
    },
  },
  plugins: [],
}
