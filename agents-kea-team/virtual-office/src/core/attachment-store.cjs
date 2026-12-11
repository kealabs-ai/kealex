const fs = require('node:fs/promises')
const path = require('node:path')
const { randomUUID } = require('node:crypto')

const MAX_ATTACHMENTS = 5
const MAX_FILE_BYTES = 10 * 1024 * 1024
const MAX_TOTAL_BYTES = 20 * 1024 * 1024
const EXTENSIONS = new Set(['pdf', 'doc', 'docx', 'txt', 'md', 'png', 'jpg', 'jpeg', 'webp'])
const SAFE_ID = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i
const MIME_TYPES = {
  pdf: new Set(['application/pdf']),
  doc: new Set(['application/msword', 'application/octet-stream']),
  docx: new Set(['application/vnd.openxmlformats-officedocument.wordprocessingml.document', 'application/octet-stream']),
  txt: new Set(['text/plain', 'application/octet-stream']),
  md: new Set(['text/markdown', 'text/plain', 'application/octet-stream']),
  png: new Set(['image/png']),
  jpg: new Set(['image/jpeg']),
  jpeg: new Set(['image/jpeg']),
  webp: new Set(['image/webp']),
}

function hasValidSignature(extension, bytes) {
  if (extension === 'pdf') return bytes.subarray(0, 5).toString('ascii') === '%PDF-'
  if (extension === 'doc') return bytes.subarray(0, 8).equals(Buffer.from([0xd0, 0xcf, 0x11, 0xe0, 0xa1, 0xb1, 0x1a, 0xe1]))
  if (extension === 'docx') return bytes.subarray(0, 2).toString('ascii') === 'PK'
  if (extension === 'png') return bytes.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))
  if (extension === 'jpg' || extension === 'jpeg') return bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff
  if (extension === 'webp') return bytes.subarray(0, 4).toString('ascii') === 'RIFF' && bytes.subarray(8, 12).toString('ascii') === 'WEBP'
  try { new TextDecoder('utf-8', { fatal: true }).decode(bytes); return !bytes.includes(0) } catch { return false }
}

class AttachmentStore {
  constructor(directory) {
    this.directory = path.resolve(directory)
  }

  async save(attachments) {
    if (!Array.isArray(attachments) || attachments.length > MAX_ATTACHMENTS) {
      throw new Error(`Selecione no máximo ${MAX_ATTACHMENTS} anexos.`)
    }
    const stored = []
    let totalBytes = 0
    try {
      await fs.mkdir(this.directory, { recursive: true })
      for (const attachment of attachments) {
        if (!attachment || typeof attachment.name !== 'string' || typeof attachment.data !== 'string') {
          throw new Error('Um dos anexos não pôde ser lido.')
        }
        if (attachment.name.length > 255 || attachment.data.length > Math.ceil(MAX_FILE_BYTES / 3) * 4 + 4) {
          throw new Error('Um anexo excede o tamanho permitido.')
        }
        const extension = path.extname(attachment.name).slice(1).toLowerCase()
        if (!EXTENSIONS.has(extension)) throw new Error(`${attachment.name}: formato não suportado.`)
        if (attachment.mimeType && !MIME_TYPES[extension].has(attachment.mimeType)) throw new Error(`${attachment.name}: tipo de arquivo incompatível.`)
        if (!/^(?:[A-Za-z0-9+/]{4})*(?:[A-Za-z0-9+/]{2}==|[A-Za-z0-9+/]{3}=)?$/.test(attachment.data)) {
          throw new Error(`${attachment.name}: conteúdo do arquivo inválido.`)
        }
        const bytes = Buffer.from(attachment.data, 'base64')
        if (!bytes.length || bytes.length > MAX_FILE_BYTES) throw new Error(`${attachment.name}: cada arquivo deve ter até 10 MB.`)
        if (!hasValidSignature(extension, bytes)) throw new Error(`${attachment.name}: conteúdo incompatível com o formato informado.`)
        totalBytes += bytes.length
        if (totalBytes > MAX_TOTAL_BYTES) throw new Error('O tamanho total dos anexos deve ser de até 20 MB.')
        const id = randomUUID()
        const filePath = this.pathFor(id, extension)
        await fs.writeFile(filePath, bytes, { flag: 'wx', mode: 0o600 })
        stored.push({ id, extension })
      }
      return stored
    } catch (error) {
      await this.delete(stored.map((item) => item.id))
      throw error
    }
  }

  paths(attachments) {
    if (!Array.isArray(attachments)) return []
    return attachments.filter((item) => item && SAFE_ID.test(item.id) && EXTENSIONS.has(item.extension))
      .map((item) => this.pathFor(item.id, item.extension))
  }

  async stage(attachments, workspaceRoot, directory) {
    const root = path.resolve(workspaceRoot)
    const target = path.resolve(directory)
    const relativeTarget = path.relative(root, target)
    if (!relativeTarget || relativeTarget.startsWith('..') || path.isAbsolute(relativeTarget)) {
      throw new Error('O caminho temporário dos anexos precisa ficar dentro do workspace.')
    }
    await fs.mkdir(target, { recursive: true })
    const realRoot = await fs.realpath(root)
    const realTarget = await fs.realpath(target)
    const realRelative = path.relative(realRoot, realTarget)
    if (!realRelative || realRelative.startsWith('..') || path.isAbsolute(realRelative)) {
      throw new Error('O diretório temporário dos anexos precisa ficar dentro do workspace.')
    }
    const staged = []
    try {
      for (const item of attachments) {
        if (!item || !SAFE_ID.test(item.id) || !EXTENSIONS.has(item.extension)) throw new Error('Identificador de anexo inválido.')
        const bytes = await fs.readFile(this.pathFor(item.id, item.extension))
        const targetPath = path.join(realTarget, `${item.id}.${item.extension}`)
        await fs.writeFile(targetPath, bytes, { flag: 'wx', mode: 0o600 })
        staged.push(item.id)
      }
      return { directory: realTarget, ids: staged, paths: attachments.map((item) => path.join(realTarget, `${item.id}.${item.extension}`)) }
    } catch (error) {
      await this.unstage(staged, realRoot, realTarget)
      throw error
    }
  }

  async unstage(ids, workspaceRoot, directory) {
    if (!Array.isArray(ids) || !workspaceRoot || !directory) return
    const root = path.resolve(workspaceRoot)
    const target = path.resolve(directory)
    let realRoot, realTarget
    try { realRoot = await fs.realpath(root); realTarget = await fs.realpath(target) } catch { return }
    const relativeTarget = path.relative(realRoot, realTarget)
    if (!relativeTarget || relativeTarget.startsWith('..') || path.isAbsolute(relativeTarget)) return
    await Promise.all(ids.filter((id) => SAFE_ID.test(id)).map(async (id) => {
      for (const extension of EXTENSIONS) {
        try { await fs.rm(path.join(realTarget, `${id}.${extension}`), { force: true }) } catch { /* Keep cleanup best-effort. */ }
      }
    }))
  }

  async delete(ids) {
    if (!Array.isArray(ids)) return
    await Promise.all(ids.filter((id) => SAFE_ID.test(id)).map(async (id) => {
      const prefix = `${this.directory}${path.sep}`
      const filePath = path.resolve(this.directory, `${id}.attachment`)
      if (!filePath.startsWith(prefix)) return
      try { await fs.rm(filePath, { force: true }) } catch { /* Keep cleanup best-effort. */ }
      for (const extension of EXTENSIONS) {
        try { await fs.rm(this.pathFor(id, extension), { force: true }) } catch { /* Keep cleanup best-effort. */ }
      }
    }))
  }

  async prune(activeIds, directory = this.directory) {
    let entries = []
    try { entries = await fs.readdir(directory, { withFileTypes: true }) } catch { return }
    const active = new Set(activeIds.filter((id) => SAFE_ID.test(id)))
    await Promise.all(entries.filter((entry) => entry.isFile())
      .filter((entry) => !active.has(entry.name.split('.')[0]))
      .map((entry) => fs.rm(path.join(directory, entry.name), { force: true }).catch(() => {})))
  }

  pathFor(id, extension) {
    if (!SAFE_ID.test(id) || !EXTENSIONS.has(extension)) throw new Error('Identificador de anexo inválido.')
    return path.join(this.directory, `${id}.${extension}`)
  }
}

module.exports = { AttachmentStore, MAX_ATTACHMENTS, MAX_FILE_BYTES, MAX_TOTAL_BYTES, EXTENSIONS }
