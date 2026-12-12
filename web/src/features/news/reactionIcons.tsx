/* Biểu tượng năm cảm xúc của tin (REACTIONS của bản mẫu, thêm Wow, Phẫn nộ): Thích xanh, Yêu thích đỏ, Haha và Wow vàng, Phẫn nộ cam đỏ. */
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
  wow: (
    <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true">
      <circle cx="12" cy="12" r="12" fill="#F7B928" />
      <path d="M6.3 6.9c.5-1 1.6-1.6 2.8-1.4M17.7 6.9c-.5-1-1.6-1.6-2.8-1.4" stroke="#5B3A00" strokeWidth="1.3" fill="none" strokeLinecap="round" />
      <ellipse cx="8.3" cy="10" rx="1.4" ry="1.8" fill="#5B3A00" />
      <ellipse cx="15.7" cy="10" rx="1.4" ry="1.8" fill="#5B3A00" />
      <ellipse cx="12" cy="16.6" rx="2.7" ry="3.4" fill="#5B3A00" />
    </svg>
  ),
  angry: (
    <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true">
      <circle cx="12" cy="12" r="12" fill="#E9573F" />
      <path d="M5.8 9.4l4.6 2.1M18.2 9.4l-4.6 2.1" stroke="#4A1208" strokeWidth="1.6" fill="none" strokeLinecap="round" />
      <circle cx="8.6" cy="12.9" r="1.4" fill="#4A1208" />
      <circle cx="15.4" cy="12.9" r="1.4" fill="#4A1208" />
      <path d="M8.6 18.2c.8-1.2 2-1.8 3.4-1.8s2.6.6 3.4 1.8" stroke="#4A1208" strokeWidth="1.6" fill="none" strokeLinecap="round" />
    </svg>
  ),
};
