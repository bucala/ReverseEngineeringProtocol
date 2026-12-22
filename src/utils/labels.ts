import type { CadOutputFormat, CadSystem, Format2D, ReverseEngineeringSoftware } from '@/types'

/** Product names – the same in every language. */
export const CAD_FORMAT_LABELS: Record<CadOutputFormat, string> = {
  CATIA_V5: 'CATIA V5',
  CATIA_V6: 'CATIA V6',
  SOLIDWORKS: 'SolidWorks',
  NX: 'Siemens NX',
  SOLIDEDGE: 'Solid Edge',
  INVENTOR: 'Inventor',
  CREO: 'PTC Creo',
  STEP: 'STEP (.stp)',
  IGES: 'IGES (.igs)',
  PARASOLID: 'Parasolid (.x_t)',
}

export const CAD_SYSTEM_LABELS: Record<CadSystem, string> = {
  NX: 'Siemens NX',
  SOLIDWORKS: 'SolidWorks',
  INVENTOR: 'Autodesk Inventor',
  CATIA_V5: 'CATIA V5',
  CATIA_V6: 'CATIA V6 / 3DEXPERIENCE',
  CREO: 'PTC Creo',
  SOLIDEDGE: 'Solid Edge',
  FUSION360: 'Autodesk Fusion 360',
}

export const RE_SOFTWARE_LABELS: Record<Exclude<ReverseEngineeringSoftware, 'OTHER'>, string> = {
  GEOMAGIC_DESIGN_X: 'Geomagic Design X',
  QUICKSURFACE: 'QUICKSURFACE',
  POLYWORKS: 'PolyWorks',
  RHINO: 'Rhino',
  RHINO_MESHSURFACE: 'Rhino + Meshsurface',
}

export const FORMAT_2D_LABELS: Record<Format2D, string> = {
  PDF_DRAWING: 'PDF', DXF: 'DXF', DWG: 'DWG', TIFF: 'TIFF',
}
