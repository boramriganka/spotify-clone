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
    // Seen on Audius, December 2026
    ['_Abhi_Toh_Party_Shuru_Hui_Hai__FULL_VIDEO_Song___Khoobsurat___Badshah___Aast (1)', undefined, 'Abhi Toh Party Shuru Hui Hai | Khoobsurat | Badshah | Aast'],
    ['Jibon_Manei_To_Jontrona___Gamcha_Palash_2018___Bangla_New_Folk_Video_Song___Full_HD(128k)', undefined, 'Jibon Manei To Jontrona | Gamcha Palash 2018 | Bangla New Folk Video Song'],
    ['Assamese_ringtone____new_ringtone___flute_music_--___phone_ringtone____(2021)', undefined, 'Assamese ringtone | new ringtone | flute music | phone ringtone (2021)'],
    ['ES_Center of the Blue - Cora Zea', 'Cora Zea', 'Center of the Blue'],
    ['05 - Pink Floyd - Another Brick in the Wall', undefined, 'Pink Floyd - Another Brick in the Wall'],
  ])('cleans %s', (raw, artist, clean) => expect(tidyTitle(raw, artist)).toBe(clean));

  it.each([
    '99 Problems', '7 Rings', 'Video Killed the Radio Star', 'Song 2', 'Official Girl', 'Purple Rain (Live)',
    'Kiss Me More (feat. SZA)', '1999', 'Track 08', 'Music (Remix)', 'Greatest Hits', 'Full Moon', 'Free',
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
    ['Abhi Toh Party | Khoobsurat | Badshah', 'Abhi Toh Party', 'Khoobsurat | Badshah'],
    ['Pink Floyd - Another Brick in the Wall', 'Another Brick in the Wall', 'Pink Floyd'],
    ['Fontaines D.C. - Starburster (WALDN & Jayceeoh Remix)', 'Starburster', 'Fontaines D.C., WALDN & Jayceeoh Remix'],
    ['DEE MAD - AIRBUS RIDDIM (Ft. Mc Nick) [Dabow Flip]', 'AIRBUS RIDDIM', 'DEE MAD, (Ft. Mc Nick) [Dabow Flip]'],
    ['Erik Satie — Gymnopedie No.3', 'Gymnopedie No.3', 'Erik Satie'],
    ['Time - Radio Edit', 'Time', 'Radio Edit'],
    ['Hurt - Live at Leeds', 'Hurt', 'Live at Leeds'],
    ['Life omm 🔷', 'Life omm', ''],
    ['Low Tide', 'Low Tide', ''],
    ['(I Can’t Get No) Satisfaction', '(I Can’t Get No) Satisfaction', ''],
  ])('%s', (name, main, rest) => expect(splitTitle(name)).toEqual({ main, rest }));
});
