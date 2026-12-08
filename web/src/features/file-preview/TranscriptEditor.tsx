/* Ô dán / sửa transcript trong trình xem (transcriptEditor của bản mẫu): Hủy, Lưu transcript; trống thì báo. */
import { useState } from 'react';
import { SOURCE_MESSAGES } from '@qlcv/shared';
import styles from './FilePreview.module.css';

interface TranscriptEditorProps {
  fileName: string;
  /** chữ ban đầu: transcript đang có (Sửa) hoặc '' (Dán) */
  initialText: string;
  /** đang gửi: khóa Lưu */
  busy: boolean;
  onCancel: () => void;
  /** bấm Lưu transcript với chữ không trống */
  onSave: (text: string) => void;
}

/**
 * Ô sửa transcript.
 * @param props  xem TranscriptEditorProps
 * @returns      khung có ô chữ và hai nút
 */
export function TranscriptEditor({ fileName, initialText, busy, onCancel, onSave }: TranscriptEditorProps) {
  const [text, setText] = useState(initialText);
  const [error, setError] = useState('');

  /** Bấm Lưu transcript: trống thì báo, còn lại gửi. */
  const save = () => {
    if (!text.trim()) return setError(SOURCE_MESSAGES.transcriptEmpty);
    onSave(text);
  };

  return (
    <div className={`${styles.audio} ${styles.editor}`}>
      <strong>Transcript · {fileName}</strong>
      <textarea
        className={styles.editorText}
        rows={12}
        aria-label="Transcript"
        aria-invalid={!!error}
        placeholder={SOURCE_MESSAGES.transcriptPlaceholder}
        value={text}
        autoFocus
        onChange={(event) => {
          setText(event.target.value);
          setError('');
        }}
      />
      {error && (
        <p className={styles.error} role="alert">
          {error}
        </p>
      )}
      <div className={styles.buttons}>
        <button type="button" className={styles.barButton} onClick={onCancel}>
          Hủy
        </button>
        <button type="button" className={`${styles.barButton} ${styles.primary}`} disabled={busy} onClick={save}>
          Lưu transcript
        </button>
      </div>
    </div>
  );
}
