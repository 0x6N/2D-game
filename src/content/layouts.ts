// Arena layouts: one character per 160-unit square of cloth.
//   . void    # floor    T tear may open here    P where the doll drops in
//   R cotton reel (fixed cover and a perfect anchor)    B big loose button (slides, heavy)
//   X spot for the biome's own furniture
export interface Layout {
  id: string;
  /** 1 small .. 3 large */
  size: 1 | 2 | 3;
  rows: string[];
}

export const LAYOUTS: Layout[] = [
  { id: 'oval', size: 2, rows: ['.##T##.', '###R###', 'T#X#X#T', '###R###', '.##P##.'] },
  { id: 'plus', size: 2, rows: ['..#T#..', '..###..', 'T##B##T', '#######', '..#P#..', '..#T#..'] },
  { id: 'hall', size: 2, rows: ['#T##X##T#', '####R####', '#X##P##X#', 'T#######T'] },
  { id: 'ring', size: 2, rows: ['.#T#T#.', '#######', 'T##.##T', '##X.X##', '#######', '.##P##.'] },
  { id: 'steps', size: 2, rows: ['###T...', '#X###..', 'T##R##T', '..###X#', '...P###'] },
  { id: 'court', size: 3, rows: ['.#T###T#.', '##R###R##', 'T###B###T', '##R###R##', '.###P###.'] },
  { id: 'nook', size: 1, rows: ['#T#T#', '##X##', 'T#R#T', '##P##'] },
  { id: 'well', size: 2, rows: ['##T##T#', '#X###X#', 'T##R##T', '#X###X#', '###P###'] },
  { id: 'fork', size: 2, rows: ['#T#.#T#', '###.###', '#X###X#', '.##B##.', '..#P#..'] },
  { id: 'bridge', size: 3, rows: ['##T..T##', '#X#..#X#', '###TT###', '#X#..#X#', '##P..T##'] },
  { id: 'box', size: 1, rows: ['##T##', 'T#B#T', '##X##', 'T#P#T'] },
  { id: 'long', size: 3, rows: ['T####T####T', '##X##R##X##', '#####P#####', 'T####T####T'] },
];
