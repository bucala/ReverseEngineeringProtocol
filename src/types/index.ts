// ─── Company / Profile ────────────────────────────────────────────────────────

export interface CompanyProfile {
  id: string
  name: string
  address: string
  city: string
  zip: string
  country: string
  ico: string        // Business ID (IČO)
  dic: string        // Tax ID (DIČ)
  phone: string
  email: string
  website: string
  contactPerson: string
  logoBase64: string | null
}

export type CompanyRole = 'realizator' | 'ziadatel'

// ─── Object / Media ────────────────────────────────────────────────────────────

export interface ObjectImage {
  id: string
  dataBase64: string
  mimeType: string
  description: string
  takenAt: string | null  // ISO date string
}

export interface BoundingBox {
  x: number | null
  y: number | null
  z: number | null
  unit: 'mm' | 'cm' | 'm' | 'inch'
}

export type REPurpose = 'spare_part' | 'design_innovation' | 'archiving' | 'documentation' | 'inspection' | 'other'

export interface Model3D {
  dataBase64: string
  format: 'stl' | 'obj'
  filename: string
  filesize: number
}

export interface ObjectSpec {
  name: string
  partNumber: string
  serialNumber: string
  material: string
  images: ObjectImage[]
  boundingBox: BoundingBox
  notes: string
  rePurpose: REPurpose[]
  rePurposeNotes: string
  model3D: Model3D | null
}

// ─── Mesh Assessment Module ────────────────────────────────────────────────────

export type ScanningDifficulty = 'easy' | 'medium' | 'hard' | 'extreme'
export type SurfaceFinish = 'matte' | 'glossy' | 'reflective' | 'transparent' | 'mixed'
export type GeometryComplexity = 'simple' | 'moderate' | 'complex' | 'freeform'
export type ScanningMethod = 'structured_light' | 'laser_line' | 'ct_scan' | 'photogrammetry' | 'cmm' | 'handheld'
export type PrecisionLevel = 'standard' | 'high_precision' | 'metrology'
export type ReferenceTargets = 'none' | 'coded' | 'uncoded' | 'both'

export interface MeshAssessment {
  scanningMethod: ScanningMethod
  precisionLevel: PrecisionLevel
  toleranceMm: number | null
  requiresCtScan: boolean
  requiresDestructive: boolean
  referenceTargets: ReferenceTargets
  hasDeepCavities: boolean
  hasThinWalls: boolean
  scanningDifficulty: ScanningDifficulty
  surfaceFinish: SurfaceFinish
  surfacePrepRequired: boolean
  surfacePrepMethod: string
  geometryComplexity: GeometryComplexity
  hasUndercutFeatures: boolean
  hasInternalFeatures: boolean
  estimatedScanningHours: number | null
  notes: string
}

// ─── RE & CAD Postprocessing Module ───────────────────────────────────────────

export type REStrategy = 'as_built' | 'design_intent'
export type SurfacingMethod = 'auto_surfacing' | 'parametric_solid' | 'hybrid'
export type CadOutputFormat =
  | 'CATIA_V5'
  | 'CATIA_V6'
  | 'SOLIDWORKS'
  | 'NX'
  | 'SOLIDEDGE'
  | 'INVENTOR'
  | 'CREO'
  | 'STEP'
  | 'IGES'
  | 'PARASOLID'

export type ReverseEngineeringSoftware = 'GEOMAGIC_DESIGN_X' | 'QUICKSURFACE' | 'POLYWORKS' | 'RHINO' | 'RHINO_MESHSURFACE' | 'OTHER'

export interface MeshProcessingTasks {
  errorCleaning: boolean
  smoothing: boolean
  coordinateAlignment: boolean
  dataOptimization: boolean
  watertight: boolean
  decimation: boolean
}

export interface RECadPostprocessing {
  strategy: REStrategy
  surfacingMethod: SurfacingMethod
  featureBasedModeling: boolean
  sketches2D: boolean
  drawingRequired: boolean
  toleranceAnalysis: boolean
  selectedCadFormats: CadOutputFormat[]
  meshProcessingTasks: MeshProcessingTasks
  reverseEngineeringSoftware: ReverseEngineeringSoftware[]
  reverseEngineeringSoftwareOther: string
  scanToCadPreparationNotes: string
  estimatedCadHours: number | null
  notes: string
}

// ─── Time Estimation Module ───────────────────────────────────────────────────

export type EstimationMode = 'auto' | 'manual'

export interface TimeEntry {
  label: string
  hours: number
  rate: number       // EUR / hour
}

export interface TimeEstimation {
  mode: EstimationMode
  currency: 'EUR' | 'USD' | 'CZK'
  preparationEntry: TimeEntry
  scanningEntry: TimeEntry
  meshProcessingEntry: TimeEntry
  cadEntry: TimeEntry
  inspectionEntry: TimeEntry
  reportingEntry: TimeEntry
  managementEntry: TimeEntry
  travelEntry: TimeEntry
  overhead: number   // percentage 0–100
  discount: number   // percentage 0–100
  vatRate: number    // percentage, 0 = without VAT
}

// ─── Deliverables Module ──────────────────────────────────────────────────────

export type MeshFormat = 'STL' | 'OBJ' | 'PLY' | 'E57' | 'FBX' | '3MF'
export type InspectionFormat = 'COLOR_MAP' | 'DIMENSION_REPORT_PDF' | 'GD_T' | 'FIRST_ARTICLE' | 'NOMINAL_ACTUAL'
export type Format2D = 'PDF_DRAWING' | 'DXF' | 'DWG' | 'TIFF'

export interface Deliverables {
  rawMeshFormats: MeshFormat[]
  optimizedMeshFormats: MeshFormat[]
  cadFormats: CadOutputFormat[]
  inspectionFormats: InspectionFormat[]
  formats2D: Format2D[]
  cloudUpload: boolean
  physicalMedia: boolean
  deliveryNotes: string
  deadline: string | null  // ISO date string
}

// ─── Native CAD Spec ──────────────────────────────────────────────────────────

export type CadSystem = 'NX' | 'SOLIDWORKS' | 'INVENTOR' | 'CATIA_V5' | 'CATIA_V6' | 'CREO' | 'SOLIDEDGE' | 'FUSION360'
export type DrawingStandard = 'ISO' | 'ANSI' | 'DIN' | 'custom'

export interface NativeCadSpec {
  required: boolean
  system: CadSystem | null
  version: string
  useCustomTemplates: boolean
  templateNotes: string
  drawingStandard: DrawingStandard
  customDrawingStandard: string
  sheetMetalRequired: boolean
  sheetMetalKFactor: number | null
  featureTreeRequired: boolean
  parametricRelations: boolean
  assemblyConstraints: boolean
  notes: string
}

// ─── Project ─────────────────────────────────────────────────────────────────

export type ProjectStatus = 'draft' | 'in_review' | 'approved' | 'completed' | 'archived'

export interface AuditEntry {
  id: string
  at: string
  action: string
  details: string
}

export interface ProjectRevision {
  version: number
  savedAt: string
  summary: string
  /** Missing on versions recorded before snapshots existed. */
  snapshot?: ProjectSnapshot
}

/** Project content at a point in time, without its own history. */
export type ProjectSnapshot = Omit<Project, 'revisions' | 'auditLog'>


export type WorkflowStage =
  | 'draft'
  | 'ready_for_review'
  | 'internal_review'
  | 'client_approval'
  | 'approved'
  | 'in_production'
  | 'delivered'
  | 'closed'

export interface ProjectApproval {
  id: string
  role: 'internal_reviewer' | 'client' | 'quality'
  name: string
  email: string
  status: 'pending' | 'approved' | 'rejected'
  decidedAt: string | null
  comment: string
}

export interface QualityChecklistItem {
  id: string
  area: 'project' | 'object' | 'mesh' | 'recad' | 'time' | 'deliverables' | 'nativecad'
  label: string
  completed: boolean
  required: boolean
}

export interface CloudDeliveryTarget {
  provider: 'onedrive' | 'google_drive' | 'dropbox' | 's3' | 'nas' | 'other'
  targetPath: string
  shareUrl: string
  expiresAt: string | null
}

export interface BusinessIntegrationSettings {
  crmSystem: string
  accountingSystem: string
  exportFormat: 'csv' | 'json' | 'xlsx'
}

export interface ComplianceSettings {
  confidentiality: 'public' | 'internal' | 'confidential' | 'nda'
  watermark: string
  lockAfterSignature: boolean
  invalidateSignaturesOnChange: boolean
}

export interface AdvancedProjectFeatures {
  workflowStage: WorkflowStage
  approvals: ProjectApproval[]
  checklist: QualityChecklistItem[]
  cloudDelivery: CloudDeliveryTarget
  businessIntegrations: BusinessIntegrationSettings
  compliance: ComplianceSettings
}

// ─── Scan Report ──────────────────────────────────────────────────────────────

export interface PartySignatures {
  realizatorSignature: string | null   // base64 PNG
  ziadatelSignature: string | null     // base64 PNG
  realizatorSignedAt: string | null
  ziadatelSignedAt: string | null
  realizatorSignerName: string
  ziadatelSignerName: string
}

export type ScanStandard = 'none' | 'vdi2634_1' | 'vdi2634_2' | 'vdi2634_3' | 'iso10360_8' | 'iso10360_13' | 'other'
export type AlignmentMethod = 'targets' | 'geometry' | 'best_fit' | 'datum' | 'none'
export type ScanConclusion = 'pending' | 'accepted' | 'accepted_with_reservations' | 'rejected'

export interface ScanMeasurement {
  id: string
  name: string
  unit: 'mm' | '°'
  nominal: number | null
  measured: number | null
  upper: number | null   // signed limit deviation, e.g. +0.1
  lower: number | null   // signed limit deviation, e.g. -0.1
}

export interface ScanFile {
  id: string
  name: string
  description: string
  size: number | null
  sha256: string
}

/** What the document says about the job; frozen when the report is signed. */
export interface ScanContext {
  protocolNumber: string
  title: string
  realizator: CompanyProfile | null
  ziadatel: CompanyProfile | null
  objects: Pick<ObjectSpec, 'name' | 'partNumber' | 'serialNumber' | 'material'>[]
}

/** Record of a finished scan – a document separate from the scope-of-work protocol. */
export interface ScanReport extends PartySignatures {
  createdAt: string
  scannedAt: string | null   // ISO date
  place: string
  operator: string
  scanningMethod: ScanningMethod
  scannerModel: string
  scannerSerial: string
  software: string
  accuracyMm: number | null
  standard: ScanStandard
  standardOther: string
  calibrationCertificate: string
  calibrationValidUntil: string | null   // ISO date
  temperatureC: number | null
  humidityPct: number | null
  surfacePrep: string
  scanCount: number | null
  resolutionMm: number | null
  alignmentMethod: AlignmentMethod
  alignmentErrorMm: number | null
  coveragePct: number | null
  triangleCount: number | null
  processNotes: string
  measurements: ScanMeasurement[]
  images: ObjectImage[]
  conclusion: ScanConclusion
  reservations: string
  files: ScanFile[]
  signedContext: ScanContext | null
}

export interface Project extends PartySignatures {
  id: string
  protocolNumber: string
  title: string
  status: ProjectStatus
  createdAt: string   // ISO date string
  updatedAt: string   // ISO date string
  realizator: CompanyProfile | null
  ziadatel: CompanyProfile | null
  objectSpec?: ObjectSpec        // legacy – migrated to objectSpecs on load
  objectSpecs: ObjectSpec[]
  meshAssessment: MeshAssessment
  reCadPostprocessing: RECadPostprocessing
  timeEstimation: TimeEstimation
  deliverables: Deliverables
  nativeCadSpec: NativeCadSpec
  internalNotes: string
  /** @deprecated one date for both parties, kept to read old projects */
  signedAt: string | null
  /** Version of the document the signatures belong to */
  signedVersion: number | null
  /** Content was changed while the signatures were kept (lock and invalidation both off) */
  modifiedAfterSigning: boolean
  startDate: string | null
  daysOff: string[]   // ISO dates skipped in the schedule (holidays, vacation)
  version: number
  auditLog: AuditEntry[]
  revisions: ProjectRevision[]
  advancedFeatures: AdvancedProjectFeatures
  scanReport: ScanReport | null
}

// ─── Project Templates ────────────────────────────────────────────────────────

export interface ProjectTemplate {
  id: string
  name: string
  description: string
  createdAt: string
  meshAssessment: MeshAssessment
  reCadPostprocessing: RECadPostprocessing
  timeEstimation: TimeEstimation
  deliverables: Deliverables
  nativeCadSpec: NativeCadSpec
}

// ─── App-level State ──────────────────────────────────────────────────────────

export type AppLanguage = 'sk' | 'en' | 'de'
export type AppThemeMode = 'light' | 'dark'

export interface AppSettings {
  language: AppLanguage
  themeMode: AppThemeMode
  defaultRealizatorId: string | null
  anthropicApiKey: string
}

// ─── File Format ──────────────────────────────────────────────────────────────

export interface ReprojFilePayload {
  version: string
  exportedAt: string
  project: Project
  companyProfiles: CompanyProfile[]
}

export interface BackupPayload {
  type: 'reveng-backup'
  version: string
  exportedAt: string
  projects: Project[]
  companyProfiles: CompanyProfile[]
  defaultRealizatorId: string | null
  templates: ProjectTemplate[]
}

export interface CompanyExportPayload {
  version: string
  exportedAt: string
  profiles: CompanyProfile[]
}
