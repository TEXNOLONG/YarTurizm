import { useState, useEffect, useRef } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { useRegister, getGetMeQueryKey } from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { useLocation, Link } from "wouter";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { AlertCircle, Eye, EyeOff, Gamepad2, GraduationCap, BookOpen, ChevronRight } from "lucide-react";
import { motion } from "framer-motion";

const registerSchema = z.object({
  email: z.string().email("Неверный формат email"),
  password: z.string().min(6, "Пароль минимум 6 символов"),
  nickname: z.string().min(2, "Никнейм от 2 символов").max(32, "Никнейм до 32 символов"),
  ageGroup: z.enum(["age_14_15", "age_16_17"], { required_error: "Выберите возраст" }),
  userType: z.enum(["player", "student", "teacher"]).default("player"),
  referralCode: z.string().optional(),
});

type RegisterForm = z.infer<typeof registerSchema>;

const USER_TYPES = [
  {
    value: "player" as const,
    label: "Исследователь",
    desc: "Прохожу квесты и соревнуюсь",
    icon: Gamepad2,
    color: "primary",
  },
  {
    value: "student" as const,
    label: "Ученик",
    desc: "Прохожу квесты по учёбе",
    icon: GraduationCap,
    color: "secondary",
  },
  {
    value: "teacher" as const,
    label: "Педагог",
    desc: "Создаю квесты для учеников",
    icon: BookOpen,
    color: "accent",
  },
];

const isLocalhost = typeof window !== "undefined" && (
  window.location.hostname === "localhost" || window.location.hostname === "127.0.0.1"
);

function VKIcon() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
      <path d="M13.162 18.994c.609 0 .87-.432.87-.888v-1.548c0-.456.144-.672.528-.672.312 0 .6.168 1.056.66 1.02 1.152 1.392 1.448 2.1 1.448h1.848c.564 0 .84-.144.84-.528 0-.348-.24-.66-.828-1.296-.6-.672-1.176-1.176-1.272-1.32-.264-.336-.192-.48 0-.804.024-.024 2.04-2.892 2.256-3.864.108-.396 0-.672-.576-.672h-1.848c-.48 0-.696.252-.804.516 0 0-.948 2.292-2.28 3.78-.432.432-.624.576-.864.576-.108 0-.288-.144-.288-.54V8.802c0-.48-.144-.672-.552-.672H11.1c-.312 0-.492.228-.492.444 0 .468.696.576.768 1.896v2.856c0 .612-.108.72-.348.72-.624 0-2.148-2.304-3.048-4.944C7.788 8.37 7.596 8.13 7.104 8.13H5.256c-.54 0-.648.252-.648.516 0 .492.588 2.916 2.76 6.12 1.44 2.088 3.48 3.228 5.316 3.228h1.478z" fill="#4A76A8"/>
    </svg>
  );
}

function VKLoginButton({ onSuccess }: { onSuccess: () => void }) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [sdkFailed, setSdkFailed] = useState(isLocalhost);

  useEffect(() => {
    if (isLocalhost) return;
    const existing = document.getElementById("vkid-sdk-script");
    let timer: ReturnType<typeof setTimeout>;
    const initVK = () => {
      const VKID = (window as any).VKIDSDK;
      if (!VKID || !containerRef.current) { setSdkFailed(true); return; }
      try {
        VKID.Config.init({
          app: 54585407,
          redirectUrl: window.location.origin + "/api/auth/vk/callback",
          responseMode: VKID.ConfigResponseMode.Callback,
          source: VKID.ConfigSource.LOWCODE,
          scope: "",
        });
        const oneTap = new VKID.OneTap();
        oneTap
          .render({ container: containerRef.current, showAlternativeLogin: true })
          .on(VKID.WidgetEvents.ERROR, () => setSdkFailed(true))
          .on(VKID.OneTapInternalEvents.LOGIN_SUCCESS, async (payload: any) => {
            setLoading(true);
            setError(null);
            try {
              const tokenData = await VKID.Auth.exchangeCode(payload.code, payload.device_id);
              const resp = await fetch("/api/auth/vk/login", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                credentials: "include",
                body: JSON.stringify({
                  access_token: tokenData.access_token,
                  id_token: tokenData.id_token,
                  user_id: tokenData.user_id,
                }),
              });
              if (resp.ok) { onSuccess(); }
              else {
                const d = await resp.json();
                setError(d.error || "Ошибка входа через VK");
              }
            } catch { setError("Ошибка соединения"); }
            finally { setLoading(false); }
          });
        timer = setTimeout(() => {
          if (!containerRef.current?.children.length) setSdkFailed(true);
        }, 4000);
      } catch { setSdkFailed(true); }
    };
    if (existing) { initVK(); return () => clearTimeout(timer); }
    const script = document.createElement("script");
    script.id = "vkid-sdk-script";
    script.src = "https://unpkg.com/@vkid/sdk@<3.0.0/dist-sdk/umd/index.js";
    script.onerror = () => setSdkFailed(true);
    script.onload = initVK;
    document.head.appendChild(script);
    return () => clearTimeout(timer);
  }, []);

  if (sdkFailed || isLocalhost) {
    const publicUrl = window.location.origin.includes("localhost")
      ? window.location.href.replace(/^http:\/\/localhost:\d+/, "https://87dd787b-2da9-4846-894a-9a288719518d-00-hjflyf52pius.pike.replit.dev")
      : null;
    return (
      <div className="flex flex-col gap-1">
        {publicUrl ? (
          <a
            href={publicUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="flex items-center justify-center gap-2 w-full h-12 border-2 border-[#4A76A8] bg-[#4A76A8]/10 font-mono text-sm text-[#4A76A8] hover:bg-[#4A76A8]/20 transition-colors cursor-pointer"
          >
            <VKIcon /> Войти с VK ID (открыть в браузере)
          </a>
        ) : (
          <button
            type="button"
            disabled
            className="flex items-center justify-center gap-2 w-full h-12 border-2 border-[#4A76A8]/40 bg-[#4A76A8]/5 font-mono text-sm text-[#4A76A8]/60 cursor-not-allowed"
          >
            <VKIcon /> VK ID недоступен
          </button>
        )}
        {error && <p className="text-xs text-destructive font-mono">{error}</p>}
      </div>
    );
  }

  return (
    <div>
      {loading && (
        <div className="flex items-center justify-center gap-2 w-full h-12 border-2 border-[#4A76A8] bg-[#4A76A8]/5 font-mono text-sm text-[#4A76A8]">
          <VKIcon /> Вход через ВКонтакте...
        </div>
      )}
      {error && <p className="text-xs text-destructive font-mono mt-1">{error}</p>}
      <div ref={containerRef} className={loading ? "hidden" : ""} />
    </div>
  );
}

export default function Register() {
  const [, setLocation] = useLocation();
  const queryClient = useQueryClient();
  const registerMutation = useRegister();
  const [showPassword, setShowPassword] = useState(false);
  const [showReferral, setShowReferral] = useState(false);

  const form = useForm<RegisterForm>({
    resolver: zodResolver(registerSchema),
    defaultValues: {
      email: "",
      password: "",
      nickname: "",
      ageGroup: undefined as any,
      userType: "player",
      referralCode: "",
    },
  });

  const selectedType = form.watch("userType");

  const onSubmit = (data: RegisterForm) => {
    form.clearErrors("root");
    const payload = { ...data };
    if (!payload.referralCode) delete (payload as any).referralCode;
    registerMutation.mutate({ data: payload }, {
      onSuccess: () => {
        queryClient.invalidateQueries({ queryKey: getGetMeQueryKey() });
        setLocation("/");
      },
      onError: (err: any) => {
        const msg = err?.response?.data?.error || err?.message || "Ошибка регистрации";
        form.setError("root", { message: msg });
      }
    });
  };

  return (
    <div className="min-h-[calc(100vh-4rem)] flex items-center justify-center p-4 py-12">
      <div className="w-full max-w-lg">
        <div className="mb-8 text-center">
          <h1 className="text-4xl font-black uppercase tracking-tight text-primary">Регистрация</h1>
          <p className="text-muted-foreground mt-2 font-mono text-sm">Твой пропуск в город.</p>
        </div>

        <div className="border-2 border-border bg-card p-6 md:p-8 space-y-6">
          <div>
            <p className="text-xs font-bold uppercase text-muted-foreground mb-3">Кто ты?</p>
            <div className="grid grid-cols-3 gap-2">
              {USER_TYPES.map((t) => {
                const Icon = t.icon;
                const active = selectedType === t.value;
                return (
                  <motion.button
                    key={t.value}
                    type="button"
                    whileTap={{ scale: 0.97 }}
                    onClick={() => form.setValue("userType", t.value)}
                    className={`relative flex flex-col items-center gap-2 p-4 border-2 transition-all text-center ${
                      active
                        ? "border-primary bg-primary/10 text-primary"
                        : "border-border hover:border-primary/40 text-muted-foreground hover:text-foreground"
                    }`}
                  >
                    <Icon className={`h-6 w-6 ${active ? "text-primary" : ""}`} />
                    <div>
                      <p className="text-xs font-black uppercase">{t.label}</p>
                      <p className="text-[10px] font-mono opacity-70 mt-0.5 hidden sm:block">{t.desc}</p>
                    </div>
                    {active && (
                      <motion.span
                        layoutId="user-type-active"
                        className="absolute inset-0 border-2 border-primary pointer-events-none"
                        style={{ margin: -2 }}
                      />
                    )}
                  </motion.button>
                );
              })}
            </div>
          </div>

          <Form {...form}>
            <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
              <FormField
                control={form.control}
                name="nickname"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel className="uppercase text-xs font-bold text-muted-foreground">Никнейм</FormLabel>
                    <FormControl>
                      <Input
                        placeholder="GhostFace_99"
                        {...field}
                        className="h-12 border-2 focus-visible:ring-primary focus-visible:border-primary rounded-none bg-background font-mono"
                        data-testid="input-nickname"
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <FormField
                control={form.control}
                name="email"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel className="uppercase text-xs font-bold text-muted-foreground">Email</FormLabel>
                    <FormControl>
                      <Input
                        placeholder="твой@email.ru"
                        {...field}
                        className="h-12 border-2 focus-visible:ring-primary focus-visible:border-primary rounded-none bg-background font-mono"
                        data-testid="input-email"
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <FormField
                control={form.control}
                name="password"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel className="uppercase text-xs font-bold text-muted-foreground">Пароль</FormLabel>
                    <FormControl>
                      <div className="relative">
                        <Input
                          type={showPassword ? "text" : "password"}
                          placeholder="Минимум 6 символов"
                          {...field}
                          className="h-12 border-2 focus-visible:ring-primary focus-visible:border-primary rounded-none bg-background font-mono pr-12"
                          data-testid="input-password"
                        />
                        <button
                          type="button"
                          onClick={() => setShowPassword((v) => !v)}
                          className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground transition-colors"
                          aria-label={showPassword ? "Скрыть пароль" : "Показать пароль"}
                        >
                          {showPassword ? <EyeOff className="h-5 w-5" /> : <Eye className="h-5 w-5" />}
                        </button>
                      </div>
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <FormField
                control={form.control}
                name="ageGroup"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel className="uppercase text-xs font-bold text-muted-foreground">Возраст</FormLabel>
                    <Select onValueChange={field.onChange} defaultValue={field.value}>
                      <FormControl>
                        <SelectTrigger className="h-12 border-2 focus:ring-primary focus:border-primary rounded-none bg-background font-mono" data-testid="select-age">
                          <SelectValue placeholder="Выбери возраст" />
                        </SelectTrigger>
                      </FormControl>
                      <SelectContent className="rounded-none border-2 border-border">
                        <SelectItem value="age_14_15" className="font-mono focus:bg-primary/20">14–15 лет</SelectItem>
                        <SelectItem value="age_16_17" className="font-mono focus:bg-primary/20">16–17 лет</SelectItem>
                      </SelectContent>
                    </Select>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <div>
                <button
                  type="button"
                  onClick={() => setShowReferral((v) => !v)}
                  className="text-xs font-mono text-muted-foreground hover:text-primary flex items-center gap-1 transition-colors"
                >
                  <ChevronRight className={`h-3 w-3 transition-transform ${showReferral ? "rotate-90" : ""}`} />
                  Есть реферальный код
                </button>
                {showReferral && (
                  <FormField
                    control={form.control}
                    name="referralCode"
                    render={({ field }) => (
                      <FormItem className="mt-2">
                        <FormControl>
                          <Input
                            placeholder="ABCD1234"
                            {...field}
                            className="h-10 border-2 border-dashed border-primary/40 focus-visible:ring-primary focus-visible:border-primary rounded-none bg-background font-mono uppercase text-sm"
                          />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                )}
              </div>

              {form.formState.errors.root && (
                <div className="flex items-start gap-2 p-3 border-2 border-destructive bg-destructive/10 text-destructive text-sm font-mono">
                  <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
                  {form.formState.errors.root.message}
                </div>
              )}

              <p className="text-[11px] text-muted-foreground font-mono leading-relaxed">
                Нажимая «Погнали», ты соглашаешься с{" "}
                <a href="/terms" target="_blank" rel="noopener noreferrer" className="text-primary hover:underline">
                  Пользовательским соглашением
                </a>{" "}
                и{" "}
                <a href="/privacy" target="_blank" rel="noopener noreferrer" className="text-primary hover:underline">
                  Политикой конфиденциальности
                </a>.
              </p>

              <Button
                type="submit"
                className="w-full h-12 bg-primary text-primary-foreground hover:bg-primary/90 rounded-none font-bold uppercase tracking-wider text-lg mt-2"
                disabled={registerMutation.isPending}
                data-testid="button-register"
              >
                {registerMutation.isPending ? "Создание..." : "Погнали →"}
              </Button>
            </form>
          </Form>

          <div className="relative flex items-center gap-3">
            <div className="flex-1 h-px bg-border" />
            <span className="text-xs font-mono text-muted-foreground uppercase">или</span>
            <div className="flex-1 h-px bg-border" />
          </div>

          <div className="flex flex-col gap-2">
            <VKLoginButton onSuccess={() => { queryClient.invalidateQueries({ queryKey: getGetMeQueryKey() }); setLocation("/"); }} />
            <a
              href="/api/auth/yandex"
              className="flex items-center justify-center gap-3 w-full h-12 border-2 border-border bg-card hover:border-[#FC3F1D] hover:bg-[#FC3F1D]/5 transition-colors font-bold text-sm uppercase font-mono"
            >
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
                <path d="M13.848 12.342L17.5 20H15.094L11.5 12.6H9.5V20H7.5V4H12C14.761 4 17 6.239 17 9C17 11.1 15.704 12.9 13.848 12.342ZM9.5 10.6H12C13.657 10.6 15 9.433 15 9C15 7.343 13.657 6 12 6H9.5V10.6Z" fill="#FC3F1D"/>
              </svg>
              Зарегистрироваться через Яндекс
            </a>
          </div>

          <p className="text-center text-sm text-muted-foreground">
            Уже есть аккаунт?{" "}
            <Link href="/login" className="text-primary hover:underline font-bold uppercase">
              Войти
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
}
