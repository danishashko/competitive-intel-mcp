export class Scraper {
  private apiKey?: string;

  constructor() {
    this.apiKey = process.env.BRIGHTDATA_API_KEY;
  }

  async scrapePage(url: string): Promise<{ title: string; content: string; links: string[] }> {
    if (this.apiKey) {
      return this.scrapeBrightData(url);
    }
    return this.scrapeDemo(url);
  }

  private async scrapeBrightData(url: string): Promise<{ title: string; content: string; links: string[] }> {
    const apiUrl = `https://api.brightdata.com/request?brd_json=1&url=${encodeURIComponent(url)}`;

    const res = await fetch(apiUrl, {
      headers: {
        'Authorization': `Bearer ${this.apiKey}`,
      },
    });

    if (!res.ok) {
      throw new Error(`Bright Data scrape error: ${res.status} ${res.statusText}`);
    }

    const json = (await res.json()) as Record<string, unknown>;
    return {
      title: (json.title as string) ?? '',
      content: (json.content as string) ?? (json.markdown as string) ?? '',
      links: (json.links as string[]) ?? [],
    };
  }

  private scrapeDemo(url: string): { title: string; content: string; links: string[] } {
    return {
      title: `Demo page for ${url}`,
      content: `This is demo mode. Set BRIGHTDATA_API_KEY to scrape real pages.\n\nURL: ${url}`,
      links: [],
    };
  }
}
