/* Thẻ Dung lượng nguồn (storageCard của bản mẫu, docs 06): Kho nguồn, Nguồn của tôi (cả thẻ Nguồn lẫn Tổ hợp nguồn). Thanh chia đoạn theo loại nguồn, phần Tổ hợp
   (tệp riêng của tổ hợp) và phần Google Drive (tệp trên Drive, không tính vào các loại), mỗi phần ghi số nguồn / số tệp, dung lượng, tỉ lệ; tệp đã mất không tính dung lượng.
   Góc phải: dung lượng tải lên (chữ to) / tổng gồm cả Drive · số nguồn, số tổ hợp, số tệp, số tệp mất. Đếm mọi nguồn, tổ hợp của trang (không theo tìm, lọc).
   Bấm một phần để lọc (nơi dùng quyết định lọc bảng nào: loại, Google Drive lọc Danh sách nguồn, Tổ hợp lọc Danh sách tổ hợp theo Có tệp riêng), bấm lại thì bỏ. */
import { useState } from 'react';
import { SOURCE_STORE_DRIVE, SOURCE_TYPES, SOURCE_TYPE_LABEL, formatStorageSize, type SourceType } from '@qlcv/shared';
import { useSourceStorage } from '../../api/sources';
import { ChartCard, ChartTotal } from '../../components/ChartCard';
import { LegendButton, percentOf } from '../../components/LegendButton';
import { LoadError, loadErrorMessage } from '../../components/LoadError';
import { StorageBar } from '../../components/StorageBar';
import styles from './SourceStorageCard.module.css';

/** Màu từng phần trên thanh (COL của storageCard ở bản mẫu). */
const PART_COLOR: Record<StoragePart, string> = {
  text: 'var(--s-xet-fg)',
  audio: 'var(--s-bsg-fg)',
  image: 'var(--s-nop-fg)',
  group: 'var(--s-bs-fg)',
  drive: 'var(--s-duyet-fg)',
};

/** Một phần của thẻ: một loại nguồn, Tổ hợp (tệp riêng của tổ hợp), hoặc Google Drive. */
export type StoragePart = SourceType | 'group' | 'drive';

/**
 * Cột, giá trị lọc Danh sách nguồn khi bấm một phần (trừ Tổ hợp): loại nguồn lọc cột Loại, Google Drive lọc cột Tệp gốc.
 * @param part  phần vừa bấm (không phải Tổ hợp)
 * @returns     cột, giá trị lọc
 */
export function sourceFilterOfPart(part: Exclude<StoragePart, 'group'>): { fieldKey: string; value: string } {
  return part === 'drive' ? { fieldKey: 'store', value: SOURCE_STORE_DRIVE } : { fieldKey: 'type', value: part };
}

/**
 * Phần đang lọc ở Danh sách nguồn (để tô phần đó trên thẻ).
 * @param valueOf  giá trị đang lọc nhanh của một cột (quickFilterValue)
 * @returns        phần; không lọc kiểu này: null
 */
export function selectedSourcePart(valueOf: (fieldKey: string) => string | null | undefined): StoragePart | null {
  if (valueOf('store') === SOURCE_STORE_DRIVE) return 'drive';
  return (SOURCE_TYPES as readonly string[]).includes(valueOf('type') ?? '') ? (valueOf('type') as SourceType) : null;
}

interface SourceStorageCardProps {
  /** đường dẫn API dung lượng (ENDPOINTS.sources.mineStorage, teamSourcesStoragePath) */
  path: string;
  /** phần đang lọc bằng thẻ này; không lọc kiểu này: null */
  selected: StoragePart | null;
  /** bấm một phần */
  onToggle: (part: StoragePart) => void;
}

/**
 * Thẻ Dung lượng nguồn.
 * @param props  xem SourceStorageCardProps
 * @returns      khung biểu đồ
 */
export function SourceStorageCard({ path, selected, onToggle }: SourceStorageCardProps) {
  const query = useSourceStorage(path);
  const [focused, setFocused] = useState<string | null>(null);
  const storage = query.data;
  if (!storage) {
    const loadError = loadErrorMessage(query);
    return <ChartCard title="Dung lượng nguồn">{loadError ? <LoadError message={loadError} /> : <p className={styles.empty}>Đang tải…</p>}</ChartCard>;
  }

  const parts: { key: StoragePart; label: string; size: number; color: string }[] = [
    ...SOURCE_TYPES.map((type) => ({
      key: type,
      label: `${SOURCE_TYPE_LABEL[type]} · ${storage.types[type].sources} nguồn`,
      size: storage.types[type].size,
      color: PART_COLOR[type],
    })),
    { key: 'group', label: `Tổ hợp · ${storage.groupFiles.files} tệp riêng`, size: storage.groupFiles.size, color: PART_COLOR.group },
    { key: 'drive', label: `Google Drive · ${storage.drive.files} tệp`, size: storage.drive.size, color: PART_COLOR.drive },
  ];
  const summary = `${storage.sourceCount} nguồn, ${storage.groupCount} tổ hợp, ${storage.fileCount} tệp${storage.lostCount ? `, ${storage.lostCount} mất tệp` : ''}`;
  const total = (
    <ChartTotal
      amount={<span title="Tải lên (chiếm máy chủ) / tổng gồm cả Google Drive">{formatStorageSize(storage.size)}</span>}
      unit={`/ ${formatStorageSize(storage.totalSize)} · ${summary}`}
    />
  );
  return (
    <ChartCard title="Dung lượng nguồn" aside={total}>
      {/* chuột ra khỏi khối biểu đồ thì bỏ làm nổi */}
      <div className={styles.wrap} onMouseLeave={() => setFocused(null)}>
        <StorageBar
          parts={parts}
          total={storage.totalSize}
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
              percentage={percentOf(part.size, storage.totalSize)}
              selected={selected === part.key}
              color={part.color}
              focused={focused === part.key}
              onHover={() => setFocused(part.key)}
              onClick={() => onToggle(part.key)}
            />
          ))}
        </div>
      </div>
    </ChartCard>
  );
}
