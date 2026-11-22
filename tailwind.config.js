/** @type {import('tailwindcss').Config} */
// Colours resolve to the CSS variables in src/index.css, so `bg-cyan/10`, `text-muted`,
// `border-line` etc. all follow the token layer. The type scale has a 12px floor (11px
// for uppercase labels only) — there are deliberately no smaller sizes.
const rgb = (name) => `rgb(var(--gp-${name}-rgb) / <alpha-value>)`

export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    fontSize: {
      label: ['11px', { lineHeight: '1.3', letterSpacing: '0.14em' }],
      xs: ['12px', { lineHeight: '1.45' }],
      sm: ['13px', { lineHeight: '1.5' }],
      base: ['14px', { lineHeight: '1.55' }],
      md: ['16px', { lineHeight: '1.4' }],
      lg: ['20px', { lineHeight: '1.25' }],
      xl: ['28px', { lineHeight: '1.15' }],
    },
    extend: {
      colors: {
        void: 'var(--gp-void)',
        surface: 'var(--gp-surface)',
        raised: 'var(--gp-surface-raised)',
        cyan: rgb('cyan'),
        teal: rgb('teal'),
        violet: rgb('violet'),
        good: rgb('good'),
        warn: rgb('warn'),
        high: rgb('high'),
        critical: rgb('critical'),
        gold: rgb('gold'),
        ink: rgb('text'),
        muted: 'var(--gp-text-muted)',
        dim: 'var(--gp-text-dim)',
        line: 'var(--gp-border)',
        'line-strong': 'var(--gp-border-strong)',
      },
      fontFamily: {
        display: ['Orbitron', 'monospace'],
        body: ['Inter', 'sans-serif'],
      },
      borderRadius: { sm: '3px', DEFAULT: '4px', md: '6px', lg: '8px' },
      boxShadow: {
        'glow-sm': '0 0 6px var(--gp-glow, rgb(var(--gp-cyan-rgb) / 0.6))',
        glow: '0 0 12px var(--gp-glow, rgb(var(--gp-cyan-rgb) / 0.35))',
        'glow-lg': '0 0 24px var(--gp-glow, rgb(var(--gp-cyan-rgb) / 0.3))',
      },
      spacing: { 4.5: '18px', 11: '44px', 13: '52px' },
    },
  },
  plugins: [],
}
