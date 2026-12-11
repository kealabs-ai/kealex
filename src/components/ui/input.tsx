import type { ComponentProps } from 'react'

export function Input({ className = '', type, ...props }: ComponentProps<'input'>) {
  return (
    <input
      data-slot="input"
      type={type}
      className={`flex h-10 w-full min-w-0 rounded-md border border-slate-300 bg-transparent px-3 py-2 text-sm text-slate-900 shadow-sm outline-none transition-[border-color,box-shadow] duration-200 placeholder:text-slate-500 focus-visible:border-teal-600 focus-visible:ring-1 focus-visible:ring-teal-600/20 disabled:cursor-not-allowed disabled:opacity-50 dark:border-slate-700 dark:text-slate-100 dark:placeholder:text-slate-400 dark:focus-visible:border-teal-300 dark:focus-visible:ring-teal-300/20 ${className}`}
      {...props}
    />
  )
}
