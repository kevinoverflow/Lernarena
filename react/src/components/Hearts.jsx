/* Herzen im Fragekopf (ersetzt heartRow() aus dem Original). */
export default function Hearts({ n }) {
  const p = 'M12 20.5s-7.5-4.7-7.5-10.2A4.5 4.5 0 0 1 12 7a4.5 4.5 0 0 1 7.5 3.3c0 5.5-7.5 10.2-7.5 10.2z';
  return (
    <span className="hp">
      {[0, 1, 2].map(i => (
        <svg key={i} viewBox="0 0 24 24" className={'hic' + (i < n ? ' on' : '')}><path d={p} /></svg>
      ))}
    </span>
  );
}
