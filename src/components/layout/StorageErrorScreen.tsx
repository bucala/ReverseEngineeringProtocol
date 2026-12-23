import { useTranslation } from 'react-i18next'

/** Shown instead of an empty app when saved data cannot be read, so nothing gets overwritten. */
export default function StorageErrorScreen({ error }: { error: unknown }) {
  const { t } = useTranslation()
  return (
    <div role="alert" style={{ maxWidth: 560, margin: '15vh auto', padding: 24, fontFamily: 'sans-serif' }}>
      <h1 style={{ fontSize: 22 }}>{t('storage.loadFailedTitle')}</h1>
      <p>{t('storage.loadFailedText')}</p>
      <pre style={{ whiteSpace: 'pre-wrap', color: '#b71c1c' }}>{String(error)}</pre>
      <button onClick={() => window.location.reload()}>{t('storage.reload')}</button>
    </div>
  )
}
