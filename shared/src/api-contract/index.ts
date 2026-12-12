/* HỢP ĐỒNG API: mỗi nhóm API một file, gom lại ở đây. */
import { ACCOUNT_ENDPOINTS } from './accounts';
import { AUTH_ENDPOINTS } from './auth';
import { BACKUP_ENDPOINTS } from './backups';
import { CALENDAR_ENDPOINTS } from './calendar';
import { CITE_ENDPOINTS } from './cites';
import { DEMO_SEED_ENDPOINTS } from './demo-seed';
import { DRIVE_ENDPOINTS } from './drive';
import { FILE_ENDPOINTS } from './files';
import { HEALTH_ENDPOINTS } from './health';
import { MEMBER_INFO_ENDPOINTS } from './member-info';
import { MEMBER_WORK_ENDPOINTS } from './member-work';
import { MEMBER_ENDPOINTS } from './members';
import { MEMBERSHIP_ENDPOINTS } from './memberships';
import { NOTIFY_ENDPOINTS } from './notify';
import { POST_ENDPOINTS } from './posts';
import { PROFILE_ENDPOINTS } from './profile';
import { SOURCE_GROUP_ENDPOINTS } from './source-groups';
import { SOURCE_ENDPOINTS } from './sources';
import { TASK_ENDPOINTS } from './tasks';
import { TEAM_SETTINGS_ENDPOINTS } from './team-settings';
import { TEAM_ENDPOINTS } from './teams';
import { TAG_ENDPOINTS } from './tags';

export * from './accounts';
export * from './auth';
export * from './backups';
export * from './calendar';
export * from './cites';
export * from './common';
export * from './demo-seed';
export * from './drive';
export * from './files';
export * from './google-connect';
export * from './health';
export * from './member-info';
export * from './member-work';
export * from './members';
export * from './memberships';
export * from './notify';
export * from './posts';
export * from './profile';
export * from './source-groups';
export * from './sources';
export * from './task-reports';
export * from './tasks';
export * from './team-settings';
export * from './teams';
export * from './tags';

/** Mọi đường dẫn API, theo nhóm. Vd ENDPOINTS.health.check */
export const ENDPOINTS = {
  accounts: ACCOUNT_ENDPOINTS,
  auth: AUTH_ENDPOINTS,
  backups: BACKUP_ENDPOINTS,
  calendar: CALENDAR_ENDPOINTS,
  cites: CITE_ENDPOINTS,
  demoSeed: DEMO_SEED_ENDPOINTS,
  drive: DRIVE_ENDPOINTS,
  files: FILE_ENDPOINTS,
  health: HEALTH_ENDPOINTS,
  memberInfo: MEMBER_INFO_ENDPOINTS,
  memberWork: MEMBER_WORK_ENDPOINTS,
  members: MEMBER_ENDPOINTS,
  memberships: MEMBERSHIP_ENDPOINTS,
  notify: NOTIFY_ENDPOINTS,
  posts: POST_ENDPOINTS,
  profile: PROFILE_ENDPOINTS,
  sourceGroups: SOURCE_GROUP_ENDPOINTS,
  sources: SOURCE_ENDPOINTS,
  tasks: TASK_ENDPOINTS,
  teamSettings: TEAM_SETTINGS_ENDPOINTS,
  teams: TEAM_ENDPOINTS,
  tags: TAG_ENDPOINTS,
} as const;
