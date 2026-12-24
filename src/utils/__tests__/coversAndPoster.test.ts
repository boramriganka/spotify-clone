import { coverAt, coverSources } from '../covers';
import { clock, spoken } from '../time';
import { posterLines, stretchFor } from '../poster';

describe('coverAt', () => {
  it('asks iTunes for the size shown', () =>
    expect(coverAt('https://a.mzstatic.com/x/600x600bb.jpg', 44, 2)).toBe('https://a.mzstatic.com/x/100x100bb.jpg'));
  it('asks Audius for more than its 150px default when the cover is large', () =>
    expect(coverAt('https://node/content/abc/150x150.jpg', 430, 2)).toBe('https://node/content/abc/1000x1000.jpg'));
  it('uses a width Jamendo serves', () =>
    expect(coverAt('https://usercontent.jamendo.com?type=album&id=1&width=300', 90, 2)).toBe('https://usercontent.jamendo.com?type=album&id=1&width=200'));
  it('treats a stand-in as no cover', () => expect(coverAt('https://via.placeholder.com/150', 90)).toBeNull());
  it('knows where else to look when a host is down', () => expect(coverSources({ image: 'https://down/content/x/150x150.jpg', mirrors: ['https://up', 'https://also/'] }, 300, 1)).toEqual([
    'https://down/content/x/480x480.jpg', 'https://up/content/x/480x480.jpg', 'https://also/content/x/480x480.jpg', 'https://down/content/x/150x150.jpg']));
  it('leaves an unknown address alone', () => expect(coverAt('https://x.y/z.png', 90)).toBe('https://x.y/z.png'));
});

describe('poster', () => {
  it('sets each short word on its own line', () => expect(posterLines('Low Tide')).toEqual(['Low', 'Tide']));
  it('keeps the block even', () => expect(posterLines('The Dark Side of the Moon')).toHaveLength(3));
  it('never drops a word', () => {
    const long = 'a very long name that somebody typed in one breath with no thought for posters at all';
    expect(posterLines(long).join(' ')).toBe(long);
  });
  it('narrows as words get longer', () => {
    expect(stretchFor('Low')).toBe(125);
    expect(stretchFor('Supercalifragilistic')).toBe(62);
    expect(stretchFor('Monsoon')).toBeLessThan(stretchFor('Glass'));
  });
});

describe('time', () => {
  it('writes clocks', () => { expect(clock(192)).toBe('3:12'); expect(clock(3725)).toBe('1:02:05'); expect(clock(NaN)).toBe('0:00'); });
  it('writes sentences', () => { expect(spoken(192)).toBe('3 minutes 12 seconds'); expect(spoken(60)).toBe('1 minute'); });
});
