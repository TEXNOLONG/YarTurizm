import {
  sqliteTable,
  text,
  integer,
  real,
  uniqueIndex,
  index,
  customType,
} from "drizzle-orm/sqlite-core";

// Custom ISO-string date column: stores as TEXT "YYYY-MM-DDTHH:mm:ss.sssZ",
// TypeScript type is Date so all existing route handlers stay unchanged.
const isoDate = customType<{ data: Date; driverData: string }>({
  dataType: () => "text",
  fromDriver: (v) => {
    if (v == null) return null as unknown as Date;
    const d = new Date(v as string);
    return isNaN(d.getTime()) ? (null as unknown as Date) : d;
  },
  toDriver: (v) => {
    if (v == null) return null as unknown as string;
    if (v instanceof Date) {
      if (isNaN(v.getTime())) return null as unknown as string;
      return v.toISOString();
    }
    const d = new Date(v as unknown as string);
    return isNaN(d.getTime()) ? (null as unknown as string) : d.toISOString();
  },
});

const ts = (name: string) => isoDate(name);
const tsNull = (name: string) => isoDate(name);
const now = () => new Date();

export const usersTable = sqliteTable(
  "users",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    email: text("email").notNull(),
    passwordHash: text("password_hash").notNull(),
    nickname: text("nickname").notNull(),
    ageGroup: text("age_group").notNull(),
    role: text("role").notNull().default("player"),
    userType: text("user_type_enum").notNull().default("player"),
    referralCode: text("referral_code"),
    referredBy: integer("referred_by"),
    points: integer("points").notNull().default(0),
    completedCount: integer("completed_count").notNull().default(0),
    bio: text("bio"),
    bannerUrl: text("banner_url"),
    city: text("city"),
    theme: text("theme").notNull().default("neon"),
    avatarSlots: text("avatar_slots", { mode: "json" })
      .$type<Array<{ style: string; seed: string }>>()
      .notNull()
      .$defaultFn(() => []),
    activeAvatarSlot: integer("active_avatar_slot").notNull().default(0),
    customAvatarUrl: text("custom_avatar_url"),
    customBannerUrl: text("custom_banner_url"),
    equippedItems: text("equipped_items", { mode: "json" })
      .$type<{ hat?: string; shirt?: string; pants?: string; glasses?: string; jacket?: string }>()
      .notNull()
      .$defaultFn(() => ({})),
    purchasedItems: text("purchased_items", { mode: "json" })
      .$type<string[]>()
      .notNull()
      .$defaultFn(() => []),
    googleId: text("google_id"),
    yandexId: text("yandex_id"),
    vkId: text("vk_id"),
    lastSeenAt: tsNull("last_seen_at"),
    createdAt: ts("created_at").notNull().$defaultFn(now),
  },
  (t) => ({
    emailIdx: uniqueIndex("users_email_idx").on(t.email),
    nicknameIdx: uniqueIndex("users_nickname_idx").on(t.nickname),
    googleIdx: index("users_google_idx").on(t.googleId),
    yandexIdx: index("users_yandex_idx").on(t.yandexId),
    vkIdx: index("users_vk_idx").on(t.vkId),
  }),
);

export const sessionsTable = sqliteTable("sessions", {
  id: text("id").primaryKey(),
  userId: integer("user_id")
    .notNull()
    .references(() => usersTable.id, { onDelete: "cascade" }),
  expiresAt: ts("expires_at").notNull(),
  createdAt: ts("created_at").notNull().$defaultFn(now),
});

export const questsTable = sqliteTable(
  "quests",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    title: text("title").notNull(),
    description: text("description").notNull(),
    city: text("city").notNull(),
    district: text("district").notNull(),
    coverUrl: text("cover_url"),
    difficulty: integer("difficulty").notNull(),
    durationMin: integer("duration_min").notNull(),
    rules: text("rules"),
    theory: text("theory"),
    status: text("status").notNull().default("draft"),
    rejectionReason: text("rejection_reason"),
    authorId: integer("author_id")
      .notNull()
      .references(() => usersTable.id, { onDelete: "cascade" }),
    completionCount: integer("completion_count").notNull().default(0),
    avgRating: real("avg_rating"),
    bestTravelMode: text("best_travel_mode"),
    isDaily: integer("is_daily", { mode: "boolean" }).notNull().default(false),
    dailyDate: tsNull("daily_date"),
    createdAt: ts("created_at").notNull().$defaultFn(now),
    publishedAt: tsNull("published_at"),
  },
  (t) => ({
    statusIdx: index("quests_status_idx").on(t.status),
    cityIdx: index("quests_city_idx").on(t.city),
    difficultyIdx: index("quests_difficulty_idx").on(t.difficulty),
    createdIdx: index("quests_created_idx").on(t.createdAt),
  }),
);

export const checkpointsTable = sqliteTable(
  "checkpoints",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    questId: integer("quest_id")
      .notNull()
      .references(() => questsTable.id, { onDelete: "cascade" }),
    orderIndex: integer("order_index").notNull(),
    name: text("name").notNull(),
    task: text("task").notNull(),
    taskType: text("task_type").notNull(),
    codeAnswer: text("code_answer"),
    choiceOptions: text("choice_options", { mode: "json" }).$type<string[]>(),
    choiceAnswerIndex: integer("choice_answer_index"),
    hint: text("hint"),
    rules: text("rules"),
    lat: real("lat").notNull(),
    lng: real("lng").notNull(),
  },
  (t) => ({
    questIdx: index("checkpoints_quest_idx").on(t.questId),
    questOrderIdx: uniqueIndex("checkpoints_quest_order_idx").on(t.questId, t.orderIndex),
  }),
);

export const teamsTable = sqliteTable("teams", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  name: text("name").notNull(),
  description: text("description"),
  joinCode: text("join_code").notNull().unique(),
  captainId: integer("captain_id")
    .notNull()
    .references(() => usersTable.id, { onDelete: "cascade" }),
  points: integer("points").notNull().default(0),
  completedCount: integer("completed_count").notNull().default(0),
  createdAt: ts("created_at").notNull().$defaultFn(now),
});

export const teamMembersTable = sqliteTable(
  "team_members",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    teamId: integer("team_id")
      .notNull()
      .references(() => teamsTable.id, { onDelete: "cascade" }),
    userId: integer("user_id")
      .notNull()
      .references(() => usersTable.id, { onDelete: "cascade" }),
    role: text("role").notNull().default("member"),
    joinedAt: ts("joined_at").notNull().$defaultFn(now),
  },
  (t) => ({
    uniqMember: uniqueIndex("team_members_unique").on(t.teamId, t.userId),
    teamIdx: index("team_members_team_idx").on(t.teamId),
    userIdx: index("team_members_user_idx").on(t.userId),
  }),
);

export const playSessionsTable = sqliteTable(
  "play_sessions",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    questId: integer("quest_id")
      .notNull()
      .references(() => questsTable.id, { onDelete: "cascade" }),
    userId: integer("user_id")
      .notNull()
      .references(() => usersTable.id, { onDelete: "cascade" }),
    teamId: integer("team_id").references(() => teamsTable.id, { onDelete: "set null" }),
    mode: text("mode").notNull(),
    status: text("status").notNull().default("started"),
    travelMode: text("travel_mode").notNull().default("foot"),
    currentIndex: integer("current_index").notNull().default(0),
    score: integer("score").notNull().default(0),
    startedAt: ts("started_at").notNull().$defaultFn(now),
    finishedAt: tsNull("finished_at"),
    scheduledStartAt: tsNull("scheduled_start_at"),
    lobbyCode: text("lobby_code"),
    scoreBreakdown: text("score_breakdown", { mode: "json" }).$type<{
      checkpointPoints: number;
      completionBonus: number;
      speedBonus: number;
      elapsedSeconds: number;
      difficultyMultiplier: number;
      travelMultiplier: number;
      subtotal: number;
    }>(),
  },
  (t) => ({
    userIdx: index("play_sessions_user_idx").on(t.userId),
    questIdx: index("play_sessions_quest_idx").on(t.questId),
    statusIdx: index("play_sessions_status_idx").on(t.status),
    lobbyIdx: index("play_sessions_lobby_idx").on(t.lobbyCode),
  }),
);

export const reportsTable = sqliteTable(
  "reports",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    questId: integer("quest_id").references(() => questsTable.id, { onDelete: "cascade" }),
    checkpointId: integer("checkpoint_id").references(() => checkpointsTable.id, { onDelete: "cascade" }),
    reporterId: integer("reporter_id")
      .notNull()
      .references(() => usersTable.id, { onDelete: "cascade" }),
    reason: text("reason").notNull(),
    status: text("status").notNull().default("open"),
    moderatorId: integer("moderator_id").references(() => usersTable.id, { onDelete: "set null" }),
    moderatorNote: text("moderator_note"),
    createdAt: ts("created_at").notNull().$defaultFn(now),
    resolvedAt: tsNull("resolved_at"),
  },
  (t) => ({
    questIdx: index("reports_quest_idx").on(t.questId),
    statusIdx: index("reports_status_idx").on(t.status),
  }),
);

export const supportTicketsTable = sqliteTable(
  "support_tickets",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    userId: integer("user_id")
      .notNull()
      .references(() => usersTable.id, { onDelete: "cascade" }),
    subject: text("subject").notNull(),
    body: text("body").notNull(),
    status: text("status").notNull().default("open"),
    moderatorId: integer("moderator_id").references(() => usersTable.id, { onDelete: "set null" }),
    moderatorNote: text("moderator_note"),
    createdAt: ts("created_at").notNull().$defaultFn(now),
    resolvedAt: tsNull("resolved_at"),
  },
  (t) => ({
    userIdx: index("support_tickets_user_idx").on(t.userId),
    statusIdx: index("support_tickets_status_idx").on(t.status),
  }),
);

export const notificationsTable = sqliteTable(
  "notifications",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    userId: integer("user_id")
      .notNull()
      .references(() => usersTable.id, { onDelete: "cascade" }),
    kind: text("kind").notNull(),
    title: text("title").notNull(),
    body: text("body").notNull(),
    href: text("href"),
    isRead: integer("is_read", { mode: "boolean" }).notNull().default(false),
    createdAt: ts("created_at").notNull().$defaultFn(now),
  },
  (t) => ({
    userIdx: index("notifications_user_idx").on(t.userId, t.createdAt),
  }),
);

export const sessionAnswersTable = sqliteTable(
  "session_answers",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    sessionId: integer("session_id")
      .notNull()
      .references(() => playSessionsTable.id, { onDelete: "cascade" }),
    checkpointId: integer("checkpoint_id")
      .notNull()
      .references(() => checkpointsTable.id, { onDelete: "cascade" }),
    answer: text("answer"),
    correct: integer("correct", { mode: "boolean" }).notNull(),
    attemptedAt: ts("attempted_at").notNull().$defaultFn(now),
  },
  (t) => ({
    sessionIdx: index("session_answers_session_idx").on(t.sessionId),
  }),
);

export const achievementsTable = sqliteTable(
  "achievements",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    userId: integer("user_id")
      .notNull()
      .references(() => usersTable.id, { onDelete: "cascade" }),
    code: text("code").notNull(),
    name: text("name").notNull(),
    description: text("description").notNull(),
    icon: text("icon"),
    earnedAt: ts("earned_at").notNull().$defaultFn(now),
  },
  (t) => ({
    userIdx: index("achievements_user_idx").on(t.userId),
    uniqCode: uniqueIndex("achievements_user_code_idx").on(t.userId, t.code),
  }),
);

export const chatChannelsTable = sqliteTable(
  "chat_channels",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    kind: text("kind").notNull(),
    title: text("title"),
    questId: integer("quest_id").references(() => questsTable.id, { onDelete: "cascade" }),
    teamId: integer("team_id").references(() => teamsTable.id, { onDelete: "cascade" }),
    createdById: integer("created_by_id").references(() => usersTable.id, { onDelete: "set null" }),
    createdAt: ts("created_at").notNull().$defaultFn(now),
  },
  (t) => ({
    questIdx: uniqueIndex("chat_channels_quest_idx").on(t.questId),
    teamIdx: uniqueIndex("chat_channels_team_idx").on(t.teamId),
  }),
);

export const chatMembersTable = sqliteTable(
  "chat_members",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    channelId: integer("channel_id")
      .notNull()
      .references(() => chatChannelsTable.id, { onDelete: "cascade" }),
    userId: integer("user_id")
      .notNull()
      .references(() => usersTable.id, { onDelete: "cascade" }),
    joinedAt: ts("joined_at").notNull().$defaultFn(now),
    lastReadAt: ts("last_read_at").notNull().$defaultFn(now),
  },
  (t) => ({
    uniqMember: uniqueIndex("chat_members_unique").on(t.channelId, t.userId),
    channelIdx: index("chat_members_channel_idx").on(t.channelId),
    userIdx: index("chat_members_user_idx").on(t.userId),
  }),
);

export const chatMessagesTable = sqliteTable(
  "chat_messages",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    channelId: integer("channel_id")
      .notNull()
      .references(() => chatChannelsTable.id, { onDelete: "cascade" }),
    userId: integer("user_id")
      .notNull()
      .references(() => usersTable.id, { onDelete: "cascade" }),
    body: text("body").notNull(),
    attachment: text("attachment", { mode: "json" }).$type<
      | { kind: "quest_link"; questId: number }
      | { kind: "team_invite"; teamId: number; joinCode: string }
      | { kind: "image"; url: string }
      | { kind: "voice"; url: string; duration?: number }
      | null
    >(),
    deletedAt: tsNull("deleted_at"),
    editedAt: tsNull("edited_at"),
    forwardedFromId: integer("forwarded_from_id"),
    forwardedFromNickname: text("forwarded_from_nickname"),
    replyToId: integer("reply_to_id"),
    replyToBody: text("reply_to_body"),
    replyToNickname: text("reply_to_nickname"),
    createdAt: ts("created_at").notNull().$defaultFn(now),
  },
  (t) => ({
    channelTimeIdx: index("chat_messages_channel_time_idx").on(t.channelId, t.createdAt),
  }),
);

export const wallPostsTable = sqliteTable(
  "wall_posts",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    userId: integer("user_id")
      .notNull()
      .references(() => usersTable.id, { onDelete: "cascade" }),
    kind: text("kind").notNull().default("wall"),
    questId: integer("quest_id").references(() => questsTable.id, { onDelete: "cascade" }),
    body: text("body").notNull(),
    imageUrl: text("image_url"),
    createdAt: ts("created_at").notNull().$defaultFn(now),
  },
  (t) => ({
    userIdx: index("wall_posts_user_idx").on(t.userId),
    timeIdx: index("wall_posts_time_idx").on(t.createdAt),
    kindIdx: index("wall_posts_kind_idx").on(t.kind),
  }),
);

export const wallVotesTable = sqliteTable(
  "wall_votes",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    postId: integer("post_id")
      .notNull()
      .references(() => wallPostsTable.id, { onDelete: "cascade" }),
    userId: integer("user_id")
      .notNull()
      .references(() => usersTable.id, { onDelete: "cascade" }),
    value: integer("value").notNull(),
    createdAt: ts("created_at").notNull().$defaultFn(now),
  },
  (t) => ({
    uniqVote: uniqueIndex("wall_votes_unique").on(t.postId, t.userId),
    postIdx: index("wall_votes_post_idx").on(t.postId),
  }),
);

export const wallReactionsTable = sqliteTable(
  "wall_reactions",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    postId: integer("post_id")
      .notNull()
      .references(() => wallPostsTable.id, { onDelete: "cascade" }),
    userId: integer("user_id")
      .notNull()
      .references(() => usersTable.id, { onDelete: "cascade" }),
    emoji: text("emoji").notNull(),
  },
  (t) => ({
    uniqReaction: uniqueIndex("wall_reactions_unique").on(t.postId, t.userId, t.emoji),
    postIdx: index("wall_reactions_post_idx").on(t.postId),
  }),
);

export const wallCommentsTable = sqliteTable(
  "wall_comments",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    postId: integer("post_id")
      .notNull()
      .references(() => wallPostsTable.id, { onDelete: "cascade" }),
    userId: integer("user_id")
      .notNull()
      .references(() => usersTable.id, { onDelete: "cascade" }),
    body: text("body").notNull(),
    createdAt: ts("created_at").notNull().$defaultFn(now),
  },
  (t) => ({
    postIdx: index("wall_comments_post_idx").on(t.postId),
  }),
);

export const userFollowsTable = sqliteTable(
  "user_follows",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    followerId: integer("follower_id")
      .notNull()
      .references(() => usersTable.id, { onDelete: "cascade" }),
    followeeId: integer("followee_id")
      .notNull()
      .references(() => usersTable.id, { onDelete: "cascade" }),
    createdAt: ts("created_at").notNull().$defaultFn(now),
  },
  (t) => ({
    uniqFollow: uniqueIndex("user_follows_unique").on(t.followerId, t.followeeId),
    followerIdx: index("user_follows_follower_idx").on(t.followerId),
    followeeIdx: index("user_follows_followee_idx").on(t.followeeId),
  }),
);

export const miniGameScoresTable = sqliteTable(
  "mini_game_scores",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    userId: integer("user_id")
      .notNull()
      .references(() => usersTable.id, { onDelete: "cascade" }),
    gameId: text("game_id").notNull(),
    score: integer("score").notNull().default(0),
    createdAt: ts("created_at").notNull().$defaultFn(now),
  },
  (t) => ({
    userGameIdx: index("mini_game_scores_user_game_idx").on(t.userId, t.gameId),
    gameScoreIdx: index("mini_game_scores_game_score_idx").on(t.gameId, t.score),
  }),
);

export const userSettingsTable = sqliteTable("user_settings", {
  userId: integer("user_id").primaryKey().references(() => usersTable.id, { onDelete: "cascade" }),
  lastSeenVisibility: text("last_seen_visibility").notNull().default("everyone"),
  profilePhotoVisibility: text("profile_photo_visibility").notNull().default("everyone"),
  callsVisibility: text("calls_visibility").notNull().default("everyone"),
  messagesVisibility: text("messages_visibility").notNull().default("everyone"),
  voiceMessagesVisibility: text("voice_messages_visibility").notNull().default("everyone"),
  forwardMessagesVisibility: text("forward_messages_visibility").notNull().default("everyone"),
  birthdayVisibility: text("birthday_visibility").notNull().default("contacts"),
  profanityFilter: integer("profanity_filter", { mode: "boolean" }).notNull().default(true),
  notifyMessages: integer("notify_messages", { mode: "boolean" }).notNull().default(true),
  notifyCalls: integer("notify_calls", { mode: "boolean" }).notNull().default(true),
  updatedAt: ts("updated_at").notNull().$defaultFn(now),
});

export type User = typeof usersTable.$inferSelect;
export type Quest = typeof questsTable.$inferSelect;
export type Checkpoint = typeof checkpointsTable.$inferSelect;
export type Team = typeof teamsTable.$inferSelect;
export type TeamMember = typeof teamMembersTable.$inferSelect;
export type PlaySession = typeof playSessionsTable.$inferSelect;
export type SessionAnswer = typeof sessionAnswersTable.$inferSelect;
export type Achievement = typeof achievementsTable.$inferSelect;
export type ChatChannel = typeof chatChannelsTable.$inferSelect;
export type ChatMember = typeof chatMembersTable.$inferSelect;
export type ChatMessage = typeof chatMessagesTable.$inferSelect;
export type WallPost = typeof wallPostsTable.$inferSelect;
export type WallReaction = typeof wallReactionsTable.$inferSelect;
export type WallComment = typeof wallCommentsTable.$inferSelect;
export type WallVote = typeof wallVotesTable.$inferSelect;
export type MiniGameScore = typeof miniGameScoresTable.$inferSelect;
export type UserFollow = typeof userFollowsTable.$inferSelect;
export type UserSettings = typeof userSettingsTable.$inferSelect;
export type SupportTicket = typeof supportTicketsTable.$inferSelect;
