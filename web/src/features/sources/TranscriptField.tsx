/* Ô Transcript ở form Thêm / sửa nguồn (trBox của bản mẫu): chỉ hiện khi tệp gốc là ghi âm, video.
   Bấm Dán transcript thì hiện ô chữ để dán transcript làm ở công cụ khác; sửa nguồn đã có transcript thì ô hiện sẵn.
   Chưa có ở đây: Tạo transcript bằng AI (bước 11). */
import { useState } from 'react';
import { SOURCE_MESSAGES } from '@qlcv/shared';
import { Button } from '../../components/Button';
import { Field } from '../../components/Field';
import styles from './TranscriptField.module.css';

/**
 * Ô Transcript.
 * @param value     transcript đang có trong form
 * @param onChange  đổi transcript
 * @returns         ô của form
 */
export function TranscriptField({ value, onChange }: { value: string; onChange: (transcript: string) => void }) {
  const [pasting, setPasting] = useState(!!value);
  const [justPicked, setJustPicked] = useState(false);

  return (
    <Field label="Transcript" tag="div" hint={SOURCE_MESSAGES.transcriptHint}>
      <div className={styles.choice}>
        <Button
          aria-pressed={pasting}
          onClick={() => {
            setPasting(true);
            setJustPicked(true);
          }}
        >
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <rect x="8" y="3" width="8" height="4" rx="1" />
            <path d="M16 5h2a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2h2" />
          </svg>
          Dán transcript
        </Button>
      </div>
      {justPicked && (
        <p className={styles.status} role="status">
          Dán transcript vào ô bên dưới (Ctrl+V). Có thể sửa lại trước khi lưu.
        </p>
      )}
      {pasting && (
        <textarea
          className={styles.text}
          rows={7}
          aria-label="Transcript"
          placeholder={SOURCE_MESSAGES.transcriptPlaceholder}
          value={value}
          autoFocus={justPicked}
          onChange={(event) => onChange(event.target.value)}
        />
      )}
    </Field>
  );
}
