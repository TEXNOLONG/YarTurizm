import { useState, useRef, useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { useGetMe } from "@workspace/api-client-react";
import { useLocation } from "wouter";
import { Button } from "@/components/ui/button";
import {
  Zap, Trophy, Gift, Check, Lock, Star, ChevronLeft, ChevronRight,
  Compass, MessageSquare, Gamepad2, Target, Calendar, Users, Coins, Shirt
} from "lucide-react";
import { cn } from "@/lib/utils";
import { toast } from "sonner";
import { AvatarHuman, type ShopItem, type EquippedItems } from "@/components/avatar-human";

const SEASON_NUMBER = Math.ceil(
  (Date.now() - new Date("2026-01-05").getTime()) / (30 * 24 * 3600 * 1000)
);

const WEEKLY_TASKS = [
  { code: "play_quest", label: "Пройди 1 квест", icon: Compass, xp: 100, target: 1 },
  { code: "send_messages", label: "Отправь 10 сообщений в чате", icon: MessageSquare, xp: 50, target: 10 },
  { code: "play_minigame", label: "Сыграй в мини-игру", icon: Gamepad2, xp: 75, target: 1 },
  { code: "earn_points", label: "Набери 200 очков в квестах", icon: Target, xp: 120, target: 200 },
  { code: "login_days", label: "Зайди 3 дня подряд", icon: Calendar, xp: 80, target: 3 },
  { code: "team_play", label: "Пройди квест в команде", icon: Users, xp: 150, target: 1 },
];

const SHOP_ITEMS_MINI: ShopItem[] = [
  { id: "hat_cap_neon", slot: "hat", name: "Неоновая кепка", price: 100, color: "#a3e635", description: "" },
  { id: "hat_beanie", slot: "hat", name: "Чёрная шапка", price: 80, color: "#0a0a0a", description: "" },
  { id: "hat_helmet", slot: "hat", name: "Каска", price: 250, color: "#facc15", description: "" },
  { id: "hat_crown", slot: "hat", name: "Корона", price: 1000, color: "#fbbf24", description: "" },
  { id: "glasses_round", slot: "glasses", name: "Очки", price: 60, color: "#0a0a0a", description: "" },
  { id: "glasses_vr", slot: "glasses", name: "VR-визор", price: 350, color: "#22d3ee", description: "" },
  { id: "glasses_sun", slot: "glasses", name: "Солнечные", price: 90, color: "#1e293b", description: "" },
  { id: "shirt_red", slot: "shirt", name: "Красная футболка", price: 50, color: "#ef4444", description: "" },
  { id: "shirt_neon", slot: "shirt", name: "Неоновая", price: 120, color: "#a3e635", description: "" },
  { id: "shirt_pink", slot: "shirt", name: "Розовая", price: 80, color: "#ec4899", description: "" },
  { id: "pants_cargo", slot: "pants", name: "Карго", price: 100, color: "#65a30d", description: "" },
  { id: "pants_sweat", slot: "pants", name: "Спортивки", price: 70, color: "#475569", description: "" },
  { id: "jacket_hoodie", slot: "jacket", name: "Худи", price: 180, color: "#1f2937", description: "" },
  { id: "jacket_bomber", slot: "jacket", name: "Бомбер", price: 220, color: "#0f766e", description: "" },
  { id: "jacket_neon", slot: "jacket", name: "Светоотражающая", price: 400, color: "#a3e635", description: "" },
];

type TierReward = {
  kind: "xp" | "coins" | "skin";
  label: string;
  value?: number;
  itemId?: string;
  color?: string;
  icon?: string;
};

function buildTiers(): Array<{ level: number; xpRequired: number; free: TierReward; premium: TierReward }> {
  const tiers = [];
  const premiumSkins = [
    { itemId: "hat_cap_neon", label: "Неоновая кепка", color: "#a3e635" },
    { itemId: "glasses_vr", label: "VR-визор", color: "#22d3ee" },
    { itemId: "shirt_neon", label: "Неоновая футболка", color: "#a3e635" },
    { itemId: "jacket_hoodie", label: "Худи", color: "#1f2937" },
    { itemId: "pants_cargo", label: "Карго", color: "#65a30d" },
    { itemId: "hat_helmet", label: "Каска", color: "#facc15" },
    { itemId: "jacket_bomber", label: "Бомбер", color: "#0f766e" },
    { itemId: "glasses_round", label: "Очки", color: "#0a0a0a" },
    { itemId: "shirt_pink", label: "Розовая футболка", color: "#ec4899" },
    { itemId: "hat_crown", label: "Корона", color: "#fbbf24" },
    { itemId: "jacket_neon", label: "Светоотражающая", color: "#a3e635" },
    { itemId: "glasses_sun", label: "Солнечные очки", color: "#1e293b" },
    { itemId: "shirt_red", label: "Красная футболка", color: "#ef4444" },
    { itemId: "pants_sweat", label: "Спортивки", color: "#475569" },
    { itemId: "hat_beanie", label: "Чёрная шапка", color: "#0a0a0a" },
  ];
  for (let i = 1; i <= 30; i++) {
    const isBig = i % 5 === 0;
    const skin = premiumSkins[(i - 1) % premiumSkins.length];
    tiers.push({
      level: i,
      xpRequired: i * 200,
      free: isBig
        ? { kind: "coins" as const, label: `${i * 20} монет`, value: i * 20, icon: "coins" }
        : { kind: "xp" as const, label: `${50 + i * 10} XP`, value: 50 + i * 10, icon: "zap" },
      premium: i % 3 === 0 || isBig
        ? { kind: "skin" as const, label: skin.label, itemId: skin.itemId, color: skin.color, icon: "shirt" }
        : { kind: "coins" as const, label: `${i * 40} монет`, value: i * 40, icon: "coins" },
    });
  }
  return tiers;
}

const TIERS = buildTiers();
const TOTAL_XP_MAX = TIERS[TIERS.length - 1].xpRequired;

function RewardIcon({ reward, size = "sm" }: { reward: TierReward; size?: "sm" | "md" }) {
  const cls = size === "sm" ? "h-4 w-4" : "h-6 w-6";
  if (reward.kind === "skin" && reward.color) {
    return (
      <div
        className={cn("rounded-sm border border-white/20 shrink-0", size === "sm" ? "h-5 w-5" : "h-7 w-7")}
        style={{ background: reward.color }}
      />
    );
  }
  if (reward.icon === "coins") return <Coins className={cn(cls, "text-yellow-400")} />;
  if (reward.icon === "shirt") return <Shirt className={cn(cls, "text-primary")} />;
  return <Zap className={cn(cls, "text-primary")} />;
}

function TierCard({
  tier,
  currentXP,
  claimedFree,
  claimedPremium,
  onClaimFree,
  onClaimPremium,
  isCenter,
}: {
  tier: ReturnType<typeof buildTiers>[0];
  currentXP: number;
  claimedFree: boolean;
  claimedPremium: boolean;
  onClaimFree: () => void;
  onClaimPremium: () => void;
  isCenter: boolean;
}) {
  const unlocked = currentXP >= tier.xpRequired;
  const isCurrent = currentXP >= (TIERS[tier.level - 2]?.xpRequired ?? 0) && !unlocked;

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: (tier.level - 1) * 0.02 }}
      className={cn(
        "flex flex-col items-center gap-1 shrink-0 select-none",
        isCenter && "scale-105",
      )}
      style={{ width: 88 }}
    >
      {/* Premium reward (top) */}
      <div
        className={cn(
          "w-full border-2 p-2 flex flex-col items-center gap-1 min-h-[72px] justify-center transition-all",
          claimedPremium
            ? "border-yellow-500 bg-yellow-500/10"
            : unlocked
            ? "border-yellow-500/60 bg-yellow-500/5 cursor-pointer hover:bg-yellow-500/10"
            : "border-border opacity-50",
        )}
        onClick={unlocked && !claimedPremium ? onClaimPremium : undefined}
      >
        <div className="text-[9px] font-mono font-bold uppercase text-yellow-500 mb-1">PREMIUM</div>
        <RewardIcon reward={tier.premium} />
        <div className="text-[9px] font-mono text-center text-muted-foreground leading-tight mt-0.5">
          {tier.premium.label}
        </div>
        {claimedPremium ? (
          <Check className="h-3 w-3 text-yellow-500 mt-0.5" />
        ) : unlocked ? (
          <Gift className="h-3 w-3 text-yellow-500 mt-0.5" />
        ) : (
          <Lock className="h-3 w-3 text-muted-foreground/40 mt-0.5" />
        )}
      </div>

      {/* Level badge + XP */}
      <div className={cn(
        "w-full flex flex-col items-center py-1.5 border-2 transition-all",
        unlocked ? "border-primary bg-primary/10" : isCurrent ? "border-primary/50 bg-primary/5" : "border-border bg-card",
      )}>
        <span className={cn(
          "text-base font-black tabular-nums leading-none",
          unlocked ? "text-primary" : isCurrent ? "text-primary/70" : "text-muted-foreground",
        )}>
          {tier.level}
        </span>
        <span className="text-[8px] font-mono text-muted-foreground/60">{tier.xpRequired} XP</span>
        {unlocked && <div className="h-1 w-1 rounded-full bg-primary mt-0.5" />}
      </div>

      {/* Free reward (bottom) */}
      <div
        className={cn(
          "w-full border-2 p-2 flex flex-col items-center gap-1 min-h-[72px] justify-center transition-all",
          claimedFree
            ? "border-primary bg-primary/10"
            : unlocked
            ? "border-primary/60 bg-primary/5 cursor-pointer hover:bg-primary/10"
            : "border-border opacity-50",
        )}
        onClick={unlocked && !claimedFree ? onClaimFree : undefined}
      >
        <div className="text-[9px] font-mono font-bold uppercase text-primary mb-1">FREE</div>
        <RewardIcon reward={tier.free} />
        <div className="text-[9px] font-mono text-center text-muted-foreground leading-tight mt-0.5">
          {tier.free.label}
        </div>
        {claimedFree ? (
          <Check className="h-3 w-3 text-primary mt-0.5" />
        ) : unlocked ? (
          <Gift className="h-3 w-3 text-primary mt-0.5" />
        ) : (
          <Lock className="h-3 w-3 text-muted-foreground/40 mt-0.5" />
        )}
      </div>
    </motion.div>
  );
}

function AvatarPreview({ equipped }: { equipped: EquippedItems }) {
  return (
    <div className="h-40 w-32 shrink-0">
      <AvatarHuman equipped={equipped} items={SHOP_ITEMS_MINI} size={128} bobbing />
    </div>
  );
}

function storageKey(userId: number) {
  return `bp-s${SEASON_NUMBER}-u${userId}`;
}

type BPState = {
  claimedFree: number[];
  claimedPremium: number[];
};

export default function BattlePass() {
  const [, setLocation] = useLocation();
  const { data: me, isLoading: meLoading } = useGetMe();
  const [bpState, setBpState] = useState<BPState>({ claimedFree: [], claimedPremium: [] });
  const [previewEquipped, setPreviewEquipped] = useState<EquippedItems>({});
  const trackRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!meLoading && !me?.user) setLocation("/login");
  }, [me, meLoading, setLocation]);

  const userId = me?.user?.id;
  const currentXP = me?.user ? me.user.points ?? 0 : 0;
  const currentLevel = TIERS.findIndex((t) => t.xpRequired > currentXP);
  const currentTierIdx = currentLevel === -1 ? 29 : Math.max(currentLevel - 1, 0);

  useEffect(() => {
    if (!userId) return;
    try {
      const raw = localStorage.getItem(storageKey(userId));
      if (raw) setBpState(JSON.parse(raw));
    } catch {}
  }, [userId]);

  useEffect(() => {
    if (!trackRef.current || !userId) return;
    const el = trackRef.current;
    const cardWidth = 88 + 8;
    const centerOffset = el.clientWidth / 2 - cardWidth / 2;
    el.scrollLeft = currentTierIdx * cardWidth - centerOffset;
  }, [currentTierIdx, userId]);

  const save = (next: BPState) => {
    if (!userId) return;
    localStorage.setItem(storageKey(userId), JSON.stringify(next));
    setBpState(next);
  };

  const claimFree = async (level: number) => {
    const tier = TIERS[level - 1];
    if (currentXP < tier.xpRequired) { toast.error("Недостаточно XP"); return; }
    if (bpState.claimedFree.includes(level)) { toast("Уже получено!"); return; }
    const next = { ...bpState, claimedFree: [...bpState.claimedFree, level] };
    save(next);
    if (tier.free.kind === "skin" && tier.free.itemId) {
      const slot = SHOP_ITEMS_MINI.find(i => i.id === tier.free.itemId)?.slot;
      if (slot) setPreviewEquipped(prev => ({ ...prev, [slot]: tier.free.itemId }));
      // Add skin to real inventory in DB
      fetch("/api/battle-pass/claim", {
        method: "POST", credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ itemId: tier.free.itemId }),
      }).catch(() => {});
    }
    if (tier.free.kind === "coins" && tier.free.value) {
      // Award points via minigames
      fetch("/api/minigames/battle_pass/scores", {
        method: "POST", credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ score: tier.free.value * 5 }),
      }).catch(() => {});
    }
    toast.success(`Получено: ${tier.free.label}`);
  };

  const claimPremium = async (level: number) => {
    const tier = TIERS[level - 1];
    if (currentXP < tier.xpRequired) { toast.error("Недостаточно XP"); return; }
    if (bpState.claimedPremium.includes(level)) { toast("Уже получено!"); return; }
    const next = { ...bpState, claimedPremium: [...bpState.claimedPremium, level] };
    save(next);
    if (tier.premium.kind === "skin" && tier.premium.itemId) {
      const slot = SHOP_ITEMS_MINI.find(i => i.id === tier.premium.itemId)?.slot;
      if (slot) setPreviewEquipped(prev => ({ ...prev, [slot]: tier.premium.itemId }));
      // Add skin to real inventory in DB
      fetch("/api/battle-pass/claim", {
        method: "POST", credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ itemId: tier.premium.itemId }),
      }).catch(() => {});
    }
    if (tier.premium.kind === "coins" && tier.premium.value) {
      fetch("/api/minigames/battle_pass/scores", {
        method: "POST", credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ score: tier.premium.value * 5 }),
      }).catch(() => {});
    }
    toast.success(`Получено: ${tier.premium.label}`);
  };

  const scrollBy = (dir: -1 | 1) => {
    if (!trackRef.current) return;
    trackRef.current.scrollBy({ left: dir * (88 + 8) * 5, behavior: "smooth" });
  };

  const xpPercent = Math.min((currentXP / TOTAL_XP_MAX) * 100, 100);
  const displayLevel = currentTierIdx + 1;

  const seasonEnd = new Date("2026-01-05");
  seasonEnd.setMonth(seasonEnd.getMonth() + SEASON_NUMBER);
  const daysLeft = Math.max(0, Math.ceil((seasonEnd.getTime() - Date.now()) / (24 * 3600 * 1000)));

  return (
    <div className="min-h-screen bg-background">
      {/* Hero header */}
      <div className="relative bg-gradient-to-b from-primary/20 via-primary/5 to-background border-b-2 border-border pb-0">
        <div className="container max-w-6xl mx-auto px-4 pt-6 pb-0">
          <div className="flex flex-col md:flex-row items-start md:items-center gap-4 mb-4">
            <div className="flex-1">
              <div className="flex items-center gap-2 mb-1">
                <Zap className="h-8 w-8 text-primary" />
                <div>
                  <h1 className="text-3xl md:text-5xl font-black uppercase leading-none tracking-tight">
                    Боевой Пропуск
                  </h1>
                  <p className="text-xs font-mono text-muted-foreground mt-0.5">
                    СЕЗОН {SEASON_NUMBER} · {daysLeft} дней осталось
                  </p>
                </div>
              </div>

              {/* XP bar */}
              <div className="mt-3 space-y-1.5">
                <div className="flex justify-between text-sm font-mono">
                  <span className="text-muted-foreground">Уровень <span className="text-foreground font-black">{displayLevel}</span></span>
                  <span className="text-primary font-black">{currentXP.toLocaleString()} XP</span>
                </div>
                <div className="h-6 border-2 border-border bg-muted relative overflow-hidden">
                  <motion.div
                    className="h-full bg-gradient-to-r from-primary to-primary/80 relative"
                    initial={{ width: 0 }}
                    animate={{ width: `${xpPercent}%` }}
                    transition={{ duration: 1, ease: "easeOut" }}
                  >
                    <div className="absolute inset-0 bg-[linear-gradient(90deg,transparent_0%,rgba(255,255,255,0.15)_50%,transparent_100%)] animate-pulse" />
                  </motion.div>
                  <div className="absolute inset-0 flex items-center justify-center">
                    <span className="text-[10px] font-mono font-black text-white/90 drop-shadow">
                      {currentXP} / {TOTAL_XP_MAX} XP
                    </span>
                  </div>
                </div>
              </div>
            </div>

            {/* Avatar preview */}
            <div className="flex flex-col items-center gap-1">
              <AvatarPreview equipped={previewEquipped} />
              <span className="text-[9px] font-mono text-muted-foreground uppercase">Предпросмотр скинов</span>
            </div>
          </div>

          {/* Legend */}
          <div className="flex items-center gap-4 pb-3 text-[10px] font-mono text-muted-foreground">
            <div className="flex items-center gap-1.5">
              <div className="w-3 h-3 border border-primary bg-primary/10" />
              <span>FREE — бесплатный трек</span>
            </div>
            <div className="flex items-center gap-1.5">
              <div className="w-3 h-3 border border-yellow-500 bg-yellow-500/10" />
              <span>PREMIUM — скины и больше монет</span>
            </div>
            <div className="flex items-center gap-1.5">
              <Gift className="h-3 w-3 text-primary" />
              <span>Нажми чтобы забрать</span>
            </div>
          </div>
        </div>
      </div>

      {/* Track */}
      <div className="relative border-b-2 border-border bg-card/50">
        <div className="container max-w-6xl mx-auto px-0 md:px-4">
          {/* Nav arrows */}
          <button
            onClick={() => scrollBy(-1)}
            className="absolute left-1 md:left-2 top-1/2 -translate-y-1/2 z-10 h-8 w-8 bg-card border-2 border-border flex items-center justify-center hover:bg-muted transition-colors shadow-lg"
          >
            <ChevronLeft className="h-4 w-4" />
          </button>
          <button
            onClick={() => scrollBy(1)}
            className="absolute right-1 md:right-2 top-1/2 -translate-y-1/2 z-10 h-8 w-8 bg-card border-2 border-border flex items-center justify-center hover:bg-muted transition-colors shadow-lg"
          >
            <ChevronRight className="h-4 w-4" />
          </button>

          {/* Scrollable track */}
          <div
            ref={trackRef}
            className="overflow-x-auto scrollbar-hide py-4 px-10"
            style={{ scrollbarWidth: "none", msOverflowStyle: "none" }}
          >
            <div className="flex gap-2 w-max mx-auto">
              {TIERS.map((tier) => (
                <TierCard
                  key={tier.level}
                  tier={tier}
                  currentXP={currentXP}
                  claimedFree={bpState.claimedFree.includes(tier.level)}
                  claimedPremium={bpState.claimedPremium.includes(tier.level)}
                  onClaimFree={() => claimFree(tier.level)}
                  onClaimPremium={() => claimPremium(tier.level)}
                  isCenter={tier.level === displayLevel}
                />
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* Weekly tasks */}
      <div className="container max-w-4xl mx-auto px-4 py-6">
        <div className="flex items-center gap-2 mb-4">
          <Star className="h-5 w-5 text-primary" />
          <h2 className="text-sm font-black uppercase tracking-widest text-muted-foreground">
            Задания сезона — выполняй, чтобы получить XP
          </h2>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {WEEKLY_TASKS.map((task, i) => {
            const Icon = task.icon;
            return (
              <motion.div
                key={task.code}
                initial={{ opacity: 0, x: -16 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ delay: i * 0.07 }}
                className="border-2 border-border p-4 flex items-center gap-4 bg-card"
              >
                <div className="w-10 h-10 border-2 border-border flex items-center justify-center shrink-0 text-muted-foreground">
                  <Icon className="h-5 w-5" />
                </div>
                <div className="flex-1 min-w-0">
                  <p className="font-bold text-sm">{task.label}</p>
                  <p className="text-xs font-mono text-muted-foreground mt-0.5">
                    Выдаётся системой автоматически
                  </p>
                </div>
                <div className="shrink-0 font-mono text-sm font-black text-primary">
                  +{task.xp} XP
                </div>
              </motion.div>
            );
          })}
        </div>

        <div className="mt-4 p-4 border border-border bg-muted/20 text-xs font-mono text-muted-foreground">
          ⚡ XP начисляется автоматически за действия в игре. Скины из PREMIUM трека открываются в гардеробе.
        </div>
      </div>
    </div>
  );
}
