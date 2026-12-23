import { useState } from 'react'
import { Alert, Box, Button, Chip, Stack, TextField, Tooltip, Typography } from '@mui/material'
import TimelineIcon from '@mui/icons-material/Timeline'
import { useTranslation } from 'react-i18next'
import type { Project } from '@/types'
import SectionCard from '@/components/common/SectionCard'
import { buildSchedule, formatIsoDate, getPhaseHours, isPastDeadline } from '@/utils/estimation'

interface Props {
  project: Project
  onChange: (patch: Partial<Project>) => void
}

export default function GanttModule({ project, onChange }: Props) {
  const { t, i18n } = useTranslation()
  const [dayOff, setDayOff] = useState('')
  const schedule = buildSchedule(getPhaseHours(project), project.startDate, project.daysOff)
  const date = (iso: string | null) => formatIsoDate(iso, i18n.language)
  const deadline = project.deliverables.deadline

  const addDayOff = () => {
    if (dayOff && !project.daysOff.includes(dayOff)) onChange({ daysOff: [...project.daysOff, dayOff].sort() })
    setDayOff('')
  }

  return (
    <SectionCard title={t('gantt.title')} icon={<TimelineIcon />}>
      <Stack direction="row" flexWrap="wrap" gap={2} alignItems="center" sx={{ mb: 1 }}>
        <TextField
          label={t('gantt.startDate')}
          type="date"
          value={project.startDate ?? ''}
          onChange={(e) => onChange({ startDate: e.target.value || null })}
          InputLabelProps={{ shrink: true }}
          sx={{ minWidth: 200 }}
        />
        <TextField
          label={t('gantt.dayOff')}
          type="date"
          value={dayOff}
          onChange={(e) => setDayOff(e.target.value)}
          InputLabelProps={{ shrink: true }}
          sx={{ minWidth: 200 }}
        />
        <Button variant="outlined" onClick={addDayOff} disabled={!dayOff}>{t('common.add')}</Button>
      </Stack>
      <Stack direction="row" flexWrap="wrap" gap={0.5} sx={{ mb: 1 }}>
        {project.daysOff.map((d) => (
          <Chip key={d} size="small" label={date(d)} onDelete={() => onChange({ daysOff: project.daysOff.filter((x) => x !== d) })} />
        ))}
      </Stack>
      <Typography variant="caption" color="text.secondary" component="p" sx={{ mb: 2 }}>{t('gantt.hint')}</Typography>

      {!project.startDate && <Typography color="text.secondary" sx={{ mb: 2 }}>{t('gantt.startDateRequired')}</Typography>}
      {isPastDeadline(schedule, deadline) && (
        <Alert severity="warning" sx={{ mb: 2 }}>
          {t('gantt.pastDeadline', { end: date(schedule.end), deadline: date(deadline) })}
        </Alert>
      )}
      {schedule.phases.length === 0 && <Typography color="text.secondary">{t('gantt.noHours')}</Typography>}

      {schedule.phases.map((phase) => {
        const range = phase.start ? `${date(phase.start)} – ${date(phase.end)}` : ''
        return (
          <Box key={phase.key} sx={{ mb: 1.5 }}>
            <Stack direction="row" justifyContent="space-between" flexWrap="wrap" columnGap={2}>
              <Typography variant="body2" fontWeight={500}>{t(`time.${phase.key}`)}</Typography>
              <Typography variant="caption" color="text.secondary">
                {phase.hours.toFixed(1)} h{range && ` · ${range}`}
              </Typography>
            </Stack>
            <Tooltip title={range}>
              <Box sx={{ height: 20, bgcolor: 'action.hover', borderRadius: 1, position: 'relative', overflow: 'hidden' }}>
                <Box sx={{
                  position: 'absolute',
                  height: '100%',
                  left: `${((phase.startDay * 8) / schedule.totalHours) * 100}%`,
                  width: `${(phase.hours / schedule.totalHours) * 100}%`,
                  minWidth: 4,
                  bgcolor: phase.color,
                  borderRadius: 1,
                }} />
              </Box>
            </Tooltip>
          </Box>
        )
      })}

      {schedule.phases.length > 0 && (
        <Typography variant="subtitle2" sx={{ mt: 2, pt: 2, borderTop: '1px solid', borderColor: 'divider' }}>
          {t('gantt.totalDuration')}: {t('gantt.workdays', { days: schedule.totalDays })}
          {schedule.end && ` (${date(schedule.phases[0].start)} – ${date(schedule.end)})`}
        </Typography>
      )}
    </SectionCard>
  )
}
