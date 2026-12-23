import { useMemo, useState, type ReactNode } from 'react'
import {
  Alert, Box, Button, Card, CardContent, Checkbox, Chip, Divider, FormControlLabel, Grid, IconButton, List, ListItem,
  ListItemText, MenuItem, Stack, Switch, Table, TableBody, TableCell, TableHead, TableRow, TextField, Typography,
} from '@mui/material'
import DeleteIcon from '@mui/icons-material/Delete'
import FactCheckIcon from '@mui/icons-material/FactCheck'
import { useTranslation } from 'react-i18next'
import { v4 as uuidv4 } from 'uuid'
import type { AdvancedProjectFeatures, Project, ProjectApproval, WorkflowStage } from '@/types'
import { computeCosts, formatIsoDate, formatMoney, getPhaseHours, sumHours, type PhaseHours } from '@/utils/estimation'
import { assessScanRisk } from '@/utils/risk'
import { isLocked } from '@/store/signatures'
import SectionCard from '@/components/common/SectionCard'

interface Props {
  project: Project
  onChange: (features: AdvancedProjectFeatures) => void
}

const WORKFLOW_STAGES: WorkflowStage[] = [
  'draft', 'ready_for_review', 'internal_review', 'client_approval', 'approved', 'in_production', 'delivered', 'closed',
]
const ROLES: ProjectApproval['role'][] = ['internal_reviewer', 'quality', 'client']

/** What the price would be for a smaller scope, using the same hours and rates. */
function quoteVariants(hours: PhaseHours): { key: string; hours: PhaseHours }[] {
  const mesh = { ...hours, cad: 0, inspection: 0 }
  const cad = { ...hours, inspection: 0 }
  return [
    { key: 'mesh', hours: mesh },
    { key: 'cad', hours: cad },
    { key: 'full', hours },
  ].filter((v, i, all) => i === all.length - 1 || sumHours(v.hours) !== sumHours(all[i + 1].hours))
}

function Section({ title, action, children }: { title: string; action?: ReactNode; children: ReactNode }) {
  return (
    <Grid item xs={12} md={6}>
      <Card variant="outlined" sx={{ height: '100%' }}>
        <CardContent>
          <Stack direction="row" alignItems="center" justifyContent="space-between" sx={{ mb: 1.5 }}>
            <Typography variant="subtitle1" component="h3" fontWeight={700}>{title}</Typography>
            {action}
          </Stack>
          {children}
        </CardContent>
      </Card>
    </Grid>
  )
}

export default function AdvancedFeaturesModule({ project, onChange }: Props) {
  const { t, i18n } = useTranslation()
  const features = project.advancedFeatures
  const locked = isLocked(project)
  const risk = useMemo(() => assessScanRisk(project.meshAssessment), [project.meshAssessment])
  const variants = quoteVariants(getPhaseHours(project))
  const { checklist, approvals, compliance } = features

  const [newItem, setNewItem] = useState('')
  const [approval, setApproval] = useState<{ role: ProjectApproval['role']; name: string; comment: string }>({
    role: 'internal_reviewer', name: '', comment: '',
  })

  const patch = (value: Partial<AdvancedProjectFeatures>) => onChange({ ...features, ...value })
  const updateCompliance = (value: Partial<AdvancedProjectFeatures['compliance']>) =>
    patch({ compliance: { ...compliance, ...value } })

  const addItem = () => {
    if (!newItem.trim()) return
    patch({ checklist: [...checklist, { id: uuidv4(), area: 'project', label: newItem.trim(), completed: false, required: false }] })
    setNewItem('')
  }

  const decide = (status: 'approved' | 'rejected') => {
    patch({
      approvals: [...approvals, {
        id: uuidv4(), email: '', status, decidedAt: new Date().toISOString(),
        role: approval.role, name: approval.name.trim(), comment: approval.comment.trim(),
      }],
    })
    setApproval((a) => ({ ...a, name: '', comment: '' }))
  }

  return (
    <SectionCard title={t('advanced.title')} subtitle={t('advanced.subtitle')} icon={<FactCheckIcon />}>
      <Grid container spacing={2}>
        <Section
          title={t('advanced.checklist')}
          action={<Chip size="small" label={`${checklist.filter((i) => i.completed).length}/${checklist.length}`} />}
        >
          {checklist.map((item) => (
            <Stack key={item.id} direction="row" alignItems="center" justifyContent="space-between">
              <FormControlLabel
                control={
                  <Checkbox
                    size="small"
                    checked={item.completed}
                    onChange={(e) => patch({ checklist: checklist.map((i) => (i.id === item.id ? { ...i, completed: e.target.checked } : i)) })}
                  />
                }
                label={t(`advanced.checklistItems.${item.id}`, { defaultValue: item.label })}
              />
              {!item.required && (
                <IconButton size="small" aria-label={`${t('common.delete')}: ${item.label}`} onClick={() => patch({ checklist: checklist.filter((i) => i.id !== item.id) })}>
                  <DeleteIcon fontSize="small" />
                </IconButton>
              )}
            </Stack>
          ))}
          <Stack direction="row" spacing={1} sx={{ mt: 1 }}>
            <TextField
              label={t('advanced.newChecklistItem')}
              value={newItem}
              onChange={(e) => setNewItem(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && addItem()}
              size="small"
              fullWidth
            />
            <Button onClick={addItem} disabled={!newItem.trim()}>{t('common.add')}</Button>
          </Stack>
        </Section>

        <Section title={t('advanced.approvals')}>
          <TextField
            select
            label={t('advanced.workflowStage')}
            value={features.workflowStage}
            onChange={(e) => patch({ workflowStage: e.target.value as WorkflowStage })}
            size="small"
            fullWidth
          >
            {WORKFLOW_STAGES.map((stage) => <MenuItem key={stage} value={stage}>{t(`advanced.workflowStages.${stage}`)}</MenuItem>)}
          </TextField>
          <List dense disablePadding sx={{ my: 1 }}>
            {approvals.map((a) => (
              <ListItem
                key={a.id}
                disableGutters
                secondaryAction={
                  <IconButton size="small" aria-label={`${t('common.delete')}: ${a.name}`} onClick={() => patch({ approvals: approvals.filter((i) => i.id !== a.id) })}>
                    <DeleteIcon fontSize="small" />
                  </IconButton>
                }
              >
                <Chip
                  size="small"
                  sx={{ mr: 1 }}
                  color={a.status === 'approved' ? 'success' : a.status === 'rejected' ? 'error' : 'default'}
                  label={t(`advanced.decisions.${a.status}`)}
                />
                <ListItemText
                  primary={`${a.name} – ${t(`advanced.roles.${a.role}`)}`}
                  secondary={[formatIsoDate(a.decidedAt, i18n.language), a.comment].filter(Boolean).join(' · ')}
                />
              </ListItem>
            ))}
          </List>
          <Stack spacing={1}>
            <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1}>
              <TextField
                select
                size="small"
                fullWidth
                label={t('advanced.role')}
                value={approval.role}
                onChange={(e) => setApproval({ ...approval, role: e.target.value as ProjectApproval['role'] })}
              >
                {ROLES.map((r) => <MenuItem key={r} value={r}>{t(`advanced.roles.${r}`)}</MenuItem>)}
              </TextField>
              <TextField size="small" fullWidth label={t('advanced.approverName')} value={approval.name} onChange={(e) => setApproval({ ...approval, name: e.target.value })} />
            </Stack>
            <TextField size="small" label={t('advanced.comment')} value={approval.comment} onChange={(e) => setApproval({ ...approval, comment: e.target.value })} />
            <Stack direction="row" spacing={1} justifyContent="flex-end">
              <Button color="error" disabled={!approval.name.trim()} onClick={() => decide('rejected')}>{t('advanced.reject')}</Button>
              <Button variant="outlined" color="success" disabled={!approval.name.trim()} onClick={() => decide('approved')}>{t('advanced.approve')}</Button>
            </Stack>
          </Stack>
        </Section>

        <Section
          title={t('advanced.scanRiskRecommendation')}
          action={
            <Chip
              color={risk.level === 'critical' ? 'error' : risk.level === 'high' ? 'warning' : 'default'}
              label={`${risk.score}/100 ${t(`advanced.riskLevels.${risk.level}`)}`}
            />
          }
        >
          <Typography variant="body2">
            {t('advanced.recommendedMethod')}: <strong>{t(`mesh.methods.${risk.recommendedMethod}`)}</strong>
          </Typography>
          {risk.warnings.length === 0 && <Typography variant="body2" color="text.secondary" sx={{ mt: 1 }}>{t('advanced.noRisks')}</Typography>}
          <List dense disablePadding>
            {risk.warnings.map((key) => (
              <ListItem key={key} disableGutters>
                <ListItemText primary={t(`advanced.riskWarnings.${key}`)} secondary={t(`advanced.riskAdvice.${key}`)} />
              </ListItem>
            ))}
          </List>
        </Section>

        <Section title={t('advanced.quoteVariants')}>
          <Box sx={{ overflowX: 'auto' }}>
            <Table size="small">
              <TableHead>
                <TableRow>
                  <TableCell>{t('advanced.scope')}</TableCell>
                  <TableCell align="right">{t('time.totalHours')}</TableCell>
                  <TableCell align="right">{t(project.timeEstimation.vatRate > 0 ? 'time.totalWithVat' : 'common.total')}</TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {variants.map((v) => (
                  <TableRow key={v.key}>
                    <TableCell>{t(`advanced.variants.${v.key}`)}</TableCell>
                    <TableCell align="right">{sumHours(v.hours).toFixed(1)}</TableCell>
                    <TableCell align="right" sx={{ whiteSpace: 'nowrap' }}>
                      {formatMoney(computeCosts(project.timeEstimation, v.hours).total, project.timeEstimation.currency, i18n.language)}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </Box>
          <Typography variant="caption" color="text.secondary">{t('advanced.variantsHint')}</Typography>
        </Section>

        <Section title={t('advanced.documentProtection')}>
          <Stack spacing={2}>
            <TextField
              select
              size="small"
              disabled={locked}
              label={t('advanced.confidentiality')}
              value={compliance.confidentiality}
              onChange={(e) => updateCompliance({ confidentiality: e.target.value as typeof compliance.confidentiality })}
            >
              {['public', 'internal', 'confidential', 'nda'].map((level) => <MenuItem key={level} value={level}>{t(`advanced.confidentialityLevels.${level}`)}</MenuItem>)}
            </TextField>
            <TextField
              size="small"
              disabled={locked}
              label={t('advanced.watermark')}
              helperText={t('advanced.watermarkHint')}
              value={compliance.watermark}
              onChange={(e) => updateCompliance({ watermark: e.target.value })}
              inputProps={{ maxLength: 40 }}
            />
          </Stack>
          <Divider sx={{ my: 1.5 }} />
          <FormControlLabel disabled={locked} control={<Switch checked={compliance.lockAfterSignature} onChange={(e) => updateCompliance({ lockAfterSignature: e.target.checked })} />} label={t('advanced.lockAfterSignature')} />
          <FormControlLabel disabled={locked || compliance.lockAfterSignature} control={<Switch checked={compliance.invalidateSignaturesOnChange} onChange={(e) => updateCompliance({ invalidateSignaturesOnChange: e.target.checked })} />} label={t('advanced.invalidateSignaturesOnChange')} />
        </Section>

        <Section title={t('advanced.references')}>
          <Stack spacing={2}>
            <TextField size="small" label={t('advanced.filesLocation')} value={features.cloudDelivery.targetPath} onChange={(e) => patch({ cloudDelivery: { ...features.cloudDelivery, targetPath: e.target.value } })} />
            <TextField size="small" label={t('advanced.crmReference')} value={features.businessIntegrations.crmSystem} onChange={(e) => patch({ businessIntegrations: { ...features.businessIntegrations, crmSystem: e.target.value } })} />
            <TextField size="small" label={t('advanced.accountingReference')} value={features.businessIntegrations.accountingSystem} onChange={(e) => patch({ businessIntegrations: { ...features.businessIntegrations, accountingSystem: e.target.value } })} />
          </Stack>
          <Alert severity="info" sx={{ mt: 2 }}>{t('advanced.referencesHint')}</Alert>
        </Section>
      </Grid>
    </SectionCard>
  )
}
