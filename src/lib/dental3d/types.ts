// Tipos del visor dental 3D (módulo aislado: solo los usa src/components/dental3d).

export type Dental3dStudyKind = 'cbct' | 'stl';
export type Dental3dArch = 'upper' | 'lower' | 'both';
export type Dental3dReviewStatus = 'proposed' | 'confirmed' | 'rejected';
export type Dental3dJobStatus = 'queued' | 'running' | 'done' | 'failed';

export interface Dental3dVolumeGeometry {
  dims: [number, number, number];
  spacing: [number, number, number];
  origin: [number, number, number];
  direction: number[];
  /** 4x4 por filas: índice de vóxel (i, j, k) -> espacio del paciente (LPS, mm) */
  ijkToLps: number[];
  dtype: 'int16';
  valueRange: [number, number];
  window: { center: number; width: number };
  units: 'HU' | 'gris';
}

export interface Dental3dStlInfo {
  triangles: number;
  vertices: number;
  bounds: [number[], number[]];
  extentMm: number[];
  watertight: boolean;
  components: number;
  units: string;
  fdi: number | null;
  centroid: number[];
  /** FDI que trae el STL en los bytes de atributo (vacío si no está numerado) */
  labeledFdi?: number[];
  /** Orientación oclusal estimada: matriz 4x4 (por filas) del escáner al marco del paciente, centrada en las coronas */
  orientation?: { matrix: number[]; arch: 'upper' | 'lower'; archSource: string; biteSource: string; frontContrast: number } | null;
}

export interface Dental3dStudy {
  id: string;
  patientId: string;
  kind: Dental3dStudyKind;
  arch: Dental3dArch | null;
  label: string;
  originalName: string | null;
  fileCount: number;
  sizeBytes: number;
  createdAt: string;
  meta: {
    volume?: Dental3dVolumeGeometry;
    dicom?: { modality: string; manufacturer: string; model: string; seriesDescription: string; studyDate: string };
    extentMm?: number[];
    instances?: number;
    stl?: Dental3dStlInfo;
  };
}

export interface Dental3dLandmarkPair {
  moving: [number, number, number];
  fixed: [number, number, number];
  residualMm?: number;
}

export interface Dental3dRegistration {
  id: string;
  studyId: string;
  referenceStudyId: string;
  matrix: number[];
  method: 'manual' | 'auto' | 'identity';
  landmarks: Dental3dLandmarkPair[] | null;
  residualMm: number | null;
  perTooth: Dental3dToothResidual[] | null;
  status: Dental3dReviewStatus;
  createdAt: string;
}

export interface Dental3dToothResidual {
  fdi: number;
  rmsMm: number;
  p95Mm: number;
  points: number;
  flagged: boolean;
  reason?: string;
}

export interface Dental3dJob {
  id: string;
  studyId: string;
  operation: string;
  params: Record<string, unknown>;
  status: Dental3dJobStatus;
  result: Record<string, unknown> | null;
  error: string | null;
  engine: string | null;
  peakRssMb: number | null;
  queuedAt: string;
  startedAt: string | null;
  finishedAt: string | null;
}

export interface Dental3dToothGeometry {
  id: string;
  fdi: number;
  studyId: string;
  part: 'whole' | 'crown' | 'root';
  source: 'ai' | 'manual' | 'estimate';
  engine: string | null;
  voxelCount: number | null;
  volumeMm3: number | null;
  confidence: number | null;
  details: Record<string, unknown>;
  status: Dental3dReviewStatus;
}

export interface Dental3dStructureGeometry {
  id: string;
  structure: string;
  engine: string | null;
  voxelCount: number | null;
  confidence: number | null;
}

export interface Dental3dMeasurement {
  id: string;
  fdi: number;
  otherFdi: number | null;
  kind: string;
  level: string | null;
  valueMm: number;
  marginMm: number;
  confidence: 'high' | 'medium' | 'low';
  details: Record<string, unknown>;
}

export type Vec3 = [number, number, number];

export type Dental3dFindingKind =
  | 'caries' | 'deep_caries' | 'periapical_lesion' | 'impacted_tooth' | 'bone_loss' | 'nerve_proximity' | 'other';
export type Dental3dFindingStatus = 'pending' | 'confirmed' | 'rejected';

export interface Dental3dFindingLocation {
  /** En las coordenadas propias del estudio (LPS en un CBCT) */
  center: Vec3;
  radiusMm: number;
}

/** Hallazgo sobre la imagen, siempre de un diente y de un estudio. */
export interface Dental3dFinding {
  id: string;
  patientId: string;
  fdi: number;
  studyId: string;
  kind: Dental3dFindingKind;
  origin: 'manual' | 'measure' | 'ai';
  engine: string | null;
  /** Puntaje del modelo de IA: no es una probabilidad */
  score: number | null;
  /** Confianza de la medida de la que sale */
  confidence: 'high' | 'medium' | 'low' | null;
  valueMm: number | null;
  marginMm: number | null;
  location: Dental3dFindingLocation;
  note: string | null;
  status: Dental3dFindingStatus;
  createdBy: string | null;
  createdAt: string;
  reviewedBy: string | null;
  reviewedAt: string | null;
}

/** Lo que se puede corregir de un hallazgo */
export interface Dental3dFindingChanges {
  fdi?: number;
  kind?: Dental3dFindingKind;
  location?: Dental3dFindingLocation;
  note?: string | null;
}
