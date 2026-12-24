import React, { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { Helmet } from 'react-helmet-async';
import { Link } from 'react-router-dom';
import { BRAND, pageTitle } from '../brand';
import { Tokens, contrast, mixTokens, toVars } from '../core/color/palette';
import { Track } from '../providers/types';
import { splitTitle, tidyTitle } from '../utils/tidyTitle';
import { clock } from '../utils/time';
import { innerGroove, LABEL, needleRadius } from '../components/Stage/discArt';
import { Vinyl, createVinyl } from '../components/Stage/vinyl';
import { DARK_ROOM } from '../core/color/palette';
import './Notes.scss';

const EVENING: Tokens = { ground: [91, 35, 51], ink: [247, 232, 208], accent: [224, 103, 58], quiet: [196, 164, 152] };
const MORNING: Tokens = { ground: [242, 194, 48], ink: [42, 22, 7], accent: [190, 40, 20], quiet: [96, 70, 24] };
const RIVER: Tokens = { ground: [16, 64, 59], ink: [238, 240, 220], accent: [240, 180, 41], quiet: [158, 182, 168] };

const sample = (full: boolean): Track => ({
  id: 'notes', name: full ? 'All of it' : 'Some of it', artist: full ? 'Full song' : 'Preview', album: '', duration: full ? 215 : 30, image: '', playability: full ? 'full' : 'preview', provider: full ? 'audius' : 'itunes', type: 'track',
});

/**
 * A room of its own, edge to edge. While it is under the frame, the frame wears its colours,
 * so the page reads as walking through rooms and not as scrolling past boxes.
 */
const Part: React.FC<{ tokens: Tokens; wide?: boolean; end?: boolean; children: React.ReactNode }> = ({ tokens, wide, end, children }) => {
  const section = useRef<HTMLElement>(null);
  useLayoutEffect(() => {
    const bar = document.querySelector<HTMLElement>('.top');
    if (!bar) return undefined;
    const vars = toVars(tokens);
    let worn = false;
    const wear = () => {
      const { top, bottom } = section.current!.getBoundingClientRect();
      const under = top <= 28 && bottom > 28;
      if (under) Object.keys(vars).forEach(name => bar.style.setProperty(name, vars[name]));
      else if (worn) Object.keys(vars).forEach(name => { if (bar.style.getPropertyValue(name) === vars[name]) bar.style.removeProperty(name); });
      worn = under;
    };
    wear();
    window.addEventListener('scroll', wear, { passive: true });
    window.addEventListener('resize', wear);
    return () => {
      window.removeEventListener('scroll', wear);
      window.removeEventListener('resize', wear);
      if (worn) Object.keys(vars).forEach(name => bar.style.removeProperty(name));
    };
  }, [tokens]);
  return <section ref={section} className={end ? 'notes-end' : `notes-part ${wide ? 'notes-part--wide' : ''}`} style={toVars(tokens) as React.CSSProperties}>{children}</section>;
};

/** A disc that turns when its slider does. No clock: it is exactly where you put it. */
const Disc: React.FC<{ full: boolean; done: number; tokens: Tokens }> = ({ full, done, tokens }) => {
  const canvas = useRef<HTMLCanvasElement>(null);
  const vinyl = useRef<Vinyl | null>(null);
  const [side, setSide] = useState(0);
  const track = useMemo(() => sample(full), [full]);
  useLayoutEffect(() => {
    const el = canvas.current!;
    vinyl.current = createVinyl(el);
    const watch = new ResizeObserver(() => setSide(el.clientWidth));
    watch.observe(el);
    return () => { watch.disconnect(); vinyl.current?.dispose(); vinyl.current = null; };
  }, []);
  useEffect(() => { if (side) document.fonts.ready.then(() => vinyl.current?.press(track, tokens, side)); }, [track, tokens, side]);
  useEffect(() => { vinyl.current?.draw(done * Math.PI * 6, -0.8); }, [done, track, side]);
  const last = innerGroove(track);
  const radius = done >= 1 && full ? LABEL + 0.045 : needleRadius(track, done);
  return (
    <div className="notes-disc">
      <canvas ref={canvas} />
      <svg viewBox="-50 -50 100 100" aria-hidden="true">
        <circle r={radius * 50} fill="none" stroke="var(--accent)" strokeWidth="0.7" />
        <path d={`M${last * 50} 0H62`} stroke="var(--ink)" strokeWidth="0.35" strokeDasharray="1.2 1.2" />
      </svg>
    </div>
  );
};

const Groove: React.FC = () => {
  const [full, setFull] = useState(true);
  const [done, setDone] = useState(0.18);
  const length = sample(full).duration;
  const ending = done > 0.985;
  return (
    <Part tokens={EVENING}>
      <div className="notes-part__words">
        <h2>The last groove</h2>
        <p className="lead">When a song ends on a record, the needle does not stop. It slides through a band with no music and circles beside the label. That band is the runout. You only get there by hearing the whole thing.</p>
        <p>A full song here is cut all the way in. A preview is cut only at the edge, so you can see how little of it there is before you press anything.</p>
        <div className="words" role="group" aria-label="What is on the record">
          <button type="button" aria-pressed={full} onClick={() => setFull(true)}>Full song</button>
          <button type="button" aria-pressed={!full} onClick={() => setFull(false)}>Preview</button>
        </div>
      </div>
      <div className="notes-part__plate">
        <Disc full={full} done={done} tokens={EVENING} />
        <label>
          <span>Move the needle</span>
          <input type="range" min={0} max={1} step={0.002} value={done} style={{ ['--p' as any]: done }} aria-valuetext={clock(done * length)} onChange={e => setDone(Number(e.target.value))} />
          <output>{ending ? (full ? 'The runout. You heard it to the end.' : 'That was the preview. The rest is blank.') : `${clock(done * length)} of ${clock(length)}`}</output>
        </label>
      </div>
    </Part>
  );
};

// Equal power: at every point the two together are as loud as one alone.
const curve = (height: (x: number) => number) =>
  Array.from({ length: 41 }, (_, i) => `${i ? 'L' : 'M'}${i * 2.5} ${(44 * (1 - height((i / 40) * (Math.PI / 2)))).toFixed(2)}`).join('');
const CURVE_OUT = curve(Math.cos);
const CURVE_IN = curve(Math.sin);

const Two: React.FC = () => {
  const [t, setT] = useState(0.38);
  const now = useMemo(() => mixTokens(EVENING, MORNING, t), [t]);
  const naive = [0, 1, 2].map(i => EVENING.ground[i] + (MORNING.ground[i] - EVENING.ground[i]) * t) as [number, number, number];
  const naiveInk = [0, 1, 2].map(i => EVENING.ink[i] + (MORNING.ink[i] - EVENING.ink[i]) * t) as [number, number, number];
  const angle = (t * Math.PI) / 2;
  return (
    <Part tokens={now}>
      <div className="notes-part__words">
        <h2>One number</h2>
        <p className="lead">When two records overlap, one number runs from 0 to 1. The loudness of both, the colour of the walls and the colour of this sentence all read it. That is why they always arrive together.</p>
        <p>Going from a dark cover to a light one, the text and the wall would meet half way and vanish. So the text is checked against the wall at every step, and moved until it reads.</p>
      </div>
      <div className="notes-part__plate">
        <div className="notes-two">
          <output>{t.toFixed(2)}</output>
          <svg viewBox="0 0 100 44" preserveAspectRatio="none" aria-hidden="true">
            <path d={CURVE_OUT} /><path d={CURVE_IN} />
            <path d={`M${t * 100} 0V44`} className="notes-two__now" />
          </svg>
          <i style={{ left: `${t * 100}%`, top: `${(1 - Math.cos(angle)) * 100}%` }} aria-hidden="true" />
          <i style={{ left: `${t * 100}%`, top: `${(1 - Math.sin(angle)) * 100}%` }} aria-hidden="true" />
          <span>Going out</span><span>Coming in</span>
        </div>
        <label>
          <span>Cross from one record to the other</span>
          <input type="range" min={0} max={1} step={0.005} value={t} style={{ ['--p' as any]: t }} aria-valuetext={`${Math.round(t * 100)} percent`} onChange={e => setT(Number(e.target.value))} />
        </label>
        <dl className="notes-facts">
          <div><dt>Text on this wall</dt><dd>{contrast(now.ink, now.ground).toFixed(1)} to 1</dd></div>
          <div><dt>If nobody checked</dt><dd>{contrast(naiveInk, naive).toFixed(1)} to 1</dd></div>
          <div><dt>Needed to read it</dt><dd>4.5 to 1</dd></div>
        </dl>
      </div>
    </Part>
  );
};

// Real names, as uploaded. Found on Audius in December 2026.
const FOUND = [
  '_Abhi_Toh_Party_Shuru_Hui_Hai__FULL_VIDEO_Song___Khoobsurat___Badshah___Aast (1)',
  'ES_Center of the Blue - Cora Zea',
  'Jibon_Manei_To_Jontrona___Gamcha_Palash_2018___Bangla_New_Folk_Video_Song___Full_HD(128k)',
];

const Names: React.FC = () => {
  const [raw, setRaw] = useState(FOUND[0]);
  const { main, rest } = splitTitle(tidyTitle(raw));
  return (
    <Part tokens={RIVER} wide>
      <div className="notes-part__words">
        <h2>What the file calls it</h2>
        <p className="lead">Songs arrive named the way somebody saved them. They are cleaned once, on the way in, and the original stays on the back of the sleeve.</p>
      </div>
      <div className="notes-part__plate">
        <label>
          <span>Type a file name, or take one of these</span>
          <input type="text" className="field" value={raw} spellCheck={false} onChange={e => setRaw(e.target.value)} />
        </label>
        <div className="words" role="group" aria-label="Names found on Audius">
          {FOUND.map((name, i) => <button key={name} type="button" aria-pressed={raw === name} onClick={() => setRaw(name)}>{['Party', 'Library music', 'Folk'][i]}</button>)}
        </div>
        <output className="notes-name">{main || ' '}{rest && <small>{rest}</small>}</output>
      </div>
    </Part>
  );
};

const Notes: React.FC = () => (
  <div className="notes-page">
    <Helmet>
      <title>{pageTitle('Notes')}</title>
      <meta name="description" content={`Why ${BRAND} is called that, and three of its ideas you can play with.`} />
    </Helmet>
    <header className="page notes-top">
      <h1 className="page__title">Hear it to the end</h1>
      <p className="lead">Most players are built around the next song. This one is built around the one that is on.</p>
    </header>
    <Groove />
    <Two />
    <Names />
    <Part tokens={DARK_ROOM} end>
      <h2>Who and what</h2>
      <dl className="notes-facts">
        <div><dt>Made by</dt><dd><a href="https://github.com/boramriganka">Mriganka Bora</a></dd></div>
        <div><dt>Music</dt><dd>Full songs from <a href="https://audius.co">Audius</a> and <a href="https://www.jamendo.com">Jamendo</a>. Previews from <a href="https://music.apple.com">Apple Music</a>. Songs and covers belong to the people who made them.</dd></div>
        <div><dt>Type</dt><dd>Archivo by Omnibus-Type, Newsreader by Production Type. Both under the SIL Open Font License.</dd></div>
        <div><dt>Made with</dt><dd>React, TypeScript, Redux Toolkit, Framer Motion, and one small shader.</dd></div>
        <div><dt>Kept</dt><dd>Your likes, playlists and history stay in this browser. There is no account and no tracking.</dd></div>
      </dl>
      <Link to="/" className="b">Put a record on</Link>
    </Part>
  </div>
);

export default Notes;
