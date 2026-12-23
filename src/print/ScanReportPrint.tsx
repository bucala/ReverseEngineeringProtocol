import type { Project, ScanReport } from '@/types'
import { scanContext, scanReportNumber } from '@/store/scanReport'
import { formatIsoDate } from '@/utils/estimation'
import { evaluateMeasurement, formatNumber, summarizeMeasurements } from '@/utils/measurements'
import { PRINT_CSS } from './css'
import { DocumentHeader, InfoRow, SignatureBlocks } from './parts'

interface Props {
  project: Project
  report: ScanReport
  language: string
  t: (key: string) => string
  qrDataUrl?: string
}

export default function ScanReportPrint({ project, report: r, language, t, qrDataUrl }: Props) {
  const context = r.signedContext ?? scanContext(project)
  const { confidentiality, watermark } = project.advancedFeatures.compliance
  const date = (iso: string | null) => formatIsoDate(iso, language)
  const num = (n: number | null, unit: string) => (n === null ? null : `${formatNumber(n, language)} ${unit}`.trim())
  const fileSize = (bytes: number) =>
    bytes < 1e6 ? `${formatNumber(Math.max(1, Math.round(bytes / 1e3)), language)} kB` : `${formatNumber(bytes / 1e6, language, { max: 1 })} MB`
  const summary = summarizeMeasurements(r.measurements)
  const files = r.files.filter((f) => f.name.trim())
  const standard = r.standard === 'none' ? '' : r.standard === 'other' ? r.standardOther : t(`scan.standards.${r.standard}`)

  let sectionNumber = 0
  const title = (key: string) => <div className="section-title">{`${++sectionNumber}. ${t(key)}`}</div>

  return (
    <div className="protocol-print">
      <style dangerouslySetInnerHTML={{ __html: PRINT_CSS }} />
      {watermark && <div className="watermark">{watermark}</div>}

      <DocumentHeader title={t('scan.title')} subtitle={context.title} realizator={context.realizator} ziadatel={context.ziadatel} qrDataUrl={qrDataUrl} t={t}>
        <div>{t('protocolNumber')}: <strong>{scanReportNumber(context.protocolNumber)}</strong></div>
        <div>{t('scan.scannedAt')}: <strong>{date(r.scannedAt) || '—'}</strong></div>
        {(confidentiality === 'confidential' || confidentiality === 'nda') && (
          <div>{t('confidentiality')}: <strong>{t(confidentiality)}</strong></div>
        )}
      </DocumentHeader>

      <div className="section">
        {title('scan.sections.object')}
        <table>
          <thead>
            <tr><th>{t('partName')}</th><th>{t('partNumber')}</th><th>{t('serialNumber')}</th><th>{t('material')}</th></tr>
          </thead>
          <tbody>
            {context.objects.map((o, i) => (
              <tr key={i}><td>{o.name || '—'}</td><td>{o.partNumber || '—'}</td><td>{o.serialNumber || '—'}</td><td>{o.material || '—'}</td></tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="section">
        {title('scan.sections.device')}
        <table>
          <tbody>
            <InfoRow label={t('scan.method')} value={t(`mesh.methods.${r.scanningMethod}`)} />
            <InfoRow label={t('scan.scannerModel')} value={r.scannerModel} />
            <InfoRow label={t('scan.scannerSerial')} value={r.scannerSerial} />
            <InfoRow label={t('scan.accuracy')} value={num(r.accuracyMm, 'mm')} />
            <InfoRow label={t('scan.standard')} value={standard} />
            <InfoRow label={t('scan.certificate')} value={r.calibrationCertificate} />
            <InfoRow label={t('scan.validUntil')} value={date(r.calibrationValidUntil)} />
            <InfoRow label={t('scan.software')} value={r.software} />
          </tbody>
        </table>
      </div>

      <div className="section">
        {title('scan.sections.conditions')}
        <table>
          <tbody>
            <InfoRow label={t('scan.operator')} value={r.operator} />
            <InfoRow label={t('scan.scannedAt')} value={date(r.scannedAt)} />
            <InfoRow label={t('scan.place')} value={r.place} />
            <InfoRow label={t('scan.temperature')} value={num(r.temperatureC, '°C')} />
            <InfoRow label={t('scan.humidity')} value={num(r.humidityPct, '%')} />
            <InfoRow label={t('scan.surfacePrep')} value={r.surfacePrep} />
            <InfoRow label={t('scan.scanCount')} value={num(r.scanCount, '')} />
            <InfoRow label={t('scan.resolution')} value={num(r.resolutionMm, 'mm')} />
            <InfoRow label={t('scan.alignment')} value={t(`scan.alignments.${r.alignmentMethod}`)} />
            <InfoRow label={t('scan.alignmentError')} value={num(r.alignmentErrorMm, 'mm')} />
            <InfoRow label={t('scan.coverage')} value={num(r.coveragePct, '%')} />
            <InfoRow label={t('scan.triangles')} value={num(r.triangleCount, '')} />
            <InfoRow label={t('notes')} value={r.processNotes} />
          </tbody>
        </table>
      </div>

      {(r.measurements.length > 0 || r.images.length > 0) && (
        <div className="section">
          {title('scan.sections.results')}
          {r.measurements.length > 0 && (
            <table className="measurements">
              <thead>
                <tr>
                  <th style={{ width: 28 }}>#</th>
                  <th>{t('scan.feature')}</th>
                  <th className="num">{t('scan.nominal')}</th>
                  <th className="num">{t('scan.tolerance')}</th>
                  <th className="num">{t('scan.measured')}</th>
                  <th className="num">{t('scan.deviation')}</th>
                  <th>{t('scan.verdict')}</th>
                </tr>
              </thead>
              <tbody>
                {r.measurements.map((m, i) => {
                  const { deviation, status } = evaluateMeasurement(m)
                  const signed = (n: number | null) => formatNumber(n, language, { signed: true, min: 2 })
                  return (
                    <tr key={m.id}>
                      <td>{i + 1}</td>
                      <td>{m.name || '—'}</td>
                      <td className="num">{m.nominal === null ? '—' : `${formatNumber(m.nominal, language, { min: 2 })} ${m.unit}`}</td>
                      <td className="num">{m.upper === null || m.lower === null ? '—' : `${signed(m.upper)} / ${signed(m.lower)}`}</td>
                      <td className="num">{m.measured === null ? '—' : `${formatNumber(m.measured, language, { min: 2 })} ${m.unit}`}</td>
                      <td className="num">{deviation === null ? '—' : signed(deviation)}</td>
                      <td className={status ? `status-${status}` : undefined}>{status ? t(`scan.status.${status}`) : '—'}</td>
                    </tr>
                  )
                })}
                <tr className="total-row">
                  <td colSpan={7} className={summary.nok > 0 ? 'status-nok' : undefined}>
                    {`${t('scan.status.ok')}: ${summary.ok}   |   ${t('scan.status.nok')}: ${summary.nok}`}
                    {summary.open > 0 && `   |   ${t('scan.status.open')}: ${summary.open}`}
                  </td>
                </tr>
              </tbody>
            </table>
          )}
          {r.images.length > 0 && (
            <div className="map-grid">
              {r.images.map((img, i) => (
                <div key={img.id} className="map-cell">
                  <img src={img.dataBase64} alt={img.description || `${i + 1}`} />
                  {img.description && <div className="photo-caption">{img.description}</div>}
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      <div className="section">
        {title('scan.sections.conclusion')}
        <div className={`result ${r.conclusion}`}>{t(`scan.conclusions.${r.conclusion}`)}</div>
        {r.reservations && <p className="pre"><strong>{t('scan.reservations')}:</strong> {r.reservations}</p>}
      </div>

      {files.length > 0 && (
        <div className="section">
          {title('scan.sections.files')}
          <table>
            <thead><tr><th>{t('scan.fileName')}</th><th>{t('scan.fileDescription')}</th><th className="num">{t('scan.fileSize')}</th></tr></thead>
            <tbody>
              {files.map((f) => (
                <tr key={f.id}>
                  <td>{f.name}{f.sha256 && <div className="hash">SHA-256: {f.sha256}</div>}</td>
                  <td>{f.description || '—'}</td>
                  <td className="num">{f.size === null ? '—' : fileSize(f.size)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <div className="signatures">
        <div className="signatures-title">{t('signatures')}</div>
        <SignatureBlocks doc={r} realizator={context.realizator} ziadatel={context.ziadatel} date={date} t={t} />
      </div>
    </div>
  )
}
