import { useCallback, useRef, useState } from 'react'
import { Box, IconButton, Paper, Stack, TextField, Tooltip, Typography } from '@mui/material'
import AddPhotoAlternateIcon from '@mui/icons-material/AddPhotoAlternate'
import DeleteIcon from '@mui/icons-material/Delete'
import { useDropzone } from 'react-dropzone'
import { useTranslation } from 'react-i18next'
import { v4 as uuidv4 } from 'uuid'
import type { ObjectImage } from '@/types'
import { compressImage } from '@/utils/image'

const MAX_IMAGE_SIZE = 40 * 1024 * 1024 // source photo
const MAX_IMAGES = 12

interface Props {
  images: ObjectImage[]
  onChange: (images: ObjectImage[]) => void
  label?: string
}

/** Photo picker; pictures are downscaled before they are stored. */
export default function ImageUpload({ images, onChange, label }: Props) {
  const { t } = useTranslation()
  const [imageError, setImageError] = useState<string | null>(null)
  const latest = useRef({ images, onChange })
  latest.current = { images, onChange }

  const onDrop = useCallback(
    async (acceptedFiles: File[]) => {
      setImageError(null)
      const remainingSlots = MAX_IMAGES - images.length
      if (remainingSlots <= 0) {
        setImageError(t('object.imageLimitReached'))
        return
      }
      const newImages: ObjectImage[] = []
      for (const file of acceptedFiles.slice(0, remainingSlots)) {
        if (file.size > MAX_IMAGE_SIZE) {
          setImageError(t('object.imageTooBig'))
          continue
        }
        try {
          const dataBase64 = await compressImage(file)
          newImages.push({ id: uuidv4(), dataBase64, mimeType: 'image/jpeg', description: file.name, takenAt: null })
        } catch {
          setImageError(t('object.imageUnreadable', { name: file.name }))
        }
      }
      if (newImages.length === 0) return
      // Use the latest value: the form may have been edited while photos were processed.
      const current = latest.current
      current.onChange([...current.images, ...newImages])
    },
    [images.length, t]
  )

  const { getRootProps, getInputProps, isDragActive } = useDropzone({
    onDrop, accept: { 'image/*': [] }, multiple: true,
  })

  const updateDesc = (id: string, description: string) =>
    onChange(images.map((img) => img.id === id ? { ...img, description } : img))

  const removeImg = (id: string) =>
    onChange(images.filter((img) => img.id !== id))

  return (
    <Box>
      <Box
        {...getRootProps()}
        sx={{
          border: '2px dashed',
          borderColor: isDragActive ? 'primary.main' : 'divider',
          borderRadius: 2,
          p: 2,
          textAlign: 'center',
          cursor: 'pointer',
          bgcolor: isDragActive ? 'action.hover' : 'background.default',
          transition: 'all 0.2s',
        }}
      >
        <input {...getInputProps()} />
        <AddPhotoAlternateIcon sx={{ fontSize: 32, color: 'text.disabled', mb: 0.5 }} />
        <Typography variant="caption" display="block" color="text.secondary">
          {label ?? t('object.uploadImages')}
        </Typography>
      </Box>
      {imageError && <Typography variant="caption" color="error" display="block" sx={{ mt: 0.5 }}>{imageError}</Typography>}
      {images.length > 0 && (
        <Stack direction="row" flexWrap="wrap" gap={1.5} sx={{ mt: 1.5 }}>
          {images.map((img) => (
            <Paper key={img.id} variant="outlined" sx={{ width: 130, p: 0.75, position: 'relative' }}>
              <Box component="img" src={img.dataBase64} alt={img.description}
                sx={{ width: '100%', height: 80, objectFit: 'cover', borderRadius: 1, display: 'block', mb: 0.75 }} />
              <TextField value={img.description} onChange={(e) => updateDesc(img.id, e.target.value)}
                placeholder={t('object.imageDescription')} size="small" fullWidth />
              <Tooltip title={t('object.removeImage')}>
                <IconButton size="small" color="error" aria-label={t('object.removeImage')} onClick={() => removeImg(img.id)}
                  sx={{ position: 'absolute', top: 2, right: 2 }}>
                  <DeleteIcon sx={{ fontSize: 14 }} />
                </IconButton>
              </Tooltip>
            </Paper>
          ))}
        </Stack>
      )}
    </Box>
  )
}
