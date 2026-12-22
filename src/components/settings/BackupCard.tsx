import { useRef, useState } from 'react'
import { Alert, Button, Card, CardContent, Stack, TextField, Typography } from '@mui/material'
import { useTranslation } from 'react-i18next'
import { useProjectStore } from '@/store/projectStore'
import { useCompanyStore } from '@/store/companyStore'
import { useTemplateStore } from '@/store/templateStore'
import { downloadBlob, exportBackup, importBackup } from '@/utils/fileFormat'
import { fileErrorKey } from '@/utils/fileError'

export default function BackupCard() {
  const { t } = useTranslation()
  const fileRef = useRef<HTMLInputElement>(null)
  const [password, setPassword] = useState('')
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState<{ severity: 'success' | 'error'; text: string } | null>(null)
  const valid = password.length >= 8

  const run = async (job: () => Promise<string>) => {
    setBusy(true)
    setMessage(null)
    try {
      setMessage({ severity: 'success', text: await job() })
    } catch (err) {
      setMessage({ severity: 'error', text: t(fileErrorKey(err)) })
    } finally {
      setBusy(false)
    }
  }

  const backup = () =>
    run(async () => {
      const { profiles, defaultRealizatorId } = useCompanyStore.getState()
      const blob = await exportBackup(
        {
          projects: useProjectStore.getState().projects,
          companyProfiles: profiles,
          defaultRealizatorId,
          templates: useTemplateStore.getState().templates,
        },
        password
      )
      downloadBlob(blob, `reveng-backup-${new Date().toISOString().slice(0, 10)}.rebackup`)
      return t('backup.created')
    })

  const restore = (file: File) =>
    run(async () => {
      const data = await importBackup(file, password)
      const result = useProjectStore.getState().restoreProjects(data.projects)
      const companies = useCompanyStore.getState()
      companies.addMissingProfiles(data.companyProfiles)
      if (!companies.defaultRealizatorId && data.defaultRealizatorId) {
        companies.setDefaultRealizator(data.defaultRealizatorId)
      }
      useTemplateStore.getState().addMissingTemplates(data.templates)
      return t('backup.restored', result)
    })

  return (
    <Card sx={{ maxWidth: 480, mt: 2 }}>
      <CardContent>
        <Typography variant="h6" gutterBottom>{t('backup.title')}</Typography>
        <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>{t('backup.description')}</Typography>
        <TextField
          label={t('backup.password')}
          type="password"
          autoComplete="new-password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          helperText={t('backup.passwordHint')}
          fullWidth
        />
        <Stack direction="row" gap={1} flexWrap="wrap" sx={{ mt: 2 }}>
          <Button variant="contained" disabled={!valid || busy} onClick={backup}>{t('backup.create')}</Button>
          <Button variant="outlined" disabled={!valid || busy} onClick={() => fileRef.current?.click()}>{t('backup.restore')}</Button>
        </Stack>
        <input ref={fileRef} type="file" accept=".rebackup" hidden
          onChange={(e) => {
            const file = e.target.files?.[0]
            e.target.value = ''
            if (file) void restore(file)
          }} />
        {message && <Alert severity={message.severity} sx={{ mt: 2 }}>{message.text}</Alert>}
      </CardContent>
    </Card>
  )
}
