import { Tab, Tabs } from '@mui/material'
import { Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'

/** A project holds two documents: the scope of work and the scan report. */
export default function DocumentTabs({ projectId, current }: { projectId: string; current: 'scope' | 'scan' }) {
  const { t } = useTranslation()
  return (
    <Tabs value={current} variant="scrollable" allowScrollButtonsMobile sx={{ mb: 3, borderBottom: 1, borderColor: 'divider' }}>
      <Tab value="scope" label={t('scan.tabScope')} component={Link} to={`/projects/${projectId}`} />
      <Tab value="scan" label={t('scan.tabScan')} component={Link} to={`/projects/${projectId}/scan`} />
    </Tabs>
  )
}
