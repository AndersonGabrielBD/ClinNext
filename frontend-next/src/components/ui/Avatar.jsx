import { cn } from '@/lib/cn'

const TONES = [
  'bg-cat-teal-bg text-cat-teal-fg',
  'bg-cat-violet-bg text-cat-violet-fg',
  'bg-cat-amber-bg text-cat-amber-fg',
  'bg-cat-blue-bg text-cat-blue-fg',
]

export function initialsOf(name) {
  return (
    String(name || '')
      .trim()
      .split(/\s+/)
      .filter(Boolean)
      .map((w) => w[0])
      .slice(0, 2)
      .join('')
      .toUpperCase() || '?'
  )
}

function hash(str) {
  let h = 0
  for (let i = 0; i < str.length; i++) h = (h * 31 + str.charCodeAt(i)) | 0
  return Math.abs(h)
}

const SIZES = {
  sm: 'h-8 w-8 text-xs',
  md: 'h-9 w-9 text-xs',
  lg: 'h-12 w-12 text-base',
  xl: 'h-16 w-16 text-[22px]',
}

/** Avatar com iniciais. `tone="auto"` escolhe a cor pelo nome; `neutral` usa cinza; `primary` verde. */
export default function Avatar({ name, tone = 'auto', size = 'md', className }) {
  const toneClass =
    tone === 'neutral'
      ? 'bg-surface-3 text-secondary'
      : tone === 'primary'
        ? 'bg-primary-muted text-primary'
        : TONES[hash(String(name || '')) % TONES.length]
  return (
    <span
      aria-hidden="true"
      className={cn(
        'flex shrink-0 items-center justify-center rounded-full font-bold',
        SIZES[size] || SIZES.md,
        toneClass,
        className
      )}
    >
      {initialsOf(name)}
    </span>
  )
}
