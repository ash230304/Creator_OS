import type {Design} from '@/lib/captions';
import type {Part} from '@/lib/timeline';
import type {Cut} from '@/lib/pauses';
import type {TranscriptSegment} from '@/lib/types';

export type StudioEdit = {
  start: number;
  end: number;
  portrait: boolean;
  mix?: import('@/lib/layers').Mix;
  sequence?: Part[];
  cuts?: Cut[];
  speech?: Cut[];
  focus?: number;
  track?: number[];
  style?: string;
  design?: Design;
  normalize?: boolean;
  captions: boolean;
  lines: TranscriptSegment[];
  director?: string;
  saved?: string;
  clipId?: string;
};
