import { eq, and, count } from "drizzle-orm";
import { db, achievementsTable, chatMessagesTable } from "@workspace/db";

export type AchievementDef = {
  code: string;
  name: string;
  description: string;
  icon: string;
};

export const ACHIEVEMENT_DEFS: Record<string, AchievementDef> = {
  first_quest:    { code: "first_quest",    name: "Первопроходец",    description: "Пройди свой первый квест",             icon: "compass" },
  "5_quests":     { code: "5_quests",       name: "Бывалый искатель", description: "Пройди 5 квестов",                    icon: "map" },
  "10_quests":    { code: "10_quests",      name: "Мастер улиц",      description: "Пройди 10 квестов",                   icon: "trophy" },
  "20_quests":    { code: "20_quests",      name: "Легенда города",   description: "Пройди 20 квестов",                   icon: "star" },
  team_play:      { code: "team_play",      name: "Командный игрок",  description: "Пройди квест в составе команды",       icon: "users" },
  team_captain:   { code: "team_captain",   name: "Капитан команды",  description: "Создай команду и выиграй квест",       icon: "flag" },
  speed_run:      { code: "speed_run",      name: "Молния",           description: "Пройди квест быстрее всех в месяце",   icon: "zap" },
  quest_author:   { code: "quest_author",   name: "Автор квеста",     description: "Создай и опубликуй свой квест",        icon: "target" },
  quiz_winner:    { code: "quiz_winner",    name: "Знаток города",    description: "Набери 1000+ очков в Городском Квизе", icon: "gamepad2" },
  geo_guesser:    { code: "geo_guesser",    name: "Картограф",        description: "Угадай 3 города подряд в ГеоГэссер",   icon: "map" },
  shop_buyer:     { code: "shop_buyer",     name: "Стиляга",          description: "Купи первый предмет в магазине",       icon: "shopping_bag" },
  full_equipped:  { code: "full_equipped",  name: "Полный образ",     description: "Надень 3 предмета одновременно",       icon: "shield" },
  chat_active:    { code: "chat_active",    name: "Говорун",          description: "Отправь 50 сообщений в чате",          icon: "message_square" },
  theory_reader:  { code: "theory_reader",  name: "Теоретик",         description: "Прочитай теорию перед 3 квестами",     icon: "book_open" },
  daily_streak:   { code: "daily_streak",   name: "Стабильность",     description: "Пройди ежедневный квест 3 дня подряд", icon: "zap" },
};

export async function grantAchievement(userId: number, code: string): Promise<boolean> {
  const def = ACHIEVEMENT_DEFS[code];
  if (!def) return false;

  try {
    await db.insert(achievementsTable).values({
      userId,
      code: def.code,
      name: def.name,
      description: def.description,
      icon: def.icon,
    });
    return true;
  } catch {
    return false;
  }
}

export async function checkAndGrantQuestAchievements(
  userId: number,
  totalCompleted: number,
  withTeam = false,
): Promise<string[]> {
  const granted: string[] = [];

  if (totalCompleted >= 1) if (await grantAchievement(userId, "first_quest")) granted.push("first_quest");
  if (totalCompleted >= 5) if (await grantAchievement(userId, "5_quests")) granted.push("5_quests");
  if (totalCompleted >= 10) if (await grantAchievement(userId, "10_quests")) granted.push("10_quests");
  if (totalCompleted >= 20) if (await grantAchievement(userId, "20_quests")) granted.push("20_quests");
  if (withTeam) if (await grantAchievement(userId, "team_play")) granted.push("team_play");

  return granted;
}

export async function checkAndGrantShopAchievements(
  userId: number,
  purchasedCount: number,
  equippedSlotCount: number,
): Promise<string[]> {
  const granted: string[] = [];

  if (purchasedCount >= 1) if (await grantAchievement(userId, "shop_buyer")) granted.push("shop_buyer");
  if (equippedSlotCount >= 3) if (await grantAchievement(userId, "full_equipped")) granted.push("full_equipped");

  return granted;
}

export async function checkAndGrantChatAchievement(
  userId: number,
): Promise<boolean> {
  const [row] = await db
    .select({ cnt: count() })
    .from(chatMessagesTable)
    .where(eq(chatMessagesTable.userId, userId));
  const total = Number(row?.cnt ?? 0);
  if (total >= 50) return grantAchievement(userId, "chat_active");
  return false;
}

export async function checkAndGrantMinigameAchievements(
  userId: number,
  game: string,
  score: number,
  extra?: Record<string, unknown>,
): Promise<string[]> {
  const granted: string[] = [];
  if (game === "city_quiz" && score >= 1000) {
    if (await grantAchievement(userId, "quiz_winner")) granted.push("quiz_winner");
  }
  if (game === "geo_guesser" && extra?.streak && Number(extra.streak) >= 3) {
    if (await grantAchievement(userId, "geo_guesser")) granted.push("geo_guesser");
  }
  return granted;
}
