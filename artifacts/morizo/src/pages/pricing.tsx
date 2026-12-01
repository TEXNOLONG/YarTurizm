import { Link } from "wouter";
import { motion } from "framer-motion";
import {
  Check,
  X,
  Zap,
  MapPin,
  Users,
  MessageSquare,
  Trophy,
  Gamepad2,
  Sparkles,
  ShieldCheck,
  Wand2,
  ArrowRight,
  Star,
  Lock,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { useGetMe } from "@workspace/api-client-react";

const FREE_VS_PAID = [
  {
    without: "Видишь список квестов, но не можешь начать",
    with: "Проходишь квесты в реальном городе с чекпоинтами",
  },
  {
    without: "Смотришь рейтинг чужих достижений",
    with: "Зарабатываешь очки и поднимаешься в рейтинге",
  },
  {
    without: "Нет команды — нет бонусов",
    with: "Создаёшь команду, соревнуешься и получаешь командный бонус ×1.5",
  },
  {
    without: "Нет связи с другими игроками",
    with: "Живой чат с голосовыми, реакциями и пересылкой",
  },
  {
    without: "Скучная прогулка по городу",
    with: "Мини-игры, ГеоГэссер, Слово-Спринт прямо в пути",
  },
  {
    without: "Стандартный аватар",
    with: "3D-кастомизация персонажа: шапки, очки, куртки",
  },
];

const PLANS = [
  {
    id: "free",
    name: "Базовый",
    price: "0 ₽",
    period: "навсегда",
    accent: "border-border",
    badgeClass: "bg-muted text-muted-foreground",
    badge: null,
    description: "Попробуй, как это работает",
    cta: "Зарегистрироваться",
    ctaHref: "/register",
    ctaClass: "border-2 border-border bg-transparent text-foreground hover:bg-muted",
    features: [
      { label: "Просмотр каталога квестов", ok: true },
      { label: "Регистрация аккаунта", ok: true },
      { label: "Просмотр рейтинга", ok: true },
      { label: "Просмотр профилей игроков", ok: true },
      { label: "Прохождение квестов", ok: false },
      { label: "Команды и командные бонусы", ok: false },
      { label: "Чат и голосовые сообщения", ok: false },
      { label: "Мини-игры", ok: false },
      { label: "Боевой пропуск", ok: false },
      { label: "Магазин и кастомизация", ok: false },
    ],
  },
  {
    id: "explorer",
    name: "Исследователь",
    price: "199 ₽",
    period: "в месяц",
    accent: "border-primary",
    badge: "СТАРТ",
    badgeClass: "bg-primary text-primary-foreground",
    description: "Всё необходимое для городских квестов",
    cta: "Начать исследовать",
    ctaHref: "/register",
    ctaClass: "bg-primary text-primary-foreground hover:bg-primary/90",
    features: [
      { label: "Всё из Базового", ok: true },
      { label: "Прохождение квестов", ok: true },
      { label: "Команды (до 6 человек)", ok: true },
      { label: "Чат и голосовые сообщения", ok: true },
      { label: "Мини-игры (ГеоГэссер, Квиз, Слово-Спринт)", ok: true },
      { label: "Достижения и значки", ok: true },
      { label: "Лента и подписки", ok: true },
      { label: "Боевой пропуск", ok: false },
      { label: "Магазин и кастомизация персонажа", ok: false },
      { label: "Создание квестов", ok: false },
    ],
  },
  {
    id: "master",
    name: "Мастер города",
    price: "399 ₽",
    period: "в месяц",
    accent: "border-yellow-400",
    badge: "ТОП",
    badgeClass: "bg-yellow-400 text-black",
    description: "Максимум возможностей и свой квест",
    cta: "Стать Мастером",
    ctaHref: "/register",
    ctaClass: "bg-yellow-400 text-black font-black hover:bg-yellow-300",
    features: [
      { label: "Всё из Исследователя", ok: true },
      { label: "Боевой пропуск (недельные задачи + награды)", ok: true },
      { label: "Магазин: шапки, очки, куртки для 3D-аватара", ok: true },
      { label: "Создание собственных квестов", ok: true },
      { label: "AI-проверка квеста (Mistral)", ok: true },
      { label: "Приоритетная модерация (24 ч)", ok: true },
      { label: "Синхронизированный командный старт с лобби", ok: true },
      { label: "Видеозвонки в команде (WebRTC)", ok: true },
      { label: "Значок «Мастер города» в профиле", ok: true },
      { label: "Ранний доступ к новым квестам", ok: true },
    ],
  },
];

const FAQ = [
  {
    q: "Можно ли играть бесплатно?",
    a: "Базовый план — навсегда бесплатный. Ты можешь зарегистрироваться, смотреть квесты и рейтинг. Для прохождения квестов нужен план «Исследователь» или выше.",
  },
  {
    q: "Как происходит оплата?",
    a: "Оплата ежемесячная картой. Ты можешь отменить в любой момент — доступ сохраняется до конца оплаченного периода.",
  },
  {
    q: "Что такое боевой пропуск?",
    a: "Еженедельные задачи с XP-наградами и три уровня призов: Бронза, Серебро, Золото. Чем активнее играешь — тем больше получаешь.",
  },
  {
    q: "Могу ли я создать свой квест?",
    a: "Да, в плане «Мастер города». Ты создаёшь маршрут, добавляешь чекпоинты с загадками, проходишь AI-проверку и отправляешь на модерацию.",
  },
  {
    q: "Есть ли скидка для школьников?",
    a: "ЯрТуризм создан специально для ребят 14–17 лет. Все тарифы уже рассчитаны с учётом этого. Следи за акциями в чате — там бывают промокоды.",
  },
];

export default function Pricing() {
  const { data: me } = useGetMe();
  const authed = !!me?.user;

  return (
    <div className="min-h-screen bg-background">

      {/* Hero */}
      <section className="pt-16 pb-12 border-b-2 border-border">
        <div className="container max-w-screen-xl mx-auto px-4 text-center">
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5 }}
          >
            <span className="inline-block border-2 border-primary text-primary font-mono text-xs uppercase px-3 py-1 mb-6">
              Тарифы
            </span>
            <h1 className="font-black text-4xl md:text-6xl uppercase tracking-tight mb-4">
              Узнай город<br />
              <span className="text-primary">как инсайдер</span>
            </h1>
            <p className="text-muted-foreground text-lg font-mono max-w-xl mx-auto">
              ЯрТуризм — платформа городских квестов для подростков 14–17 лет.<br />
              Маршруты, команды, 3D-аватары и мини-игры прямо в телефоне.
            </p>
          </motion.div>
        </div>
      </section>

      {/* Without vs With */}
      <section className="py-16 border-b-2 border-border bg-card/30">
        <div className="container max-w-screen-xl mx-auto px-4">
          <h2 className="font-black text-2xl uppercase tracking-tight text-center mb-10">
            Что меняется с доступом
          </h2>
          <div className="grid md:grid-cols-2 gap-0 max-w-4xl mx-auto border-2 border-border">
            {/* Without header */}
            <div className="border-b-2 border-r-2 border-border p-4 flex items-center gap-2 bg-muted/30">
              <Lock className="h-4 w-4 text-muted-foreground shrink-0" />
              <span className="font-black uppercase text-sm text-muted-foreground tracking-wider">Без доступа</span>
            </div>
            <div className="border-b-2 border-border p-4 flex items-center gap-2 bg-primary/5">
              <Zap className="h-4 w-4 text-primary shrink-0" />
              <span className="font-black uppercase text-sm text-primary tracking-wider">С ЯрТуризм</span>
            </div>
            {FREE_VS_PAID.map((row, i) => (
              <div key={i} className="contents">
                <div className={`p-4 flex items-start gap-3 border-border ${i < FREE_VS_PAID.length - 1 ? "border-b-2" : ""} border-r-2`}>
                  <X className="h-4 w-4 text-destructive shrink-0 mt-0.5" />
                  <span className="text-sm text-muted-foreground">{row.without}</span>
                </div>
                <div className={`p-4 flex items-start gap-3 border-border ${i < FREE_VS_PAID.length - 1 ? "border-b-2" : ""}`}>
                  <Check className="h-4 w-4 text-primary shrink-0 mt-0.5" />
                  <span className="text-sm">{row.with}</span>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Pricing cards */}
      <section className="py-16 border-b-2 border-border">
        <div className="container max-w-screen-xl mx-auto px-4">
          <h2 className="font-black text-2xl uppercase tracking-tight text-center mb-10">
            Выбери план
          </h2>
          <div className="grid md:grid-cols-3 gap-6 max-w-5xl mx-auto">
            {PLANS.map((plan, i) => (
              <motion.div
                key={plan.id}
                initial={{ opacity: 0, y: 30 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: i * 0.1, duration: 0.4 }}
                className={`border-2 ${plan.accent} bg-card flex flex-col relative`}
              >
                {plan.badge && (
                  <div className={`absolute -top-3 left-4 px-3 py-0.5 text-xs font-black uppercase ${plan.badgeClass}`}>
                    {plan.badge}
                  </div>
                )}
                <div className="p-6 border-b-2 border-border">
                  <h3 className="font-black text-xl uppercase tracking-tight mb-1">{plan.name}</h3>
                  <p className="text-muted-foreground text-sm font-mono mb-4">{plan.description}</p>
                  <div className="flex items-baseline gap-2">
                    <span className="font-black text-3xl">{plan.price}</span>
                    <span className="text-muted-foreground text-sm font-mono">{plan.period}</span>
                  </div>
                </div>
                <div className="p-6 flex-1 space-y-3">
                  {plan.features.map((f) => (
                    <div key={f.label} className="flex items-start gap-2.5">
                      {f.ok
                        ? <Check className="h-4 w-4 text-primary shrink-0 mt-0.5" />
                        : <X className="h-4 w-4 text-muted-foreground/40 shrink-0 mt-0.5" />}
                      <span className={`text-sm ${f.ok ? "" : "text-muted-foreground/50 line-through decoration-muted-foreground/30"}`}>
                        {f.label}
                      </span>
                    </div>
                  ))}
                </div>
                <div className="p-6 pt-0">
                  {authed && plan.id === "free" ? (
                    <Link href="/quests">
                      <Button className={`w-full rounded-none font-bold uppercase ${plan.ctaClass}`}>
                        Смотреть квесты <ArrowRight className="h-4 w-4 ml-2" />
                      </Button>
                    </Link>
                  ) : (
                    <Link href={authed ? "/profile" : plan.ctaHref}>
                      <Button className={`w-full rounded-none font-bold uppercase ${plan.ctaClass}`}>
                        {plan.cta} <ArrowRight className="h-4 w-4 ml-2" />
                      </Button>
                    </Link>
                  )}
                </div>
              </motion.div>
            ))}
          </div>
        </div>
      </section>

      {/* What you get icons */}
      <section className="py-16 border-b-2 border-border bg-card/20">
        <div className="container max-w-screen-xl mx-auto px-4">
          <h2 className="font-black text-2xl uppercase tracking-tight text-center mb-10">
            Что входит в ЯрТуризм
          </h2>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4 max-w-4xl mx-auto">
            {[
              { icon: MapPin, title: "Городские маршруты", desc: "13+ квестов по реальным локациям" },
              { icon: Users, title: "Команды", desc: "До 6 человек, командный бонус ×1.5" },
              { icon: Gamepad2, title: "Мини-игры", desc: "Квиз, ГеоГэссер, Слово-Спринт" },
              { icon: MessageSquare, title: "Живой чат", desc: "Голосовые, реакции, пересылка" },
              { icon: Trophy, title: "Рейтинг", desc: "Таблица лидеров по городам" },
              { icon: Sparkles, title: "Достижения", desc: "15 значков за игровые подвиги" },
              { icon: Wand2, title: "AI-верификация", desc: "Mistral проверяет твой квест" },
              { icon: ShieldCheck, title: "Боевой пропуск", desc: "Еженедельные задачи и награды" },
            ].map(({ icon: Icon, title, desc }) => (
              <div key={title} className="border-2 border-border p-4 bg-card">
                <Icon className="h-6 w-6 text-primary mb-3" />
                <div className="font-black text-sm uppercase tracking-tight mb-1">{title}</div>
                <div className="text-xs text-muted-foreground font-mono">{desc}</div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* FAQ */}
      <section className="py-16 border-b-2 border-border">
        <div className="container max-w-screen-xl mx-auto px-4">
          <h2 className="font-black text-2xl uppercase tracking-tight text-center mb-10">
            Частые вопросы
          </h2>
          <div className="max-w-3xl mx-auto space-y-0 border-2 border-border">
            {FAQ.map((item, i) => (
              <div key={i} className={`p-6 ${i < FAQ.length - 1 ? "border-b-2 border-border" : ""}`}>
                <div className="flex items-start gap-3">
                  <Star className="h-4 w-4 text-primary shrink-0 mt-1" />
                  <div>
                    <div className="font-black uppercase text-sm tracking-tight mb-2">{item.q}</div>
                    <div className="text-sm text-muted-foreground leading-relaxed">{item.a}</div>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Bottom CTA */}
      <section className="py-16">
        <div className="container max-w-screen-xl mx-auto px-4 text-center">
          <h2 className="font-black text-3xl md:text-4xl uppercase tracking-tight mb-4">
            Готов исследовать город?
          </h2>
          <p className="text-muted-foreground font-mono mb-8">
            Начни бесплатно — переходи на платный план когда захочешь.
          </p>
          <div className="flex flex-col sm:flex-row gap-4 justify-center">
            <Link href="/register">
              <Button className="h-14 px-10 bg-primary text-primary-foreground rounded-none font-black uppercase text-lg hover:bg-primary/90">
                Начать бесплатно
              </Button>
            </Link>
            <Link href="/quests">
              <Button variant="outline" className="h-14 px-10 rounded-none font-black uppercase text-lg border-2">
                Смотреть квесты
              </Button>
            </Link>
          </div>
        </div>
      </section>

    </div>
  );
}
