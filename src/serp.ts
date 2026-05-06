import type { SerpResult } from './types.js';

interface BrightDataSearchConfig {
  apiKey?: string;
  geoLocation?: string;
}

interface DataForSeoConfig {
  login?: string;
  password?: string;
}

export class SerpEngine {
  private brightDataConfig: BrightDataSearchConfig;
  private dataForSeoConfig: DataForSeoConfig;

  constructor() {
    this.brightDataConfig = {
      apiKey: process.env.BRIGHTDATA_API_KEY,
      geoLocation: process.env.BRIGHTDATA_GEO_LOCATION ?? 'us',
    };
    this.dataForSeoConfig = {
      login: process.env.DATAFORSEO_LOGIN,
      password: process.env.DATAFORSEO_PASSWORD,
    };
  }

  async checkSerp(keyword: string, depth = 10): Promise<SerpResult[]> {
    // Prefer DataForSEO if credentials available, else Bright Data, else demo mode
    if (this.dataForSeoConfig.login && this.dataForSeoConfig.password) {
      return this.checkSerpDataForSeo(keyword, depth);
    }
    if (this.brightDataConfig.apiKey) {
      return this.checkSerpBrightData(keyword, depth);
    }
    return this.demoSerp(keyword);
  }

  private async checkSerpDataForSeo(keyword: string, depth: number): Promise<SerpResult[]> {
    const url = 'https://api.dataforseo.com/v3/serp/google/organic/live/advanced';
    const body = JSON.stringify([{
      keyword,
      location_code: 2840, // US
      language_code: 'en',
      depth,
      device: 'desktop',
    }]);

    const auth = Buffer.from(`${this.dataForSeoConfig.login}:${this.dataForSeoConfig.password}`).toString('base64');

    const res = await fetch(url, {
      method: 'POST',
      headers: {
        'Authorization': `Basic ${auth}`,
        'Content-Type': 'application/json',
      },
      body,
    });

    if (!res.ok) {
      throw new Error(`DataForSEO SERP error: ${res.status} ${res.statusText}`);
    }

    const json = (await res.json()) as Record<string, unknown>;
    const tasks = (json.tasks as unknown[]) ?? [];
    const items: SerpResult[] = [];

    for (const task of tasks) {
      const t = task as Record<string, unknown>;
      const result = (t.result as Record<string, unknown>[])?.[0];
      if (!result) continue;
      for (const item of (result.items as Record<string, unknown>[]) ?? []) {
        if (item.type === 'organic' && item.rank_group) {
          items.push({
            position: item.rank_group as number,
            title: (item.title as string) ?? '',
            url: (item.url as string) ?? '',
            description: (item.description as string) ?? '',
          });
        }
      }
    }

    return items;
  }

  private async checkSerpBrightData(keyword: string, depth: number): Promise<SerpResult[]> {
    const url = `https://api.brightdata.com/request?brd_json=1&country=${this.brightDataConfig.geoLocation}&num=${depth}&q=${encodeURIComponent(keyword)}`;

    const res = await fetch(url, {
      headers: {
        'Authorization': `Bearer ${this.brightDataConfig.apiKey}`,
      },
    });

    if (!res.ok) {
      throw new Error(`Bright Data SERP error: ${res.status} ${res.statusText}`);
    }

    const json = (await res.json()) as Record<string, unknown>;
    const items: SerpResult[] = [];

    for (const item of (json.organic as Record<string, unknown>[]) ?? []) {
      items.push({
        position: item.rank as number,
        title: (item.title as string) ?? '',
        url: (item.link as string) ?? '',
        description: (item.snippet as string) ?? '',
      });
    }

    return items;
  }

  private demoSerp(keyword: string): SerpResult[] {
    // Demo mode: return simulated results
    return [
      {
        position: 1,
        title: `Best ${keyword} in 2026 — Top Guide`,
        url: 'https://example.com/guide-1',
        description: `Comprehensive guide covering ${keyword} tools and strategies.`,
      },
      {
        position: 2,
        title: `${keyword} Tools Compared`,
        url: 'https://example.com/compare',
        description: `Side-by-side comparison of leading ${keyword} solutions.`,
      },
      {
        position: 3,
        title: `What is ${keyword}? — Explained`,
        url: 'https://example.com/explained',
        description: `Deep dive into ${keyword} concepts and best practices.`,
      },
    ];
  }
}
