import {
  Alert, Button, Dialog, DialogActions, DialogContent, DialogTitle, Table, TableBody, TableCell, TableHead, TableRow, Typography,
} from '@mui/material'
import { useTranslation } from 'react-i18next'
import { PHASES, sumHours, type PhaseHours } from '@/utils/estimation'
import type { AiErrorKind } from '@/utils/aiEstimate'

export interface EstimateProposal {
  source: 'ai' | 'rules'
  hours: PhaseHours
  reasoning: string
  error: { kind: AiErrorKind; detail: string } | null
}

interface Props {
  proposal: EstimateProposal | null
  current: PhaseHours
  onApply: (hours: PhaseHours) => void
  onClose: () => void
}

/** Shows where the numbers come from and what they replace before anything is overwritten. */
export default function EstimateDialog({ proposal, current, onApply, onClose }: Props) {
  const { t } = useTranslation()
  if (!proposal) return null
  const { source, hours, reasoning, error } = proposal
  return (
    <Dialog open onClose={onClose} maxWidth="sm" fullWidth>
      <DialogTitle>{t(`estimate.title.${source}`)}</DialogTitle>
      <DialogContent>
        {error && (
          <Alert severity="error" sx={{ mb: 2 }}>
            {t(`estimate.errors.${error.kind}`)} {t('estimate.fallback')}
            {error.kind === 'badRequest' && error.detail && (
              <Typography variant="caption" component="div" sx={{ mt: 0.5, wordBreak: 'break-word' }}>{error.detail}</Typography>
            )}
          </Alert>
        )}
        {reasoning && <Typography variant="body2" sx={{ mb: 2 }}>{reasoning}</Typography>}
        <Table size="small">
          <TableHead>
            <TableRow>
              <TableCell>{t('time.activity')}</TableCell>
              <TableCell align="right">{t('estimate.current')}</TableCell>
              <TableCell align="right">{t('estimate.proposed')}</TableCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {PHASES.map(({ key }) => (
              <TableRow key={key}>
                <TableCell>{t(`time.${key}`)}</TableCell>
                <TableCell align="right">{current[key].toFixed(1)}</TableCell>
                <TableCell align="right" sx={{ fontWeight: hours[key] !== current[key] ? 700 : 400 }}>{hours[key].toFixed(1)}</TableCell>
              </TableRow>
            ))}
            <TableRow>
              <TableCell>{t('common.total')}</TableCell>
              <TableCell align="right">{sumHours(current).toFixed(1)}</TableCell>
              <TableCell align="right">{sumHours(hours).toFixed(1)}</TableCell>
            </TableRow>
          </TableBody>
        </Table>
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose}>{t('common.cancel')}</Button>
        <Button variant="contained" onClick={() => onApply(hours)}>{t('estimate.apply')}</Button>
      </DialogActions>
    </Dialog>
  )
}
