export default function EmptyState({ 
  icon, 
  title, 
  description, 
  action,
  actionLabel 
}) {
  return (
    <div className="flex flex-col items-center justify-center py-16 px-4 text-center animate-fade-in">
      {icon && (
        <div className="mb-5 w-16 h-16 rounded-2xl bg-surface-3 flex items-center justify-center text-muted-foreground">
          {icon}
        </div>
      )}
      
      <h3 className="text-base font-bold text-neutral-800 mb-1.5">
        {title}
      </h3>
      
      {description && (
        <p className="text-sm text-neutral-500 mb-6 max-w-sm leading-relaxed">
          {description}
        </p>
      )}
      
      {action && actionLabel && (
        <button
          onClick={action}
          type="button"
          className="inline-flex h-11 items-center gap-2 rounded-xl bg-primary px-5 text-sm font-semibold text-primary-foreground transition-colors hover:bg-primary-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2"
        >
          {actionLabel}
        </button>
      )}
    </div>
  )
}
