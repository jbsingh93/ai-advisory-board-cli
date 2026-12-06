import { describe, expect, it } from 'vitest';
import { escapeControlCharsInStrings, safeParseJSON } from '../safe-json.js';

describe('safeParseJSON — literal line breaks inside strings', () => {
  it('parses a member response whose `response` contains real paragraph breaks', () => {
    const text = '{\n  "response": "First paragraph.\n\nSecond paragraph.",\n  "keyPoints": ["a", "b"]\n}';
    const res = safeParseJSON<{ response: string; keyPoints: string[] }>(text);
    expect(res.success).toBe(true);
    if (res.success) {
      expect(res.data.response).toBe('First paragraph.\n\nSecond paragraph.');
      expect(res.data.keyPoints).toEqual(['a', 'b']);
    }
  });

  it('still parses already-valid JSON unchanged', () => {
    const res = safeParseJSON<{ response: string }>('{"response":"a\\nb"}');
    expect(res.success).toBe(true);
    if (res.success) expect(res.data.response).toBe('a\nb');
  });

  it('still fails on text that is not JSON', () => {
    expect(safeParseJSON('no json here').success).toBe(false);
  });

  it('leaves structural whitespace and escaped quotes alone', () => {
    const text = '{\n\t"a": "x \\" y\nz"\n}';
    expect(escapeControlCharsInStrings(text)).toBe('{\n\t"a": "x \\" y\\nz"\n}');
  });
});
