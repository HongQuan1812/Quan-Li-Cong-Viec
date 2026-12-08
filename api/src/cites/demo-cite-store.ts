/* JUST FOR DEMO: START · kho đoạn trích tạm trong bộ nhớ: nạp đoạn trích mẫu của seed, thêm / sửa / xóa chỉ sống tới lần restart api. Bản thật: bảng TaskCite (bước 9) */
import { Injectable } from '@nestjs/common';
import { SEED_TASKS, type CitePlace } from '@qlcv/shared';

/** Một đoạn trích trong kho. */
export interface StoredCite {
  id: string;
  taskId: number;
  fileId: string;
  place: CitePlace;
  text: string;
  /** người thêm; AI trích: null */
  byId: string | null;
  ai: boolean;
  /** lúc thêm; đoạn trích mẫu: null (lấy lúc thêm việc) */
  at: Date | null;
}

@Injectable()
export class DemoCiteStore {
  /** Đoạn trích mẫu: người thêm là người thêm việc (việc AI đề xuất: AI trích), theo thứ tự của seed. */
  private readonly cites: StoredCite[] = SEED_TASKS.flatMap((seedTask) =>
    (seedTask.cites ?? []).map((seedCite) => ({ taskId: seedTask.id, fileId: seedCite.file, place: seedCite.place, text: seedCite.text, byId: seedTask.createdBy, ai: seedTask.ai, at: null })),
  ).map((cite, index) => ({ id: `c${index + 1}`, ...cite }));

  /** Số để đặt id đoạn trích mới. */
  private lastNumber = this.cites.length;

  /**
   * Các đoạn trích trong một tệp, theo lúc thêm.
   * @param fileId  id tệp
   * @returns       đoạn trích
   */
  ofFile(fileId: string): StoredCite[] {
    return this.cites.filter((cite) => cite.fileId === fileId);
  }

  /**
   * Các đoạn trích của một việc, theo lúc thêm.
   * @param taskId  id việc
   * @returns       đoạn trích
   */
  ofTask(taskId: number): StoredCite[] {
    return this.cites.filter((cite) => cite.taskId === taskId);
  }

  /**
   * Một đoạn trích.
   * @param citeId  id đoạn trích
   * @returns       đoạn trích; không có: undefined
   */
  find(citeId: string): StoredCite | undefined {
    return this.cites.find((cite) => cite.id === citeId);
  }

  /**
   * Thêm đoạn trích.
   * @param cite  đoạn trích, chưa có id
   * @returns     đoạn trích vừa thêm
   */
  add(cite: Omit<StoredCite, 'id'>): StoredCite {
    this.lastNumber += 1;
    const added = { id: `c${this.lastNumber}`, ...cite };
    this.cites.push(added);
    return added;
  }

  /**
   * Xóa đoạn trích.
   * @param citeId  id đoạn trích
   */
  remove(citeId: string): void {
    const index = this.cites.findIndex((cite) => cite.id === citeId);
    if (index >= 0) this.cites.splice(index, 1);
  }
}
/* JUST FOR DEMO: END */
