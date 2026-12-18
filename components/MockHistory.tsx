'use client';
import { useMockHistory } from './MockRunner';

export default function MockHistory() {
  const h = useMockHistory();
  if (!h.length) return null;
  return (
    <>
      <h3>Your mock results</h3>
      <ul>
        {h.map((r, i) => (
          <li key={i}>
            {new Date(r.at).toLocaleDateString()} · {r.title}, {r.part === 'p1' ? 'Paper 1' : 'Paper 2'}: <b>{r.score} / {r.total}</b> ({Math.round((100 * r.score) / r.total)}%)
          </li>
        ))}
      </ul>
    </>
  );
}
