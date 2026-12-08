/* Thẻ Dung lượng nguồn (storageCard của bản mẫu, docs 06): Kho nguồn, Nguồn của tôi. Thanh chia đoạn theo loại nguồn, mỗi loại ghi số nguồn, dung lượng, tỉ lệ;
   tệp đã mất không tính dung lượng. Góc phải: dung lượng tải lên (chữ to) / tổng · số nguồn, số tệp, số tệp mất. Đếm mọi nguồn của trang (không theo tìm, lọc).
   Bấm một loại để lọc Danh sách nguồn theo loại đó, bấm lại thì bỏ (như khung Theo trạng thái).
   Chưa có ở đây: phần Tổ hợp, số tổ hợp (6g), phần Google Drive (bước 7). */
import { useState } from 'react';
import { SOURCE_TYPES, SOURCE_TYPE_LABEL, formatStorageSize, type SourceType } from '@qlcv/shared';
import { useSourceStorage } from '../../api/sources';
import { ChartCard, ChartTotal } from '../../components/ChartCard';
import { LegendButton, percentOf } from '../../components/LegendButton';
import { LoadError, loadErrorMessage } from '../../components/LoadError';
import { StorageBar } from '../../components/StorageBar';
import styles from './SourceStorageCard.module.css';

/** Màu từng loại nguồn trên thanh (COL của storageCard ở bản mẫu). */
const TYPE_COLOR: Record<SourceType, string> = { text: 'var(--s-xet-fg)', audio: 'var(--s-bsg-fg)', image: 'var(--s-nop-fg)' };

interface SourceStorageCardProps {
  /** đường dẫn API dung lượng (ENDPOINTS.sources.mineStorage, teamSourcesStoragePath) */
  path: string;
  /** loại đang lọc bằng thẻ này (quickFilterValue cột Loại); không lọc kiểu này: undefined */
  selectedType: string | null | undefined;
  /** bấm một loại */
  onToggleType: (type: SourceType) => void;
}

/**
 * Thẻ Dung lượng nguồn.
 * @param props  xem SourceStorageCardProps
 * @returns      khung biểu đồ
 */
export function SourceStorageCard({ path, selectedType, onToggleType }: SourceStorageCardProps) {
  const query = useSourceStorage(path);
  const [focused, setFocused] = useState<string | null>(null);
  const storage = query.data;
  if (!storage) {
    const loadError = loadErrorMessage(query);
    return <ChartCard title="Dung lượng nguồn">{loadError ? <LoadError message={loadError} /> : <p className={styles.empty}>Đang tải…</p>}</ChartCard>;
  }

  const parts = SOURCE_TYPES.map((type) => ({
    key: type,
    label: `${SOURCE_TYPE_LABEL[type]} · ${storage.types[type].sources} nguồn`,
    size: storage.types[type].size,
    color: TYPE_COLOR[type],
  }));
  const summary = `${storage.sourceCount} nguồn, ${storage.fileCount} tệp${storage.lostCount ? `, ${storage.lostCount} mất tệp` : ''}`;
  const total = (
    <ChartTotal
      amount={<span title="Tải lên (chiếm máy chủ) / tổng gồm cả Google Drive">{formatStorageSize(storage.size)}</span>}
      unit={`/ ${formatStorageSize(storage.size)} · ${summary}`}
    />
  );
  return (
    <ChartCard title="Dung lượng nguồn" aside={total}>
      {/* chuột ra khỏi khối biểu đồ thì bỏ làm nổi */}
      <div className={styles.wrap} onMouseLeave={() => setFocused(null)}>
        <StorageBar
          parts={parts}
          total={storage.size}
          caption="Dung lượng nguồn theo loại"
          amountText={formatStorageSize}
          focused={focused}
          onFocus={setFocused}
        />
        <div className={styles.legend}>
          {parts.map((part) => (
            <LegendButton
              key={part.key}
              label={part.label}
              amount={formatStorageSize(part.size)}
              percentage={percentOf(part.size, storage.size)}
              selected={selectedType === part.key}
              color={part.color}
              focused={focused === part.key}
              onHover={() => setFocused(part.key)}
              onClick={() => onToggleType(part.key)}
            />
          ))}
        </div>
      </div>
    </ChartCard>
  );
}
