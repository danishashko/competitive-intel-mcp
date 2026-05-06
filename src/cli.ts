#!/usr/bin/env node
import { program } from 'commander';
import { runServer } from './server.js';
import { GraphStore } from './graph.js';
import { SerpEngine } from './serp.js';
import { Scraper } from './scraper.js';

program
  .name('competitive-intel-mcp')
  .description('Competitive Intelligence MCP Server')
  .version('0.1.0');

program
  .command('server')
  .description('Start the MCP server (stdio transport)')
  .action(async () => {
    await runServer();
  });

program
  .command('add-competitor')
  .description('Add a competitor')
  .requiredOption('-n, --name <name>', 'Competitor name')
  .requiredOption('-d, --domain <domain>', 'Primary domain')
  .option('--notes <notes>', 'Notes')
  .action((options) => {
    const store = new GraphStore();
    const c = store.addCompetitor(options.name, options.domain, options.notes);
    console.log(`Added: ${c.name} (${c.domain}) [${c.id}]`);
  });

program
  .command('list-competitors')
  .description('List tracked competitors')
  .action(() => {
    const store = new GraphStore();
    const list = store.listCompetitors();
    if (list.length === 0) {
      console.log('No competitors tracked.');
      return;
    }
    list.forEach((c) => {
      console.log(`${c.name}\t${c.domain}\t${c.notes ?? ''}`);
    });
  });

program
  .command('add-topic')
  .description('Add a keyword/topic to track')
  .requiredOption('-k, --keyword <keyword>', 'Keyword')
  .action((options) => {
    const store = new GraphStore();
    const t = store.addTopic(options.keyword);
    console.log(`Added topic: "${t.keyword}" [${t.id}]`);
  });

program
  .command('list-topics')
  .description('List tracked topics')
  .action(() => {
    const store = new GraphStore();
    const list = store.listTopics();
    if (list.length === 0) {
      console.log('No topics tracked.');
      return;
    }
    list.forEach((t) => console.log(`- "${t.keyword}"`));
  });

program
  .command('check-serp')
  .description('Check SERP for a keyword')
  .requiredOption('-k, --keyword <keyword>', 'Keyword')
  .option('--depth <depth>', 'Number of results', '10')
  .action(async (options) => {
    const serp = new SerpEngine();
    const results = await serp.checkSerp(options.keyword, parseInt(options.depth, 10));
    results.forEach((r) => {
      console.log(`${r.position}. ${r.title}`);
      console.log(`   ${r.url}`);
      console.log(`   ${r.description}`);
      console.log();
    });
  });

program
  .command('scrape')
  .description('Scrape a page')
  .requiredOption('-u, --url <url>', 'URL to scrape')
  .action(async (options) => {
    const scraper = new Scraper();
    const page = await scraper.scrapePage(options.url);
    console.log(`Title: ${page.title}`);
    console.log(page.content);
  });

program
  .command('report')
  .description('Generate competitive report')
  .action(() => {
    const store = new GraphStore();
    const report = store.generateReport();
    console.log(`Competitors: ${report.totalCompetitors}`);
    console.log(`Topics: ${report.totalTopics}`);
    console.log(`Entities: ${report.totalEntities}`);
    console.log(`Relationships: ${report.totalRelationships}`);
    console.log('\nProfiles:');
    report.competitorProfiles.forEach((p) => {
      console.log(`- ${p.name} (${p.domain}) — ${p.entityCount} entities, ${p.relationshipCount} relationships`);
    });
  });

program.parse();
