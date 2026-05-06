export type EntityType = 'company' | 'product' | 'technology' | 'person' | 'concept' | 'feature';

export type RelationshipType = 'uses' | 'competes_with' | 'mentions' | 'partners_with' | 'acquired' | 'built_on' | 'integrates_with';

export interface Competitor {
  id: string;
  name: string;
  domain: string;
  notes?: string;
  createdAt: string;
}

export interface Topic {
  id: string;
  keyword: string;
  createdAt: string;
}

export interface Entity {
  name: string;
  type: EntityType;
}

export interface Relationship {
  source: string;
  target: string;
  type: RelationshipType;
}

export interface CompetitorGraph {
  competitorId: string;
  entities: Entity[];
  relationships: Relationship[];
}

export interface SerpResult {
  position: number;
  title: string;
  url: string;
  description: string;
}

export interface SerpSnapshot {
  id: string;
  keyword: string;
  checkedAt: string;
  results: SerpResult[];
  competitorsFound: string[];
}

export interface RankingEntry {
  competitorId: string;
  keyword: string;
  position: number | null;
  checkedAt: string;
}

export interface Store {
  competitors: Competitor[];
  topics: Topic[];
  graphs: Record<string, CompetitorGraph>;
  serpSnapshots: SerpSnapshot[];
  rankings: RankingEntry[];
}
