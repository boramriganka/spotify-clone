import reducer, { addNext, nextIndex, previousIndex, removeItem, setCurrentIndex, setQueue, setRepeatMode, toggleShuffle } from '../queueSlice';
import { QueueItem } from '../queueTypes';

const item = (id: string, sourcePosition = 0): QueueItem => ({
  id, trackId: id, track: { id, name: id, artist: 'x' }, sourcePosition, availability: 'playable',
});
const queueOf = (n: number, currentIndex = 0) => reducer(undefined, setQueue({
  snapshot: { id: 's', sourceType: 'manual', sourceId: 's', queueItemIds: [], createdAt: 0 },
  items: Array.from({ length: n }, (_, i) => item(`t${i}`, i)),
  currentIndex,
}));
const ids = (s: ReturnType<typeof reducer>) => s.items.map(i => i.id);

describe('queue', () => {
  it('shuffles what is coming, keeps what is on, and loses nothing', () => {
    const before = queueOf(30, 7);
    const after = reducer(before, toggleShuffle());
    expect(after.items[after.currentIndex].id).toBe('t7');
    expect(ids(after)).not.toEqual(ids(before));
    expect([...ids(after)].sort()).toEqual([...ids(before)].sort());
  });

  it('puts everything back when shuffle is switched off, songs added meanwhile included', () => {
    let s = reducer(queueOf(12, 3), toggleShuffle());
    s = reducer(s, addNext(item('extra')));
    s = reducer(s, toggleShuffle());
    expect(ids(s)).toEqual(['t0', 't1', 't2', 't3', 'extra', 't4', 't5', 't6', 't7', 't8', 't9', 't10', 't11']);
    expect(s.items[s.currentIndex].id).toBe('t3');
  });

  it('starts a new queue shuffled when shuffle is already on, from the song that was picked', () => {
    let s = reducer(queueOf(1), toggleShuffle());
    s = reducer(s, setQueue({ snapshot: s.snapshot!, items: Array.from({ length: 20 }, (_, i) => item(`n${i}`, i)), currentIndex: 5 }));
    expect(s.items[s.currentIndex].id).toBe('n5');
    expect(s.items).toHaveLength(20);
  });

  it('knows where the music stops', () => {
    const last = reducer(queueOf(3), setCurrentIndex(2));
    expect(nextIndex(last)).toBe(-1);
    expect(nextIndex(reducer(last, setRepeatMode('all')))).toBe(0);
    expect(previousIndex(queueOf(3))).toBe(-1);
    expect(previousIndex(last)).toBe(1);
  });

  it('stays on the same song when an earlier one is taken out', () => {
    const s = reducer(queueOf(5, 3), removeItem('t1'));
    expect(s.items[s.currentIndex].id).toBe('t3');
  });
});
