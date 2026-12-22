import { Component, type ReactNode } from 'react'
import { Alert, Button, Stack } from '@mui/material'
import i18n from '@/i18n'

interface Props { children: ReactNode }

/** Keeps the navigation usable when one screen fails. */
export default class ErrorBoundary extends Component<Props, { error: Error | null }> {
  state = { error: null as Error | null }

  static getDerivedStateFromError(error: Error) {
    return { error }
  }

  render() {
    const { error } = this.state
    if (!error) return this.props.children
    return (
      <Stack spacing={2} alignItems="flex-start">
        <Alert severity="error">
          {i18n.t('storage.screenFailed')}<br />
          <small>{error.message}</small>
        </Alert>
        <Button variant="contained" onClick={() => this.setState({ error: null })}>{i18n.t('storage.retry')}</Button>
      </Stack>
    )
  }
}
