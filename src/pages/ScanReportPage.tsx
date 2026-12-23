import { useState } from 'react'
import { Navigate, useParams } from 'react-router-dom'
import { Alert, Box, Button, Card, CardContent, Grid, MenuItem, Stack, TextField, Typography } from '@mui/material'
import DeleteIcon from '@mui/icons-material/Delete'
import DrawIcon from '@mui/icons-material/Draw'
import PrintIcon from '@mui/icons-material/Print'
import { useTranslation } from 'react-i18next'
import type { AlignmentMethod, Project, ScanConclusion, ScanningMethod, ScanReport, ScanStandard } from '@/types'
import ConfirmDialog from '@/components/common/ConfirmDialog'
import ImageUpload from '@/components/common/ImageUpload'
import NumberField from '@/components/common/NumberField'
import SectionCard from '@/components/common/SectionCard'
import DocumentTabs from '@/components/project/DocumentTabs'
import SignatureDialog from '@/components/project/SignatureDialog'
import FileList from '@/components/scan/FileList'
import MeasurementsTable from '@/components/scan/MeasurementsTable'
import { printScanReport } from '@/print/printDocument'
import { useSaveStatus } from '@/storage/saveQueue'
import { useAppStore } from '@/store/appStore'
import { useProjectStore } from '@/store/projectStore'
import { scanReportNumber } from '@/store/scanReport'
import { isSigned } from '@/store/signatures'
import { scanReportIssues } from '@/utils/measurements'

const METHODS: ScanningMethod[] = ['structured_light', 'laser_line', 'handheld', 'photogrammetry', 'ct_scan', 'cmm']
const STANDARDS: ScanStandard[] = ['none', 'vdi2634_1', 'vdi2634_2', 'vdi2634_3', 'iso10360_8', 'iso10360_13', 'other']
const ALIGNMENTS: AlignmentMethod[] = ['targets', 'geometry', 'best_fit', 'datum', 'none']
const CONCLUSIONS: ScanConclusion[] = ['pending', 'accepted', 'accepted_with_reservations', 'rejected']

type KeysOf<T> = { [K in keyof ScanReport]-?: ScanReport[K] extends T ? (T extends ScanReport[K] ? K : never) : never }[keyof ScanReport]

export default function ScanReportPage() {
  const { id } = useParams<{ id: string }>()
  const project = useProjectStore((s) => s.projects.find((p) => p.id === id))
  if (!project) return <Navigate to="/dashboard" replace />
  return <Page key={project.id} project={project} />
}

function Page({ project }: { project: Project }) {
  const { t } = useTranslation()
  const startScanReport = useProjectStore((s) => s.startScanReport)
  const saveStatus = useSaveStatus((s) => s.status)
  const report = project.scanReport

  return (
    <Box>
      <Typography variant="h4" sx={{ overflowWrap: 'anywhere', fontSize: { xs: '1.5rem', md: undefined } }}>
        {project.title || project.protocolNumber}
      </Typography>
      <Typography variant="caption" color={saveStatus === 'error' ? 'error' : 'text.secondary'} role="status" component="p" sx={{ mb: 1 }}>
        {scanReportNumber(report?.signedContext?.protocolNumber ?? project.protocolNumber)}
        {saveStatus !== 'idle' && ` · ${t(`storage.status.${saveStatus}`)}`}
      </Typography>
      <DocumentTabs projectId={project.id} current="scan" />
      {report ? (
        <ReportForm project={project} report={report} />
      ) : (
        <Card>
          <CardContent>
            <Typography variant="h6" gutterBottom>{t('scan.title')}</Typography>
            <Typography color="text.secondary" sx={{ mb: 2 }}>{t('scan.intro')}</Typography>
            <Button variant="contained" onClick={() => startScanReport(project.id)}>{t('scan.create')}</Button>
          </CardContent>
        </Card>
      )}
    </Box>
  )
}

function ReportForm({ project, report }: { project: Project; report: ScanReport }) {
  const { t } = useTranslation()
  const language = useAppStore((s) => s.language)
  const { updateScanReport, signScanReport, clearScanSignatures, deleteScanReport } = useProjectStore()
  const [popupBlocked, setPopupBlocked] = useState(false)
  const [signOpen, setSignOpen] = useState(false)
  const [confirm, setConfirm] = useState<'delete' | 'unlock' | null>(null)

  const signed = isSigned(report)
  const issues = scanReportIssues(report)
  const set = (patch: Partial<ScanReport>) => updateScanReport(project.id, patch)

  const text = (field: KeysOf<string>, label: string, props: object = {}) => (
    <TextField fullWidth label={t(label)} value={report[field]} onChange={(e) => set({ [field]: e.target.value })} {...props} />
  )
  const date = (field: 'scannedAt' | 'calibrationValidUntil', label: string) => (
    <TextField fullWidth type="date" label={t(label)} value={report[field] ?? ''} InputLabelProps={{ shrink: true }}
      onChange={(e) => set({ [field]: e.target.value || null })} />
  )
  const number = (field: KeysOf<number | null>, label: string, unit?: string, min: number | undefined = 0) => (
    <NumberField fullWidth label={t(label)} value={report[field]} unit={unit} min={min} onChange={(n) => set({ [field]: n })} />
  )
  const select = (field: 'scanningMethod' | 'standard' | 'alignmentMethod' | 'conclusion', label: string, options: string[], prefix: string) => (
    <TextField select fullWidth label={t(label)} value={report[field]} onChange={(e) => set({ [field]: e.target.value })}>
      {options.map((o) => <MenuItem key={o} value={o} sx={{ whiteSpace: 'normal' }}>{t(`${prefix}.${o}`)}</MenuItem>)}
    </TextField>
  )

  return (
    <>
      <Stack direction="row" flexWrap="wrap" gap={1} sx={{ mb: 2 }}>
        <Button variant="contained" startIcon={<PrintIcon />} onClick={async () => setPopupBlocked(!(await printScanReport(project, language)))}>
          {t('protocol.generate')}
        </Button>
        <Button variant="outlined" startIcon={<DrawIcon />} disabled={report.conclusion === 'pending'} onClick={() => setSignOpen(true)}>
          {t('signature.sign')}
        </Button>
        <Button color="error" startIcon={<DeleteIcon />} disabled={signed} onClick={() => setConfirm('delete')}>
          {t('scan.delete')}
        </Button>
      </Stack>

      {popupBlocked && (
        <Alert severity="warning" sx={{ mb: 2 }} onClose={() => setPopupBlocked(false)}>{t('protocol.popupBlocked')}</Alert>
      )}
      {signed && (
        <Alert severity="success" sx={{ mb: 2 }}
          action={<Button color="inherit" size="small" sx={{ whiteSpace: 'nowrap' }} onClick={() => setConfirm('unlock')}>{t('signature.unlock')}</Button>}>
          {t('scan.locked')}
        </Alert>
      )}
      {issues.length > 0 && (
        <Alert severity={issues.some((i) => ['calibrationExpired', 'acceptedWithNok', 'accuracyTooLow'].includes(i)) ? 'warning' : 'info'} sx={{ mb: 2 }}>
          {t('scan.check')}
          <Box component="ul" sx={{ m: 0, pl: 2.5 }}>{issues.map((i) => <li key={i}>{t(`scan.issues.${i}`)}</li>)}</Box>
        </Alert>
      )}

      <Box {...(signed && { inert: '' })} sx={signed ? { opacity: 0.65 } : undefined}>
        <SectionCard title={t('scan.sections.device')}>
          <Grid container spacing={2}>
            <Grid item xs={12} md={6}>{select('scanningMethod', 'scan.method', METHODS, 'mesh.methods')}</Grid>
            <Grid item xs={12} sm={6} md={3}>{text('scannerModel', 'scan.scannerModel')}</Grid>
            <Grid item xs={12} sm={6} md={3}>{text('scannerSerial', 'scan.scannerSerial')}</Grid>
            <Grid item xs={12} sm={6} md={3}>{text('calibrationCertificate', 'scan.certificate')}</Grid>
            <Grid item xs={12} sm={6} md={3}>{date('calibrationValidUntil', 'scan.validUntil')}</Grid>
            <Grid item xs={12} sm={6} md={3}>{number('accuracyMm', 'scan.accuracy', 'mm')}</Grid>
            <Grid item xs={12} sm={6} md={3}>{text('software', 'scan.software')}</Grid>
            <Grid item xs={12} md={6}>{select('standard', 'scan.standard', STANDARDS, 'scan.standards')}</Grid>
            {report.standard === 'other' && <Grid item xs={12} md={6}>{text('standardOther', 'scan.standardOther')}</Grid>}
          </Grid>
        </SectionCard>

        <SectionCard title={t('scan.sections.conditions')}>
          <Grid container spacing={2}>
            <Grid item xs={12} sm={6} md={3}>{date('scannedAt', 'scan.scannedAt')}</Grid>
            <Grid item xs={12} sm={6} md={3}>{text('operator', 'scan.operator')}</Grid>
            <Grid item xs={12} md={6}>{text('place', 'scan.place')}</Grid>
            <Grid item xs={6} md={3}>
              <NumberField fullWidth label={t('scan.temperature')} value={report.temperatureC} unit="°C" helperText={t('scan.temperatureHint')} onChange={(n) => set({ temperatureC: n })} />
            </Grid>
            <Grid item xs={6} md={3}>{number('humidityPct', 'scan.humidity', '%')}</Grid>
            <Grid item xs={12} md={6}>{text('surfacePrep', 'scan.surfacePrep')}</Grid>
            <Grid item xs={6} md={3}>{number('scanCount', 'scan.scanCount')}</Grid>
            <Grid item xs={6} md={3}>{number('resolutionMm', 'scan.resolution', 'mm')}</Grid>
            <Grid item xs={6} md={3}>{number('coveragePct', 'scan.coverage', '%')}</Grid>
            <Grid item xs={6} md={3}>{number('triangleCount', 'scan.triangles')}</Grid>
            <Grid item xs={12} md={6}>{select('alignmentMethod', 'scan.alignment', ALIGNMENTS, 'scan.alignments')}</Grid>
            <Grid item xs={12} md={6}>{number('alignmentErrorMm', 'scan.alignmentError', 'mm')}</Grid>
            <Grid item xs={12}>{text('processNotes', 'common.notes', { multiline: true, minRows: 2 })}</Grid>
          </Grid>
        </SectionCard>

        <SectionCard title={t('scan.sections.results')}>
          <MeasurementsTable value={report.measurements} defaultTolerance={project.meshAssessment.toleranceMm} onChange={(measurements) => set({ measurements })} />
          <Box sx={{ mt: 2 }}>
            <ImageUpload images={report.images} onChange={(images) => set({ images })} label={t('scan.uploadMaps')} />
          </Box>
        </SectionCard>

        <SectionCard title={t('scan.sections.conclusion')}>
          <Stack spacing={2}>
            {select('conclusion', 'scan.conclusion', CONCLUSIONS, 'scan.conclusions')}
            {text('reservations', 'scan.reservations', { multiline: true, minRows: 2 })}
          </Stack>
        </SectionCard>

        <SectionCard title={t('scan.sections.files')}>
          <FileList value={report.files} onChange={(files) => set({ files })} />
        </SectionCard>
      </Box>

      <SignatureDialog
        open={signOpen}
        title={t('scan.signTitle')}
        info={t('signature.willLock')}
        doc={report}
        defaultNames={{ realizator: report.operator || (project.realizator?.contactPerson ?? ''), ziadatel: project.ziadatel?.contactPerson ?? '' }}
        onSign={(signatures) => signScanReport(project.id, signatures)}
        onClose={() => setSignOpen(false)}
      />
      <ConfirmDialog
        open={confirm !== null}
        title={t(confirm === 'unlock' ? 'signature.unlock' : 'scan.delete')}
        message={t(confirm === 'unlock' ? 'scan.unlockConfirm' : 'scan.deleteConfirm')}
        onConfirm={() => {
          if (confirm === 'unlock') clearScanSignatures(project.id)
          else deleteScanReport(project.id)
          setConfirm(null)
        }}
        onCancel={() => setConfirm(null)}
      />
    </>
  )
}
