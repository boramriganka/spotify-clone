import React, { useState } from 'react';
import { Helmet } from 'react-helmet-async';
import { useDispatch, useSelector } from 'react-redux';
import { RootState } from '../store';
import { pageTitle } from '../brand';
import { CROSSFADES, setPreferences } from '../core/settings/preferencesSlice';
import { SHORTCUTS } from '../hooks/useShortcuts';
import { ProviderCheck, musicService } from '../providers';
import { plural } from '../utils/time';

const NAMES: Record<string, string> = { audius: 'Audius', jamendo: 'Jamendo', itunes: 'iTunes' };
const GIVES: Record<string, string> = { audius: 'Full songs', jamendo: 'Full songs', itunes: 'Previews' };

const Settings: React.FC = () => {
  const dispatch = useDispatch();
  const preferences = useSelector((state: RootState) => state.preferences);
  const [checks, setChecks] = useState<ProviderCheck[] | null>(null);
  const [checking, setChecking] = useState(false);

  const check = async () => { setChecking(true); setChecks(await musicService.checkProviders()); setChecking(false); };
  const clear = () => {
    if (!window.confirm('Clear likes, playlists, history and settings from this browser? This cannot be undone.')) return;
    localStorage.clear();
    window.location.assign('/');
  };

  return (
    <div className="page settings">
      <Helmet><title>{pageTitle('Settings')}</title></Helmet>
      <header className="page__head"><h1 className="page__title">Settings</h1></header>

      <section>
        <h2>Between records</h2>
        <div>
          <div className="words" role="group" aria-label="Crossfade">
            {CROSSFADES.map(s => (
              <button key={s} type="button" aria-pressed={preferences.crossfade === s} onClick={() => dispatch(setPreferences({ crossfade: s }))}>{s ? `${s} seconds` : 'Clean cut'}</button>
            ))}
          </div>
          <p>How long one song overlaps the next. The colours of the room overlap for exactly as long.</p>
          <label><input type="checkbox" checked={preferences.turntable} onChange={e => dispatch(setPreferences({ turntable: e.target.checked }))} /><span>Turntable sounds<small>The needle, the motor slowing down, and the last groove. Never over the music.</small></span></label>
        </div>
      </section>

      <section>
        <h2>What you see</h2>
        <div>
          <label><input type="checkbox" checked={preferences.preferFull} disabled={preferences.hidePreviews} onChange={e => dispatch(setPreferences({ preferFull: e.target.checked }))} /><span>Full songs first<small>Previews go to the end of every crate and search.</small></span></label>
          <label><input type="checkbox" checked={preferences.hidePreviews} onChange={e => dispatch(setPreferences({ hidePreviews: e.target.checked }))} /><span>Hide previews<small>Only show songs you can hear to the end.</small></span></label>
        </div>
      </section>

      <section>
        <h2>Sources</h2>
        <div>
          <dl aria-live="polite">
            {Object.keys(NAMES).map(name => {
              const result = checks?.find(c => c.name === name);
              return (
                <div key={name}>
                  <dt>{NAMES[name]}</dt>
                  <dd>{checking ? 'Asking' : !result ? GIVES[name] : result.answered ? `Answered in ${result.ms} ms with ${plural(result.songs, 'song')}` : 'No answer'}</dd>
                </div>
              );
            })}
          </dl>
          <button type="button" className="b" onClick={check} disabled={checking}>{checks ? 'Check again' : 'Check them now'}</button>
        </div>
      </section>

      <section>
        <h2>Keys</h2>
        <dl>{SHORTCUTS.map(([key, what]) => <div key={key}><dt>{key}</dt><dd>{what}</dd></div>)}</dl>
      </section>

      <section>
        <h2>This browser</h2>
        <div>
          <p>Likes, playlists and history are kept here and nowhere else. There is no account.</p>
          <button type="button" className="b" onClick={clear}>Clear everything</button>
        </div>
      </section>
    </div>
  );
};

export default Settings;
