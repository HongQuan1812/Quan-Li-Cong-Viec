/* Bảng Đoạn trích ở chế độ Thêm (pvCompose của bản mẫu, docs 06): ‹ Đoạn trích để quay lại, 3 bước
   (Chọn trên tệp → Kiểm tra nội dung → Cho công việc; mở từ trang nguồn, tệp riêng ở trang tổ hợp: thêm ＋ Việc mới từ đoạn trích này), dòng báo lỗi, chân bảng Xong / + Thêm đoạn trích (thêm xong: toast). */
import type { ReactNode } from 'react';
import { citePlaceText } from '@qlcv/shared';
import { GroupSelect } from '../../components/GroupSelect';
import { StatusPill } from '../tasks/StatusPill';
import { CITE_ICONS } from './citeIcons';
import { CITE_HUES } from './citeHits';
import type { CitePreview } from './useCitePreview';
import styles from './CitePanel.module.css';

/** Tệp đang mở chọn được đoạn trích không (bước 1). */
export interface CitePickState {
  /** chọn được trên tệp */
  canPick: boolean;
  /** câu ở bước 1: cách chọn theo loại tệp, hoặc lí do không chọn được */
  hint: string;
  /** nút + Thêm đoạn trích của chế độ Xem bị khóa (Mất tệp): lí do; không khóa: null */
  addBlocked: string | null;
}

/**
 * Một bước: số tròn, tên, nội dung.
 * @param no        số bước
 * @param title     tên bước
 * @param state     'done': xong (số xanh) · 'off': chưa tới (số nhạt) · 'on'
 * @param children  nội dung
 * @returns         khối bước
 */
function Step({ no, title, state, children }: { no: number; title: string; state: 'on' | 'done' | 'off'; children: ReactNode }) {
  return (
    <div className={`${styles.step} ${state === 'done' ? styles.stepDone : ''} ${state === 'off' ? styles.stepOff : ''}`}>
      <span className={styles.stepNo}>{no}</span>
      <div>
        <b>{title}</b>
        {children}
      </div>
    </div>
  );
}

/**
 * Nội dung bảng ở chế độ Thêm.
 * @param preview    trạng thái phần đoạn trích
 * @param pickState  tệp chọn được đoạn trích không
 * @returns          đầu bảng, các bước, chân bảng
 */
export function CiteCompose({ preview, pickState }: { preview: CitePreview; pickState: CitePickState }) {
  const { picked, pickText, target, targets, pickError } = preview;
  const hasPick = !!picked && !!pickText.trim();
  const canSubmit = hasPick && !!target && !preview.adding;
  const targetGroups = [
    { key: 'linked', label: 'Đang gắn nguồn này', options: targets.linked.map((task) => ({ value: String(task.id), text: task.title })) },
    {
      key: 'other',
      label: 'Việc khác trong nhóm (sẽ gắn thêm nguồn này)',
      options: targets.other.map((task) => ({ value: String(task.id), text: task.title })),
    },
  ];

  return (
    <>
      <div className={styles.head}>
        <div className={styles.titleRow}>
          <button type="button" className={styles.back} onClick={() => preview.setMode('view')}>
            {CITE_ICONS.back}
            <span>Đoạn trích</span>
          </button>
        </div>
        <h2 id="cite-panel-title" className={styles.composeTitle}>
          Thêm đoạn trích
        </h2>
      </div>
      <div className={`${styles.list} ${styles.compose}`}>
        <Step no={1} title="Chọn trên tệp" state={picked ? 'done' : 'on'}>
          <p>{pickState.hint}</p>
          {picked && (
            <p className={styles.picked}>
              {CITE_ICONS.pin}
              {citePlaceText(picked.place)}
            </p>
          )}
        </Step>
        <Step no={2} title="Kiểm tra nội dung" state={picked ? 'on' : 'off'}>
          <p>
            {picked
              ? picked.text
                ? 'Sửa lại nếu máy đọc sai.'
                : 'Không đọc được chữ trong vùng này, hãy gõ câu trích.'
              : 'Chữ trong vùng chọn sẽ hiện ở đây.'}
          </p>
          <textarea
            className={styles.area}
            rows={5}
            aria-label="Nội dung đoạn trích"
            placeholder={picked ? 'Gõ câu trích ở vùng này' : 'Chưa chọn'}
            disabled={!picked}
            value={pickText}
            onChange={(event) => preview.setPickText(event.target.value)}
          />
        </Step>
        <Step no={3} title="Cho công việc" state="on">
          {preview.isDraft && target ? (
            <div className={styles.fixed}>
              <span className={styles.dot} style={{ background: CITE_HUES[0]![1] }} />
              <span className={styles.fixedName}>{target.title}</span>
              <StatusPill status="soon" label="Đang soạn" small />
            </div>
          ) : target ? (
            <GroupSelect
              label="Công việc nhận đoạn trích"
              value={String(target.id)}
              groups={targetGroups}
              onChange={(value) => preview.chooseTarget(Number(value))}
            />
          ) : (
            <p>Không có công việc nào bạn thêm được đoạn trích.</p>
          )}
          {preview.canNewTask && (
            <button type="button" className={`${styles.link} ${styles.newTask}`} disabled={!hasPick} onClick={preview.newTaskFromPicked}>
              {CITE_ICONS.plus}Việc mới từ đoạn trích này
            </button>
          )}
        </Step>
        {pickError && (
          <p className={styles.pickError} role="alert">
            {pickError}
          </p>
        )}
      </div>
      <div className={styles.foot}>
        <button type="button" className={styles.button} onClick={() => preview.setMode('view')}>
          Xong
        </button>
        <button type="button" className={`${styles.button} ${styles.primary}`} disabled={!canSubmit} onClick={() => void preview.addPicked()}>
          {CITE_ICONS.plus}Thêm đoạn trích
        </button>
      </div>
    </>
  );
}
