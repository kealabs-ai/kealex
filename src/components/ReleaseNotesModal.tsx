import { Fragment, type CSSProperties, type ReactNode } from 'react'
import { CheckCircle2, ChevronDown, Sparkles, Wrench } from 'lucide-react'
import { RELEASE_NOTES, type ReleaseNote, type ReleaseSection, type ReleaseSectionType } from '../data/releaseNotes'
import { Modal } from './Modal'

// Cores vêm dos tokens --kealex-* definidos em src/index.css (sem hex avulso).
const tint = (token: string) => `color-mix(in srgb, var(${token}) 12%, transparent)`

const themes: Record<ReleaseSectionType, { icon: typeof Sparkles; color: string; tint: string }> = {
  novidade: { icon: Sparkles, color: 'var(--kealex-primary)', tint: tint('--kealex-primary') },
  melhoria: { icon: Wrench, color: 'var(--kealex-warning)', tint: tint('--kealex-warning') },
  correcao: { icon: CheckCircle2, color: 'var(--kealex-success)', tint: tint('--kealex-success') },
}

const cardStyle: CSSProperties = {
  background: 'var(--kealex-surface)',
  borderColor: 'var(--kealex-border)',
  boxShadow: 'var(--kealex-shadow-card)',
}

// Renderiza **trecho** em negrito (o texto mantém a cor do tema para contraste).
function rich(text: string): ReactNode {
  return text.split(/\*\*(.+?)\*\*/g).map((part, index) => index % 2 === 1
    ? <strong key={index} className="font-bold" style={{ color: 'var(--kealex-text)' }}>{part}</strong>
    : <Fragment key={index}>{part}</Fragment>)
}

function SectionCard({ section }: { section: ReleaseSection }) {
  const theme = themes[section.tipo]
  const Icon = theme.icon
  return (
    <div className="flex flex-col gap-4 rounded-2xl border p-5" style={cardStyle}>
      <div className="flex items-center gap-3">
        <span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl" style={{ background: theme.tint, color: theme.color }}>
          <Icon size={22} aria-hidden="true" />
        </span>
        <div>
          <h4 className="text-base font-bold" style={{ color: 'var(--kealex-text)' }}>{section.titulo}</h4>
          <span className="text-xs font-semibold" style={{ color: 'var(--kealex-text-muted)' }}>{section.itens.length} {section.itens.length === 1 ? 'item' : 'itens'}</span>
        </div>
      </div>
      <ul className="space-y-3">
        {section.itens.map((item) => (
          <li key={item} className="flex gap-3 text-sm leading-6" style={{ color: 'var(--kealex-text-muted)' }}>
            <span className="mt-2 h-2 w-2 shrink-0 rounded-full" style={{ background: theme.color }} aria-hidden="true" />
            <span>{rich(item)}</span>
          </li>
        ))}
      </ul>
    </div>
  )
}

function SectionGrid({ sections }: { sections: ReleaseSection[] }) {
  return <div className="grid gap-4 md:grid-cols-3">{sections.map((section) => <SectionCard key={section.tipo} section={section} />)}</div>
}

function CurrentHero({ note }: { note: ReleaseNote }) {
  return (
    <section className="relative overflow-hidden rounded-2xl border p-6" style={{ ...cardStyle, background: 'linear-gradient(135deg, var(--kealex-surface) 0%, color-mix(in srgb, var(--kealex-primary) 8%, var(--kealex-surface)) 100%)' }}>
      <div className="relative space-y-4">
        <div className="flex flex-wrap items-center gap-2">
          <span className="rounded-full px-3 py-1 text-xs font-extrabold tracking-wide text-white" style={{ background: 'var(--kealex-primary)' }}>NOVA VERSÃO</span>
          <span className="rounded-full px-3 py-1 text-xs font-bold" style={{ background: 'var(--kealex-navy)', color: '#ffffff' }}>V. {note.version}</span>
          <span className="text-xs font-medium" style={{ color: 'var(--kealex-text-muted)' }}>{note.date}</span>
        </div>
        <p className="max-w-3xl text-base leading-7" style={{ color: 'var(--kealex-text-muted)' }}>{rich(note.resumo)}</p>
      </div>
    </section>
  )
}

export function ReleaseNotesModal({ onClose }: { onClose: () => void }) {
  const [current, ...previous] = RELEASE_NOTES

  return (
    <Modal title="Notas da versão" subtitle="Veja o que mudou no Kealex" onClose={onClose} size="xl">
      <div className="space-y-6">
        <CurrentHero note={current} />
        <SectionGrid sections={current.secoes} />

        {previous.length > 0 && (
          <section className="space-y-3" aria-label="Versões anteriores">
            <h3 className="text-sm font-bold uppercase tracking-wide" style={{ color: 'var(--kealex-text-muted)' }}>Versões anteriores</h3>
            {previous.map((note) => (
              <details key={note.version} className="group overflow-hidden rounded-2xl border" style={cardStyle}>
                <summary className="flex cursor-pointer list-none items-center justify-between gap-3 px-5 py-4">
                  <span className="flex flex-wrap items-center gap-2">
                    <span className="rounded-lg px-2.5 py-1 text-xs font-bold text-white" style={{ background: 'var(--kealex-navy)' }}>V. {note.version}</span>
                    <span className="text-xs" style={{ color: 'var(--kealex-text-muted)' }}>{note.date}</span>
                    <span className="text-sm" style={{ color: 'var(--kealex-text)' }}>{note.resumo.replace(/\*\*/g, '')}</span>
                  </span>
                  <ChevronDown size={18} className="shrink-0 transition-transform group-open:rotate-180" style={{ color: 'var(--kealex-text-muted)' }} aria-hidden="true" />
                </summary>
                <div className="border-t p-5" style={{ borderColor: 'var(--kealex-border)' }}>
                  <SectionGrid sections={note.secoes} />
                </div>
              </details>
            ))}
          </section>
        )}
      </div>
    </Modal>
  )
}
