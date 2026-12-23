import { InputAdornment, TextField, type TextFieldProps } from '@mui/material'

type Props = Omit<TextFieldProps, 'value' | 'onChange' | 'type'> & {
  value: number | null
  onChange: (value: number | null) => void
  unit?: string
  min?: number
}

/** Number input where an empty field means "not stated" rather than zero. */
export default function NumberField({ value, onChange, unit, min, ...props }: Props) {
  return (
    <TextField
      {...props}
      type="number"
      value={value ?? ''}
      onChange={(e) => {
        const n = e.target.value === '' ? null : Number(e.target.value)
        onChange(n !== null && min !== undefined ? Math.max(min, n) : n)
      }}
      inputProps={{ step: 'any', min, ...props.inputProps }}
      // The unit would overlap a long label resting inside an empty field.
      InputLabelProps={unit ? { shrink: true } : undefined}
      InputProps={unit ? { endAdornment: <InputAdornment position="end">{unit}</InputAdornment> } : undefined}
    />
  )
}
