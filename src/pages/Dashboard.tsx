import { useMemo, useState } from 'react'
import {
  Box, Button, ButtonBase, Chip, Divider, IconButton, InputAdornment, Menu, MenuItem, Stack, TextField, Typography,
} from '@mui/material'
import AddIcon from '@mui/icons-material/Add'
import FileUploadIcon from '@mui/icons-material/FileUpload'
import FolderOpenIcon from '@mui/icons-material/FolderOpen'
import MoreVertIcon from '@mui/icons-material/MoreVert'
import SearchIcon from '@mui/icons-material/Search'
import { useNavigate } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { useProjectStore } from '@/store/projectStore'
import type { Project, ProjectStatus } from '@/types'
import ImportDialog from '@/components/project/ImportDialog'
import ConfirmDialog from '@/components/common/ConfirmDialog'
import { filterProjects, type ProjectSort } from '@/utils/projectList'

const STATUS_COLORS: Record<ProjectStatus, 'default' | 'warning' | 'info' | 'success' | 'error'> = {
  draft: 'default',
  in_review: 'warning',
  approved: 'info',
  completed: 'success',
  archived: 'error',
}
const STATUSES = Object.keys(STATUS_COLORS) as ProjectStatus[]

export default function Dashboard() {
  const { t, i18n } = useTranslation()
  const navigate = useNavigate()
  const { projects, createProject, duplicateProject, deleteProject } = useProjectStore()
  const [importOpen, setImportOpen] = useState(false)
  const [search, setSearch] = useState('')
  const [status, setStatus] = useState<ProjectStatus | 'all'>('all')
  const [sort, setSort] = useState<ProjectSort>('updated')
  const [menu, setMenu] = useState<{ anchor: HTMLElement; project: Project } | null>(null)
  const [toDelete, setToDelete] = useState<Project | null>(null)

  const visible = useMemo(
    () => filterProjects(projects, { search, status, sort }, i18n.language),
    [projects, search, status, sort, i18n.language]
  )
  const active = projects.filter((p) => p.status === 'draft' || p.status === 'in_review').length
  const completed = projects.filter((p) => p.status === 'completed').length
  const nameOf = (p: Project) => p.title || p.protocolNumber

  return (
    <Box>
      <Stack direction="row" alignItems="center" sx={{ mb: 2 }} flexWrap="wrap" gap={1}>
        <Button variant="contained" size="small" startIcon={<AddIcon />} onClick={() => navigate(`/projects/${createProject().id}`)}>
          {t('project.newProject')}
        </Button>
        <Button variant="outlined" size="small" startIcon={<FileUploadIcon />} onClick={() => setImportOpen(true)}>
          {t('common.import')}
        </Button>
        <Box sx={{ flex: 1 }} />
        <Stack direction="row" gap={0.5} flexWrap="wrap">
          <Chip size="small" label={`${t('dashboard.stats.total')}: ${projects.length}`} />
          {active > 0 && <Chip size="small" label={`${t('dashboard.stats.active')}: ${active}`} color="warning" variant="outlined" />}
          {completed > 0 && <Chip size="small" label={`${t('dashboard.stats.completed')}: ${completed}`} color="success" variant="outlined" />}
        </Stack>
      </Stack>

      {projects.length > 0 && (
        <Stack direction={{ xs: 'column', sm: 'row' }} gap={1} sx={{ mb: 1.5 }}>
          <TextField
            size="small"
            fullWidth
            label={t('dashboard.search')}
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            InputProps={{ startAdornment: <InputAdornment position="start"><SearchIcon fontSize="small" /></InputAdornment> }}
          />
          <Stack direction="row" gap={1}>
            <TextField select size="small" label={t('project.status')} value={status} onChange={(e) => setStatus(e.target.value as typeof status)} sx={{ minWidth: 150, flex: 1 }}>
              <MenuItem value="all">{t('dashboard.allStatuses')}</MenuItem>
              {STATUSES.map((s) => <MenuItem key={s} value={s}>{t(`project.statuses.${s}`)}</MenuItem>)}
            </TextField>
            <TextField select size="small" label={t('dashboard.sort')} value={sort} onChange={(e) => setSort(e.target.value as ProjectSort)} sx={{ minWidth: 150, flex: 1 }}>
              {(['updated', 'number', 'title', 'deadline'] as const).map((s) => <MenuItem key={s} value={s}>{t(`dashboard.sorts.${s}`)}</MenuItem>)}
            </TextField>
          </Stack>
        </Stack>
      )}

      <Divider sx={{ mb: 1.5 }} />

      {visible.length === 0 ? (
        <Stack alignItems="center" sx={{ py: 6, color: 'text.secondary' }}>
          <FolderOpenIcon sx={{ fontSize: 40, mb: 1 }} />
          <Typography variant="body2">{t(projects.length === 0 ? 'project.noProjects' : 'dashboard.noMatch')}</Typography>
        </Stack>
      ) : (
        visible.map((project) => (
          <Stack key={project.id} direction="row" alignItems="center" sx={{ borderBottom: 1, borderColor: 'divider' }}>
            <ButtonBase
              sx={{ flex: 1, minWidth: 0, textAlign: 'left', display: 'block', px: 0.5, py: 1, borderRadius: 1, '&:hover': { bgcolor: 'action.hover' } }}
              onClick={() => navigate(`/projects/${project.id}`)}
            >
              <Stack direction="row" alignItems="center" spacing={1}>
                <Box sx={{ flex: 1, minWidth: 0 }}>
                  <Typography variant="body2" fontWeight={500} noWrap>{nameOf(project)}</Typography>
                  <Typography variant="caption" color="text.secondary" noWrap component="div">
                    {[project.protocolNumber, project.ziadatel?.name, new Date(project.updatedAt).toLocaleDateString(i18n.language)].filter(Boolean).join(' · ')}
                  </Typography>
                </Box>
                <Chip label={t(`project.statuses.${project.status}`)} color={STATUS_COLORS[project.status]} size="small" sx={{ flexShrink: 0 }} />
              </Stack>
            </ButtonBase>
            <IconButton aria-label={t('dashboard.actionsFor', { name: nameOf(project) })} onClick={(e) => setMenu({ anchor: e.currentTarget, project })}>
              <MoreVertIcon fontSize="small" />
            </IconButton>
          </Stack>
        ))
      )}

      <Menu open={!!menu} anchorEl={menu?.anchor} onClose={() => setMenu(null)}>
        <MenuItem onClick={() => { if (menu) duplicateProject(menu.project.id); setMenu(null) }}>{t('project.duplicate')}</MenuItem>
        <MenuItem sx={{ color: 'error.main' }} onClick={() => { if (menu) setToDelete(menu.project); setMenu(null) }}>{t('project.deleteProject')}</MenuItem>
      </Menu>

      <ConfirmDialog
        open={!!toDelete}
        title={t('project.deleteProject')}
        message={toDelete ? `${nameOf(toDelete)} (${toDelete.protocolNumber}). ${t('project.deleteConfirm')}` : ''}
        confirmLabel={t('common.delete')}
        onConfirm={() => { if (toDelete) deleteProject(toDelete.id); setToDelete(null) }}
        onCancel={() => setToDelete(null)}
      />
      <ImportDialog open={importOpen} onClose={() => setImportOpen(false)} />
    </Box>
  )
}
