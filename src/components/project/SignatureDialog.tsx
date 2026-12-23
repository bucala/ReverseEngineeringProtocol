import { useEffect, useRef, useState } from 'react'
import { Alert, Box, Button, Dialog, DialogActions, DialogContent, DialogTitle, Grid, Stack, TextField, Typography } from '@mui/material'
import { useTranslation } from 'react-i18next'
import SignaturePad from 'signature_pad'
import type { Project } from '@/types'
import { useProjectStore, type NewSignature } from '@/store/projectStore'
import { formatIsoDate } from '@/utils/estimation'

interface PadProps {
  label: string
  value: string | null
  onChange: (dataUrl: string | null) => void
}

function SignatureField({ label, value, onChange }: PadProps) {
  const { t } = useTranslation()
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const padRef = useRef<SignaturePad | null>(null)
  const onChangeRef = useRef(onChange)
  onChangeRef.current = onChange

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const pad = new SignaturePad(canvas, { backgroundColor: 'rgb(255, 255, 255)', penColor: 'rgb(0, 0, 0)' })
    padRef.current = pad
    pad.addEventListener('endStroke', () => onChangeRef.current(pad.toDataURL('image/png')))

    // The drawing buffer must match the displayed size, otherwise the line runs away from the pen.
    const resize = () => {
      const ratio = Math.max(1, window.devicePixelRatio)
      const width = Math.round(canvas.offsetWidth * ratio)
      const height = Math.round(canvas.offsetHeight * ratio)
      if (!width || (canvas.width === width && canvas.height === height)) return
      const strokes = pad.toData()
      canvas.width = width
      canvas.height = height
      canvas.getContext('2d')?.scale(ratio, ratio)
      pad.clear()
      pad.fromData(strokes)
    }
    const observer = new ResizeObserver(resize)
    observer.observe(canvas)
    resize()
    return () => {
      observer.disconnect()
      pad.off()
    }
  }, [])

  return (
    <>
      <Box sx={{ border: '1px solid', borderColor: 'divider', borderRadius: 1, overflow: 'hidden' }}>
        <canvas ref={canvasRef} aria-label={label} style={{ display: 'block', touchAction: 'none', width: '100%', height: 150 }} />
      </Box>
      <Stack direction="row" justifyContent="flex-end" sx={{ mt: 0.5 }}>
        <Button size="small" disabled={!value} onClick={() => { padRef.current?.clear(); onChange(null) }}>
          {t('signature.clear')}
        </Button>
      </Stack>
    </>
  )
}

interface PartyProps {
  title: string
  signature: string | null
  signerName: string
  signedAt: string | null
  defaultName: string
  onChange: (value: NewSignature | null) => void
}

function PartySignature({ title, signature, signerName, signedAt, defaultName, onChange }: PartyProps) {
  const { t, i18n } = useTranslation()
  const [name, setName] = useState(signerName || defaultName)
  const [image, setImage] = useState<string | null>(null)

  const update = (nextName: string, nextImage: string | null) => {
    setName(nextName)
    setImage(nextImage)
    onChange(nextImage ? { image: nextImage, name: nextName.trim() } : null)
  }

  return (
    <Grid item xs={12} md={6}>
      <Typography variant="subtitle2" gutterBottom>{title}</Typography>
      {signature ? (
        <Box sx={{ border: '1px solid', borderColor: 'success.main', borderRadius: 1, p: 1, bgcolor: '#fff', color: '#212121' }}>
          <Box component="img" src={signature} alt={title} sx={{ maxWidth: '100%', maxHeight: 120, display: 'block' }} />
          <Typography variant="caption">
            {t('signature.signedBy', { name: signerName || '–', date: formatIsoDate(signedAt, i18n.language) })}
          </Typography>
        </Box>
      ) : (
        <>
          <TextField label={t('signature.signerName')} value={name} onChange={(e) => update(e.target.value, image)} size="small" fullWidth sx={{ mb: 1 }} />
          <SignatureField label={title} value={image} onChange={(v) => update(name, v)} />
        </>
      )}
    </Grid>
  )
}

interface Props {
  open: boolean
  project: Project
  onClose: () => void
}

export default function SignatureDialog({ open, project, onClose }: Props) {
  const { t } = useTranslation()
  const signProject = useProjectStore((s) => s.signProject)
  const [realizator, setRealizator] = useState<NewSignature | null>(null)
  const [ziadatel, setZiadatel] = useState<NewSignature | null>(null)

  const close = () => {
    setRealizator(null)
    setZiadatel(null)
    onClose()
  }

  return (
    <Dialog open={open} onClose={close} maxWidth="md" fullWidth>
      <DialogTitle>{t('signature.title')}</DialogTitle>
      <DialogContent>
        <Alert severity="info" sx={{ mb: 2 }}>
          {t(project.advancedFeatures.compliance.lockAfterSignature ? 'signature.willLock' : 'signature.graphicOnly')}
        </Alert>
        <Grid container spacing={3}>
          <PartySignature
            title={t('signature.realizator')}
            signature={project.realizatorSignature}
            signerName={project.realizatorSignerName}
            signedAt={project.realizatorSignedAt}
            defaultName={project.realizator?.contactPerson ?? ''}
            onChange={setRealizator}
          />
          <PartySignature
            title={t('signature.ziadatel')}
            signature={project.ziadatelSignature}
            signerName={project.ziadatelSignerName}
            signedAt={project.ziadatelSignedAt}
            defaultName={project.ziadatel?.contactPerson ?? ''}
            onChange={setZiadatel}
          />
        </Grid>
      </DialogContent>
      <DialogActions>
        <Button onClick={close}>{t('common.cancel')}</Button>
        <Button
          variant="contained"
          disabled={!realizator && !ziadatel}
          onClick={() => {
            signProject(project.id, { realizator, ziadatel })
            close()
          }}
        >
          {t('signature.save')}
        </Button>
      </DialogActions>
    </Dialog>
  )
}
