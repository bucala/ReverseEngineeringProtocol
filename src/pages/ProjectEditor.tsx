import { useEffect, useRef, useState } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import {
  Alert,
  Box,
  Stepper,
  Step,
  StepLabel,
  Button,
  Stack,
  Typography,
  CircularProgress,
} from '@mui/material'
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
  const { updateProject, saveRevision, clearSignatures } = useProjectStore()
  const { profiles } = useCompanyStore()
  const { language } = useAppStore()
  const saveStatus = useSaveStatus((s) => s.status)

  const [activeStep, setActiveStep] = useState(0)
  const [exportOpen, setExportOpen] = useState(false)
  const [templateOpen, setTemplateOpen] = useState(false)
  const [signatureOpen, setSignatureOpen] = useState(false)
  const [historyOpen, setHistoryOpen] = useState(false)
  const [unlockOpen, setUnlockOpen] = useState(false)
  const [popupBlocked, setPopupBlocked] = useState(false)

  const locked = isLocked(project)

  const handleUpdate = (patch: Partial<Project>) => updateProject(project.id, patch)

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
      <Stack direction="row" justifyContent="space-between" alignItems="center" sx={{ mb: 3 }}>
        <Box>
          <Typography variant="h4">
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
        <Stack direction="row" spacing={1} flexWrap="wrap">
          <Button
            variant="outlined"
            startIcon={<PrintIcon />}
            onClick={async () => setPopupBlocked(!(await printProtocol(project, language)))}
          >
            {t('protocol.generate')}
          </Button>
          <Button
            variant="outlined"
            startIcon={<BookmarkIcon />}
            onClick={() => setTemplateOpen(true)}
            disabled={locked}
          >
            {t('template.manage')}
          </Button>
          <Button
            variant="outlined"
            startIcon={<DrawIcon />}
            onClick={() => setSignatureOpen(true)}
          >
            {t('signature.sign')}
          </Button>
          <Button
            variant="outlined"
            startIcon={<FileDownloadIcon />}
            onClick={() => setExportOpen(true)}
          >
            {t('project.exportProject')}
          </Button>
          <Button
            variant="outlined"
            startIcon={<HistoryIcon />}
            onClick={() => setHistoryOpen(true)}
          >
            {t('history.title')}
          </Button>
          <Button
            variant="contained"
            startIcon={<SaveIcon />}
            onClick={() => saveRevision(project.id, 'manual')}
          >
            {t('project.saveProject')}
          </Button>
        </Stack>
      </Stack>

      {popupBlocked && (
        <Alert severity="warning" sx={{ mb: 2 }} onClose={() => setPopupBlocked(false)}>
          {t('protocol.popupBlocked')}
        </Alert>
      )}

      {/* Stepper navigation */}
      <Stepper activeStep={activeStep} alternativeLabel sx={{ mb: 3 }}>
        {STEPS.map((step, idx) => (
          <Step key={step} completed={activeStep > idx}>
            <StepLabel
              sx={{ cursor: 'pointer' }}
              onClick={() => setActiveStep(idx)}
            >
              {t(STEP_LABELS[step])}
            </StepLabel>
          </Step>
        ))}
      </Stepper>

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
          action={<Button color="inherit" size="small" onClick={() => setUnlockOpen(true)}>{t('signature.unlock')}</Button>}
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

      <SignatureDialog open={signatureOpen} project={project} onClose={() => setSignatureOpen(false)} />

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
