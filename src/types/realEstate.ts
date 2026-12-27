export interface SparklinePoint {
  q: string;
  avg: number;
  n: number;
}

export interface ProjectKPI {
  mainPrice: string;
  count: number;
  range: string;
  parking: string;
  type1Title: string;
  type1Price: string;
  type2Title: string;
  type2Price: string;
}

export interface ProjectSummary {
  id: string;
  name: string;
  subName: string;
  city: string;
  district: string;
  address: string;
  coord: [number, number];
  color: string;
  theme: string;
  icon: string;
  tagText: string;
  url591: string;
  tolerance: number;
  kpi: ProjectKPI;
  dateSpan: string;
  latestDate: string;
  txCount: number;
  sparkline: SparklinePoint[];
}

export interface ProjectsMeta {
  projectCount: number;
  totalTransactions: number;
  dateRange: string;
  calibratedDate: string;
  projects: ProjectSummary[];
}

export interface Transaction {
  date: string;
  floor: string;
  unit: string;
  tower?: string;
  type: string;
  ping: number;
  price: string;
  parking: string;
  unitPrice: number;
  official_label?: string;
}

export interface CalcUnitConfig {
  basePrice: number;
  slope: number;
  ping: number;
  type: string;
  name: string;
  n?: number;
  avg?: number;
}

export interface OutlierItem {
  title: string;
  tag: string;
  tagClass: string;
  priceInfo: string;
  desc: string;
}

export interface LabelValueRow {
  label: string;
  val: string;
}

export interface ProjectDetail extends ProjectSummary {
  fullName?: string;
  minFloor: number;
  maxFloor: number;
  defaultFloor: number;
  defaultUnit: string;
  parkingEst: number;
  overviewAnalysis: LabelValueRow[];
  overviewTypes: LabelValueRow[];
  calcUnits: Record<string, CalcUnitConfig>;
  matrixHeaders: string[];
  matrixRows: string[][];
  outliers: OutlierItem[];
  specs: LabelValueRow[];
  transactions: Transaction[];
}

export interface CompareSpec {
  name: string;
  color: string;
  location: string;
  scale: string;
  units: string;
  transit: string;
  avgPrice: string;
  priceRange: string;
  totalRange: string;
  mainTypes: string;
  summary: string;
}

export interface Landmark {
  name: string;
  coord: [number, number];
  desc: string;
}

export type DeviationCategory = 'NORMAL' | 'GREEN' | 'RED';

export interface DeviationResult {
  diffPct: number;
  category: DeviationCategory;
  tier: 'normal' | 'green-1' | 'green-2' | 'green-3' | 'red-1' | 'red-2' | 'red-3';
  label: string;
  shortLabel: string;
}

export interface QuarterStat {
  key: string;
  short: string;
  label: string;
  year: number;
  quarter: number;
  count: number;
  avgPrice: number;
  meanDev: number;
  diffPp: number | null;
  sigma: number;
  matchRate: number;
}

export type TabId = 'overview' | 'transactions' | 'calculator' | 'outliers' | 'compare' | 'specs';
