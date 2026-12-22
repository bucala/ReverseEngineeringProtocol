import { useState } from 'react'
import {
  Button, Dialog, DialogActions, DialogContent, DialogTitle, List, ListItem, ListItemText, Tab, Tabs, Typography,
} from '@mui/material'
import RestoreIcon from '@mui/icons-material/Restore'
import { useTranslation } from 'react-i18next'
import type { AuditEntry, Project } from '@/types'
import ConfirmDialog from '@/components/common/ConfirmDialog'
import { useProjectStore } from '@/store/projectStore'

interface Props {
  open: boolean
  project: Project
  onClose: () => void
}

export default function HistoryDialog({ open, project, onClose }: Props) {
  const { t, i18n } = useTranslation()
  const restoreRevision = useProjectStore((s) => s.restoreRevision)
  const [tab, setTab] = useState(0)
  const [target, setTarget] = useState<number | null>(null)

  const when = (iso: string) => new Date(iso).toLocaleString(i18n.language)
  const summary = (s: string) => t(`history.summaries.${s}`, { defaultValue: s })
  const details = (e: AuditEntry) =>
    e.action === 'updated'
      ? e.details.split(',').map((f) => t(`history.fields.${f}`, { defaultValue: '' })).filter(Boolean).join(', ')
      : e.details

  return (
    <Dialog open={open} onClose={onClose} maxWidth="sm" fullWidth>
      <DialogTitle>{t('history.title')}</DialogTitle>
      <DialogContent>
        <Tabs value={tab} onChange={(_, v) => setTab(v)} sx={{ mb: 1 }}>
          <Tab label={t('history.versions')} />
          <Tab label={t('history.log')} />
        </Tabs>
        {tab === 0 && (
          <>
            <Typography variant="body2" color="text.secondary">{t('history.hint')}</Typography>
            <List dense>
              {[...project.revisions].reverse().map((r) => (
                <ListItem key={`${r.version}-${r.savedAt}`} disableGutters
                  secondaryAction={r.snapshot && (
                    <Button size="small" startIcon={<RestoreIcon />} onClick={() => setTarget(r.version)}>
                      {t('history.restore')}
                    </Button>
                  )}>
                  <ListItemText primary={`v${r.version} – ${summary(r.summary)}`} secondary={when(r.savedAt)} />
                </ListItem>
              ))}
            </List>
          </>
        )}
        {tab === 1 && (
          <List dense>
            {[...project.auditLog].reverse().map((e) => (
              <ListItem key={e.id} disableGutters>
                <ListItemText
                  primary={t(`history.actions.${e.action}`, { defaultValue: e.action })}
                  secondary={[when(e.at), details(e)].filter(Boolean).join(' · ')}
                />
              </ListItem>
            ))}
          </List>
        )}
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose}>{t('common.close')}</Button>
      </DialogActions>
      <ConfirmDialog
        open={target !== null}
        title={t('history.restore')}
        message={t('history.restoreConfirm', { version: target })}
        onConfirm={() => {
          if (target !== null) restoreRevision(project.id, target)
          setTarget(null)
          onClose()
        }}
        onCancel={() => setTarget(null)}
      />
    </Dialog>
  )
}
