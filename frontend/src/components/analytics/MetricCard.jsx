import React from 'react'

export default function MetricCard({
  label,
  value,
  sublabel,
  valueColor = 'text-brand-navy',
  badge = null,
  className = ''
}) {
  return (
    <div className={`card-panel py-4 px-5 flex flex-col justify-between bg-panel-bg border border-neutral-border/90 rounded-xl shadow-xs transition-all duration-150 hover:shadow-sm hover:border-slate-300 ${className}`}>
      <div className="flex justify-between items-start gap-2">
        <span className="text-[11px] uppercase font-mono font-semibold tracking-wider text-text-muted">
          {label}
        </span>
        {badge}
      </div>

      <div className="my-2.5">
        <div className={`text-2xl sm:text-3xl font-bold tabular-nums ${valueColor} tracking-tight`}>
          {value !== null && typeof value !== 'undefined' ? value : '—'}
        </div>
      </div>

      {sublabel && (
        <span className="text-xs text-text-muted leading-tight">
          {sublabel}
        </span>
      )}
    </div>
  )
}

