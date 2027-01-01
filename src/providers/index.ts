import { AudiusProvider } from './AudiusProvider';
import { JamendoProvider } from './JamendoProvider';
import { iTunesProvider } from './iTunesProvider';
import { MusicProvider, Track, MediaItem } from './types';
import { tidyTrack } from '../utils/tidyTitle';

export interface ProviderCheck { name: string; answered: boolean; ms: number; songs: number }

const CHECK_TIMEOUT_MS = 8000;
const REMEMBER_MS = 10 * 60 * 1000;

class MusicService {
  private providers: MusicProvider[];
  private audius = new AudiusProvider();

  constructor() {
    this.providers = [
      this.audius,
      new JamendoProvider(),
      new iTunesProvider()
    ];
  }

  // Apple allows about twenty questions a minute, and people type, go back and type again.
  private asked = new Map<string, { at: number; answer: Promise<MediaItem[]> }>();

  search(query: string): Promise<MediaItem[]> {
    const key = query.trim().toLowerCase();
    const known = this.asked.get(key);
    if (known && Date.now() - known.at < REMEMBER_MS) return known.answer;
    const answer = this.ask(query);
    this.asked.set(key, { at: Date.now(), answer });
    // Silence is not an answer worth keeping.
    answer.then(found => { if (!found.length) this.asked.delete(key); }, () => this.asked.delete(key));
    return answer;
  }

  private async ask(query: string): Promise<MediaItem[]> {
    const results = await Promise.allSettled([
      this.providers[0].searchTracks(query), // Audius
      this.providers[1].searchTracks(query), // Jamendo
      this.providers[2].searchTracks(query), // iTunes
    ]);

    const audiusTracks = results[0].status === 'fulfilled' ? results[0].value : [];
    const jamendoTracks = results[1].status === 'fulfilled' ? results[1].value : [];
    const itunesTracks = results[2].status === 'fulfilled' ? results[2].value : [];

    // Prioritize Audius, then Jamendo, then iTunes
    // We also want to interleave them a bit but keep Audius/Jamendo mostly at top
    const combined: MediaItem[] = [];

    // Add all Audius
    combined.push(...audiusTracks);
    // Add all Jamendo
    combined.push(...jamendoTracks);
    // Add iTunes as fallback
    combined.push(...itunesTracks);

    // Adapters stay as they are. Names are cleaned here, once, on the way in.
    return combined
      .filter(item => item.type !== 'track' || item.playability !== 'unavailable')
      .map(item => (item.type === 'track' ? tidyTrack(item) : item));
  }

  async trending(path: '/tracks/trending' | '/tracks/trending/underground', genre?: string): Promise<Track[]> {
    return (await this.audius.trending(path, genre)).filter(t => t.playability === 'full').map(tidyTrack);
  }

  async searchTracks(query: string): Promise<Track[]> {
    return (await this.search(query)).filter((i): i is Track => i.type === 'track');
  }

  /** Ask every source the same small question and time the answer. */
  checkProviders(): Promise<ProviderCheck[]> {
    return Promise.all(this.providers.map(async provider => {
      const start = performance.now();
      const songs = await Promise.race([
        provider.searchTracks('love').then(found => found.length).catch(() => 0),
        new Promise<number>(resolve => setTimeout(() => resolve(0), CHECK_TIMEOUT_MS)),
      ]);
      return { name: provider.name, answered: songs > 0, ms: Math.round(performance.now() - start), songs };
    }));
  }

  async getTrack(id: string): Promise<Track | null> {
    for (const provider of this.providers) {
      if (id.startsWith(provider.name)) {
        return await provider.getTrack(id);
      }
    }
    return null;
  }

  async getStreamUrl(track: Track): Promise<string | null> {
    if (track.streamUrl) return track.streamUrl;
    if (track.previewUrl) return track.previewUrl;

    for (const provider of this.providers) {
      if (track.id.startsWith(provider.name)) {
        return await provider.getStreamUrl(track.id);
      }
    }
    return null;
  }
}

export const musicService = new MusicService();
