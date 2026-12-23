import type { MeshAssessment, ScanningMethod } from '@/types'

export type RiskLevel = 'low' | 'medium' | 'high' | 'critical'

export interface ScanRisk {
  score: number
  level: RiskLevel
  /** Keys of `advanced.riskWarnings` and `advanced.riskAdvice` */
  warnings: string[]
  recommendedMethod: ScanningMethod
}

export function assessScanRisk(mesh: MeshAssessment): ScanRisk {
  const rules: [boolean, number, string][] = [
    [mesh.surfaceFinish === 'reflective' || mesh.surfaceFinish === 'transparent', 25, 'difficultSurface'],
    [mesh.geometryComplexity === 'complex' || mesh.geometryComplexity === 'freeform', 20, 'complexGeometry'],
    [mesh.hasDeepCavities || mesh.hasInternalFeatures, 20, 'hiddenGeometry'],
    [mesh.hasThinWalls, 10, 'thinWalls'],
    [(mesh.toleranceMm ?? 1) <= 0.05, 15, 'tightTolerance'],
  ]
  const hits = rules.filter(([applies]) => applies)
  const score = 10 + hits.reduce((sum, [, points]) => sum + points, 0)
  return {
    score,
    level: score >= 75 ? 'critical' : score >= 55 ? 'high' : score >= 30 ? 'medium' : 'low',
    warnings: hits.map(([, , key]) => key),
    recommendedMethod:
      mesh.hasInternalFeatures || mesh.requiresCtScan ? 'ct_scan'
        : mesh.precisionLevel === 'metrology' ? 'cmm'
        : mesh.geometryComplexity === 'freeform' ? 'structured_light'
        : mesh.scanningMethod,
  }
}
