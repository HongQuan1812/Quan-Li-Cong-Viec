/* Trang Tin của tôi (#/tin-cua-toi; newsPage của bản mẫu khi xem mọi nhóm, docs 11): tin của mọi nhóm mình đang ở (cả tin nhóm khác chia sẻ cho)
   và tin Cá nhân của mình; mỗi tin ghi nhóm sở hữu, lọc được theo nhóm. + Đăng tin luôn có (ít nhất đăng được tin Cá nhân). */
import { POST_MESSAGES } from '@qlcv/shared';
import { MY_POSTS_SOURCE } from '../../api/posts';
import { PAGE_LABEL } from '../../app/paths';
import { PageHead } from '../../components/PageHead';
import { NewsFeed } from '../../features/news/NewsFeed';
import pageStyles from '../../styles/page.module.css';

/**
 * Trang Tin của tôi.
 * @returns  đầu trang, bảng tin
 */
export function MyNewsPage() {
  return (
    <div className={pageStyles.page}>
      <PageHead title={PAGE_LABEL.myNews} lead={POST_MESSAGES.myNewsIntro} />
      <NewsFeed viewTeamId={null} tableId="news.mine" source={MY_POSTS_SOURCE} canPost />
    </div>
  );
}
