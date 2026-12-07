/* Khóa của một việc, dùng chung cho chớp sáng, hoàn tác, thu dòng. */

/**
 * Khóa của một việc (khóa 't<mã>' của bản mẫu): chớp sáng dòng việc (vừa thêm, vừa đổi, vừa hoàn tác), mỗi việc chờ một thao tác một lúc.
 * @param taskId  id việc
 * @returns       vd 'viec:5'
 */
export const taskKey = (taskId: number) => `viec:${taskId}`;
