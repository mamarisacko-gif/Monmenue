import { useEffect, useState, type ReactNode } from 'react';

/** Nombre de colonnes selon la largeur : 2 sur téléphone, 3 sur tablette, 4 sur grand écran. */
function columnsFor(w: number) {
  return w >= 1280 ? 4 : w >= 768 ? 3 : 2;
}

export function useColumns() {
  const [n, setN] = useState(() => (typeof window === 'undefined' ? 2 : columnsFor(window.innerWidth)));
  useEffect(() => {
    const on = () => setN(columnsFor(window.innerWidth));
    window.addEventListener('resize', on, { passive: true });
    return () => window.removeEventListener('resize', on);
  }, []);
  return n;
}

/** Formats de photo alternés : la mosaïque respire sans dépendre du chargement des images (pas de décalage de mise en page). */
const ASPECTS: { cls: string; ratio: number }[] = [
  { cls: 'aspect-[4/5]', ratio: 1.25 },
  { cls: 'aspect-square', ratio: 1 },
  { cls: 'aspect-[3/4]', ratio: 1.333 },
  { cls: 'aspect-[4/5]', ratio: 1.25 },
  { cls: 'aspect-[2/3]', ratio: 1.5 },
  { cls: 'aspect-[5/6]', ratio: 1.2 },
];

function hash(id: string) {
  let h = 0;
  for (let i = 0; i < id.length; i++) h = (h * 31 + id.charCodeAt(i)) >>> 0;
  return h;
}

/**
 * Mosaïque façon tableau d'inspiration : chaque élément va dans la colonne la moins haute.
 * Le format de chaque photo est déterministe (dérivé de l'identifiant), donc stable d'un affichage à l'autre.
 */
export function Masonry<T extends { id: string }>({ items, render }: { items: T[]; render: (item: T, aspect: string) => ReactNode }) {
  const n = useColumns();
  const cols: { item: T; aspect: string }[][] = Array.from({ length: n }, () => []);
  const heights = new Array(n).fill(0);
  for (const item of items) {
    const a = ASPECTS[hash(item.id) % ASPECTS.length];
    let c = 0;
    for (let i = 1; i < n; i++) if (heights[i] < heights[c] - 0.01) c = i;
    cols[c].push({ item, aspect: a.cls });
    heights[c] += a.ratio + 0.35; // + hauteur approximative du texte sous la photo
  }
  return (
    <div className="flex items-start gap-3 sm:gap-4">
      {cols.map((col, i) => (
        <div key={i} className="flex min-w-0 flex-1 flex-col gap-6">
          {col.map(({ item, aspect }) => <div key={item.id}>{render(item, aspect)}</div>)}
        </div>
      ))}
    </div>
  );
}
