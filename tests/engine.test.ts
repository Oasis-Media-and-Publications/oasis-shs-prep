import { describe, expect, it } from 'vitest';
import { followThrough, same, simple } from '@/lib/engine';

describe('expressions', () => {
  it('accepts equivalent forms', () => {
    expect(same('2x+3x', '5x')).toBe(true);
    expect(same('(x+1)^2', 'x^2+2x+1')).toBe(true);
    expect(same('2√3', '√12')).toBe(true);
    expect(same('3/4', '0.75')).toBe(true);
    expect(same('x+2', 'x+3')).toBe(false);
  });
  it('spots unsimplified answers', () => {
    expect(simple('5x')).toBe(true);
  });
});

describe('follow-through', () => {
  it('applies only when a referenced answer was wrong', () => {
    expect(followThrough('(#0-3)/7', [false], ['10'])).toBeNull();
    expect(followThrough('(#0-3)/7', [true], ['10'])).toBe('((10)-3)/7');
  });
  it('reads fields of multi-field answers and substitutes letters', () => {
    expect(followThrough('#0.0+#0.1', [true], [['2', '5']])).toBe('(2)+(5)');
    expect(followThrough('#0[a=3]', [true], ['2a+1'])).toBe('(2(3)+1)');
  });
});

describe('π answers', () => {
  it('reads 28π/15 and 2π', () => {
    expect(same('28π/15', '28*π/15')).toBe(true);
    expect(same('2π', '6.283185307')).toBe(true);
    expect(same('π2', '2π')).toBe(true);
  });
});
