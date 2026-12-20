const SHIELD_PATH =
  "M 399 224 L 378 229 L 340 235 L 314 240 L 284 246 L 255 250 L 228 256 L 214 267 L 208 286 " +
  "L 216 300 L 222 325 L 226 350 L 230 375 L 234 405 L 239 435 L 244 465 L 249 495 L 253 510 " +
  "L 205 516 L 153 522 L 157 546 L 165 570 L 176 600 L 189 630 L 204 660 L 221 690 L 240 720 " +
  "L 252 726 L 280 732 L 310 738 L 318 745 L 336 765 L 369 795 L 407 825 L 454 855 L 498 885 " +
  "L 515 894 L 538 885 L 561 870 L 587 855 L 611 840 L 633 825 L 653 810 L 671 795 L 688 780 " +
  "L 705 765 L 717 750 L 722 744 L 758 732 L 787 726 L 799 720 L 809 705 L 818 690 L 827 675 " +
  "L 835 660 L 843 645 L 850 630 L 857 615 L 863 600 L 869 585 L 874 570 L 879 555 L 883 540 " +
  "L 887 525 L 830 517 L 775 510 L 778 495 L 781 480 L 786 450 L 791 420 L 795 390 L 799 360 " +
  "L 803 330 L 806 300 L 809 285 L 810 272 L 806 261 L 789 255 L 771 250 L 752 245 L 732 240 " +
  "L 710 235 L 680 230 L 652 225 L 631 223";

const GLINT_STAR =
  "M 516 356 C 521 412 524 434 610 450 C 524 466 521 488 516 544 C 511 488 508 466 422 450 C 508 434 511 412 516 356 Z";

export default function CrestFx() {
  return (
    <svg className="crest-fx" viewBox="0 0 1024 1024" aria-hidden="true" focusable="false">
      <defs>
        <linearGradient id="crestTraceGrad" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#fff8e2" />
          <stop offset="50%" stopColor="#f4d78d" />
          <stop offset="100%" stopColor="#c9a24b" />
        </linearGradient>
        <filter id="crestTraceGlow" x="-15%" y="-15%" width="130%" height="130%">
          <feGaussianBlur stdDeviation="8" result="blur" />
          <feMerge>
            <feMergeNode in="blur" />
            <feMergeNode in="SourceGraphic" />
          </feMerge>
        </filter>
        <linearGradient id="diamondBeamGrad" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0%" stopColor="#fff7df" stopOpacity="0" />
          <stop offset="38%" stopColor="#fff7df" stopOpacity="0.7" />
          <stop offset="50%" stopColor="#ffffff" stopOpacity="1" />
          <stop offset="62%" stopColor="#fff7df" stopOpacity="0.7" />
          <stop offset="100%" stopColor="#fff7df" stopOpacity="0" />
        </linearGradient>
        <mask id="crestAlphaMask" maskUnits="userSpaceOnUse" x="0" y="0" width="1024" height="1024">
          <image href="/brand/vness-logo.png" width="1024" height="1024" />
        </mask>
      </defs>

      <path className="crest-trace" d={SHIELD_PATH} pathLength="100" filter="url(#crestTraceGlow)" />

      <g mask="url(#crestAlphaMask)">
        <rect className="diamond-beam" x="0" y="280" width="90" height="300" fill="url(#diamondBeamGrad)" />
        <rect className="diamond-flash" x="285" y="285" width="475" height="290" fill="#fff3cf" />
      </g>

      <path className="diamond-glint" d={GLINT_STAR} fill="#fff8e2" />
    </svg>
  );
}
