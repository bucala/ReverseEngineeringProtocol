import type { Project } from '@/types'
import { buildSchedule, computeCosts, formatIsoDate, formatMoney, getPhaseHours, sumHours, PHASES, type PhaseKey } from '@/utils/estimation'
import { CAD_FORMAT_LABELS, CAD_SYSTEM_LABELS, FORMAT_2D_LABELS, RE_SOFTWARE_LABELS } from '@/utils/labels'
import { PRINT_CSS } from './css'
import { ChipCell, CompanyBlock, InfoRow, SignatureBlock } from './parts'
// ─── Main component ───────────────────────────────────────────────────────────

const PHASE_LABELS: Record<PhaseKey, string> = {
  preparation: 'preparation', scanning: 'scanning', meshProcessing: 'meshProcessingLabel', cad: 'cadLabel',
  inspection: 'inspection', reporting: 'reporting', management: 'management', travel: 'travel',
}

interface ProtocolPrintProps {
  project: Project
  language: string
  t: (key: string) => string
  qrDataUrl?: string
}

export default function ProtocolPrint({ project, language, t, qrDataUrl }: ProtocolPrintProps) {
  const { objectSpecs, meshAssessment, reCadPostprocessing, timeEstimation, deliverables, nativeCadSpec } = project
  const realizator = project.realizator
  const ziadatel = project.ziadatel

  const hours = getPhaseHours(project)
  const costs = computeCosts(timeEstimation, hours)
  const schedule = buildSchedule(hours, project.startDate, project.daysOff)
  const money = (n: number) => formatMoney(n, timeEstimation.currency, language)
  const date = (iso: string | null | undefined) => formatIsoDate(iso, language)
  const { confidentiality, watermark } = project.advancedFeatures.compliance

  const meshTasks = reCadPostprocessing.meshProcessingTasks
  const activeMeshTasks = Object.entries(meshTasks)
    .filter(([, v]) => v)
    .map(([k]) => k)

  const reSoftware = reCadPostprocessing.reverseEngineeringSoftware.map((s) =>
    s === 'OTHER' ? reCadPostprocessing.reverseEngineeringSoftwareOther || t('other') : RE_SOFTWARE_LABELS[s]
  )
  const hasDeliverables =
    [deliverables.rawMeshFormats, deliverables.optimizedMeshFormats, deliverables.cadFormats, deliverables.formats2D, deliverables.inspectionFormats].some((f) => f.length > 0) ||
    deliverables.cloudUpload || deliverables.physicalMedia || !!deliverables.deadline || !!deliverables.deliveryNotes

  // Sections are numbered as printed, so leaving one out never leaves a gap.
  let sectionNumber = 0
  const title = (key: string) => <div className="section-title">{`${++sectionNumber}. ${t(key)}`}</div>

  return (
    <div className="protocol-print">
      <style dangerouslySetInnerHTML={{ __html: PRINT_CSS }} />
      {watermark && <div className="watermark">{watermark}</div>}

      <div className="header">
        <CompanyBlock company={realizator} t={t} />
        <div className="protocol-title">
          <h1>{t('protocolTitle')}</h1>
          <h2>{t('protocolSubtitle')}</h2>
          <div className="protocol-meta">
            {t('protocolNumber')}: <strong>{project.protocolNumber}</strong>
            {' | '}{t('version')}: <strong>{project.version}</strong>
            {' | '}<span className="date-nowrap">{t('date')}: <strong>{date(new Date().toISOString())}</strong></span>
            {' | '}{t('status')}: <strong>{t(project.status)}</strong>
            {(confidentiality === 'confidential' || confidentiality === 'nda') && (
              <div>{t('confidentiality')}: <strong>{t(confidentiality)}</strong></div>
            )}
          </div>
          {qrDataUrl && <img src={qrDataUrl} className="qr" alt="QR" />}
        </div>
        <CompanyBlock company={ziadatel} t={t} alignRight />
      </div>

      {/* Section 1: Objects */}
      <div className="section">
        {title('section1')}
        {objectSpecs.map((spec, idx) => (
          <div key={idx} style={{ marginBottom: objectSpecs.length > 1 ? 10 : 0 }}>
            {objectSpecs.length > 1 && (
              <div style={{ fontWeight: 'bold', padding: '4px 8px', background: '#E3F2FD', marginBottom: 4, borderRadius: 3 }}>
                {`${t('partName')} ${idx + 1}: ${spec.name || '—'}`}
              </div>
            )}
            <table>
              <tbody>
                <InfoRow label={t('partName')} value={spec.name} />
                <InfoRow label={t('partNumber')} value={spec.partNumber} />
                <InfoRow label={t('serialNumber')} value={spec.serialNumber} />
                <InfoRow label={t('material')} value={spec.material} />
                {(spec.boundingBox.x || spec.boundingBox.y || spec.boundingBox.z) && (
                  <InfoRow label={t('dimensions')}
                    value={`${spec.boundingBox.x ?? '?'} × ${spec.boundingBox.y ?? '?'} × ${spec.boundingBox.z ?? '?'} ${spec.boundingBox.unit}`} />
                )}
                {spec.rePurpose && spec.rePurpose.length > 0 && (
                  <tr><td className="label-col">{t('rePurpose')}</td><td><ChipCell items={spec.rePurpose} t={t} /></td></tr>
                )}
                <InfoRow label={t('rePurposeNotes')} value={spec.rePurposeNotes} />
                <InfoRow label={t('notes')} value={spec.notes} />
                {spec.model3D && <InfoRow label={t('model3D')} value={spec.model3D.filename} />}
              </tbody>
            </table>
            {spec.images && spec.images.length > 0 && (
              <div style={{ marginTop: 8 }}>
                <div className="photos-label">{t('photos')}</div>
                <div className="photo-grid">
                  {spec.images.map((img, i) => (
                    <div key={i} className="photo-cell">
                      <img src={img.dataBase64} alt={img.description || `photo-${i + 1}`} className="photo-item" />
                      {img.description && <div className="photo-caption">{img.description}</div>}
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        ))}
      </div>

      {/* Section 2: Scanning Assessment */}
      <div className="section">
        {title('section2')}
        <table>
          <tbody>
            <InfoRow label={t('scanningMethod')} value={meshAssessment.scanningMethod} t={t} />
            <InfoRow label={t('precisionLevel')} value={meshAssessment.precisionLevel} t={t} />
            {meshAssessment.toleranceMm !== null && (
              <InfoRow label={t('toleranceMm')} value={`${meshAssessment.toleranceMm} mm`} />
            )}
            <InfoRow label={t('scanningDifficulty')} value={meshAssessment.scanningDifficulty} t={t} />
            <InfoRow label={t('surfaceFinish')} value={meshAssessment.surfaceFinish} t={t} />
            <InfoRow label={t('geometryComplexity')} value={meshAssessment.geometryComplexity} t={t} />
            <InfoRow label={t('referenceTargets')} value={meshAssessment.referenceTargets} t={t} />
            <InfoRow label={t('estimatedScanningHours')} value={`${hours.scanning.toFixed(1)} h`} />
            {meshAssessment.surfacePrepRequired && (
              <InfoRow label={t('surfacePrep')} value={meshAssessment.surfacePrepMethod || t('required')} />
            )}
            {meshAssessment.requiresCtScan && <InfoRow label={t('ctScanLabel')} value={t('required')} />}
            {meshAssessment.requiresDestructive && <InfoRow label={t('destructiveMethod')} value={t('required')} />}
            {meshAssessment.hasDeepCavities && <InfoRow label={t('deepCavities')} value={t('yes')} />}
            {meshAssessment.hasThinWalls && <InfoRow label={t('thinWalls')} value={t('yes')} />}
            <InfoRow label={t('notes')} value={meshAssessment.notes} />
          </tbody>
        </table>
      </div>

      {/* Section 3: RE & CAD */}
      <div className="section">
        {title('section3')}
        <table>
          <tbody>
            <InfoRow label={t('strategy')} value={reCadPostprocessing.strategy} t={t} />
            <InfoRow label={t('surfacingMethod')} value={reCadPostprocessing.surfacingMethod} t={t} />
            <InfoRow label={t('estimatedCadHours')} value={`${hours.cad.toFixed(1)} h`} />
            {reSoftware.length > 0 && (
              <tr>
                <td className="label-col">{t('reSoftware')}</td>
                <td><ChipCell items={reSoftware} /></td>
              </tr>
            )}
            {reCadPostprocessing.selectedCadFormats.length > 0 && (
              <tr>
                <td className="label-col">{t('outputFormats')}</td>
                <td><ChipCell items={reCadPostprocessing.selectedCadFormats.map((f) => CAD_FORMAT_LABELS[f] ?? f)} /></td>
              </tr>
            )}
            {activeMeshTasks.length > 0 && (
              <tr>
                <td className="label-col">{t('meshProcessing')}</td>
                <td><ChipCell items={activeMeshTasks} t={t} /></td>
              </tr>
            )}
            <InfoRow label={t('scanToCadNotes')} value={reCadPostprocessing.scanToCadPreparationNotes} />
            <InfoRow label={t('notes')} value={reCadPostprocessing.notes} />
          </tbody>
        </table>
      </div>

      {/* Section 4: Time & Cost */}
      <div className="section">
        {title('section4')}
        <table>
          <thead>
            <tr>
              <th>{t('activity')}</th>
              <th className="num" style={{ width: '15%' }}>{t('hours')}</th>
              <th className="num" style={{ width: '20%' }}>{t('rate')} ({timeEstimation.currency}/h)</th>
              <th className="num" style={{ width: '20%' }}>{t('subtotal')}</th>
            </tr>
          </thead>
          <tbody>
            {PHASES.filter((p) => hours[p.key] > 0).map((p) => {
              const { rate } = timeEstimation[p.entry]
              return (
                <tr key={p.key}>
                  <td>{t(PHASE_LABELS[p.key])}</td>
                  <td className="num">{hours[p.key].toFixed(1)} h</td>
                  <td className="num">{money(rate)}</td>
                  <td className="num">{money(hours[p.key] * rate)}</td>
                </tr>
              )
            })}
            <tr className="total-row">
              <td>{t('subtotal')}</td>
              <td className="num">{sumHours(hours).toFixed(1)} h</td>
              <td></td>
              <td className="num">{money(costs.subtotal)}</td>
            </tr>
            {costs.overhead > 0 && (
              <tr>
                <td colSpan={3}>{t('overhead')} ({timeEstimation.overhead} %)</td>
                <td className="num">{money(costs.overhead)}</td>
              </tr>
            )}
            {costs.discount > 0 && (
              <tr>
                <td colSpan={3}>{t('discount')} ({timeEstimation.discount} %)</td>
                <td className="num">{money(-costs.discount)}</td>
              </tr>
            )}
            {timeEstimation.vatRate > 0 && (
              <>
                <tr>
                  <td colSpan={3}>{t('net')}</td>
                  <td className="num">{money(costs.net)}</td>
                </tr>
                <tr>
                  <td colSpan={3}>{t('vat')} ({timeEstimation.vatRate} %)</td>
                  <td className="num">{money(costs.vat)}</td>
                </tr>
              </>
            )}
            <tr>
              <td colSpan={3} className="cost-highlight">{t(timeEstimation.vatRate > 0 ? 'totalWithVat' : 'totalCost')}</td>
              <td className="cost-highlight num">{money(costs.total)}</td>
            </tr>
          </tbody>
        </table>
      </div>

      {/* Section 5: Deliverables */}
      {hasDeliverables && <div className="section">
        {title('section5')}
        <table>
          <tbody>
            {deliverables.rawMeshFormats.length > 0 && (
              <tr>
                <td className="label-col">{t('rawMesh')}</td>
                <td><ChipCell items={deliverables.rawMeshFormats} /></td>
              </tr>
            )}
            {deliverables.optimizedMeshFormats.length > 0 && (
              <tr>
                <td className="label-col">{t('optimizedMesh')}</td>
                <td><ChipCell items={deliverables.optimizedMeshFormats} /></td>
              </tr>
            )}
            {deliverables.cadFormats.length > 0 && (
              <tr>
                <td className="label-col">{t('cadFiles')}</td>
                <td><ChipCell items={deliverables.cadFormats.map((f) => CAD_FORMAT_LABELS[f] ?? f)} /></td>
              </tr>
            )}
            {deliverables.formats2D && deliverables.formats2D.length > 0 && (
              <tr>
                <td className="label-col">{t('formats2D')}</td>
                <td><ChipCell items={deliverables.formats2D.map((f) => FORMAT_2D_LABELS[f] ?? f)} /></td>
              </tr>
            )}
            {deliverables.inspectionFormats.length > 0 && (
              <tr>
                <td className="label-col">{t('inspectionReports')}</td>
                <td><ChipCell items={deliverables.inspectionFormats} t={t} /></td>
              </tr>
            )}
            {deliverables.cloudUpload && <InfoRow label={t('cloudUpload')} value={t('yes')} />}
            {deliverables.physicalMedia && <InfoRow label={t('physicalMedia')} value={t('yes')} />}
            <InfoRow label={t('deadline')} value={date(deliverables.deadline)} />
            <InfoRow label={t('deliveryNotes')} value={deliverables.deliveryNotes} />
          </tbody>
        </table>
      </div>}

      {/* Section 6: Native CAD (only if required) */}
      {nativeCadSpec?.required && (
        <div className="section">
          {title('section6')}
          <table>
            <tbody>
              <InfoRow label={t('cadSystem')} value={nativeCadSpec.system && CAD_SYSTEM_LABELS[nativeCadSpec.system]} />
              <InfoRow label={t('cadVersion')} value={nativeCadSpec.version} />
              <InfoRow label={t('drawingStandard')} value={nativeCadSpec.drawingStandard === 'custom' ? nativeCadSpec.customDrawingStandard : nativeCadSpec.drawingStandard} />
              <InfoRow label={t('featureTree')} value={nativeCadSpec.featureTreeRequired ? t('yes') : t('no')} />
              <InfoRow label={t('parametricRelations')} value={nativeCadSpec.parametricRelations ? t('yes') : t('no')} />
              <InfoRow label={t('assemblyConstraints')} value={nativeCadSpec.assemblyConstraints ? t('yes') : t('no')} />
              {nativeCadSpec.sheetMetalRequired && (
                <>
                  <InfoRow label={t('sheetMetal')} value={t('yes')} />
                  {nativeCadSpec.sheetMetalKFactor !== null && (
                    <InfoRow label={t('kFactor')} value={nativeCadSpec.sheetMetalKFactor} />
                  )}
                </>
              )}
              {nativeCadSpec.useCustomTemplates && (
                <InfoRow label={t('customTemplates')} value={nativeCadSpec.templateNotes || t('yes')} />
              )}
              <InfoRow label={t('notes')} value={nativeCadSpec.notes} />
            </tbody>
          </table>
        </div>
      )}

      {/* Section 7: Schedule */}
      {schedule.phases.length > 0 && (
        <div className="section">
          {title('section7')}
          <table className="gantt-table">
            <thead>
              <tr>
                <th style={{ width: '24%' }}>{t('ganttPhase')}</th>
                <th className="num" style={{ width: '10%' }}>{t('ganttHours')}</th>
                <th>{t('ganttTimeline')}</th>
                {schedule.end && <th style={{ width: '14%' }}>{t('ganttStartDate')}</th>}
                {schedule.end && <th style={{ width: '14%' }}>{t('ganttEndDate')}</th>}
              </tr>
            </thead>
            <tbody>
              {schedule.phases.map((p) => (
                <tr key={p.key}>
                  <td><span className="phase-dot" style={{ background: p.color }} />{t(PHASE_LABELS[p.key])}</td>
                  <td className="num">{p.hours.toFixed(1)} h</td>
                  <td>
                    <div className="gantt-bar-bg">
                      <div className="gantt-bar" style={{
                        marginLeft: `${(p.startDay * 8 / schedule.totalHours) * 100}%`,
                        width: `${(p.hours / schedule.totalHours) * 100}%`,
                        minWidth: 2,
                        background: p.color,
                      }} />
                    </div>
                  </td>
                  {schedule.end && <td>{date(p.start)}</td>}
                  {schedule.end && <td>{date(p.end)}</td>}
                </tr>
              ))}
              <tr className="total-row">
                <td>{t('ganttTotalDuration')}</td>
                <td className="num">{schedule.totalHours.toFixed(1)} h</td>
                <td>{t('ganttWorkdays')}: {schedule.totalDays}</td>
                {schedule.end && <td>{date(schedule.phases[0].start)}</td>}
                {schedule.end && <td>{date(schedule.end)}</td>}
              </tr>
            </tbody>
          </table>
        </div>
      )}

      {/* Signatures */}
      <div className="signatures">
        <div className="signatures-title">{t('signatures')}</div>
        <div className="sig-table">
          <SignatureBlock title={t('realizatorSig')} company={realizator} signature={project.realizatorSignature} signerName={project.realizatorSignerName} signedAt={date(project.realizatorSignedAt)} t={t} />
          <SignatureBlock title={t('ziadatelSig')} company={ziadatel} signature={project.ziadatelSignature} signerName={project.ziadatelSignerName} signedAt={date(project.ziadatelSignedAt)} t={t} />
        </div>
        {project.modifiedAfterSigning && (
          <p style={{ marginTop: 8, color: '#B71C1C', fontWeight: 'bold' }}>
            {t('modifiedAfterSigning')} {project.signedVersion !== null && `(${t('version')} ${project.signedVersion})`}
          </p>
        )}
      </div>
    </div>
  )
}
