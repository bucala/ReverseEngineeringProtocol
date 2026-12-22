import type { PartySignatures, Project } from '@/types'

export const NO_PARTY_SIGNATURES: PartySignatures = {
  realizatorSignature: null,
  ziadatelSignature: null,
  realizatorSignedAt: null,
  ziadatelSignedAt: null,
  realizatorSignerName: '',
  ziadatelSignerName: '',
}

export const NO_SIGNATURES = {
  ...NO_PARTY_SIGNATURES,
  signedAt: null,
  signedVersion: null,
  modifiedAfterSigning: false,
} satisfies Partial<Project>

/** Parts that are not in the signed document, so they may change after signing. */
const FREE_FIELDS = new Set<keyof Project>(['status', 'internalNotes', 'scanReport'])

export function isSigned(p: Pick<PartySignatures, 'realizatorSignature' | 'ziadatelSignature'>): boolean {
  return !!(p.realizatorSignature || p.ziadatelSignature)
}

export interface NewSignature {
  image: string
  name: string
}

export interface NewSignatures {
  realizator: NewSignature | null
  ziadatel: NewSignature | null
}

/** Signatures to add. An existing signature is never replaced. */
export function addSignatures(doc: PartySignatures, { realizator, ziadatel }: NewSignatures, at: string) {
  const patch: Partial<PartySignatures> = {}
  const signers: string[] = []
  if (realizator && !doc.realizatorSignature) {
    Object.assign(patch, { realizatorSignature: realizator.image, realizatorSignerName: realizator.name, realizatorSignedAt: at })
    signers.push(realizator.name || '–')
  }
  if (ziadatel && !doc.ziadatelSignature) {
    Object.assign(patch, { ziadatelSignature: ziadatel.image, ziadatelSignerName: ziadatel.name, ziadatelSignedAt: at })
    signers.push(ziadatel.name || '–')
  }
  return { patch, signers }
}

export function isLocked(p: Project): boolean {
  return isSigned(p) && p.advancedFeatures.compliance.lockAfterSignature
}

/** What a change to a signed project really does – the single place where the rules are enforced. */
export function guardSignedPatch(p: Project, patch: Partial<Project>): { patch: Partial<Project>; invalidated: boolean } {
  if (!isSigned(p)) return { patch, invalidated: false }

  const allowed: Partial<Project> = {}
  const content: Partial<Project> = {}
  for (const key of Object.keys(patch) as (keyof Project)[]) {
    if (key === 'advancedFeatures' && patch.advancedFeatures) {
      // Workflow data stay editable; confidentiality, watermark and the lock itself are part of the document.
      const { compliance } = patch.advancedFeatures
      const current = p.advancedFeatures.compliance
      if (JSON.stringify(compliance) === JSON.stringify(current)) allowed.advancedFeatures = patch.advancedFeatures
      else if (isLocked(p)) allowed.advancedFeatures = { ...patch.advancedFeatures, compliance: current }
      else content.advancedFeatures = patch.advancedFeatures
    } else {
      Object.assign(FREE_FIELDS.has(key) ? allowed : content, { [key]: patch[key] })
    }
  }

  if (Object.keys(content).length === 0 || isLocked(p)) return { patch: allowed, invalidated: false }
  if (p.advancedFeatures.compliance.invalidateSignaturesOnChange) {
    return { patch: { ...allowed, ...content, ...NO_SIGNATURES }, invalidated: true }
  }
  return { patch: { ...allowed, ...content, modifiedAfterSigning: true }, invalidated: false }
}
