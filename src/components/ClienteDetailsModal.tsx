import { Modal } from './Modal'
import type { Cliente } from '../types'

type ClienteDetailsModalProps = {
  cliente: Cliente
  onClose: () => void
}

type ClienteDetailKey =
  | 'email' | 'telefone' | 'whatsapp' | 'cpfCnpj' | 'rg' | 'orgaoExpedidor'
  | 'dataNascimento' | 'nacionalidade' | 'estadoCivil' | 'profissao' | 'cep'
  | 'endereco' | 'cidade' | 'estado' | 'razaoSocial' | 'nomeFantasia'
  | 'inscricaoEstadual' | 'inscricaoMunicipal' | 'representanteLegal'

const sections: { title: string; fields: { label: string; key: ClienteDetailKey }[] }[] = [
  {
    title: 'Dados de contato',
    fields: [
      { label: 'E-mail', key: 'email' },
      { label: 'Telefone', key: 'telefone' },
      { label: 'WhatsApp', key: 'whatsapp' },
    ],
  },
  {
    title: 'Identificação',
    fields: [
      { label: 'CPF/CNPJ', key: 'cpfCnpj' },
      { label: 'RG', key: 'rg' },
      { label: 'Órgão expedidor', key: 'orgaoExpedidor' },
      { label: 'Data de nascimento', key: 'dataNascimento' },
      { label: 'Nacionalidade', key: 'nacionalidade' },
      { label: 'Estado civil', key: 'estadoCivil' },
      { label: 'Profissão', key: 'profissao' },
    ],
  },
  {
    title: 'Endereço',
    fields: [
      { label: 'CEP', key: 'cep' },
      { label: 'Endereço', key: 'endereco' },
      { label: 'Cidade', key: 'cidade' },
      { label: 'Estado', key: 'estado' },
    ],
  },
  {
    title: 'Dados empresariais',
    fields: [
      { label: 'Razão social', key: 'razaoSocial' },
      { label: 'Nome fantasia', key: 'nomeFantasia' },
      { label: 'Inscrição estadual', key: 'inscricaoEstadual' },
      { label: 'Inscrição municipal', key: 'inscricaoMunicipal' },
      { label: 'Representante legal', key: 'representanteLegal' },
    ],
  },
]

function DetailField({ label, value }: { label: string; value: string | undefined }) {
  return (
    <div className="kea-client-details-field min-w-0 rounded-lg border p-3">
      <dt className="kea-client-details-label text-xs font-medium">{label}</dt>
      <dd className="kea-client-details-value mt-1 break-words text-sm">{value?.trim() || 'Não informado'}</dd>
    </div>
  )
}

export function ClienteDetailsModal({ cliente, onClose }: ClienteDetailsModalProps) {
  return (
    <Modal title={cliente.nome} subtitle="Detalhes do cliente" onClose={onClose} size="lg">
      <div className="space-y-5">
        {sections.map(({ title, fields }) => (
          <section key={title} aria-label={title}>
            <h3 className="kea-client-details-section-title mb-2 text-sm font-semibold">{title}</h3>
            <dl className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              {fields.map(({ label, key }) => (
                <DetailField key={key} label={label} value={cliente[key]} />
              ))}
            </dl>
          </section>
        ))}
        <section aria-label="Observações">
          <h3 className="kea-client-details-section-title mb-2 text-sm font-semibold">Observações</h3>
          <dl>
            <DetailField label="Observações" value={cliente.observacoes} />
          </dl>
        </section>
      </div>
    </Modal>
  )
}

