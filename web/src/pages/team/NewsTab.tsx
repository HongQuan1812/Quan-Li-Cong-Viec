/* Thẻ Tin tức của trang nhóm (#/nhom/<id>/tin-tuc; docs 11): tin của nhóm và tin nhóm khác / cá nhân chia sẻ cho; + Đăng tin khi có Đăng tin. Nhóm cá nhân không có thẻ này.
   Mở thẳng đường dẫn mà không có thẻ thì về Phân công. */
import { useMemo } from 'react';
import { Navigate } from 'react-router';
import { canPostNews, hasNews } from '@qlcv/shared';
import { teamPostsSource } from '../../api/posts';
import { teamPagePath } from '../../app/paths';
import { NewsFeed } from '../../features/news/NewsFeed';
import { useTeamOutlet } from './teamOutlet';

/**
 * Thẻ Tin tức.
 * @returns  bảng tin của nhóm
 */
export function NewsTab() {
  const { team, access } = useTeamOutlet();
  const source = useMemo(() => teamPostsSource(team.id), [team.id]);
  if (!hasNews(access)) return <Navigate to={teamPagePath(team.id)} replace />;
  return <NewsFeed key={team.id} viewTeamId={team.id} viewTeamName={team.name} tableId={`team.${team.id}.news`} source={source} canPost={canPostNews(access)} />;
}
