import { S } from '../lib/data.js';

/* Fach-Auswahl als Chip-Reihe (subjectChips im Original). */
export default function SubjectChips({ cur, onPick, id }) {
  return (
    <div className="pick" id={id}>
      {[...S].sort((a, b) => a.exam_date.localeCompare(b.exam_date)).map(s => (
        <button key={s.id} style={{ '--c': s.color }} className={s.id === cur ? 'on' : ''} onClick={() => onPick(s.id)}>
          {s.short}
        </button>
      ))}
    </div>
  );
}
