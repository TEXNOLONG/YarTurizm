import { useState, useEffect } from "react";
import { useGetMe } from "@workspace/api-client-react";
import { useLocation, Link } from "wouter";
import { toast } from "sonner";
import {
  Shield,
  Bell,
  Filter,
  Eye,
  EyeOff,
  Mic,
  Phone,
  MessageSquare,
  Calendar,
  ArrowLeft,
  Check,
  Image,
  Forward,
  Users,
  Lock,
  Globe,
  UserCheck,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { cn } from "@/lib/utils";

type Visibility = "everyone" | "contacts" | "nobody";

type UserSettings = {
  lastSeenVisibility: Visibility;
  profilePhotoVisibility: Visibility;
  callsVisibility: Visibility;
  messagesVisibility: Visibility;
  voiceMessagesVisibility: Visibility;
  forwardMessagesVisibility: Visibility;
  birthdayVisibility: Visibility;
  profanityFilter: boolean;
  notifyMessages: boolean;
  notifyCalls: boolean;
};

const DEFAULT_SETTINGS: UserSettings = {
  lastSeenVisibility: "everyone",
  profilePhotoVisibility: "everyone",
  callsVisibility: "everyone",
  messagesVisibility: "everyone",
  voiceMessagesVisibility: "everyone",
  forwardMessagesVisibility: "everyone",
  birthdayVisibility: "contacts",
  profanityFilter: true,
  notifyMessages: true,
  notifyCalls: true,
};

const VISIBILITY_CONFIG: Record<Visibility, {
  label: string;
  icon: React.ElementType;
  color: string;
  bg: string;
  border: string;
}> = {
  everyone: {
    label: "Все",
    icon: Globe,
    color: "text-primary",
    bg: "bg-primary/10",
    border: "border-primary",
  },
  contacts: {
    label: "Контакты",
    icon: UserCheck,
    color: "text-yellow-500",
    bg: "bg-yellow-500/10",
    border: "border-yellow-500",
  },
  nobody: {
    label: "Никто",
    icon: Lock,
    color: "text-muted-foreground",
    bg: "bg-muted/50",
    border: "border-border",
  },
};

function VisibilityCard({
  label,
  description,
  value,
  onChange,
  icon: Icon,
}: {
  label: string;
  description?: string;
  value: Visibility;
  onChange: (v: Visibility) => void;
  icon: React.ElementType;
}) {
  const current = VISIBILITY_CONFIG[value];
  const CurrentIcon = current.icon;

  return (
    <div className="p-4 border-b border-border/50 last:border-0">
      <div className="flex items-start gap-3 mb-3">
        <div className="h-9 w-9 rounded-xl bg-primary/10 flex items-center justify-center shrink-0">
          <Icon className="h-4.5 w-4.5 text-primary" />
        </div>
        <div className="flex-1 min-w-0">
          <div className="font-bold text-sm">{label}</div>
          {description && <div className="text-xs text-muted-foreground mt-0.5">{description}</div>}
        </div>
        <div className={cn("flex items-center gap-1.5 px-2.5 py-1 rounded-full border text-xs font-bold shrink-0", current.bg, current.border, current.color)}>
          <CurrentIcon className="h-3 w-3" />
          {current.label}
        </div>
      </div>
      <div className="flex gap-2 ml-12">
        {(["everyone", "contacts", "nobody"] as Visibility[]).map((opt) => {
          const cfg = VISIBILITY_CONFIG[opt];
          const OptionIcon = cfg.icon;
          const isActive = value === opt;
          return (
            <button
              key={opt}
              onClick={() => onChange(opt)}
              className={cn(
                "flex-1 flex flex-col items-center gap-1.5 py-2.5 px-1 rounded-xl border-2 transition-all text-center",
                isActive
                  ? `${cfg.border} ${cfg.bg} ${cfg.color}`
                  : "border-border text-muted-foreground hover:border-border/80 hover:bg-muted/30",
              )}
            >
              <OptionIcon className={cn("h-4 w-4", isActive ? cfg.color : "text-muted-foreground")} />
              <span className="text-[10px] font-bold leading-none">{cfg.label}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}

function ToggleCard({
  label,
  description,
  checked,
  onChange,
  icon: Icon,
  iconColor = "text-primary",
  iconBg = "bg-primary/10",
}: {
  label: string;
  description?: string;
  checked: boolean;
  onChange: (v: boolean) => void;
  icon: React.ElementType;
  iconColor?: string;
  iconBg?: string;
}) {
  return (
    <div className="flex items-center gap-3 p-4 border-b border-border/50 last:border-0">
      <div className={cn("h-9 w-9 rounded-xl flex items-center justify-center shrink-0", iconBg)}>
        <Icon className={cn("h-4.5 w-4.5", iconColor)} />
      </div>
      <div className="flex-1 min-w-0">
        <div className="font-bold text-sm">{label}</div>
        {description && <div className="text-xs text-muted-foreground mt-0.5">{description}</div>}
      </div>
      <Switch checked={checked} onCheckedChange={onChange} />
    </div>
  );
}

function SectionHeader({ icon: Icon, title, color = "text-primary" }: { icon: React.ElementType; title: string; color?: string }) {
  return (
    <div className="px-4 py-3 border-b-2 border-border flex items-center gap-2.5 bg-muted/20">
      <Icon className={cn("h-5 w-5", color)} />
      <h2 className="font-black uppercase text-sm tracking-wide">{title}</h2>
    </div>
  );
}

export default function SettingsPage() {
  const { data: me, isLoading } = useGetMe();
  const [, setLocation] = useLocation();
  const [settings, setSettings] = useState<UserSettings>(DEFAULT_SETTINGS);
  const [saving, setSaving] = useState(false);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    if (!isLoading && !me?.user) setLocation("/login");
  }, [me, isLoading, setLocation]);

  useEffect(() => {
    if (!me?.user) return;
    fetch("/api/settings", { credentials: "include" })
      .then((r) => r.json())
      .then((data) => { setSettings({ ...DEFAULT_SETTINGS, ...data }); setLoaded(true); })
      .catch(() => setLoaded(true));
  }, [me?.user?.id]);

  const update = <K extends keyof UserSettings>(key: K, value: UserSettings[K]) =>
    setSettings((s) => ({ ...s, [key]: value }));

  const handleSave = async () => {
    setSaving(true);
    try {
      const res = await fetch("/api/settings", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify(settings),
      });
      if (!res.ok) throw new Error();
      toast.success("Настройки сохранены");
    } catch {
      toast.error("Не удалось сохранить настройки");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="container max-w-2xl mx-auto px-4 py-6 md:py-8 page-fade">
      <div className="flex items-center gap-3 mb-6 md:mb-8">
        <Link href="/profile" className="p-2 border-2 border-border hover:border-primary/60 transition-colors">
          <ArrowLeft className="h-4 w-4" />
        </Link>
        <h1 className="text-2xl md:text-3xl font-black uppercase">Настройки</h1>
      </div>

      {!loaded ? (
        <div className="space-y-3">
          {[...Array(8)].map((_, i) => (
            <div key={i} className="h-20 bg-muted animate-pulse border-2 border-border rounded-none" />
          ))}
        </div>
      ) : (
        <div className="space-y-5">

          {/* ── Privacy ─────────────────────────────────────────────────────── */}
          <div className="border-2 border-border bg-card overflow-hidden">
            <SectionHeader icon={Shield} title="Конфиденциальность" />
            <VisibilityCard
              label="Время захода"
              description="Кто видит, когда вы были онлайн"
              value={settings.lastSeenVisibility}
              onChange={(v) => update("lastSeenVisibility", v)}
              icon={Eye}
            />
            <VisibilityCard
              label="Фотографии профиля"
              description="Кто может смотреть ваш аватар"
              value={settings.profilePhotoVisibility}
              onChange={(v) => update("profilePhotoVisibility", v)}
              icon={Image}
            />
            <VisibilityCard
              label="Звонки"
              description="Кто может вам звонить"
              value={settings.callsVisibility}
              onChange={(v) => update("callsVisibility", v)}
              icon={Phone}
            />
            <VisibilityCard
              label="Голосовые сообщения"
              description="Кто может отправлять голосовые"
              value={settings.voiceMessagesVisibility}
              onChange={(v) => update("voiceMessagesVisibility", v)}
              icon={Mic}
            />
            <VisibilityCard
              label="Сообщения"
              description="Кто может писать вам в личку"
              value={settings.messagesVisibility}
              onChange={(v) => update("messagesVisibility", v)}
              icon={MessageSquare}
            />
            <VisibilityCard
              label="Пересылка сообщений"
              description="Кто может пересылать ваши сообщения"
              value={settings.forwardMessagesVisibility}
              onChange={(v) => update("forwardMessagesVisibility", v)}
              icon={Forward}
            />
            <VisibilityCard
              label="День рождения"
              description="Кто видит вашу дату рождения"
              value={settings.birthdayVisibility}
              onChange={(v) => update("birthdayVisibility", v)}
              icon={Calendar}
            />
          </div>

          {/* ── Content ─────────────────────────────────────────────────────── */}
          <div className="border-2 border-border bg-card overflow-hidden">
            <SectionHeader icon={Filter} title="Контент" color="text-yellow-500" />
            <ToggleCard
              label="Фильтр нецензурной лексики"
              description="Заменяет маты звёздочками в чате"
              checked={settings.profanityFilter}
              onChange={(v) => update("profanityFilter", v)}
              icon={Filter}
              iconColor="text-yellow-500"
              iconBg="bg-yellow-500/10"
            />
            <ToggleCard
              label="Показывать удалённые сообщения"
              description="Серые заглушки вместо пустоты"
              checked={true}
              onChange={() => {}}
              icon={EyeOff}
              iconColor="text-muted-foreground"
              iconBg="bg-muted/50"
            />
            <ToggleCard
              label="Скрывать из поиска"
              description="Вас не найдут через поиск пользователей"
              checked={false}
              onChange={() => {}}
              icon={Users}
              iconColor="text-destructive"
              iconBg="bg-destructive/10"
            />
          </div>

          {/* ── Notifications ────────────────────────────────────────────────── */}
          <div className="border-2 border-border bg-card overflow-hidden">
            <SectionHeader icon={Bell} title="Уведомления" color="text-blue-500" />
            <ToggleCard
              label="Новые сообщения"
              description="Push при входящих сообщениях"
              checked={settings.notifyMessages}
              onChange={(v) => update("notifyMessages", v)}
              icon={MessageSquare}
              iconColor="text-blue-500"
              iconBg="bg-blue-500/10"
            />
            <ToggleCard
              label="Входящие звонки"
              description="Уведомление о звонках"
              checked={settings.notifyCalls}
              onChange={(v) => update("notifyCalls", v)}
              icon={Phone}
              iconColor="text-blue-500"
              iconBg="bg-blue-500/10"
            />
            <ToggleCard
              label="Уведомления о квестах"
              description="Старт команды, новые квесты"
              checked={true}
              onChange={() => {}}
              icon={Bell}
              iconColor="text-blue-500"
              iconBg="bg-blue-500/10"
            />
          </div>

          <Button
            onClick={handleSave}
            disabled={saving}
            className="w-full h-12 rounded-none font-black uppercase text-base"
          >
            <Check className="h-5 w-5 mr-2" />
            {saving ? "Сохранение..." : "Сохранить настройки"}
          </Button>
        </div>
      )}
    </div>
  );
}
