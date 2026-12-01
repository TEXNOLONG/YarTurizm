type EquippedItems = Record<string, string | undefined>;

type ShopItem = {
  id: string;
  slot: string;
  color?: string;
};

const SHOP_ITEMS_COLORS: ShopItem[] = [
  { id: "hat_cap_neon", slot: "hat", color: "#a3e635" },
  { id: "hat_beanie", slot: "hat", color: "#0a0a0a" },
  { id: "hat_helmet", slot: "hat", color: "#facc15" },
  { id: "hat_crown", slot: "hat", color: "#fbbf24" },
  { id: "glasses_round", slot: "glasses", color: "#0a0a0a" },
  { id: "glasses_vr", slot: "glasses", color: "#22d3ee" },
  { id: "glasses_sun", slot: "glasses", color: "#1e293b" },
  { id: "shirt_white", slot: "shirt", color: "#f8fafc" },
  { id: "shirt_red", slot: "shirt", color: "#ef4444" },
  { id: "shirt_neon", slot: "shirt", color: "#a3e635" },
  { id: "shirt_pink", slot: "shirt", color: "#ec4899" },
  { id: "pants_jeans", slot: "pants", color: "#3b82f6" },
  { id: "pants_cargo", slot: "pants", color: "#65a30d" },
  { id: "pants_sweat", slot: "pants", color: "#475569" },
  { id: "jacket_hoodie", slot: "jacket", color: "#1f2937" },
  { id: "jacket_bomber", slot: "jacket", color: "#0f766e" },
  { id: "jacket_neon", slot: "jacket", color: "#a3e635" },
];

function colorOf(id: string | undefined, fallback: string): string {
  if (!id) return fallback;
  return SHOP_ITEMS_COLORS.find((i) => i.id === id)?.color ?? fallback;
}

export function EquippedAvatar({
  equipped,
  size = 44,
  className = "",
}: {
  equipped: EquippedItems;
  size?: number;
  className?: string;
}) {
  const shirtColor = colorOf(equipped.shirt, "#a3e635");
  const pantsColor = colorOf(equipped.pants, "#3b82f6");
  const hatColor = colorOf(equipped.hat, "");
  const jacketColor = colorOf(equipped.jacket, "");
  const glassesColor = colorOf(equipped.glasses, "");

  const hasHat = !!equipped.hat;
  const hasJacket = !!equipped.jacket;
  const hasGlasses = !!equipped.glasses;

  return (
    <div
      className={className}
      style={{ width: size, height: size }}
      role="img"
      aria-label="Персонаж игрока"
    >
      <svg
        viewBox="0 0 48 56"
        width={size}
        height={size}
        xmlns="http://www.w3.org/2000/svg"
      >
        {/* Hat brim */}
        {hasHat && equipped.hat !== "hat_crown" && (
          <rect x="13" y="10" width="22" height="5" rx="1.5" fill={hatColor} opacity="0.9" />
        )}
        {/* Hat top */}
        {hasHat && equipped.hat !== "hat_crown" && equipped.hat !== "hat_helmet" && (
          <rect x="16" y="4" width="16" height="8" rx="2" fill={hatColor} />
        )}
        {/* Helmet */}
        {equipped.hat === "hat_helmet" && (
          <path d="M14 14 Q14 4 24 4 Q34 4 34 14 Z" fill={hatColor} />
        )}
        {/* Crown */}
        {equipped.hat === "hat_crown" && (
          <path d="M14 13 L16 7 L20 11 L24 5 L28 11 L32 7 L34 13 Z" fill={hatColor} />
        )}

        {/* Head */}
        <circle cx="24" cy="20" r="10" fill="#f4c3a0" />

        {/* Eyes */}
        <circle cx="20.5" cy="19" r="1.2" fill="#1e293b" />
        <circle cx="27.5" cy="19" r="1.2" fill="#1e293b" />

        {/* Smile */}
        <path d="M20.5 23 Q24 26 27.5 23" stroke="#c9836a" strokeWidth="1" fill="none" strokeLinecap="round" />

        {/* Glasses */}
        {hasGlasses && equipped.glasses === "glasses_vr" && (
          <rect x="14" y="17" width="20" height="5" rx="2" fill={glassesColor} opacity="0.85" />
        )}
        {hasGlasses && equipped.glasses !== "glasses_vr" && (
          <>
            <rect x="15" y="17" width="7" height="5" rx="2" fill="none" stroke={glassesColor} strokeWidth="1.2" />
            <rect x="26" y="17" width="7" height="5" rx="2" fill="none" stroke={glassesColor} strokeWidth="1.2" />
            <line x1="22" y1="19.5" x2="26" y2="19.5" stroke={glassesColor} strokeWidth="1.2" />
          </>
        )}

        {/* Neck */}
        <rect x="21" y="29" width="6" height="4" fill="#f4c3a0" />

        {/* Jacket base (under shirt) */}
        {hasJacket && (
          <rect x="11" y="32" width="26" height="16" rx="3" fill={jacketColor} />
        )}

        {/* Shirt body */}
        <rect x="14" y="32" width="20" height="14" rx="2" fill={shirtColor} />

        {/* Jacket lapels */}
        {hasJacket && (
          <>
            <path d="M14 32 L11 35 L11 46 L16 46 L14 38 Z" fill={jacketColor} opacity="0.7" />
            <path d="M34 32 L37 35 L37 46 L32 46 L34 38 Z" fill={jacketColor} opacity="0.7" />
          </>
        )}

        {/* Left arm */}
        <rect x="8" y="33" width="6" height="12" rx="2.5" fill={hasJacket ? jacketColor : shirtColor} />
        {/* Right arm */}
        <rect x="34" y="33" width="6" height="12" rx="2.5" fill={hasJacket ? jacketColor : shirtColor} />

        {/* Left pants */}
        <rect x="14" y="44" width="9" height="11" rx="2" fill={pantsColor} />
        {/* Right pants */}
        <rect x="25" y="44" width="9" height="11" rx="2" fill={pantsColor} />

        {/* Shoes */}
        <ellipse cx="18" cy="55" rx="5" ry="2.5" fill="#1e293b" />
        <ellipse cx="30" cy="55" rx="5" ry="2.5" fill="#1e293b" />
      </svg>
    </div>
  );
}
