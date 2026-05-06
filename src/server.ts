import { Server } from '@modelcontextprotocol/sdk/server/index.js';
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import {
  CallToolRequestSchema,
  ListToolsRequestSchema,
} from '@modelcontextprotocol/sdk/types.js';
import { GraphStore } from './graph.js';
import { SerpEngine } from './serp.js';
import { Scraper } from './scraper.js';
import type { EntityType, RelationshipType } from './types.js';

export function createServer(): Server {
  const store = new GraphStore();
  const serp = new SerpEngine();
  const scraper = new Scraper();

  const server = new Server(
    {
      name: 'competitive-intel-mcp',
      version: '0.1.0',
    },
    {
      capabilities: {
        tools: {},
      },
    }
  );

  server.setRequestHandler(ListToolsRequestSchema, async () => {
    return {
      tools: [
        {
          name: 'competitive-intel_add_competitor',
          description: 'Register a competitor to track',
          inputSchema: {
            type: 'object',
            properties: {
              name: { type: 'string', description: 'Competitor name' },
              domain: { type: 'string', description: 'Primary domain' },
              notes: { type: 'string', description: 'Why track them' },
            },
            required: ['name', 'domain'],
          },
        },
        {
          name: 'competitive-intel_list_competitors',
          description: 'List all tracked competitors',
          inputSchema: {
            type: 'object',
            properties: {},
          },
        },
        {
          name: 'competitive-intel_add_topic',
          description: 'Add a keyword/topic to track in SERP rankings',
          inputSchema: {
            type: 'object',
            properties: {
              keyword: { type: 'string', description: 'Search query to track' },
            },
            required: ['keyword'],
          },
        },
        {
          name: 'competitive-intel_list_topics',
          description: 'List all tracked keywords/topics',
          inputSchema: {
            type: 'object',
            properties: {},
          },
        },
        {
          name: 'competitive-intel_check_serp',
          description: 'Fetch live Google SERP rankings for a keyword',
          inputSchema: {
            type: 'object',
            properties: {
              keyword: { type: 'string', description: 'Keyword to check' },
              depth: { type: 'number', description: 'Number of results', default: 10 },
            },
            required: ['keyword'],
          },
        },
        {
          name: 'competitive-intel_scrape_page',
          description: 'Scrape a competitor page for content extraction',
          inputSchema: {
            type: 'object',
            properties: {
              url: { type: 'string', description: 'Page URL to scrape' },
            },
            required: ['url'],
          },
        },
        {
          name: 'competitive-intel_store_entities',
          description: 'Store extracted entities into the knowledge graph',
          inputSchema: {
            type: 'object',
            properties: {
              competitor_name: { type: 'string', description: 'Competitor name' },
              entities: {
                type: 'array',
                items: {
                  type: 'object',
                  properties: {
                    name: { type: 'string' },
                    type: {
                      type: 'string',
                      enum: ['company', 'product', 'technology', 'person', 'concept', 'feature'],
                    },
                  },
                  required: ['name', 'type'],
                },
              },
              source_url: { type: 'string' },
            },
            required: ['competitor_name', 'entities'],
          },
        },
        {
          name: 'competitive-intel_link_entities',
          description: 'Create relationships between entities in the graph',
          inputSchema: {
            type: 'object',
            properties: {
              competitor_name: { type: 'string' },
              relationships: {
                type: 'array',
                items: {
                  type: 'object',
                  properties: {
                    source: { type: 'string' },
                    target: { type: 'string' },
                    type: {
                      type: 'string',
                      enum: ['uses', 'competes_with', 'mentions', 'partners_with', 'acquired', 'built_on', 'integrates_with'],
                    },
                  },
                  required: ['source', 'target', 'type'],
                },
              },
              source_url: { type: 'string' },
            },
            required: ['competitor_name', 'relationships'],
          },
        },
        {
          name: 'competitive-intel_query_graph',
          description: 'Search the competitive intelligence graph',
          inputSchema: {
            type: 'object',
            properties: {
              query: { type: 'string', description: 'Search term' },
            },
            required: ['query'],
          },
        },
        {
          name: 'competitive-intel_entity_neighbors',
          description: 'Get all entities connected to a given entity',
          inputSchema: {
            type: 'object',
            properties: {
              entity_name: { type: 'string' },
              competitor_name: { type: 'string' },
            },
            required: ['entity_name', 'competitor_name'],
          },
        },
        {
          name: 'competitive-intel_ranking_history',
          description: 'Get historical ranking data for a competitor on a keyword',
          inputSchema: {
            type: 'object',
            properties: {
              competitor_name: { type: 'string' },
              keyword: { type: 'string' },
            },
            required: ['competitor_name', 'keyword'],
          },
        },
        {
          name: 'competitive-intel_recent_changes',
          description: 'Get recent ranking changes across all competitors and topics',
          inputSchema: {
            type: 'object',
            properties: {},
          },
        },
        {
          name: 'competitive-intel_competitive_report',
          description: 'Generate a comprehensive competitive intelligence snapshot',
          inputSchema: {
            type: 'object',
            properties: {},
          },
        },
      ],
    };
  });

  server.setRequestHandler(CallToolRequestSchema, async (request) => {
    const { name, arguments: args } = request.params;

    switch (name) {
      case 'competitive-intel_add_competitor': {
        const { name: cName, domain, notes } = args as { name: string; domain: string; notes?: string };
        const competitor = store.addCompetitor(cName, domain, notes);
        return {
          content: [
            {
              type: 'text',
              text: `Competitor added: ${competitor.name} (${competitor.domain})\nID: ${competitor.id}`,
            },
          ],
        };
      }

      case 'competitive-intel_list_competitors': {
        const competitors = store.listCompetitors();
        if (competitors.length === 0) {
          return { content: [{ type: 'text', text: 'No competitors tracked yet.' }] };
        }
        const lines = competitors.map(
          (c) => `- ${c.name} (${c.domain}) — ${c.notes ?? 'No notes'} [${c.id}]`
        );
        return { content: [{ type: 'text', text: `${competitors.length} competitors tracked:\n\n${lines.join('\n')}` }] };
      }

      case 'competitive-intel_add_topic': {
        const { keyword } = args as { keyword: string };
        const topic = store.addTopic(keyword);
        return {
          content: [{ type: 'text', text: `Topic added: "${topic.keyword}"\nID: ${topic.id}` }],
        };
      }

      case 'competitive-intel_list_topics': {
        const topics = store.listTopics();
        if (topics.length === 0) {
          return { content: [{ type: 'text', text: 'No topics tracked yet.' }] };
        }
        const lines = topics.map((t) => `- "${t.keyword}" [${t.id}]`);
        return { content: [{ type: 'text', text: `${topics.length} topics tracked:\n\n${lines.join('\n')}` }] };
      }

      case 'competitive-intel_check_serp': {
        const { keyword, depth = 10 } = args as { keyword: string; depth?: number };
        const results = await serp.checkSerp(keyword, depth);
        const competitors = store.listCompetitors();
        const competitorDomains = competitors.map((c) => c.domain.toLowerCase());
        const foundCompetitors: string[] = [];

        const resultLines = results.slice(0, depth).map((r) => {
          const domainMatch = competitorDomains.find((d) => r.url.toLowerCase().includes(d));
          if (domainMatch) {
            const comp = competitors.find((c) => c.domain.toLowerCase() === domainMatch);
            if (comp && !foundCompetitors.includes(comp.name)) {
              foundCompetitors.push(comp.name);
            }
          }
          return `${r.position}. ${r.title}\n   ${r.url}\n   ${r.description}`;
        });

        store.addSerpSnapshot(keyword, results, foundCompetitors);

        for (const comp of competitors) {
          const position = results.find((r) => r.url.toLowerCase().includes(comp.domain.toLowerCase()))?.position ?? null;
          store.addRanking(comp.id, keyword, position);
        }

        return {
          content: [
            {
              type: 'text',
              text: `SERP results for "${keyword}":\n\nTop ${results.length}:\n${resultLines.join('\n\n')}\n\nTracked competitors found: ${foundCompetitors.length ? foundCompetitors.join(', ') : 'None'}`,
            },
          ],
        };
      }

      case 'competitive-intel_scrape_page': {
        const { url } = args as { url: string };
        const page = await scraper.scrapePage(url);
        return {
          content: [
            {
              type: 'text',
              text: `Scraped: ${url}\nTitle: ${page.title}\nContent:\n${page.content.slice(0, 4000)}${page.content.length > 4000 ? '\n\n... (truncated)' : ''}`,
            },
          ],
        };
      }

      case 'competitive-intel_store_entities': {
        const { competitor_name, entities, source_url } = args as {
          competitor_name: string;
          entities: Array<{ name: string; type: EntityType }>;
          source_url?: string;
        };
        const competitor = store.getCompetitorByName(competitor_name);
        if (!competitor) {
          return { content: [{ type: 'text', text: `Competitor "${competitor_name}" not found.` }], isError: true };
        }
        store.storeEntities(competitor.id, entities);
        return {
          content: [
            {
              type: 'text',
              text: `Stored ${entities.length} entities for ${competitor_name}:\n${entities.map((e) => `- ${e.type}: ${e.name}`).join('\n')}`,
            },
          ],
        };
      }

      case 'competitive-intel_link_entities': {
        const { competitor_name, relationships } = args as {
          competitor_name: string;
          relationships: Array<{ source: string; target: string; type: RelationshipType }>;
        };
        const competitor = store.getCompetitorByName(competitor_name);
        if (!competitor) {
          return { content: [{ type: 'text', text: `Competitor "${competitor_name}" not found.` }], isError: true };
        }
        store.linkEntities(competitor.id, relationships);
        return {
          content: [
            {
              type: 'text',
              text: `Stored ${relationships.length} relationships for ${competitor_name}:\n${relationships.map((r) => `- ${r.source} →[${r.type}]→ ${r.target}`).join('\n')}`,
            },
          ],
        };
      }

      case 'competitive-intel_query_graph': {
        const { query } = args as { query: string };
        const matches = store.queryGraph(query);
        if (matches.length === 0) {
          return { content: [{ type: 'text', text: `No matches for "${query}".` }] };
        }
        const lines = matches.map((m) => `[${m.type}] ${m.name}${m.domain ? ` — ${m.domain}` : ''}`);
        return { content: [{ type: 'text', text: `${matches.length} matches for "${query}":\n\n${lines.join('\n')}` }] };
      }

      case 'competitive-intel_entity_neighbors': {
        const { entity_name, competitor_name } = args as { entity_name: string; competitor_name: string };
        const competitor = store.getCompetitorByName(competitor_name);
        if (!competitor) {
          return { content: [{ type: 'text', text: `Competitor "${competitor_name}" not found.` }], isError: true };
        }
        const neighbors = store.getEntityNeighbors(competitor.id, entity_name);
        if (neighbors.length === 0) {
          return { content: [{ type: 'text', text: `No connections found for "${entity_name}" in ${competitor_name}'s graph.` }] };
        }
        const lines = neighbors.map((n) => `${n.source} →[${n.type}]→ ${n.target}`);
        return { content: [{ type: 'text', text: `Connections for "${entity_name}" in ${competitor_name}:\n\n${lines.join('\n')}` }] };
      }

      case 'competitive-intel_ranking_history': {
        const { competitor_name, keyword } = args as { competitor_name: string; keyword: string };
        const competitor = store.getCompetitorByName(competitor_name);
        if (!competitor) {
          return { content: [{ type: 'text', text: `Competitor "${competitor_name}" not found.` }], isError: true };
        }
        const history = store.getRankingHistory(competitor.id, keyword);
        if (history.length === 0) {
          return { content: [{ type: 'text', text: `No ranking data for ${competitor_name} on "${keyword}". Run check_serp first.` }] };
        }
        const lines = history.map((h) => `${h.checkedAt}: ${h.position === null ? 'Not ranked' : `#${h.position}`}`);
        return { content: [{ type: 'text', text: `Ranking history for ${competitor_name} on "${keyword}":\n\n${lines.join('\n')}` }] };
      }

      case 'competitive-intel_recent_changes': {
        const changes = store.getRecentChanges();
        if (changes.length === 0) {
          return { content: [{ type: 'text', text: 'No ranking changes yet. Run check_serp on the same keywords multiple times to see trends.' }] };
        }
        const up = changes.filter((c) => c.direction === 'up');
        const down = changes.filter((c) => c.direction === 'down');
        const steady = changes.filter((c) => c.direction === 'steady');

        const lines: string[] = [];
        if (up.length) lines.push(`📈 Moving UP (${up.length}):\n${up.map((c) => `- ${c.competitorName}: "${c.keyword}" #${c.position} (was #${c.previousPosition})`).join('\n')}`);
        if (down.length) lines.push(`📉 Moving DOWN (${down.length}):\n${down.map((c) => `- ${c.competitorName}: "${c.keyword}" #${c.position} (was #${c.previousPosition})`).join('\n')}`);
        if (steady.length) lines.push(`➡️ STEADY (${steady.length}):\n${steady.map((c) => `- ${c.competitorName}: "${c.keyword}" #${c.position} (was #${c.previousPosition})`).join('\n')}`);

        return { content: [{ type: 'text', text: `Competitive ranking changes:\n\n${lines.join('\n\n')}` }] };
      }

      case 'competitive-intel_competitive_report': {
        const report = store.generateReport();
        const lines = report.competitorProfiles.map(
          (p) => `${p.name} (${p.domain})\n  Entities: ${p.entityCount} | Relationships: ${p.relationshipCount} | Topics: ${p.topics.length ? p.topics.join(', ') : '(none)'}`
        );
        return {
          content: [
            {
              type: 'text',
              text: `COMPETITIVE INTELLIGENCE REPORT\nGenerated: ${new Date().toISOString()}\n\nTracking ${report.totalCompetitors} competitors across ${report.totalTopics} topics\nTotal entities: ${report.totalEntities} | Total relationships: ${report.totalRelationships}\n\n── Competitor Profiles ──\n${lines.join('\n\n')}`,
            },
          ],
        };
      }

      default:
        return {
          content: [{ type: 'text', text: `Unknown tool: ${name}` }],
          isError: true,
        };
    }
  });

  return server;
}

export async function runServer(): Promise<void> {
  const server = createServer();
  const transport = new StdioServerTransport();
  await server.connect(transport);
}
