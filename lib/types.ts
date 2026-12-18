export type Paper = 'P1' | 'A' | 'B';

export type Checkpoint =
  | { t: 'v' | 'e'; l: string; a: string; m: string[]; sk: string; ft?: string; simp?: 1; low?: 1; need?: number[]; keys?: string[] }
  | { t: 'c'; l: string; ch: string[]; a: number; m: string[]; sk: string; need?: number[] }
  | { t: 'k'; l: string; o: string[]; a: number[]; m: string[]; sk: string; need?: number[] }
  | { t: 'm'; l: string; f: string[]; a: string[]; m: string[]; sk: string; need?: number[] }
  | { t: 'r'; l: string; lo: number; hi: number; ex?: string; m: string[]; sk: string; need?: number[] }
  | { t: 'g'; l: string; op: string; s: (number | string)[]; a: string[][]; m: string[]; sk: string; need?: number[] };

export interface McqQuestion {
  id: string; p: 'P1'; sk: string; d: number; dok?: number;
  stem: string; o: [string, string][]; k: number; h: string | string[]; sol: string;
}
export interface WrittenQuestion {
  id: string; p: 'A' | 'B'; sk: string; d: number; dok?: number;
  stem: string; h: string | string[]; c: Checkpoint[]; sol: string;
}
export type Question = McqQuestion | WrittenQuestion;

export interface Chapter {
  id: string; subject: 'am' | 'm'; year: number; ch: number; title: string; prefix: string;
  lo: string; book: string | null; marks: Record<Paper, number>;
  skills: Record<string, string>; ideas: Record<string, [string, string]>; q: Question[];
}

/** What a student entered for one checkpoint. */
export type Answer = string | string[] | number | number[] | null | undefined;

export interface CheckpointResult {
  got: number; max: number; ok: boolean; ft: boolean;
  note?: 'need' | 'simp' | 'low' | 'partial'; count?: number; expected: string;
}

export interface Attempt {
  e: number; t: number; hints: number; per: Record<string, [number, number]>;
  lost: string[]; at: number; weight: number; mode: 'mcq' | 'step' | 'self';
}
