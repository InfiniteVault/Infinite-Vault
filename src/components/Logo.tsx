
import { useId } from "react";

type Props = {
  size?: number;
};

export default function Logo({ size = 48 }: Props) {
  const uniqueId = useId().replace(/:/g, "");
  const goldId = `vault-gold-${uniqueId}`;
  const glowId = `vault-glow-${uniqueId}`;

  const infinityPath =
    "M50 50 C25 15 8 30 8 50 C8 70 28 82 50 50 C72 18 92 30 92 50 C92 70 72 82 50 50";

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 100 100"
      role="img"
      aria-label="Infinite Vault"
      xmlns="http://www.w3.org/2000/svg"
    >
      <defs>
        <linearGradient id={goldId} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#FFF2CC" />
          <stop offset="28%" stopColor="#D8B66A" />
          <stop offset="52%" stopColor="#F8E5AE" />
          <stop offset="78%" stopColor="#C49A4A" />
          <stop offset="100%" stopColor="#8E692F" />
        </linearGradient>

        <filter id={glowId} x="-40%" y="-40%" width="180%" height="180%">
          <feGaussianBlur stdDeviation="2" />
        </filter>
      </defs>

      {/* Fine outer emblem */}
      <circle
        cx="50"
        cy="50"
        r="44"
        fill="none"
        stroke={`url(#${goldId})`}
        strokeWidth="0.7"
        opacity="0.35"
      />

      {/* Subtle golden glow */}
      <path
        d={infinityPath}
        fill="none"
        stroke="#D8B66A"
        strokeWidth="6"
        strokeLinecap="round"
        opacity="0.12"
        filter={`url(#${glowId})`}
      />

      {/* Main infinity symbol */}
      <path
        d={infinityPath}
        fill="none"
        stroke={`url(#${goldId})`}
        strokeWidth="3.4"
        strokeLinecap="round"
        strokeLinejoin="round"
      />

      {/* Delicate central detail */}
      <path
        d="M46.5 50 L50 46.5 L53.5 50 L50 53.5 Z"
        fill="#F4DEA0"
        opacity="0.95"
      />

      {/* Fine decorative markers */}
      <path
        d="M50 2 V7 M50 93 V98"
        stroke={`url(#${goldId})`}
        strokeWidth="1"
        opacity="0.65"
      />

      <circle cx="50" cy="12" r="1.2" fill="#E7CF91" />
      <circle cx="50" cy="88" r="1.2" fill="#E7CF91" />
    </svg>
  );
}
