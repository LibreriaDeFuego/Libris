import '@/components/bookMount.css';

const CORNERS = { puntas: ['tl', 'tr', 'bl', 'br'], dos: ['tl', 'br'] };

// Lo que une la portada al banderín, según lo que eligió el club (MOUNTS, en
// src/lib/clubBanners.js). Va dentro de `.bn-cover[data-mount]`; es adorno.
export function BookMount({ id }) {
  return (
    <span aria-hidden="true">
      {id !== 'cordon' && <span className="bm-folds" />}
      {CORNERS[id]?.map((corner) => <span key={corner} className={`bm-corner is-${corner}`}><i /></span>)}
      {id === 'cordon' && (
        <span className="bm-cord">
          <svg viewBox="0 0 158 34">{[0, 1, 2].map((i) => <path key={i} d="M25 34L79 6.5L133 34" />)}</svg>
          <i />
        </span>
      )}
      {id === 'ranura' && (
        <span className="bm-slit">
          <span><i /></span>
          <svg viewBox="0 0 100 100" preserveAspectRatio="none"><path d="M0 16.8L20 22.8L40 29.3L60 36.6L80 44.3L100 52.8" /></svg>
        </span>
      )}
      {id === 'relieve' && <span className="bm-rim bm-cloth" />}
    </span>
  );
}
