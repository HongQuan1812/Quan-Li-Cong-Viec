/* Biểu tượng ba cảm xúc của tin (REACTIONS của bản mẫu): Thích xanh, Yêu thích đỏ, Haha vàng. */
import type { ReactNode } from 'react';
import type { PostReactionKind } from '@qlcv/shared';

export const REACTION_ICON: Record<PostReactionKind, ReactNode> = {
  like: (
    <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true">
      <circle cx="12" cy="12" r="12" fill="#1877F2" />
      <path d="M7 11h2.2v6.5H7zM10.2 17.5V11l2.6-4.2c.3-.5 1.1-.4 1.3.2.1.4.1.8 0 1.2l-.6 2.3h3.2c.8 0 1.4.8 1.2 1.6l-1.1 4.6c-.2.6-.7 1-1.3 1z" fill="#fff" />
    </svg>
  ),
  love: (
    <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true">
      <circle cx="12" cy="12" r="12" fill="#F02849" />
      <path d="M12 17.6s-5.2-3-5.2-6.6c0-1.6 1.2-2.9 2.7-2.9 1.1 0 2 .6 2.5 1.5.5-.9 1.4-1.5 2.5-1.5 1.5 0 2.7 1.3 2.7 2.9 0 3.6-5.2 6.6-5.2 6.6z" fill="#fff" />
    </svg>
  ),
  haha: (
    <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true">
      <circle cx="12" cy="12" r="12" fill="#F7B928" />
      <path d="M6.8 9.6l2.4.9-2.4.9M17.2 9.6l-2.4.9 2.4.9" stroke="#5B3A00" strokeWidth="1.3" fill="none" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M6.5 13.2h11c0 3.2-2.5 5.4-5.5 5.4s-5.5-2.2-5.5-5.4z" fill="#5B3A00" />
      <path d="M9 17.4c.8-.8 1.8-1.2 3-1.2s2.2.4 3 1.2c-.9.7-1.9 1.1-3 1.1s-2.1-.4-3-1.1z" fill="#F0506E" />
    </svg>
  ),
};
