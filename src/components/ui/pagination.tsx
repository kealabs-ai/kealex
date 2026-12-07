import type { ComponentProps } from 'react'
import { ChevronLeft, ChevronRight } from 'lucide-react'

export function Pagination({ className = '', ...props }: ComponentProps<'nav'>) {
  return <nav data-slot="pagination" role="navigation" className={`mx-auto flex w-full justify-center ${className}`} {...props} />
}

export function PaginationContent({ className = '', ...props }: ComponentProps<'ul'>) {
  return <ul data-slot="pagination-content" className={`flex flex-row items-center gap-1 ${className}`} {...props} />
}

export function PaginationItem(props: ComponentProps<'li'>) { return <li data-slot="pagination-item" {...props} /> }

type LinkProps = ComponentProps<'a'> & { isActive?: boolean }
export function PaginationLink({ className = '', isActive = false, children, ...props }: LinkProps) {
  return <a data-slot="pagination-link" aria-current={isActive ? 'page' : undefined} className={`inline-flex size-9 cursor-pointer items-center justify-center rounded-md border text-sm transition-colors hover:bg-slate-100 dark:hover:bg-slate-800 ${isActive ? 'border-teal-600 bg-teal-50 font-semibold text-teal-800 dark:border-teal-400 dark:bg-teal-950 dark:text-teal-200' : 'border-transparent text-slate-700 dark:text-slate-200'} ${className}`} {...props}>{children}</a>
}

type DirectionProps = LinkProps & { 'aria-disabled'?: boolean }
export function PaginationPrevious({ className = '', children = <><ChevronLeft size={16} /><span>Anterior</span></>, ...props }: DirectionProps) {
  const disabled = props['aria-disabled'] === true
  return <PaginationLink className={`gap-1 px-3 ${disabled ? 'pointer-events-none opacity-40' : ''} ${className}`} {...props}>{children}</PaginationLink>
}
export function PaginationNext({ className = '', children = <><span>Próxima</span><ChevronRight size={16} /></>, ...props }: DirectionProps) {
  const disabled = props['aria-disabled'] === true
  return <PaginationLink className={`gap-1 px-3 ${disabled ? 'pointer-events-none opacity-40' : ''} ${className}`} {...props}>{children}</PaginationLink>
}
