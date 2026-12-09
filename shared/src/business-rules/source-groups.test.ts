import { describe, expect, it } from 'vitest';
import type { SourceFile } from '../api-contract/files';
import { groupCountTexts, groupFileNotes } from './source-groups';

/** Tệp mẫu: còn, mất, đã sửa. */
const file = (id: string, state: 'ok' | 'lost' | 'edited' = 'ok'): SourceFile => ({
  id,
  name: `${id}.pdf`,
  size: 1,
  missing: state === 'lost',
  changedAt: state === 'edited' ? '2026-11-26T09:12' : null,
  drive: null,
  copiedFromDrive: null,
});

describe('groupFileNotes, groupCountTexts', () => {
  it('ghi tệp riêng mất / đã sửa và nguồn mất / đã sửa tệp', () => {
    const group = { files: [file('a', 'lost'), file('b', 'edited')], sources: [{ file: file('c', 'lost') }, { file: file('d', 'edited') }, { file: file('e') }] };
    expect(groupFileNotes(group as never)).toEqual({ lost: 'Mất 1 tệp riêng, 1 nguồn mất tệp', edited: '1 tệp riêng đã sửa, 1 nguồn đã sửa tệp' });
    expect(groupCountTexts(group as never)).toEqual({ sources: '3, 1 mất tệp, 1 đã sửa tệp', files: '2, mất 1, đã sửa 1' });
  });

  it('không có tệp mất, đã sửa: không có nhãn', () => {
    const group = { files: [], sources: [{ file: file('c') }] };
    expect(groupFileNotes(group as never)).toEqual({ lost: null, edited: null });
    expect(groupCountTexts(group as never)).toEqual({ sources: '1', files: '0' });
  });
});
