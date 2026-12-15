import { useEffect, useState } from 'react'
import { motion, useReducedMotion } from 'framer-motion'

const DOT_DELAYS = [0, 0.15, 0.3]
const LONG_WAIT_SECONDS = 30

function formatElapsed(totalSeconds: number) {
  const minutes = Math.floor(totalSeconds / 60)
  return `${minutes}:${String(totalSeconds % 60).padStart(2, '0')}`
}

// Indicador exibido enquanto a IA ainda não respondeu. Mostra o tempo decorrido,
// porque análises longas podem levar minutos e o usuário precisa saber que o pedido segue em andamento.
export function AiWaitingIndicator() {
  const [seconds, setSeconds] = useState(0)
  const reduceMotion = useReducedMotion()

  useEffect(() => {
    const startedAt = Date.now()
    const timer = window.setInterval(() => {
      setSeconds(Math.floor((Date.now() - startedAt) / 1000))
    }, 1000)
    return () => window.clearInterval(timer)
  }, [])

  const label = seconds >= LONG_WAIT_SECONDS
    ? 'Textos longos podem levar alguns minutos. Aguarde'
    : 'Kealex AI está analisando'

  return (
    <div role="status" aria-live="polite" className="flex items-center gap-3 py-1">
      <div className="flex items-center gap-1.5" aria-hidden="true">
        {DOT_DELAYS.map((delay) => (
          <motion.span
            key={delay}
            className="block h-2 w-2 rounded-full bg-[#087E96] dark:bg-[#4fc3d6]"
            animate={reduceMotion ? undefined : { opacity: [0.25, 1, 0.25], scale: [0.8, 1.15, 0.8] }}
            transition={{ duration: 1.2, repeat: Infinity, ease: 'easeInOut', delay }}
          />
        ))}
      </div>
      <p className="text-xs text-slate-500 dark:text-slate-400">
        {label}… <span className="tabular-nums font-medium text-slate-600 dark:text-slate-300">{formatElapsed(seconds)}</span>
      </p>
    </div>
  )
}
