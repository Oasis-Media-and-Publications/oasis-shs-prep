/** Topic areas that run through the three years. The weak-topic check scores areas, because one chapter alone has too few questions. */
export const AREAS: { id: string; title: string; chapters: string[] }[] = [
  { id: 'sets', title: 'Operations, sets and logic', chapters: ['am-y1-c01', 'am-y1-c02', 'am-y2-c01', 'am-y3-c01'] },
  { id: 'series', title: 'Binomial theorem, sequences and series', chapters: ['am-y1-c03', 'am-y1-c06', 'am-y2-c02', 'am-y2-c03'] },
  { id: 'logs', title: 'Surds, indices and logarithms', chapters: ['am-y1-c04', 'am-y1-c05', 'am-y2-c10'] },
  { id: 'functions', title: 'Functions, graphs and polynomials', chapters: ['am-y1-c07', 'am-y1-c08', 'am-y1-c09', 'am-y1-c10', 'am-y2-c04', 'am-y2-c05'] },
  { id: 'matrices', title: 'Matrices and transformations', chapters: ['am-y1-c11', 'am-y2-c08', 'am-y3-c02'] },
  { id: 'coordinate', title: 'Lines, circles and parabolas', chapters: ['am-y1-c12', 'am-y2-c06', 'am-y3-c03', 'am-y3-c04'] },
  { id: 'vectors', title: 'Vectors', chapters: ['am-y1-c13', 'am-y2-c07'] },
  { id: 'trig', title: 'Trigonometry', chapters: ['am-y1-c14', 'am-y2-c11', 'am-y3-c05'] },
  { id: 'diff', title: 'Limits and differentiation', chapters: ['am-y1-c15', 'am-y1-c16', 'am-y2-c12', 'am-y2-c14'] },
  { id: 'integ', title: 'Integration', chapters: ['am-y2-c13', 'am-y3-c06', 'am-y3-c07'] },
  { id: 'stats', title: 'Statistics', chapters: ['am-y1-c17', 'am-y2-c09', 'am-y3-c08'] },
  { id: 'prob', title: 'Counting and probability', chapters: ['am-y1-c18', 'am-y2-c15', 'am-y2-c16', 'am-y3-c09', 'am-y3-c10'] },
];
const BY_CHAPTER = new Map(AREAS.flatMap((a) => a.chapters.map((c) => [c, a.id] as const)));
export const areaOf = (chapter: string) => BY_CHAPTER.get(chapter);

/**
 * Questions in the fixed sample paper are not in the bank, so this says which chapter and skill each
 * one tests ("chapter:skill"). It lets a sitting of that paper count towards My progress.
 */
export const FIXED_PAPER_SKILLS: Record<string, string> = Object.fromEntries(
  Object.entries({
    'P1-01': 'y1-c01:ev', 'P1-02': 'y1-c01:id', 'P1-03': 'y1-c04:as', 'P1-04': 'y1-c05:lg', 'P1-05': 'y1-c05:ie',
    'P1-06': 'y1-c03:pt', 'P1-07': 'y1-c06:gp', 'P1-08': 'y1-c07:ci', 'P1-09': 'y1-c09:rt', 'P1-10': 'y1-c02:v2',
    'P1-11': 'y2-c03:inf', 'P1-12': 'y2-c08:dt', 'P1-13': 'y1-c11:de', 'P1-14': 'y3-c01:pr', 'P1-15': 'y3-c02:st',
    'P1-16': 'y3-c01:tt', 'P1-17': 'y1-c12:eq', 'P1-18': 'y1-c12:eq', 'P1-19': 'y2-c06:eq', 'P1-20': 'y1-c13:sv',
    'P1-21': 'y2-c07:dp', 'P1-22': 'y3-c04:or', 'P1-23': 'y1-c12:dm', 'P1-24': 'y2-c11:cd', 'P1-25': 'y1-c16:pr',
    'P1-26': 'y1-c15:lp', 'P1-27': 'y1-c16:tn', 'P1-28': 'y2-c13:ad', 'P1-29': 'y2-c13:ar', 'P1-30': 'y3-c06:tr',
    'P1-31': 'y1-c08:qf', 'P1-32': 'y3-c07:bt', 'P1-33': 'y1-c17:ct', 'P1-34': 'y1-c18:pc', 'P1-35': 'y2-c09:ty',
    'P1-36': 'y2-c16:ar', 'P1-37': 'y2-c15:lw', 'P1-38': 'y3-c08:ly', 'P1-39': 'y3-c09:bi', 'P1-40': 'y3-c10:pp',
    'P2-A1': 'y1-c01:id', 'P2-A2': 'y1-c03:pa', 'P2-A3': 'y2-c03:ap', 'P2-A4': 'y2-c07:pr', 'P2-A5': 'y1-c14:sa',
    'P2-A6': 'y2-c12:pq', 'P2-A7': 'y1-c17:dp', 'P2-A8': 'y1-c18:pc',
    'P2-B1': 'y2-c10:eq', 'P2-B2': 'y2-c04:lp', 'P2-B3': 'y3-c01:tt', 'P2-B4': 'y2-c06:tn', 'P2-B5': 'y3-c07:bt',
    'P2-B6': 'y3-c08:ly', 'P2-B7': 'y3-c10:cn',
  }).map(([k, v]) => [`PP1-${k}`, `am-${v}`]),
);
