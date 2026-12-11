/* Logo động của app (thiết kế "Logo Done", artboard Logo động): chữ o có mắt, mọc tay cầm bút chì đánh dấu tích vào ô vuông,
   cùng lúc chữ ne hiện ra thành "Done", rồi o thu tay về; đứng ở chữ Done 9 giây rồi vẽ lại.
   Màu theo biến CSS (màu nhấn, màu chữ, nền) nên tự đổi ở giao diện tối. Không dùng logo trường. */
import styles from './AppLogo.module.css';

/** Tỉ lệ ngang / dọc của khung vẽ (viewBox 660 × 250; y từ 25 để ô (cao 64 → 236) nằm giữa theo chiều dọc; chữ dời lên để khối chữ (đỉnh D 90 → đáy o 211) cũng giữa ô). */
export const LOGO_RATIO = 660 / 250;

/**
 * Logo động "Done", thay cho tên app trên thanh menu.
 * @param height  chiều cao (px), mặc định 32; bề ngang tính theo tỉ lệ khung vẽ
 * @returns       hình logo (trình đọc màn hình đọc "Done")
 */
export function AppLogo({ height = 32 }: { height?: number }) {
  return (
    <svg className={styles.logo} width={Math.round(height * LOGO_RATIO)} height={height} viewBox="30 25 660 250" role="img" aria-label="Done">
      {/* ô vuông: viền rỗng, bút vẽ xong dấu tích thì tô đặc, tích đổi màu */}
      <rect x="60" y="70" width="160" height="160" rx="36" className={styles.box} />
      <path className={styles.tick} d="M100 150 L135 185 L190 112" />
      <rect className={styles.fill} x="60" y="70" width="160" height="160" rx="36" />
      <path className={styles.tickOnFill} d="M100 150 L135 185 L190 112" />

      {/* chữ D, chữ o (vòng tròn), chữ ne hiện dần */}
      <text x="234" y="209" className={styles.letters} textLength="124" lengthAdjust="spacingAndGlyphs">D</text>
      <circle cx="415" cy="161" r="36" className={styles.letterO} />
      <g className={styles.ne}>
        <text x="472" y="209" className={styles.letters} textLength="196" lengthAdjust="spacingAndGlyphs">ne</text>
      </g>

      {/* tay mọc ra từ chữ o (viền nền bên dưới để tách khỏi chữ) */}
      <g className={styles.arm}>
        <path d="M0 0 C80 -50 260 -50 346 0" className={styles.armHalo} />
        <path d="M0 0 C80 -50 260 -50 346 0" className={styles.armLine} />
      </g>

      {/* mắt nhìn theo bút, chớp mắt */}
      <g className={styles.eyes}>
        <circle cx="397" cy="129" r="15" className={styles.eyeWhite} />
        <circle cx="433" cy="129" r="15" className={styles.eyeWhite} />
        <g className={styles.pupils}>
          <circle cx="397" cy="130" r="6.5" className={styles.ink} />
          <circle cx="433" cy="130" r="6.5" className={styles.ink} />
        </g>
      </g>

      {/* bút chì trong tay */}
      <g className={styles.pen}>
        <g transform="rotate(35)" className={styles.penOutline}>
          <polygon points="0,0 -9,-20 9,-20" fill="#F2D3A0" />
          <polygon points="0,0 -3.5,-8 3.5,-8" className={styles.ink} stroke="none" />
          <rect x="-9" y="-80" width="18" height="60" fill="#F5B83D" />
          <rect x="-9" y="-92" width="18" height="12" fill="#C3CBD8" />
          <rect x="-9" y="-104" width="18" height="12" rx="4" fill="#EE8FA4" />
          <path d="M15 -51 L28 -57 Q32 -41 28 -25 L15 -31 Z" className={styles.hand} />
          <path d="M21 -54 Q24.5 -41 21 -28" fill="none" strokeWidth="2" />
          <path d="M12 -48 Q5 -60 -3 -58" fill="none" strokeWidth="11" />
          <rect x="-16" y="-52" width="20" height="10" rx="5" className={styles.hand} />
          <rect x="-17" y="-43" width="21" height="10" rx="5" className={styles.hand} />
          <rect x="-15" y="-34" width="19" height="9" rx="4.5" className={styles.hand} />
          <rect x="-7" y="-55" width="25" height="30" rx="11" className={styles.hand} stroke="none" />
          <path d="M-3 -55 H7 A11 11 0 0 1 18 -44 V-36 A11 11 0 0 1 7 -25 H-3" fill="none" />
          <path d="M-4 -49 Q-7 -41 -4 -32" fill="none" strokeWidth="2" />
          <path d="M12 -48 Q5 -60 -3 -58" fill="none" className={styles.thumbInner} strokeWidth="5" />
          <path d="M6 -45 L6 -35 M11 -45 L11 -35" strokeWidth="2" />
        </g>
      </g>
    </svg>
  );
}
