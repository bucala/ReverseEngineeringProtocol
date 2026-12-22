import { Alert, Button, Snackbar } from '@mui/material'
import { useTranslation } from 'react-i18next'
import { flushSaves, useSaveStatus } from '@/storage/saveQueue'

export default function SaveErrorSnackbar() {
  const { t } = useTranslation()
  const { status, error } = useSaveStatus()
  // Stays visible while a retry is running
  return (
    <Snackbar open={status === 'error' || (status === 'saving' && error !== null)} anchorOrigin={{ vertical: 'bottom', horizontal: 'center' }}>
      <Alert severity="error" variant="filled"
        action={<Button color="inherit" size="small" onClick={() => void flushSaves()}>{t('storage.retry')}</Button>}>
        {t(error === 'quota' ? 'storage.quota' : 'storage.saveFailed')}
      </Alert>
    </Snackbar>
  )
}
