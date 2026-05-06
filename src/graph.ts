import { readFileSync, writeFileSync, existsSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { homedir } from 'node:os';
import { randomUUID } from 'node:crypto';
import type {
  Competitor,
  Topic,
  Entity,
  Relationship,
  CompetitorGraph,
  SerpResult,
  SerpSnapshot,
  RankingEntry,
  Store,
} from './types.js';

const DATA_DIR = join(homedir(), '.competitive-intel-mcp');
const STORE_PATH = join(DATA_DIR, 'store.json');

function ensureDataDir(): void {
  if (!existsSync(DATA_DIR)) {
    mkdirSync(DATA_DIR, { recursive: true });
  }
}

function loadStore(): Store {
  ensureDataDir();
  if (!existsSync(STORE_PATH)) {
    return {
      competitors: [],
      topics: [],
      graphs: {},
      serpSnapshots: [],
      rankings: [],
    };
  }
  return JSON.parse(readFileSync(STORE_PATH, 'utf-8')) as Store;
}

function saveStore(store: Store): void {
  ensureDataDir();
  writeFileSync(STORE_PATH, JSON.stringify(store, null, 2));
}

export class GraphStore {
  private store: Store;

  constructor() {
    this.store = loadStore();
  }

  private persist(): void {
    saveStore(this.store);
  }

  // Competitors
  addCompetitor(name: string, domain: string, notes?: string): Competitor {
    const competitor: Competitor = {
      id: randomUUID(),
      name,
      domain,
      notes,
      createdAt: new Date().toISOString(),
    };
    this.store.competitors.push(competitor);
    this.persist();
    return competitor;
  }

  listCompetitors(): Competitor[] {
    return this.store.competitors;
  }

  getCompetitor(id: string): Competitor | undefined {
    return this.store.competitors.find((c) => c.id === id);
  }

  getCompetitorByName(name: string): Competitor | undefined {
    return this.store.competitors.find(
      (c) => c.name.toLowerCase() === name.toLowerCase()
    );
  }

  getCompetitorByDomain(domain: string): Competitor | undefined {
    return this.store.competitors.find(
      (c) => c.domain.toLowerCase() === domain.toLowerCase()
    );
  }

  removeCompetitor(id: string): boolean {
    const idx = this.store.competitors.findIndex((c) => c.id === id);
    if (idx === -1) return false;
    this.store.competitors.splice(idx, 1);
    delete this.store.graphs[id];
    this.persist();
    return true;
  }

  // Topics
  addTopic(keyword: string): Topic {
    const topic: Topic = {
      id: randomUUID(),
      keyword,
      createdAt: new Date().toISOString(),
    };
    this.store.topics.push(topic);
    this.persist();
    return topic;
  }

  listTopics(): Topic[] {
    return this.store.topics;
  }

  getTopic(id: string): Topic | undefined {
    return this.store.topics.find((t) => t.id === id);
  }

  getTopicByKeyword(keyword: string): Topic | undefined {
    return this.store.topics.find(
      (t) => t.keyword.toLowerCase() === keyword.toLowerCase()
    );
  }

  removeTopic(id: string): boolean {
    const idx = this.store.topics.findIndex((t) => t.id === id);
    if (idx === -1) return false;
    this.store.topics.splice(idx, 1);
    this.persist();
    return true;
  }

  // Entities
  storeEntities(competitorId: string, entities: Entity[]): void {
    if (!this.store.graphs[competitorId]) {
      this.store.graphs[competitorId] = {
        competitorId,
        entities: [],
        relationships: [],
      };
    }
    const graph = this.store.graphs[competitorId];
    for (const entity of entities) {
      if (!graph.entities.find((e) => e.name === entity.name && e.type === entity.type)) {
        graph.entities.push(entity);
      }
    }
    this.persist();
  }

  linkEntities(competitorId: string, relationships: Relationship[]): void {
    if (!this.store.graphs[competitorId]) {
      this.store.graphs[competitorId] = {
        competitorId,
        entities: [],
        relationships: [],
      };
    }
    const graph = this.store.graphs[competitorId];
    for (const rel of relationships) {
      const exists = graph.relationships.find(
        (r) => r.source === rel.source && r.target === rel.target && r.type === rel.type
      );
      if (!exists) {
        graph.relationships.push(rel);
      }
    }
    this.persist();
  }

  getGraph(competitorId: string): CompetitorGraph | undefined {
    return this.store.graphs[competitorId];
  }

  queryGraph(query: string): Array<{ type: 'competitor' | 'entity'; name: string; domain?: string }> {
    const results: Array<{ type: 'competitor' | 'entity'; name: string; domain?: string }> = [];
    const q = query.toLowerCase();

    for (const c of this.store.competitors) {
      if (c.name.toLowerCase().includes(q) || c.domain.toLowerCase().includes(q)) {
        results.push({ type: 'competitor', name: c.name, domain: c.domain });
      }
    }

    for (const [competitorId, graph] of Object.entries(this.store.graphs)) {
      const competitor = this.getCompetitor(competitorId);
      for (const e of graph.entities) {
        if (e.name.toLowerCase().includes(q)) {
          results.push({
            type: 'entity',
            name: `${e.name} (${e.type}) — ${competitor?.name ?? 'unknown'}`,
          });
        }
      }
    }

    return results;
  }

  getEntityNeighbors(competitorId: string, entityName: string): Array<{ source: string; target: string; type: string }> {
    const graph = this.store.graphs[competitorId];
    if (!graph) return [];
    return graph.relationships.filter(
      (r) => r.source === entityName || r.target === entityName
    );
  }

  // SERP
  addSerpSnapshot(keyword: string, results: SerpResult[], competitorsFound: string[]): SerpSnapshot {
    const snapshot: SerpSnapshot = {
      id: randomUUID(),
      keyword,
      checkedAt: new Date().toISOString(),
      results,
      competitorsFound,
    };
    this.store.serpSnapshots.push(snapshot);
    this.persist();
    return snapshot;
  }

  listSerpSnapshots(keyword?: string): SerpSnapshot[] {
    if (keyword) {
      return this.store.serpSnapshots.filter(
        (s) => s.keyword.toLowerCase() === keyword.toLowerCase()
      );
    }
    return this.store.serpSnapshots;
  }

  addRanking(competitorId: string, keyword: string, position: number | null): RankingEntry {
    const entry: RankingEntry = {
      competitorId,
      keyword,
      position,
      checkedAt: new Date().toISOString(),
    };
    this.store.rankings.push(entry);
    this.persist();
    return entry;
  }

  getRankingHistory(competitorId: string, keyword: string): RankingEntry[] {
    return this.store.rankings.filter(
      (r) => r.competitorId === competitorId && r.keyword.toLowerCase() === keyword.toLowerCase()
    );
  }

  getRecentChanges(): Array<{
    competitorName: string;
    keyword: string;
    position: number | null;
    previousPosition: number | null;
    direction: 'up' | 'down' | 'steady';
  }> {
    const changes: Array<{
      competitorName: string;
      keyword: string;
      position: number | null;
      previousPosition: number | null;
      direction: 'up' | 'down' | 'steady';
    }> = [];

    const competitorMap = new Map(this.store.competitors.map((c) => [c.id, c.name]));

    for (const c of this.store.competitors) {
      for (const t of this.store.topics) {
        const history = this.getRankingHistory(c.id, t.keyword);
        if (history.length >= 2) {
          const current = history[history.length - 1];
          const previous = history[history.length - 2];
          let direction: 'up' | 'down' | 'steady' = 'steady';
          if ((current.position ?? 999) < (previous.position ?? 999)) direction = 'up';
          else if ((current.position ?? 999) > (previous.position ?? 999)) direction = 'down';

          changes.push({
            competitorName: competitorMap.get(c.id) ?? c.id,
            keyword: t.keyword,
            position: current.position,
            previousPosition: previous.position,
            direction,
          });
        }
      }
    }

    return changes;
  }

  generateReport(): {
    totalCompetitors: number;
    totalTopics: number;
    totalEntities: number;
    totalRelationships: number;
    competitorProfiles: Array<{
      name: string;
      domain: string;
      entityCount: number;
      relationshipCount: number;
      topics: string[];
    }>;
  } {
    const competitorProfiles = this.store.competitors.map((c) => {
      const graph = this.store.graphs[c.id];
      const topics = new Set<string>();
      for (const r of this.store.rankings) {
        if (r.competitorId === c.id && r.position !== null) {
          topics.add(r.keyword);
        }
      }
      return {
        name: c.name,
        domain: c.domain,
        entityCount: graph?.entities.length ?? 0,
        relationshipCount: graph?.relationships.length ?? 0,
        topics: Array.from(topics),
      };
    });

    const totalEntities = Object.values(this.store.graphs).reduce(
      (sum, g) => sum + g.entities.length,
      0
    );
    const totalRelationships = Object.values(this.store.graphs).reduce(
      (sum, g) => sum + g.relationships.length,
      0
    );

    return {
      totalCompetitors: this.store.competitors.length,
      totalTopics: this.store.topics.length,
      totalEntities,
      totalRelationships,
      competitorProfiles,
    };
  }
}
