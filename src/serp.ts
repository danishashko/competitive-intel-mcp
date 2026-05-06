import type { SerpResult } from './types.js';

interface BrightDataSearchConfig {
  apiKey?: string;
  geoLocation?: string;
}

export class SerpEngine {
  private brightDataConfig: BrightDataSearchConfig;

  constructor() {
    this.brightDataConfig = {
      apiKey: process.env.BRIGHTDATA_API_KEY,
      geoLocation: process.env.BRIGHTDATA_GEO_LOCATION ?? 'us',
    };
  }

  async checkSerp(keyword: string, depth = 10): Promise<SerpResult[]> {
    if (this.brightDataConfig.apiKey) {
      return this.checkSerpBrightData(keyword, depth);
    }
    return this.demoSerp(keyword);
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
