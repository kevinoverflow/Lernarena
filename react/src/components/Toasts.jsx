import { toasts, flies } from '../lib/store.js';

export default function Toasts() {
  return (
    <>
      {toasts.map(t => <div key={t.id} className="toast">{t.msg}</div>)}
      {flies.map(f => (
        <div key={f.id} className="xpfly" style={{ left: window.innerWidth / 2 - 30, top: window.innerHeight / 2 - 60 }}>+{f.n} XP</div>
      ))}
    </>
  );
}
