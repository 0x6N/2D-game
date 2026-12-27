// Faces for the talk box. Replaced by proper portraits as they are sewn.
import type { Emb } from './emb.ts';
import type { Speaker } from '../content/text/types.ts';
import { dollHead, dollKnot } from './doll.ts';

type Face = (e: Emb) => void;
export const PORTRAITS: Partial<Record<Speaker, Face>> = {
  pocket: (e) => {
    const n = e.n;
    dollHead(e);
    void n;
    void dollKnot;
  },
};
export const portrait = (s: Speaker): Face | null => PORTRAITS[s] ?? null;
