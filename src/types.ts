export interface Point { period: string; value: number; flag?: string; source?: number }
export interface Series { name: string; points: Point[] }
export interface Source { label: string; url: string; snapshot?: string }
export interface Metric {
  id: string; title: string; category: string; unit: string; decimals: number;
  frequency: string; question: string; description: string; caveat: string;
  sources: Source[]; series: Series[]; collection?: string; shortHistory?: boolean;
}
export interface Dataset { collectedAt: string; generatedAt: string; metrics: Metric[] }
