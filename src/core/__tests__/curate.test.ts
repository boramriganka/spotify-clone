import { Track } from '../../providers/types';

jest.mock('../../providers', () => ({ musicService: {} }));
// eslint-disable-next-line import/first
import { curate } from '../crates';

const t = (id: string, name: string, extra: Partial<Track> = {}): Track => ({
  id, name, artist: id, album: name, duration: 200, image: 'https://host/150x150.jpg', playability: 'full', provider: 'audius', type: 'track', ...extra,
});

describe('curate', () => {
  it('leaves out uploads that are not songs', () => {
    const kept = curate([
      t('a', 'Club Sounds Vol.17'), t('b', 'Top Songs Travis Scott Best Of playlist 2021'), t('c', 'Radio Mix 001', { duration: 3396 }),
      t('d', 'Honey'), t('e', 'Tick', { duration: 12 }), t('f', 'Blank', { image: 'https://via.placeholder.com/150' }),
    ]);
    expect(kept.map(k => k.name)).toEqual(['Honey']);
  });
  it('opens on a name that fills a wall, and keeps the rest in order', () => {
    const kept = curate([t('a', 'Need Somebody (feat. Georgie O’Brien)'), t('b', 'A Voicemail From Houston'), t('c', 'Arrival'), t('d', 'Neutral')]);
    expect(kept.map(k => k.id)).toEqual(['c', 'a', 'b', 'd']);
  });
  it('does not let one artist fill the crate', () => {
    expect(curate(['1', '2', '3', '4'].map(n => t(n, `Song ${n}`, { artist: 'Same' })))).toHaveLength(2);
  });
});
