import { useState } from 'react'
import {
  Box, Button, Chip, Dialog, DialogActions, DialogContent, DialogTitle, IconButton, MenuItem, Stack,
  Table, TableBody, TableCell, TableContainer, TableHead, TableRow, TextField, Typography,
} from '@mui/material'
import AddIcon from '@mui/icons-material/Add'
import ContentPasteIcon from '@mui/icons-material/ContentPaste'
import DeleteIcon from '@mui/icons-material/Delete'
import { useTranslation } from 'react-i18next'
import type { ScanMeasurement } from '@/types'
import NumberField from '@/components/common/NumberField'
import { defaultMeasurement } from '@/store/scanReport'
import { evaluateMeasurement, formatNumber, parseMeasurements, summarizeMeasurements } from '@/utils/measurements'

interface Props {
  value: ScanMeasurement[]
  /** Used for new rows and pasted rows without a tolerance. */
  defaultTolerance: number | null
  onChange: (value: ScanMeasurement[]) => void
}

export default function MeasurementsTable({ value, defaultTolerance, onChange }: Props) {
  const { t, i18n } = useTranslation()
  const [pasteOpen, setPasteOpen] = useState(false)
  const [text, setText] = useState('')
  const parsed = parseMeasurements(text)
  const summary = summarizeMeasurements(value)

  const update = (id: string, patch: Partial<ScanMeasurement>) =>
    onChange(value.map((m) => (m.id === id ? { ...m, ...patch } : m)))

  const closePaste = () => {
    setPasteOpen(false)
    setText('')
  }

  const addParsed = () => {
    onChange([
      ...value,
      ...parsed.map((m) => {
        const base = defaultMeasurement(defaultTolerance)
        return { ...base, ...m, upper: m.upper ?? base.upper, lower: m.lower ?? base.lower }
      }),
    ])
    closePaste()
  }

  const number = (m: ScanMeasurement, field: 'nominal' | 'measured' | 'upper' | 'lower') => (
    <TableCell sx={{ px: 0.5 }}>
      <NumberField
        size="small" value={m[field]} onChange={(n) => update(m.id, { [field]: n })} sx={{ width: 110 }}
        inputProps={{ 'aria-label': `${t(`scan.${field}`)}: ${m.name || value.indexOf(m) + 1}` }}
      />
    </TableCell>
  )

  return (
    <Box>
      {value.length > 0 && (
        <TableContainer>
          <Table size="small">
            <TableHead>
              <TableRow>
                {['feature', 'unit', 'nominal', 'upper', 'lower', 'measured', 'deviation', 'verdict'].map((k) => (
                  <TableCell key={k} sx={{ px: 0.5 }}>{t(`scan.${k}`)}</TableCell>
                ))}
                <TableCell />
              </TableRow>
            </TableHead>
            <TableBody>
              {value.map((m, i) => {
                const { deviation, status } = evaluateMeasurement(m)
                return (
                  <TableRow key={m.id}>
                    <TableCell sx={{ px: 0.5 }}>
                      <TextField size="small" value={m.name} onChange={(e) => update(m.id, { name: e.target.value })} sx={{ minWidth: 160 }}
                        inputProps={{ 'aria-label': `${t('scan.feature')} ${i + 1}` }} />
                    </TableCell>
                    <TableCell sx={{ px: 0.5 }}>
                      <TextField select size="small" value={m.unit} onChange={(e) => update(m.id, { unit: e.target.value as ScanMeasurement['unit'] })}
                        inputProps={{ 'aria-label': `${t('scan.unit')} ${i + 1}` }}>
                        {(['mm', '°'] as const).map((u) => <MenuItem key={u} value={u}>{u}</MenuItem>)}
                      </TextField>
                    </TableCell>
                    {number(m, 'nominal')}
                    {number(m, 'upper')}
                    {number(m, 'lower')}
                    {number(m, 'measured')}
                    <TableCell sx={{ px: 0.5, whiteSpace: 'nowrap' }}>{formatNumber(deviation, i18n.language, { signed: true, min: 2 }) || '–'}</TableCell>
                    <TableCell sx={{ px: 0.5 }}>
                      {status && <Chip size="small" color={status === 'ok' ? 'success' : 'error'} label={t(`scan.status.${status}`)} />}
                    </TableCell>
                    <TableCell sx={{ px: 0.5 }}>
                      <IconButton size="small" color="error" aria-label={`${t('common.delete')}: ${m.name || i + 1}`} onClick={() => onChange(value.filter((x) => x.id !== m.id))}>
                        <DeleteIcon fontSize="small" />
                      </IconButton>
                    </TableCell>
                  </TableRow>
                )
              })}
            </TableBody>
          </Table>
        </TableContainer>
      )}
      <Stack direction="row" flexWrap="wrap" gap={1} alignItems="center" sx={{ mt: 1.5 }}>
        <Button startIcon={<AddIcon />} onClick={() => onChange([...value, defaultMeasurement(defaultTolerance)])}>{t('scan.addMeasurement')}</Button>
        <Button startIcon={<ContentPasteIcon />} onClick={() => setPasteOpen(true)}>{t('scan.paste')}</Button>
        {value.length > 0 && (
          <Typography variant="body2" color={summary.nok > 0 ? 'error' : 'text.secondary'}>
            {t('scan.summary', { ok: summary.ok, nok: summary.nok, open: summary.open })}
          </Typography>
        )}
      </Stack>

      <Dialog open={pasteOpen} onClose={closePaste} maxWidth="sm" fullWidth>
        <DialogTitle>{t('scan.paste')}</DialogTitle>
        <DialogContent>
          <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>{t('scan.pasteHint')}</Typography>
          <TextField multiline rows={8} fullWidth autoFocus value={text} onChange={(e) => setText(e.target.value)}
            label={t('scan.pasteLabel')} placeholder={'Ø otvor A; 20; 20,03; 0,05; -0,05'} />
          <Typography variant="body2" sx={{ mt: 1 }}>{t('scan.pasteFound', { n: parsed.length })}</Typography>
        </DialogContent>
        <DialogActions>
          <Button onClick={closePaste}>{t('common.cancel')}</Button>
          <Button variant="contained" disabled={parsed.length === 0} onClick={addParsed}>{t('common.add')}</Button>
        </DialogActions>
      </Dialog>
    </Box>
  )
}
