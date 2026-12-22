import { useMemo, useState } from 'react'
import {
  Grid,
  TextField,
  FormControl,
  InputLabel,
  Select,
  MenuItem,
  Table,
  TableHead,
  TableBody,
  TableRow,
  TableCell,
  Paper,
  Typography,
  ToggleButtonGroup,
  ToggleButton,
  Divider,
  Box,
  Button,
  CircularProgress,
  Tooltip,
} from '@mui/material'
import ScheduleIcon from '@mui/icons-material/Schedule'
import AutoFixHighIcon from '@mui/icons-material/AutoFixHigh'
import EditNoteIcon from '@mui/icons-material/EditNote'
import { useTranslation } from 'react-i18next'
import type { TimeEstimation, MeshAssessment, RECadPostprocessing, TimeEntry, ObjectSpec } from '@/types'
import {
  computeAutoHours, computeCosts, computeSmartEstimate, formatMoney, getPhaseHours, sumHours, PHASES, type PhaseHours,
} from '@/utils/estimation'
import SectionCard from '@/components/common/SectionCard'
import EstimateDialog, { type EstimateProposal } from './EstimateDialog'
import { AiEstimateError, fetchAiEstimate } from '@/utils/aiEstimate'
import { useAppStore } from '@/store/appStore'

interface Props {
  value: TimeEstimation
  mesh: MeshAssessment
  recad: RECadPostprocessing
  objectSpecs?: ObjectSpec[]
  onChange: (v: TimeEstimation) => void
}

function withHours(te: TimeEstimation, hours: PhaseHours): Partial<TimeEstimation> {
  return Object.fromEntries(PHASES.map((p) => [p.entry, { ...(te[p.entry] as TimeEntry), hours: hours[p.key] }]))
}

export default function TimeEstimationModule({ value, mesh, recad, objectSpecs = [], onChange }: Props) {
  const { t, i18n } = useTranslation()
  const { anthropicApiKey } = useAppStore()
  const [estimating, setEstimating] = useState(false)
  const [proposal, setProposal] = useState<EstimateProposal | null>(null)

  const set = <K extends keyof TimeEstimation>(key: K, val: TimeEstimation[K]) =>
    onChange({ ...value, [key]: val })

  const setEntry = (key: keyof TimeEstimation, patch: Partial<TimeEntry>) =>
    set(key, { ...(value[key] as TimeEntry), ...patch })

  const autoHours = useMemo(() => computeAutoHours(mesh, recad), [mesh, recad])

  const handleEstimate = async () => {
    const rules = { source: 'rules' as const, hours: computeSmartEstimate(mesh, recad, objectSpecs), reasoning: '' }
    if (!anthropicApiKey) {
      setProposal({ ...rules, error: null })
      return
    }
    setEstimating(true)
    try {
      const { hours, reasoning } = await fetchAiEstimate(anthropicApiKey, i18n.language, mesh, recad, objectSpecs)
      setProposal({ source: 'ai', hours, reasoning, error: null })
    } catch (err) {
      const kind = err instanceof AiEstimateError ? err.kind : 'unavailable'
      setProposal({ ...rules, error: { kind, detail: err instanceof Error ? err.message : '' } })
    } finally {
      setEstimating(false)
    }
  }

  const isAuto = value.mode === 'auto'
  const hours = getPhaseHours({ timeEstimation: value, meshAssessment: mesh, reCadPostprocessing: recad })
  const costs = computeCosts(value, hours)
  const money = (n: number) => formatMoney(n, value.currency, i18n.language)

  const percentFields = [
    { key: 'overhead', max: 100 },
    { key: 'discount', max: 100 },
    { key: 'vatRate', max: 50 },
  ] as const

  const percentLabel = (key: (typeof percentFields)[number]['key']) =>
    t(`time.${key}`).replace('(%)', `(${value[key]} %)`)

  /** Switching to manual starts from the calculated hours instead of zeros. */
  const switchMode = (mode: TimeEstimation['mode']) => {
    const untouched = PHASES.every((p) => (value[p.entry] as TimeEntry).hours === 0)
    if (mode === 'manual' && untouched) onChange({ ...value, ...withHours(value, autoHours), mode })
    else set('mode', mode)
  }

  return (
    <SectionCard title={t('time.title')} icon={<ScheduleIcon />}>
      <Grid container spacing={2} sx={{ mb: 2 }}>
        <Grid item xs={12} md={8}>
          <Typography variant="subtitle2" gutterBottom>
            {t('time.mode')}
          </Typography>
          <Box sx={{ display: 'flex', gap: 1, alignItems: 'center', flexWrap: 'wrap' }}>
            <ToggleButtonGroup
              value={value.mode}
              exclusive
              onChange={(_, v) => v && switchMode(v)}
              size="small"
            >
              <ToggleButton value="auto">
                <AutoFixHighIcon sx={{ mr: 0.5 }} fontSize="small" />
                {t('time.modes.auto')}
              </ToggleButton>
              <ToggleButton value="manual">
                <EditNoteIcon sx={{ mr: 0.5 }} fontSize="small" />
                {t('time.modes.manual')}
              </ToggleButton>
            </ToggleButtonGroup>
            <Tooltip title={t(anthropicApiKey ? 'estimate.hint.ai' : 'estimate.hint.rules')}>
              <span>
                <Button
                  variant="outlined"
                  size="small"
                  startIcon={estimating ? <CircularProgress size={14} /> : <AutoFixHighIcon />}
                  onClick={handleEstimate}
                  disabled={estimating}
                >
                  {estimating ? t('time.estimating') : t(anthropicApiKey ? 'time.aiEstimate' : 'estimate.button')}
                </Button>
              </span>
            </Tooltip>
          </Box>
        </Grid>
        <Grid item xs={12} md={2}>
          <FormControl fullWidth>
            <InputLabel>{t('time.currency')}</InputLabel>
            <Select
              value={value.currency}
              label={t('time.currency')}
              onChange={(e) => set('currency', e.target.value as TimeEstimation['currency'])}
            >
              {(['EUR', 'USD', 'CZK'] as const).map((c) => (
                <MenuItem key={c} value={c}>{c}</MenuItem>
              ))}
            </Select>
          </FormControl>
        </Grid>
      </Grid>

      {/* Time entries table */}
      <Paper variant="outlined" sx={{ mb: 2, overflowX: 'auto' }}>
        <Table size="small">
          <TableHead>
            <TableRow sx={{ bgcolor: 'action.hover' }}>
              <TableCell>{t('time.activity')}</TableCell>
              <TableCell align="right">{t('time.totalHours')}</TableCell>
              <TableCell align="right">{t('time.rate')} ({value.currency}/h)</TableCell>
              <TableCell align="right">{t('common.subtotal')}</TableCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {PHASES.map(({ key, entry: entryKey }) => {
              const entry = value[entryKey] as TimeEntry
              return (
                <TableRow key={key}>
                  <TableCell sx={{ fontWeight: 500 }}>{t(`time.${key}`)}</TableCell>
                  <TableCell align="right">
                    {isAuto ? (
                      <Typography variant="body2">{hours[key].toFixed(1)} h</Typography>
                    ) : (
                      <TextField
                        type="number"
                        value={entry.hours}
                        onChange={(e) => setEntry(entryKey, { hours: Math.max(0, parseFloat(e.target.value) || 0) })}
                        inputProps={{ min: 0, step: 0.5, style: { textAlign: 'right' }, 'aria-label': t(`time.${key}`) }}
                        size="small"
                        sx={{ width: 80 }}
                      />
                    )}
                  </TableCell>
                  <TableCell align="right">
                    <TextField
                      type="number"
                      value={entry.rate}
                      onChange={(e) => setEntry(entryKey, { rate: Math.max(0, parseFloat(e.target.value) || 0) })}
                      inputProps={{ min: 0, step: 1, style: { textAlign: 'right' }, 'aria-label': `${t('time.rate')} – ${t(`time.${key}`)}` }}
                      size="small"
                      sx={{ width: 90 }}
                    />
                  </TableCell>
                  <TableCell align="right">
                    <Typography variant="body2" fontWeight={500} noWrap>
                      {money(hours[key] * entry.rate)}
                    </Typography>
                  </TableCell>
                </TableRow>
              )
            })}
          </TableBody>
        </Table>
      </Paper>

      {/* Summary */}
      <Grid container spacing={2}>
        {percentFields.map(({ key, max }) => (
          <Grid item xs={6} md={3} key={key}>
            <TextField
              label={t(`time.${key}`)}
              type="number"
              value={value[key]}
              onChange={(e) => set(key, Math.min(max, Math.max(0, parseFloat(e.target.value) || 0)))}
              inputProps={{ min: 0, max, step: 1 }}
              fullWidth
            />
          </Grid>
        ))}
        <Grid item xs={12}>
          <Divider />
          <Box sx={{ display: 'flex', justifyContent: 'flex-end', flexWrap: 'wrap', gap: 4, pt: 2 }}>
            <Box sx={{ textAlign: 'right' }}>
              <Typography variant="caption" color="text.secondary">{t('time.totalHours')}</Typography>
              <Typography variant="h6">{sumHours(hours).toFixed(1)} h</Typography>
            </Box>
            <Box component="dl" sx={{ m: 0, display: 'grid', gridTemplateColumns: 'auto auto', columnGap: 2, textAlign: 'right', typography: 'body2', '& dd': { m: 0 }, '& dt': { color: 'text.secondary' } }}>
              <dt>{t('time.subtotal')}</dt><dd>{money(costs.subtotal)}</dd>
              {costs.overhead > 0 && <><dt>{percentLabel('overhead')}</dt><dd>{money(costs.overhead)}</dd></>}
              {costs.discount > 0 && <><dt>{percentLabel('discount')}</dt><dd>{money(-costs.discount)}</dd></>}
              {value.vatRate > 0 && <><dt>{t('time.net')}</dt><dd>{money(costs.net)}</dd><dt>{percentLabel('vatRate')}</dt><dd>{money(costs.vat)}</dd></>}
            </Box>
            <Box sx={{ textAlign: 'right', bgcolor: 'primary.main', color: 'primary.contrastText', px: 2, py: 1, borderRadius: 2 }}>
              <Typography variant="caption">{t(value.vatRate > 0 ? 'time.totalWithVat' : 'time.totalCost')}</Typography>
              <Typography variant="h5" fontWeight={700}>{money(costs.total)}</Typography>
            </Box>
          </Box>
        </Grid>
      </Grid>

      <EstimateDialog
        proposal={proposal}
        current={hours}
        onClose={() => setProposal(null)}
        onApply={(estimate) => {
          onChange({ ...value, ...withHours(value, estimate), mode: 'manual' })
          setProposal(null)
        }}
      />
    </SectionCard>
  )
}
