import type { ComponentProps } from 'react'

type DivProps = ComponentProps<'div'>

export function Card({ className = '', ...props }: DivProps) {
  return <div data-slot="card" className={`rounded-xl border border-slate-200 bg-white text-slate-900 shadow-sm dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100 ${className}`} {...props} />
}

export function CardHeader({ className = '', ...props }: DivProps) {
  return <div data-slot="card-header" className={`flex flex-col gap-1.5 p-4 ${className}`} {...props} />
}

export function CardTitle({ className = '', ...props }: ComponentProps<'h3'>) {
  return <h3 data-slot="card-title" className={`font-semibold leading-none tracking-tight ${className}`} {...props} />
}

export function CardContent({ className = '', ...props }: DivProps) {
  return <div data-slot="card-content" className={`p-4 pt-0 ${className}`} {...props} />
}
