import { createPortal } from 'react-dom';
import React, { useState, useRef, useEffect } from 'react';
import groups from '../shared/commands.json';
import { Study, labels } from '../shared/Study.jsx';

function FloatingView({ item, focus, close, z, ...props }) {
  const drag = useRef();
  const [hidden, hide] = useState(false);
  const pos = useRef();
  function down(e) {
    if (e.target.tagName === 'BUTTON') return;
    const el = pos.current;
    drag.current = [e.clientX - el.offsetLeft, e.clientY - el.offsetTop];
    e.currentTarget.setPointerCapture(e.pointerId);
  }
  function move(e) {
    if (!drag.current) return;
    const el = pos.current;
    el.style.left = Math.max(0, Math.min(innerWidth - 180, e.clientX - drag.current[0])) + 'px';
    el.style.top = Math.max(0, Math.min(innerHeight - 42, e.clientY - drag.current[1])) + 'px';
  }
  return (
    <div
      className="floating"
      role="region"
      aria-label={labels[item.kind]}
      ref={pos}
      data-minimized={hidden}
      onPointerDownCapture={focus}
      style={{
        zIndex: z,
        top: Math.min(146, 82 + (item.id % 4) * 16),
        left: Math.max(5, Math.min(120, innerWidth - 1000) + (item.id % 4) * 16),
      }}
    >
      <div
        className="handle"
        onPointerDown={down}
        onPointerMove={move}
        onLostPointerCapture={() => (drag.current = null)}
      >
        <strong>{labels[item.kind]}</strong>{' '}
        <span>
          {props.state.name} · {props.state.selectedSlots.length} selected
        </span>
        <button type="button" title={hidden ? 'Restore' : 'Minimize'} onClick={() => hide(!hidden)}>
          {hidden ? '□' : '−'}
        </button>
        <button type="button" title="Close window" onClick={close}>
          ×
        </button>
      </div>
      <div className="study-body">
        <Study {...props} onClose={close} owner={item.id} kind={item.kind} />
      </div>
    </div>
  );
}

const commands = { 'Sample Data': { Guerry: 'Guerry', Chicago: 'Chicago Community Areas' }, ...groups };
export function Studies({ state, query, send, disabled, onSample }) {
  const serial = useRef(0),
    bar = useRef();
  const [menu, setMenu] = useState(null),
    [views, update] = useState([]);
  useEffect(() => {
    const cancel = (e) => {
      if (e.key === 'Escape' || !bar.current?.contains(e.target)) setMenu(null);
    };
    window.addEventListener('pointerdown', cancel);
    window.addEventListener('keydown', cancel);
    return () => {
      window.removeEventListener('pointerdown', cancel);
      window.removeEventListener('keydown', cancel);
    };
  }, []);
  function open(kind) {
    setMenu(null);
    if (kind === 'Guerry' || kind === 'Chicago') return onSample(kind);
    if (kind === 'spatial-open') {
      document.getElementById(kind)?.click();
      return;
    }
    if (kind === 'HISTOGRAM' || kind === 'SCATTER') {
      const panel = document.querySelectorAll('.board .panel')[kind === 'HISTOGRAM' ? 2 : 1];
      panel?.scrollIntoView({ block: 'nearest' });
      panel?.animate([{ outline: '3px solid #008f93' }, { outline: '3px solid transparent' }], 900);
      return;
    }
    const item = { kind, id: ++serial.current };
    update((prev) => [...prev, item]);
  }
  return (
    <>
      <nav ref={bar} className="gda-menubar" aria-label="Analysis tools">
        {Object.entries(commands).map(([title, items]) => (
          <div className="gda-menu" key={title}>
            <button
              type="button"
              disabled={disabled}
              data-menu={title}
              aria-expanded={menu === title}
              onClick={() => setMenu(menu === title ? null : title)}
            >
              {title} <span>▾</span>
            </button>
            {menu === title && (
              <div className="gda-dropdown">
                {Object.entries(items).map(([kind, label]) => (
                  <button type="button" key={kind} data-command={kind} onClick={() => open(kind)}>
                    {label}
                  </button>
                ))}
              </div>
            )}
          </div>
        ))}
      </nav>
      {views.map((v, i) =>
        createPortal(
          <FloatingView
            key={v.id}
            item={v}
            state={state}
            query={query}
            send={send}
            z={20 + i}
            focus={() => {
              if (i !== views.length - 1) update((a) => [...a.filter((o) => o !== v), v]);
            }}
            close={() => update((a) => a.filter((o) => o !== v))}
          />,
          document.body,
          v.id
        )
      )}
    </>
  );
}
