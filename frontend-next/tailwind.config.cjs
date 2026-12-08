/**
 * ClinNext — Tailwind com os tokens do design system v2 (Direção A · Sereno).
 *
 * Fonte da verdade visual: mockups aprovados (Login/Main/Agenda/Pacientes/
 * Paciente/NovaEvolucao/Mensalidades). Onde divergiam de docs/redesign/, os
 * mockups venceram (primária #0E6157, fundo #F5F6F3, borda #E3E7E3...).
 *
 * - Cores semânticas leem CSS variables de src/app/globals.css ("H S% L%"),
 *   então aceitam opacidade: bg-primary/10, ring-ring/40.
 * - Escalas legadas (primary-50..900, neutral-50..900) e as paletas padrão do
 *   Tailwind usadas à mão nas telas antigas (green/emerald/red/yellow/amber/
 *   orange/blue/purple/indigo/teal/gray/slate) foram REMAPEADAS para a paleta
 *   nova, para que telas ainda não migradas não destoem. Prefira os nomes
 *   semânticos (success/warning/danger/info/primary/muted) em código novo.
 * - Dark mode: desligado por enquanto (sem `darkMode`, sem variáveis escuras).
 */

const v = (name) => `hsl(var(--${name}) / <alpha-value>)`

// ---- Escalas (hex) derivadas dos mockups --------------------------------
const primaryScale = {
  50: '#F3F9F7',
  100: '#E4F1EE',
  200: '#CFE0DB',
  300: '#9FC6BD',
  400: '#4F9488',
  500: '#0E6157',
  600: '#0A4A42',
  700: '#0A4A42',
  800: '#083B35',
  900: '#062C28',
}

const neutralScale = {
  50: '#FAFBFA',
  100: '#EEF2EF',
  200: '#E3E7E3',
  300: '#D5DBD7',
  400: '#6B7673',
  500: '#5D6865',
  600: '#4E5956',
  700: '#3F4A47',
  800: '#2C3633',
  900: '#17211F',
}

const successScale = {
  50: '#F0F8F2',
  100: '#E3F2E7',
  200: '#C6E4CF',
  300: '#9CCFAC',
  400: '#5FAE78',
  500: '#257A45',
  600: '#1D6B3B',
  700: '#1D6B3B',
  800: '#17552F',
  900: '#123F23',
}

const warningScale = {
  50: '#FFF8EB',
  100: '#FFF1D6',
  200: '#FCE0AE',
  300: '#F5C677',
  400: '#E5A23B',
  500: '#C27A12',
  600: '#A35F05',
  700: '#8A4B00',
  800: '#6E3C00',
  900: '#522D00',
}

const dangerScale = {
  50: '#FDF3F1',
  100: '#FBE6E3',
  200: '#F5CBC5',
  300: '#EBA39A',
  400: '#D9695C',
  500: '#C0392B',
  600: '#A8322A',
  700: '#9B2C22',
  800: '#7D241C',
  900: '#5E1B15',
}

const infoScale = {
  50: '#F1F6FC',
  100: '#E1ECF8',
  200: '#C3D8F0',
  300: '#98BBE3',
  400: '#5F93CF',
  500: '#2F6DB5',
  600: '#285C99',
  700: '#1D4677',
  800: '#173A63',
  900: '#112B4A',
}

const violetScale = {
  50: '#F5F3FB',
  100: '#E9E5F6',
  200: '#D3CAEC',
  300: '#B3A4DC',
  400: '#8C77C2',
  500: '#6B4FA0',
  600: '#5A4089',
  700: '#45307A',
  800: '#382764',
  900: '#2A1D4B',
}

module.exports = {
  content: [
    './src/pages/**/*.{js,ts,jsx,tsx,mdx}',
    './src/components/**/*.{js,ts,jsx,tsx,mdx}',
    './src/app/**/*.{js,ts,jsx,tsx,mdx}',
  ],
  theme: {
    extend: {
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
          DEFAULT: v('surface-3'),
          foreground: v('muted-foreground'),
        },
        secondary: v('secondary-foreground'),
        subtle: v('subtle-foreground'),
        body: v('foreground-soft'), // texto corrido longo (evoluções)
        border: {
          DEFAULT: v('border'),
          subtle: v('border-subtle'),
          strong: v('border-strong'),
        },
        input: v('input'),
        ring: v('ring'),
        track: v('track'),

        primary: {
          ...primaryScale,
          DEFAULT: v('primary'),
          hover: v('primary-hover'),
          foreground: v('primary-foreground'),
          soft: v('primary-soft'),
          'soft-foreground': v('primary-soft-foreground'),
          tint: v('primary-tint'),
          muted: v('primary-muted'),
        },
        neutral: neutralScale,

        success: { ...successScale, DEFAULT: v('success'), soft: v('success-soft') },
        warning: { ...warningScale, DEFAULT: v('warning'), soft: v('warning-soft') },
        danger: { ...dangerScale, DEFAULT: v('danger'), soft: v('danger-soft'), strong: v('danger-strong') },
        info: { ...infoScale, DEFAULT: v('info'), soft: v('info-soft') },
        violet: { ...violetScale, DEFAULT: v('violet'), soft: v('violet-soft') },
        now: v('now'),

        // Remapeamento das paletas usadas à mão nas telas antigas
        green: successScale,
        emerald: successScale,
        teal: primaryScale,
        red: dangerScale,
        rose: dangerScale,
        yellow: warningScale,
        amber: warningScale,
        orange: warningScale,
        blue: infoScale,
        sky: infoScale,
        purple: violetScale,
        indigo: violetScale,
        gray: neutralScale,
        slate: neutralScale,

        // Cores por tipo de atendimento (agenda) — fundo / texto / acento
        cat: {
          'teal-bg': '#DDEFEA',
          'teal-fg': '#0B4F47',
          'teal-ac': '#0E6157',
          'violet-bg': '#E9E5F6',
          'violet-fg': '#45307A',
          'violet-ac': '#6B4FA0',
          'amber-bg': '#FCEBD3',
          'amber-fg': '#7A4300',
          'amber-ac': '#C27A12',
          'blue-bg': '#E1ECF8',
          'blue-fg': '#1D4677',
          'blue-ac': '#2F6DB5',
        },
      },

      fontFamily: {
        sans: ['var(--font-sans)', 'ui-sans-serif', 'system-ui', '-apple-system', 'Segoe UI', 'sans-serif'],
      },

      // Escala padrão do Tailwind mantida; só adicionamos os tamanhos dos mockups.
      fontSize: {
        13: ['0.8125rem', { lineHeight: '1.25rem' }],
        15: ['0.9375rem', { lineHeight: '1.5rem' }],
        26: ['1.625rem', { lineHeight: '2rem', letterSpacing: '-0.02em' }],
        28: ['1.75rem', { lineHeight: '2.25rem', letterSpacing: '-0.025em' }],
        32: ['2rem', { lineHeight: '2.5rem', letterSpacing: '-0.03em' }],
        34: ['2.125rem', { lineHeight: '1.2', letterSpacing: '-0.025em' }],
      },

      borderRadius: {
        lg: '10px', // itens de navegação, botões pequenos
        xl: '12px', // controles (inputs, botões 44px)
        '2xl': '16px', // cards
        '3xl': '20px',
        control: '12px',
        card: '16px',
      },

      height: {
        control: '44px',
      },
      minHeight: {
        control: '44px',
      },

      spacing: {
        sidebar: '232px',
      },

      boxShadow: {
        xs: '0 1px 2px rgba(23,33,31,0.08)',
        // legado: sombras suaves, hierarquia vem das bordas
        card: 'none',
        'card-hover': '0 2px 8px rgba(23,33,31,0.06)',
        modal: '0 16px 40px -8px rgba(23,33,31,0.18), 0 4px 12px -4px rgba(23,33,31,0.06)',
        float: '0 8px 24px -6px rgba(23,33,31,0.14), 0 2px 6px rgba(23,33,31,0.05)',
        stat: 'none',
        sidebar: 'none',
      },

      animation: {
        'fade-in': 'fadeIn 150ms ease-out',
        'slide-up': 'slideUp 200ms cubic-bezier(0.25, 1, 0.5, 1)',
        'slide-in-right': 'slideInRight 200ms ease-out',
        'scale-in': 'scaleIn 150ms cubic-bezier(0.25, 1, 0.5, 1)',
      },
      keyframes: {
        fadeIn: {
          '0%': { opacity: '0' },
          '100%': { opacity: '1' },
        },
        slideUp: {
          '0%': { opacity: '0', transform: 'translateY(6px)' },
          '100%': { opacity: '1', transform: 'translateY(0)' },
        },
        slideInRight: {
          '0%': { opacity: '0', transform: 'translateX(-8px)' },
          '100%': { opacity: '1', transform: 'translateX(0)' },
        },
        scaleIn: {
          '0%': { opacity: '0', transform: 'scale(0.97)' },
          '100%': { opacity: '1', transform: 'scale(1)' },
        },
      },
    },
  },
  plugins: [],
}
