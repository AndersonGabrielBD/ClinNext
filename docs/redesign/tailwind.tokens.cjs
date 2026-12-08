/**
 * ClinNext — tokens do design system v2 para o Tailwind 3.4.
 *
 * Como usar (ver PLANO_MIGRACAO.md):
 *   const { tokens } = require('../docs/redesign/tailwind.tokens.cjs') // ou copie o objeto
 *   module.exports = {
 *     darkMode: ['class', '[data-theme="dark"]'],
 *     theme: { extend: { ...tokens } },
 *   }
 *
 * Todas as cores leem as CSS variables de globals.tokens.css (formato "H S% L%"),
 * o que permite modificadores de opacidade: bg-primary/10, ring-ring/40 etc.
 *
 * Compatibilidade: as escalas antigas `primary-50..900` e `neutral-50..900` continuam
 * existindo (mapeadas para os novos tokens) para que telas ainda não migradas
 * não quebrem durante a transição. Remova `legacy` ao final da migração.
 */

const v = (name) => `hsl(var(--${name}) / <alpha-value>)`

const status = (name) => ({ DEFAULT: v(`st-${name}`), soft: v(`st-${name}-soft`) })

// Ponte de compatibilidade com as classes atuais (primary-500, neutral-200...).
const legacy = {
  primary: {
    50: v('primary-soft'),
    100: v('primary-soft'),
    200: 'hsl(174 38% 84% / <alpha-value>)',
    300: 'hsl(174 38% 70% / <alpha-value>)',
    400: 'hsl(176 50% 42% / <alpha-value>)',
    500: v('primary'),
    600: v('primary-hover'),
    700: v('primary-hover'),
    800: v('primary-soft-foreground'),
    900: v('primary-soft-foreground'),
  },
  neutral: {
    50: v('surface-2'),
    100: v('surface-3'),
    200: v('border'),
    300: v('border-strong'),
    400: v('border-strong'),
    500: v('subtle-foreground'),
    600: v('muted-foreground'),
    700: v('muted-foreground'),
    800: v('foreground'),
    900: v('foreground'),
  },
}

const tokens = {
  colors: {
    background: v('background'),
    foreground: v('foreground'),
    surface: {
      DEFAULT: v('surface'),
      2: v('surface-2'),
      3: v('surface-3'),
    },
    sidebar: v('sidebar'),
    overlay: v('overlay'),
    muted: {
      DEFAULT: v('surface-2'),
      foreground: v('muted-foreground'),
    },
    subtle: v('subtle-foreground'),
    border: {
      DEFAULT: v('border'),
      strong: v('border-strong'),
    },
    input: v('input'),
    ring: v('ring'),

    primary: {
      ...legacy.primary,
      DEFAULT: v('primary'),
      hover: v('primary-hover'),
      foreground: v('primary-foreground'),
      soft: v('primary-soft'),
      'soft-foreground': v('primary-soft-foreground'),
    },
    accent: {
      DEFAULT: v('accent'),
      foreground: v('accent-foreground'),
      soft: v('accent-soft'),
      'soft-foreground': v('accent-soft-foreground'),
    },
    neutral: legacy.neutral,

    success: { DEFAULT: v('success'), soft: v('success-soft') },
    warning: { DEFAULT: v('warning'), soft: v('warning-soft') },
    danger: { DEFAULT: v('danger'), soft: v('danger-soft') },
    info: { DEFAULT: v('info'), soft: v('info-soft') },

    // Status de agendamento: text-status-confirmada bg-status-confirmada-soft
    status: {
      agendada: v('st-agendada'),
      'agendada-soft': v('st-agendada-soft'),
      confirmada: v('st-confirmada'),
      'confirmada-soft': v('st-confirmada-soft'),
      em_atendimento: v('st-atendimento'),
      'em_atendimento-soft': v('st-atendimento-soft'),
      concluida: v('st-concluida'),
      'concluida-soft': v('st-concluida-soft'),
      cancelada: v('st-cancelada'),
      'cancelada-soft': v('st-cancelada-soft'),
      faltou: v('st-faltou'),
      'faltou-soft': v('st-faltou-soft'),
    },

    chart: {
      1: v('chart-1'),
      2: v('chart-2'),
      3: v('chart-3'),
      4: v('chart-4'),
      5: v('chart-5'),
    },
  },

  fontFamily: {
    sans: ['var(--font-sans)'],
    mono: ['var(--font-mono)'],
  },

  // Escala tipográfica densa (13–14px como corpo de UI)
  fontSize: {
    '2xs': ['0.6875rem', { lineHeight: '1rem', letterSpacing: '0.01em' }],   // 11px  labels/overlines
    xs: ['0.75rem', { lineHeight: '1.125rem' }],                              // 12px  metadados
    sm: ['0.8125rem', { lineHeight: '1.25rem' }],                             // 13px  tabelas, inputs
    base: ['0.875rem', { lineHeight: '1.375rem' }],                           // 14px  corpo
    md: ['0.9375rem', { lineHeight: '1.5rem' }],                              // 15px  leitura longa (evoluções)
    lg: ['1.0625rem', { lineHeight: '1.625rem', letterSpacing: '-0.005em' }], // 17px  títulos de card
    xl: ['1.25rem', { lineHeight: '1.75rem', letterSpacing: '-0.01em' }],     // 20px  título de página (mobile)
    '2xl': ['1.5rem', { lineHeight: '2rem', letterSpacing: '-0.015em' }],     // 24px  título de página
    '3xl': ['1.875rem', { lineHeight: '2.25rem', letterSpacing: '-0.02em' }], // 30px  KPI
    '4xl': ['2.25rem', { lineHeight: '2.5rem', letterSpacing: '-0.025em' }],  // 36px  login/hero
  },

  borderRadius: {
    xs: 'var(--radius-xs)',
    sm: 'var(--radius-sm)',
    DEFAULT: 'var(--radius)',
    md: 'var(--radius)',
    lg: 'var(--radius-lg)',
    xl: 'var(--radius-xl)',
    '2xl': 'var(--radius-xl)', // legado: rounded-2xl passa a valer 16px
  },

  boxShadow: {
    xs: 'var(--shadow-xs)',
    sm: 'var(--shadow-sm)',
    DEFAULT: 'var(--shadow-sm)',
    md: 'var(--shadow-md)',
    lg: 'var(--shadow-lg)',
    focus: 'var(--shadow-focus)',
    // legado
    card: 'var(--shadow-xs)',
    'card-hover': 'var(--shadow-md)',
    modal: 'var(--shadow-lg)',
    float: 'var(--shadow-md)',
    stat: 'var(--shadow-xs)',
    sidebar: 'none',
  },

  spacing: {
    sidebar: 'var(--sidebar-width)',
    topbar: 'var(--topbar-height)',
  },

  transitionTimingFunction: {
    'out-quart': 'cubic-bezier(0.25, 1, 0.5, 1)',
  },

  keyframes: {
    'fade-in': { from: { opacity: '0' }, to: { opacity: '1' } },
    'slide-up': { from: { opacity: '0', transform: 'translateY(6px)' }, to: { opacity: '1', transform: 'none' } },
    'scale-in': { from: { opacity: '0', transform: 'scale(0.97)' }, to: { opacity: '1', transform: 'none' } },
    'slide-in-left': { from: { transform: 'translateX(-100%)' }, to: { transform: 'none' } },
    shimmer: { from: { backgroundPosition: '200% 0' }, to: { backgroundPosition: '-200% 0' } },
  },
  animation: {
    'fade-in': 'fade-in 150ms ease-out',
    'slide-up': 'slide-up 200ms cubic-bezier(0.25, 1, 0.5, 1)',
    'scale-in': 'scale-in 150ms cubic-bezier(0.25, 1, 0.5, 1)',
    'slide-in-left': 'slide-in-left 220ms cubic-bezier(0.25, 1, 0.5, 1)',
    shimmer: 'shimmer 1.6s linear infinite',
  },
}

module.exports = { tokens, legacy }
