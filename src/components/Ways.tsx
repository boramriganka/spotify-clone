import React from 'react';
import { Link } from 'react-router-dom';

interface Way { name: string; note?: string; to?: string; act?: () => void }

/** Remember which edge the pointer crossed, so the fill can come from there. */
const enter = (event: React.PointerEvent<HTMLElement>) => {
  const el = event.currentTarget;
  const { top, height } = el.getBoundingClientRect();
  el.style.setProperty('--from', event.clientY < top + height / 2 ? '50% 0' : '50% 100%');
};

const Ways: React.FC<{ ways: Way[]; small?: boolean }> = ({ ways, small }) => (
  <ul className={`ways ${small ? 'ways--small' : ''}`}>
    {ways.map(({ name, note, to, act }) => (
      <li key={to || name}>
        {to
          ? <Link to={to} onPointerEnter={enter} onPointerLeave={enter}><b>{name}</b>{note && <span>{note}</span>}</Link>
          : <button type="button" onClick={act} onPointerEnter={enter} onPointerLeave={enter}><b>{name}</b>{note && <span>{note}</span>}</button>}
      </li>
    ))}
  </ul>
);

export default Ways;
