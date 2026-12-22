import type { ReactNode } from 'react'
import type { CompanyProfile, PartySignatures } from '@/types'

/** Building blocks shared by all printed documents. */

type T = (key: string) => string

export function InfoRow({ label, value, t }: { label: string; value: string | number | null | undefined; t?: T }) {
  if (value === null || value === undefined || value === '') return null
  return (
    <tr>
      <td className="label-col">{label}</td>
      <td>{t && typeof value === 'string' ? t(value) : String(value)}</td>
    </tr>
  )
}

export function ChipCell({ items, t }: { items: string[]; t?: T }) {
  if (items.length === 0) return <span>—</span>
  return (
    <div className="chip-list">
      {items.map((item) => <span key={item} className="chip">{t ? t(item) : item}</span>)}
    </div>
  )
}

function CompanyBlock({ company, t, alignRight }: { company: CompanyProfile | null; t: T; alignRight?: boolean }) {
  return (
    <div className={`company-block${alignRight ? ' align-right' : ''}`}>
      {company && (
        <>
          {company.logoBase64 && <img src={company.logoBase64} alt="logo" className="company-logo" />}
          <div className="company-name">{company.name}</div>
          <div>{company.address}</div>
          <div>{[`${company.zip} ${company.city}`.trim(), company.country].filter(Boolean).join(', ')}</div>
          {company.ico && <div>{t('ico')}: {company.ico}</div>}
          {company.dic && <div>{t('dic')}: {company.dic}</div>}
          {company.contactPerson && <div>{company.contactPerson}</div>}
          {company.phone && <div>{company.phone}</div>}
          {company.email && <div>{company.email}</div>}
        </>
      )}
    </div>
  )
}

function SignatureBlock({ title, company, signature, signerName, signedAt, t }: {
  title: string
  company: CompanyProfile | null
  signature: string | null
  signerName: string
  signedAt: string
  t: T
}) {
  return (
    <div className="sig-block">
      <div className="sig-title">{title}</div>
      {company?.name && <div style={{ fontSize: '9pt', color: '#546E7A' }}>{company.name}</div>}
      {signature && signerName && <div style={{ fontSize: '9pt' }}>{signerName}</div>}
      {signature && <img src={signature} style={{ maxWidth: 200, maxHeight: 80, display: 'block', marginTop: 8 }} alt="signature" />}
      <div className="sig-line">{t('date')}: {signature && signedAt ? signedAt : '_______________________'}</div>
      <div className="sig-line" style={{ marginTop: 8 }}>{t('stamp')}:</div>
    </div>
  )
}

export function SignatureBlocks({ doc, realizator, ziadatel, date, t }: {
  doc: PartySignatures
  realizator: CompanyProfile | null
  ziadatel: CompanyProfile | null
  date: (iso: string | null) => string
  t: T
}) {
  return (
    <div className="sig-table">
      <SignatureBlock title={t('realizatorSig')} company={realizator} signature={doc.realizatorSignature} signerName={doc.realizatorSignerName} signedAt={date(doc.realizatorSignedAt)} t={t} />
      <SignatureBlock title={t('ziadatelSig')} company={ziadatel} signature={doc.ziadatelSignature} signerName={doc.ziadatelSignerName} signedAt={date(doc.ziadatelSignedAt)} t={t} />
    </div>
  )
}

export function DocumentHeader({ title, subtitle, realizator, ziadatel, qrDataUrl, t, children }: {
  title: string
  subtitle: string
  realizator: CompanyProfile | null
  ziadatel: CompanyProfile | null
  qrDataUrl?: string
  t: T
  children: ReactNode
}) {
  return (
    <div className="header">
      <CompanyBlock company={realizator} t={t} />
      <div className="protocol-title">
        <h1>{title}</h1>
        <h2>{subtitle}</h2>
        <div className="protocol-meta">{children}</div>
        {qrDataUrl && <img src={qrDataUrl} className="qr" alt="QR" />}
      </div>
      <CompanyBlock company={ziadatel} t={t} alignRight />
    </div>
  )
}
