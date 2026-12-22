import { useRef, useState } from 'react'
import { Button, IconButton, Stack, TextField, Typography } from '@mui/material'
import AddIcon from '@mui/icons-material/Add'
import AttachFileIcon from '@mui/icons-material/AttachFile'
import DeleteIcon from '@mui/icons-material/Delete'
import { useTranslation } from 'react-i18next'
import type { ScanFile } from '@/types'
import { defaultScanFile } from '@/store/scanReport'

/** The whole file has to fit in memory to be hashed. */
const MAX_HASHED_SIZE = 500 * 1024 * 1024

async function describeFile(file: File): Promise<ScanFile> {
  let sha256 = ''
  if (file.size <= MAX_HASHED_SIZE) {
    const digest = await crypto.subtle.digest('SHA-256', await file.arrayBuffer())
    sha256 = [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, '0')).join('')
  }
  return { ...defaultScanFile(), name: file.name, size: file.size, sha256 }
}

/** List of handed-over files. Only their names, sizes and checksums are recorded, never the content. */
export default function FileList({ value, onChange }: { value: ScanFile[]; onChange: (value: ScanFile[]) => void }) {
  const { t } = useTranslation()
  const input = useRef<HTMLInputElement>(null)
  const [busy, setBusy] = useState(false)
  const [failed, setFailed] = useState('')
  const latest = useRef(value)
  latest.current = value

  const addFiles = async (files: File[]) => {
    setBusy(true)
    setFailed('')
    const added: ScanFile[] = []
    // One at a time, so that several large scans are never in memory together.
    for (const file of files) {
      try {
        added.push(await describeFile(file))
      } catch {
        setFailed(file.name)
      }
    }
    onChange([...latest.current, ...added])
    setBusy(false)
  }

  const update = (id: string, patch: Partial<ScanFile>) => onChange(value.map((f) => (f.id === id ? { ...f, ...patch } : f)))

  return (
    <Stack spacing={1.5}>
      {value.map((f, i) => (
        <Stack key={f.id} direction={{ xs: 'column', sm: 'row' }} spacing={1} alignItems={{ sm: 'flex-start' }}>
          <TextField size="small" fullWidth label={`${t('scan.fileName')} ${i + 1}`} value={f.name}
            // A typed name no longer proves which file the checksum belongs to.
            onChange={(e) => update(f.id, { name: e.target.value, size: null, sha256: '' })}
            helperText={f.sha256 ? `SHA-256: ${f.sha256.slice(0, 16)}…` : undefined} />
          <TextField size="small" fullWidth label={t('scan.fileDescription')} value={f.description} onChange={(e) => update(f.id, { description: e.target.value })} />
          <IconButton color="error" aria-label={`${t('common.delete')}: ${f.name || i + 1}`} onClick={() => onChange(value.filter((x) => x.id !== f.id))} sx={{ alignSelf: 'flex-start' }}>
            <DeleteIcon />
          </IconButton>
        </Stack>
      ))}
      <Stack direction="row" flexWrap="wrap" gap={1}>
        <Button startIcon={<AttachFileIcon />} disabled={busy} onClick={() => input.current?.click()}>{t(busy ? 'scan.hashing' : 'scan.pickFiles')}</Button>
        <Button startIcon={<AddIcon />} onClick={() => onChange([...value, defaultScanFile()])}>{t('scan.addFile')}</Button>
        <input ref={input} type="file" multiple hidden data-testid="scan-files" onChange={(e) => {
          void addFiles([...(e.target.files ?? [])])
          e.target.value = ''
        }} />
      </Stack>
      {failed && <Typography variant="body2" color="error">{t('scan.fileUnreadable', { name: failed })}</Typography>}
      <Typography variant="caption" color="text.secondary">{t('scan.filesHint')}</Typography>
    </Stack>
  )
}
