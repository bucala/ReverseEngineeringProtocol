import type { Project } from '@/types'

export const NO_SIGNATURES = {
  realizatorSignature: null,
  ziadatelSignature: null,
  realizatorSignedAt: null,
  ziadatelSignedAt: null,
  realizatorSignerName: '',
  ziadatelSignerName: '',
  signedAt: null,
  signedVersion: null,
  modifiedAfterSigning: false,
} satisfies Partial<Project>

/** Parts that are not in the signed document, so they may change after signing. */
const FREE_FIELDS = new Set<keyof Project>(['status', 'internalNotes'])

export function isSigned(p: Project): boolean {
  return !!(p.realizatorSignature || p.ziadatelSignature)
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
