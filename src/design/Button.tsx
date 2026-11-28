import type { ButtonHTMLAttributes } from 'react'

type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: 'primary' | 'secondary'
}

const VARIANTS = {
  primary: 'bg-ink text-cream hover:bg-night',
  secondary: 'border-2 border-ink bg-cream text-ink hover:bg-highlight',
}

export function Button({ variant = 'primary', className = '', ...props }: ButtonProps) {
  return (
    <button
      type="button"
      className={`min-h-12 cursor-pointer rounded-xs px-5 font-bold active:translate-y-px disabled:cursor-default disabled:opacity-60 ${VARIANTS[variant]} ${className}`}
      {...props}
    />
  )
}
