import type { ReactElement } from 'react'
import ReactDOMServer from 'react-dom/server'
import QRCode from 'qrcode'
import type { Project } from '@/types'
import { formatIsoDate } from '@/utils/estimation'
import ProtocolPrint from './ProtocolPrint'
import { getTranslations } from './translations'

function escapeHtml(text: string): string {
  return text.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`)
}

/** Text inside a CSS string literal within a <style> element. */
function cssString(text: string): string {
  return `"${text.replace(/[^\p{L}\p{N} .,_/-]/gu, '')}"`
}

interface PrintOptions {
  title: string
  footer: string
  language: string
  qrText: string
  render: (qrDataUrl: string | undefined) => ReactElement
}

/**
 * Opens the document in a new window and prints it.
 * Returns false when the browser blocked the window.
 */
export async function printDocument({ title, footer, language, qrText, render }: PrintOptions): Promise<boolean> {
  // Must run synchronously in the click handler, otherwise popup blockers step in.
  const win = window.open('', '_blank', 'width=900,height=700')
  if (!win) return false

  // The document is complete without the QR code, so its failure must not stop printing.
  const qrDataUrl = await QRCode.toDataURL(qrText, { width: 240, margin: 1 }).catch(() => undefined)
  const body = ReactDOMServer.renderToStaticMarkup(render(qrDataUrl))

  win.document.open()
  win.document.write(`<!DOCTYPE html>
<html lang="${escapeHtml(language)}">
<head>
<meta charset="UTF-8" />
<meta name="viewport" content="width=device-width, initial-scale=1.0" />
<title>${escapeHtml(title)}</title>
<style>
@page {
  size: A4; margin: 14mm 14mm 18mm;
  @bottom-left { content: ${cssString(footer)}; font: 8pt Arial, sans-serif; color: #546E7A; }
  @bottom-right { content: counter(page) " / " counter(pages); font: 8pt Arial, sans-serif; color: #546E7A; }
}
</style>
</head>
<body>${body}</body>
</html>`)
  win.document.close()

  await Promise.all([...win.document.images].map((img) => img.decode().catch(() => undefined)))
  win.focus()
  win.print()
  return true
}

export function printProtocol(project: Project, language: string): Promise<boolean> {
  const translations: Record<string, string> = getTranslations(language)
  const t = (key: string) => translations[key] ?? key
  return printDocument({
    title: `${project.protocolNumber} – ${t('protocolTitle')}`,
    footer: `${project.protocolNumber} v${project.version}`,
    language,
    qrText: [
      `${t('protocolNumber')}: ${project.protocolNumber}`,
      `${t('version')}: ${project.version}`,
      `${t('date')}: ${formatIsoDate(project.updatedAt, language)}`,
      project.realizator && `${t('realizator')}: ${project.realizator.name}`,
      project.ziadatel && `${t('ziadatel')}: ${project.ziadatel.name}`,
    ].filter(Boolean).join('\n'),
    render: (qrDataUrl) => <ProtocolPrint project={project} language={language} t={t} qrDataUrl={qrDataUrl} />,
  })
}
