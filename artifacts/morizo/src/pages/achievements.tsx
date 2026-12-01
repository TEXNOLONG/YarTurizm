import { useQuery } from "@tanstack/react-query";
import { useGetMe } from "@workspace/api-client-react";
import { Link, useLocation } from "wouter";
import { useEffect } from "react";
import { Award, Compass, Trophy, Map as MapIcon, Users, Star, Zap, MessageSquare, Gamepad2, ShoppingBag, Flag, Target, BookOpen, Shield } from "lucide-react";
import { apiGet } from "@/lib/api";
import { Button } from "@/components/ui/button";
import { Reveal } from "@/components/reveal";
import { cn } from "@/lib/utils";
import { motion } from "framer-motion";

type Achievement = {
  id: number;
  code: string;
  name: string;
  description: string;
  icon?: string;
  earnedAt: string;
};

const ALL_ACHIEVEMENTS = [
  { code: "first_quest", name: "Первопроходец", description: "Пройди свой первый квест", icon: "compass", category: "Квесты", xp: 50 },
  { code: "5_quests", name: "Бывалый искатель", description: "Пройди 5 квестов", icon: "map", category: "Квесты", xp: 150 },
  { code: "10_quests", name: "Мастер улиц", description: "Пройди 10 квестов", icon: "trophy", category: "Квесты", xp: 300 },
  { code: "20_quests", name: "Легенда города", description: "Пройди 20 квестов", icon: "star", category: "Квесты", xp: 600 },
  { code: "team_play", name: "Командный игрок", description: "Пройди квест в составе команды", icon: "users", category: "Команды", xp: 100 },
  { code: "team_captain", name: "Капитан команды", description: "Создай команду и выиграй квест", icon: "flag", category: "Команды", xp: 200 },
  { code: "speed_run", name: "Молния", description: "Пройди квест быстрее всех в этом месяце", icon: "zap", category: "Скорость", xp: 250 },
  { code: "quest_author", name: "Автор квеста", description: "Создай и опубликуй свой квест", icon: "target", category: "Творчество", xp: 200 },
  { code: "quiz_winner", name: "Знаток города", description: "Набери 1000+ очков в Городском Квизе", icon: "gamepad2", category: "Мини-игры", xp: 100 },
  { code: "geo_guesser", name: "Картограф", description: "Сыграй в ГеоГэссер и угадай 3 города подряд", icon: "map", category: "Мини-игры", xp: 120 },
  { code: "shop_buyer", name: "Стиляга", description: "Купи первый предмет в магазине", icon: "shopping_bag", category: "Магазин", xp: 75 },
  { code: "full_equipped", name: "Полный образ", description: "Надень 3 предмета одновременно", icon: "shield", category: "Магазин", xp: 150 },
  { code: "chat_active", name: "Говорун", description: "Отправь 50 сообщений в чате", icon: "message_square", category: "Чат", xp: 80 },
  { code: "theory_reader", name: "Теоретик", description: "Прочитай теорию перед 3 квестами", icon: "book_open", category: "Квесты", xp: 60 },
  { code: "daily_streak", name: "Стабильность", description: "Пройди ежедневный квест 3 дня подряд", icon: "zap", category: "Ежедневные", xp: 200 },
] as const;

const ICONS: Record<string, React.ComponentType<{ className?: string }>> = {
  trophy: Trophy,
  compass: Compass,
  map: MapIcon,
  users: Users,
  star: Star,
  zap: Zap,
  flag: Flag,
  target: Target,
  gamepad2: Gamepad2,
  shopping_bag: ShoppingBag,
  shield: Shield,
  message_square: MessageSquare,
  book_open: BookOpen,
};

const CATEGORY_COLORS: Record<string, string> = {
  "Квесты": "from-violet-600 to-cyan-600",
  "Команды": "from-blue-600 to-indigo-600",
  "Скорость": "from-yellow-500 to-orange-500",
  "Творчество": "from-pink-600 to-rose-600",
  "Мини-игры": "from-green-500 to-emerald-600",
  "Магазин": "from-amber-500 to-yellow-500",
  "Чат": "from-sky-500 to-blue-500",
  "Ежедневные": "from-red-500 to-pink-500",
};

export default function Achievements() {
  const [, setLocation] = useLocation();
  const { data: me, isLoading: meLoading } = useGetMe();

  useEffect(() => {
    if (!meLoading && !me?.user) setLocation("/login");
  }, [me, meLoading, setLocation]);

  const { data, isLoading } = useQuery({
    queryKey: ["achievements", "me"],
    queryFn: () => apiGet<Achievement[]>("/achievements/mine"),
    enabled: !!me?.user,
  });

  const earnedCodes = new Set((data ?? []).map((a) => a.code));
  const earnedMap = new Map((data ?? []).map((a) => [a.code, a]));
  const earnedCount = earnedCodes.size;

  const categories = [...new Set(ALL_ACHIEVEMENTS.map((a) => a.category))];

  if (isLoading) {
    return (
      <div className="container max-w-4xl mx-auto py-8 px-4">
        <div className="flex items-center gap-3 mb-6">
          <Award className="h-10 w-10 text-primary" />
          <h1 className="text-4xl font-black uppercase">Ачивки</h1>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
          {ALL_ACHIEVEMENTS.map((_, i) => (
            <div key={i} className="h-28 border-2 border-border bg-card animate-pulse" />
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="container max-w-4xl mx-auto py-8 px-4">
      <div className="flex items-center gap-3 mb-2">
        <Award className="h-10 w-10 text-primary" />
        <h1 className="text-4xl font-black uppercase">Ачивки</h1>
      </div>

      <div className="flex items-center gap-4 mb-6">
        <p className="text-muted-foreground font-mono text-sm">
          Открыто: <span className="text-primary font-black">{earnedCount}</span> / {ALL_ACHIEVEMENTS.length}
        </p>
        <div className="flex-1 h-2 border border-border bg-card max-w-48">
          <div
            className="h-full bg-primary transition-all duration-700"
            style={{ width: `${(earnedCount / ALL_ACHIEVEMENTS.length) * 100}%` }}
          />
        </div>
        <span className="text-xs font-mono text-muted-foreground">
          {Math.round((earnedCount / ALL_ACHIEVEMENTS.length) * 100)}%
        </span>
      </div>

      <div className="space-y-8">
        {categories.map((cat) => {
          const catAchievements = ALL_ACHIEVEMENTS.filter((a) => a.category === cat);
          const catEarned = catAchievements.filter((a) => earnedCodes.has(a.code)).length;
          const gradClass = CATEGORY_COLORS[cat] ?? "from-violet-600 to-cyan-600";
          return (
            <div key={cat}>
              <div className="flex items-center gap-3 mb-3">
                <div className={`w-1 h-6 bg-gradient-to-b ${gradClass}`} />
                <h2 className="text-sm font-black uppercase tracking-widest text-muted-foreground">{cat}</h2>
                <span className="font-mono text-xs text-muted-foreground">{catEarned}/{catAchievements.length}</span>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
                {catAchievements.map((def, i) => {
                  const earned = earnedCodes.has(def.code);
                  const Icon = ICONS[def.icon] ?? Award;
                  const earnedData = earnedMap.get(def.code);
                  return (
                    <motion.div
                      key={def.code}
                      initial={{ opacity: 0, y: 12 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ delay: i * 0.04 }}
                      className={cn(
                        "border-2 bg-card p-4 flex gap-3 transition-all duration-300 relative overflow-hidden",
                        earned
                          ? "border-primary hover:shadow-[4px_4px_0px_0px_hsl(var(--primary)/0.4)]"
                          : "border-border opacity-60 grayscale",
                      )}
                    >
                      {earned && (
                        <div className={`absolute inset-0 bg-gradient-to-br ${gradClass} opacity-5`} />
                      )}
                      <div className={cn(
                        "shrink-0 w-11 h-11 border-2 flex items-center justify-center relative",
                        earned ? "border-primary text-primary" : "border-muted text-muted-foreground",
                      )}>
                        <Icon className="h-5 w-5" />
                        {earned && (
                          <div className="absolute -top-1.5 -right-1.5 w-4 h-4 bg-primary text-primary-foreground flex items-center justify-center">
                            <span className="text-[8px] font-black">✓</span>
                          </div>
                        )}
                      </div>
                      <div className="flex-1 min-w-0 relative">
                        <h3 className={cn(
                          "font-black uppercase text-sm truncate",
                          earned ? "text-foreground" : "text-muted-foreground",
                        )}>
                          {def.name}
                        </h3>
                        <p className="text-xs text-muted-foreground mt-0.5 leading-snug">
                          {earned ? def.description : "???"}
                        </p>
                        <div className="flex items-center justify-between mt-1.5">
                          <span className={cn(
                            "text-[10px] font-mono font-bold",
                            earned ? "text-primary" : "text-muted-foreground/50",
                          )}>
                            +{def.xp} XP
                          </span>
                          {earned && earnedData?.earnedAt && (
                            <span className="text-[9px] font-mono text-muted-foreground">
                              {new Date(earnedData.earnedAt).toLocaleDateString("ru-RU")}
                            </span>
                          )}
                          {!earned && (
                            <span className="text-[10px] font-mono text-muted-foreground/40 uppercase">Заблок.</span>
                          )}
                        </div>
                      </div>
                    </motion.div>
                  );
                })}
              </div>
            </div>
          );
        })}
      </div>

      {earnedCount === 0 && (
        <div className="mt-8 border-2 border-dashed border-border p-8 text-center space-y-3">
          <Award className="h-12 w-12 text-muted-foreground mx-auto" />
          <p className="text-muted-foreground">Ачивок пока нет. Пройди свой первый квест!</p>
          <Link href="/quests">
            <Button className="rounded-none">К каталогу</Button>
          </Link>
        </div>
      )}
    </div>
  );
}
