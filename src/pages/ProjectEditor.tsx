import { useEffect, useRef, useState } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import {
  Alert,
  Box,
  Stepper,
  Step,
  StepButton,
  IconButton,
  ListItemIcon,
  Menu,
  MenuItem,
  TextField,
  useMediaQuery,
  type Theme,
  Button,
  Stack,
  Typography,
  CircularProgress,
} from '@mui/material'
import MoreVertIcon from '@mui/icons-material/MoreVert'
import SaveIcon from '@mui/icons-material/Save'
import FileDownloadIcon from '@mui/icons-material/FileDownload'
import PrintIcon from '@mui/icons-material/Print'
import BookmarkIcon from '@mui/icons-material/Bookmark'
import HistoryIcon from '@mui/icons-material/History'
import DrawIcon from '@mui/icons-material/Draw'
import { useTranslation } from 'react-i18next'
import { useProjectStore } from '@/store/projectStore'
import { useCompanyStore } from '@/store/companyStore'
import { useAppStore } from '@/store/appStore'
import ProjectHeader from '@/components/project/ProjectHeader'
import ObjectSpecModule from '@/components/modules/ObjectSpecModule'
import MeshAssessmentModule from '@/components/modules/MeshAssessmentModule'
import RECadModule from '@/components/modules/RECadModule'
import TimeEstimationModule from '@/components/modules/TimeEstimationModule'
import DeliverablesModule from '@/components/modules/DeliverablesModule'
import NativeCadModule from '@/components/modules/NativeCadModule'
import GanttModule from '@/components/modules/GanttModule'
import AdvancedFeaturesModule from '@/components/modules/AdvancedFeaturesModule'
import ExportDialog from '@/components/project/ExportDialog'
import TemplateDialog from '@/components/project/TemplateDialog'
import SignatureDialog from '@/components/project/SignatureDialog'
import HistoryDialog from '@/components/project/HistoryDialog'
import DocumentTabs from '@/components/project/DocumentTabs'
import ConfirmDialog from '@/components/common/ConfirmDialog'
import { isLocked, isSigned } from '@/store/signatures'
import { useSaveStatus } from '@/storage/saveQueue'
import { printProtocol } from '@/print/printDocument'
import { buildSchedule, getPhaseHours, isPastDeadline } from '@/utils/estimation'
import type { Project } from '@/types'

const STEPS = ['project', 'object', 'mesh', 'recad', 'time', 'deliverables', 'nativecad', 'gantt', 'advanced'] as const
type StepId = (typeof STEPS)[number]

function getValidationIssues(project: Project, t: (key: string) => string): string[] {
  const issues: string[] = []
  if (!project.title.trim()) issues.push(t('validation.projectTitleMissing'))
  if (!project.realizator) issues.push(t('validation.contractorMissing'))
  if (!project.ziadatel) issues.push(t('validation.clientMissing'))
  if (!project.objectSpecs.length || project.objectSpecs.some((o) => !o.name.trim())) issues.push(t('validation.objectNameMissing'))
  if (!project.deliverables.deadline) issues.push(t('validation.deadlineMissing'))
  if (project.nativeCadSpec.required && !project.nativeCadSpec.system) issues.push(t('validation.nativeCadSystemMissing'))
  const schedule = buildSchedule(getPhaseHours(project), project.startDate, project.daysOff)
  if (isPastDeadline(schedule, project.deliverables.deadline)) issues.push(t('validation.pastDeadline'))
  return issues
}

const STEP_LABELS: Record<StepId, string> = {
  project: 'nav.projects',
  object: 'object.title',
  mesh: 'mesh.title',
  recad: 'recad.title',
  time: 'time.title',
  deliverables: 'deliverables.title',
  nativecad: 'nativeCad.title',
  gantt: 'gantt.title',
  advanced: 'advanced.title',
}

export default function ProjectEditor() {
  const { id } = useParams<{ id: string }>()
  const navigate = useNavigate()
  const project = useProjectStore((s) => s.projects.find((p) => p.id === id))
  const createProject = useProjectStore((s) => s.createProject)
  const setActiveProject = useProjectStore((s) => s.setActiveProject)
  const creating = useRef(false)

  useEffect(() => {
    if (!id) {
      // /projects/new always starts a new project (the ref survives StrictMode's double run)
      if (creating.current) return
      creating.current = true
      navigate(`/projects/${createProject().id}`, { replace: true })
      return
    }
    creating.current = false
    if (useProjectStore.getState().getProjectById(id)) setActiveProject(id)
    else navigate('/dashboard', { replace: true })
  }, [id, navigate, createProject, setActiveProject])

  if (!project) {
    return (
      <Box sx={{ display: 'flex', justifyContent: 'center', mt: 8 }}>
        <CircularProgress />
      </Box>
    )
  }
  // Keyed so that the step and open dialogs never leak from one project to another
  return <Editor key={project.id} project={project} />
}

function Editor({ project }: { project: Project }) {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const { updateProject, saveRevision, signProject, clearSignatures } = useProjectStore()
  const { profiles } = useCompanyStore()
  const { language } = useAppStore()
  const saveStatus = useSaveStatus((s) => s.status)

  const [activeStep, setActiveStep] = useState(0)
  const [exportOpen, setExportOpen] = useState(false)
  const [templateOpen, setTemplateOpen] = useState(false)
  const [signatureOpen, setSignatureOpen] = useState(false)
  const [historyOpen, setHistoryOpen] = useState(false)
  const [unlockOpen, setUnlockOpen] = useState(false)
  const [menuAnchor, setMenuAnchor] = useState<HTMLElement | null>(null)
  const isNarrow = useMediaQuery((theme: Theme) => theme.breakpoints.down('md'))
  const [popupBlocked, setPopupBlocked] = useState(false)

  const locked = isLocked(project)

  const handleUpdate = (patch: Partial<Project>) => updateProject(project.id, patch)

  const handlePrint = async () => setPopupBlocked(!(await printProtocol(project, language)))

  const menuItems = [
    ...(isNarrow
      ? [
          { label: t('protocol.generate'), icon: <PrintIcon fontSize="small" />, onClick: () => void handlePrint(), disabled: false },
          { label: t('signature.sign'), icon: <DrawIcon fontSize="small" />, onClick: () => setSignatureOpen(true), disabled: false },
        ]
      : []),
    { label: t('template.manage'), icon: <BookmarkIcon fontSize="small" />, onClick: () => setTemplateOpen(true), disabled: locked },
    { label: t('project.exportProject'), icon: <FileDownloadIcon fontSize="small" />, onClick: () => setExportOpen(true), disabled: false },
    { label: t('history.title'), icon: <HistoryIcon fontSize="small" />, onClick: () => setHistoryOpen(true), disabled: false },
  ]

  const validationIssues = getValidationIssues(project, t)
  const canFinish = validationIssues.length === 0

  const readOnly = locked && activeStep !== 0 && activeStep !== STEPS.length - 1

  const stepContent = [
    <ProjectHeader key="header" project={project} profiles={profiles} locked={locked} onChange={handleUpdate} />,
    <ObjectSpecModule key="object" value={project.objectSpecs} onChange={(v) => handleUpdate({ objectSpecs: v })} />,
    <MeshAssessmentModule key="mesh" value={project.meshAssessment} onChange={(v) => handleUpdate({ meshAssessment: v })} />,
    <RECadModule key="recad" value={project.reCadPostprocessing} onChange={(v) => handleUpdate({ reCadPostprocessing: v })} />,
    <TimeEstimationModule key="time" value={project.timeEstimation} mesh={project.meshAssessment} recad={project.reCadPostprocessing} objectSpecs={project.objectSpecs} onChange={(v) => handleUpdate({ timeEstimation: v })} />,
    <DeliverablesModule key="deliverables" value={project.deliverables} onChange={(v) => handleUpdate({ deliverables: v })} />,
    <NativeCadModule
      key="nativecad"
      value={project.nativeCadSpec}
      onChange={(v) => handleUpdate({ nativeCadSpec: v })}
      cadFormats={project.deliverables.cadFormats}
      formats2D={project.deliverables.formats2D}
      onCadFormatsChange={(v) => handleUpdate({ deliverables: { ...project.deliverables, cadFormats: v } })}
      onFormats2DChange={(v) => handleUpdate({ deliverables: { ...project.deliverables, formats2D: v } })}
    />,
    <GanttModule key="gantt" project={project} onChange={handleUpdate} />,
    <AdvancedFeaturesModule key="advanced" project={project} onChange={(v) => handleUpdate({ advancedFeatures: v })} />,
  ]

  return (
    <Box>
      <Stack direction={{ xs: 'column', sm: 'row' }} justifyContent="space-between" alignItems={{ xs: 'stretch', sm: 'center' }} gap={1} sx={{ mb: 3 }}>
        <Box sx={{ minWidth: 0 }}>
          <Typography variant="h4" sx={{ overflowWrap: 'anywhere', fontSize: { xs: '1.5rem', md: undefined } }}>
            {project.title || project.protocolNumber}
          </Typography>
          <Typography
            variant="caption"
            color={saveStatus === 'error' ? 'error' : 'text.secondary'}
            role="status"
          >
            v{project.version}
            {saveStatus !== 'idle' && ` · ${t(`storage.status.${saveStatus}`)}`}
          </Typography>
        </Box>
        <Stack direction="row" spacing={1} alignItems="center" flexShrink={0}>
          {!isNarrow && (
            <Button
              variant="outlined"
              startIcon={<PrintIcon />}
              onClick={handlePrint}
            >
              {t('protocol.generate')}
            </Button>
          )}
          {!isNarrow && (
            <Button variant="outlined" startIcon={<DrawIcon />} onClick={() => setSignatureOpen(true)}>
              {t('signature.sign')}
            </Button>
          )}
          <Button variant="contained" startIcon={<SaveIcon />} onClick={() => saveRevision(project.id, 'manual')}>
            {t('project.saveProject')}
          </Button>
          <IconButton aria-label={t('project.moreActions')} onClick={(e) => setMenuAnchor(e.currentTarget)}>
            <MoreVertIcon />
          </IconButton>
          <Menu open={!!menuAnchor} anchorEl={menuAnchor} onClose={() => setMenuAnchor(null)}>
            {menuItems.map(({ label, icon, onClick, disabled }) => (
              <MenuItem key={label} disabled={disabled} onClick={() => { setMenuAnchor(null); onClick() }}>
                <ListItemIcon>{icon}</ListItemIcon>
                {label}
              </MenuItem>
            ))}
          </Menu>
        </Stack>
      </Stack>

      <DocumentTabs projectId={project.id} current="scope" />

      {popupBlocked && (
        <Alert severity="warning" sx={{ mb: 2 }} onClose={() => setPopupBlocked(false)}>
          {t('protocol.popupBlocked')}
        </Alert>
      )}

      {isNarrow ? (
        <TextField
          select
          fullWidth
          label={t('project.step', { current: activeStep + 1, total: STEPS.length })}
          value={activeStep}
          onChange={(e) => setActiveStep(Number(e.target.value))}
          sx={{ mb: 3 }}
        >
          {STEPS.map((step, idx) => <MenuItem key={step} value={idx}>{idx + 1}. {t(STEP_LABELS[step])}</MenuItem>)}
        </TextField>
      ) : (
        <Stepper nonLinear activeStep={activeStep} alternativeLabel sx={{ mb: 3 }}>
          {STEPS.map((step, idx) => (
            <Step key={step} completed={activeStep > idx}>
              <StepButton onClick={() => setActiveStep(idx)}>{t(STEP_LABELS[step])}</StepButton>
            </Step>
          ))}
        </Stepper>
      )}

      {validationIssues.length > 0 && activeStep === STEPS.length - 1 && (
        <Alert severity="warning" sx={{ mb: 2 }}>
          {validationIssues.join(' • ')}
        </Alert>
      )}

      {/* Step content */}
      {isSigned(project) && (
        <Alert
          severity={project.modifiedAfterSigning ? 'warning' : 'success'}
          sx={{ mb: 2 }}
          action={<Button color="inherit" size="small" sx={{ whiteSpace: 'nowrap' }} onClick={() => setUnlockOpen(true)}>{t('signature.unlock')}</Button>}
        >
          {t(
            project.modifiedAfterSigning ? 'signature.stateModified'
              : locked ? 'signature.stateLocked'
              : project.advancedFeatures.compliance.invalidateSignaturesOnChange ? 'signature.stateInvalidates'
              : 'signature.stateSigned',
            { version: project.signedVersion ?? project.version }
          )}
        </Alert>
      )}

      {/* Step content. The header and the last step stay usable when locked and disable their own fields. */}
      <Box sx={{ mb: 4, ...(readOnly && { opacity: 0.65 }) }} {...(readOnly && { inert: '' })}>
        {stepContent[activeStep]}
      </Box>

      {/* Navigation buttons */}
      <Stack direction="row" justifyContent="space-between">
        <Button
          disabled={activeStep === 0}
          onClick={() => setActiveStep((s) => s - 1)}
        >
          {t('common.back')}
        </Button>
        <Button
          variant="contained"
          onClick={() => {
            if (activeStep === STEPS.length - 1) {
              if (!canFinish) return
              handleUpdate({ status: 'completed' })
              saveRevision(project.id, 'completed')
              navigate('/dashboard')
            } else {
              setActiveStep((s) => s + 1)
            }
          }}
          disabled={activeStep === STEPS.length - 1 && !canFinish}
        >
          {activeStep === STEPS.length - 1 ? t('common.finish') : t('common.next')}
        </Button>
      </Stack>

      <ExportDialog
        open={exportOpen}
        project={project}
        onClose={() => setExportOpen(false)}
      />

      <TemplateDialog
        open={templateOpen}
        project={project}
        onClose={() => setTemplateOpen(false)}
        onApply={(patch) => {
          saveRevision(project.id, 'beforeTemplate')
          handleUpdate(patch)
        }}
      />

      <HistoryDialog open={historyOpen} project={project} onClose={() => setHistoryOpen(false)} />

      <SignatureDialog
        open={signatureOpen}
        title={t('signature.title')}
        info={t(project.advancedFeatures.compliance.lockAfterSignature ? 'signature.willLock' : 'signature.graphicOnly')}
        doc={project}
        defaultNames={{ realizator: project.realizator?.contactPerson ?? '', ziadatel: project.ziadatel?.contactPerson ?? '' }}
        onSign={(signatures) => signProject(project.id, signatures)}
        onClose={() => setSignatureOpen(false)}
      />

      <ConfirmDialog
        open={unlockOpen}
        title={t('signature.unlock')}
        message={t('signature.unlockConfirm')}
        onConfirm={() => {
          clearSignatures(project.id)
          setUnlockOpen(false)
        }}
        onCancel={() => setUnlockOpen(false)}
      />
    </Box>
  )
}
