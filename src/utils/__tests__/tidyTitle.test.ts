import { splitTitle, tidyTitle, tidyTrack } from '../tidyTitle';

describe('tidyTitle', () => {
  it.each([
    ['_Low_Tide__FULL_VIDEO_Song___(1)', undefined, 'Low Tide'],
    ['Tin Roof Club - Monsoon Radio 160k', 'Tin Roof Club', 'Monsoon Radio'],
    ['Glass (Preview)', undefined, 'Glass'],
    ['Orbit Lane - Night Bus Home (2024 Remaster) - 08', 'Orbit Lane', 'Night Bus Home (2024 Remaster)'],
    ['paper suns full song OFFICIAL', undefined, 'paper suns'],
    ['08 - Salt [Official Music Video].mp3', undefined, 'Salt'],
    ['Bihu Naam (Official Audio) 320kbps', undefined, 'Bihu Naam'],
  ])('cleans %s', (raw, artist, clean) => expect(tidyTitle(raw, artist)).toBe(clean));

  it.each([
    '99 Problems', '7 Rings', 'Video Killed the Radio Star', 'Song 2', 'Official Girl', 'Purple Rain (Live)',
    'Kiss Me More (feat. SZA)', '1999', 'Track 08', 'Music (Remix)',
  ])('leaves the real name %s alone', name => expect(tidyTitle(name)).toBe(name));

  it('never returns nothing', () => expect(tidyTitle('(Official Video)')).toBe('(Official Video)'));

  it('keeps the original beside the clean name, and is safe to run twice', () => {
    const once = tidyTrack({ name: 'Low_Tide (Official Video)', artist: 'The Slow Ferry' });
    expect(once).toEqual({ name: 'Low Tide', artist: 'The Slow Ferry', originalName: 'Low_Tide (Official Video)' });
    expect(tidyTrack(once)).toBe(once);
  });
});

describe('splitTitle', () => {
  it.each([
    ['Kiss Me More (feat. SZA)', 'Kiss Me More', 'feat. SZA'],
    ['Heroes - 2017 Remaster', 'Heroes', '2017 Remaster'],
    ['Sunflower ft. Swae Lee', 'Sunflower', 'ft. Swae Lee'],
    ['Low Tide', 'Low Tide', ''],
    ['(I Can’t Get No) Satisfaction', '(I Can’t Get No) Satisfaction', ''],
  ])('%s', (name, main, rest) => expect(splitTitle(name)).toEqual({ main, rest }));
});
