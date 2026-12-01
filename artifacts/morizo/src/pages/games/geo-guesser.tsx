import { useState, useEffect, useRef, useCallback } from "react";
import { Link } from "wouter";
import { motion, AnimatePresence } from "framer-motion";
import { Button } from "@/components/ui/button";
import { useGetMe } from "@workspace/api-client-react";
import { toast } from "sonner";
import { ChevronLeft, MapPin, Trophy, Timer, Target, FileText, Camera } from "lucide-react";
import { cn } from "@/lib/utils";
import { loadYandexMaps } from "@/lib/yandex-maps";

declare global { interface Window { ymaps?: any; } }

type GameMode = "text" | "image";

const LOCATIONS = [
  {
    city: "Москва",
    hint: "Главный город России. Здесь Красная площадь и Кремль.",
    imageHint: "Известная площадь с кремлёвскими башнями в самом сердце страны",
    lat: 55.7522, lng: 37.6156, img: "🏰",
    imageUrl: "https://upload.wikimedia.org/wikipedia/commons/thumb/d/d3/Moscow_Kremlin_from_Bolshoy_Kamenny_Bridge.jpg/640px-Moscow_Kremlin_from_Bolshoy_Kamenny_Bridge.jpg",
  },
  {
    city: "Санкт-Петербург",
    hint: "Северная Пальмира. Эрмитаж, белые ночи и разводные мосты.",
    imageHint: "Величественный дворец у реки, бывшая императорская резиденция",
    lat: 59.9311, lng: 30.3609, img: "🌉",
    imageUrl: "https://upload.wikimedia.org/wikipedia/commons/thumb/0/05/WinterPalace.jpg/640px-WinterPalace.jpg",
  },
  {
    city: "Казань",
    hint: "Столица Татарстана, третья столица России. Белый Кремль.",
    imageHint: "Белоснежная крепость с мечетью и православным собором рядом",
    lat: 55.7887, lng: 49.1221, img: "🕌",
    imageUrl: "https://upload.wikimedia.org/wikipedia/commons/thumb/5/5e/Kazan_Kremlin.jpg/640px-Kazan_Kremlin.jpg",
  },
  {
    city: "Нижний Новгород",
    hint: "Слияние Оки и Волги. Нижегородская ярмарка.",
    imageHint: "Кремль на высоком берегу реки, откуда видно слияние двух великих рек",
    lat: 56.2965, lng: 43.9361, img: "⚓",
    imageUrl: "https://upload.wikimedia.org/wikipedia/commons/thumb/8/87/Nizhny_Novgorod_Kremlin_-_panoramio.jpg/640px-Nizhny_Novgorod_Kremlin_-_panoramio.jpg",
  },
  {
    city: "Екатеринбург",
    hint: "На границе Европы и Азии. Урал. «Страна» Ельцина.",
    imageHint: "Современный сити-центр на Урале, обелиск с надписью «Европа-Азия»",
    lat: 56.8519, lng: 60.6122, img: "⛰️",
    imageUrl: "https://upload.wikimedia.org/wikipedia/commons/thumb/3/3d/Yekaterinburg_montage.jpg/400px-Yekaterinburg_montage.jpg",
  },
  {
    city: "Сочи",
    hint: "Курортный город у Чёрного моря. Олимпийские горы.",
    imageHint: "Пальмы, море и олимпийские объекты у подножия гор",
    lat: 43.5992, lng: 39.7257, img: "🏖️",
    imageUrl: "https://upload.wikimedia.org/wikipedia/commons/thumb/b/b8/Fisht_Olympic_Stadium.jpg/640px-Fisht_Olympic_Stadium.jpg",
  },
  {
    city: "Владивосток",
    hint: "Тихоокеанские ворота России. Остров Русский.",
    imageHint: "Вантовый мост через пролив к острову на берегу Тихого океана",
    lat: 43.1155, lng: 131.8855, img: "🚢",
    imageUrl: "https://upload.wikimedia.org/wikipedia/commons/thumb/0/04/Vladivostok_Russian_Bridge.jpg/640px-Vladivostok_Russian_Bridge.jpg",
  },
  {
    city: "Новосибирск",
    hint: "Крупнейший город Сибири. Академгородок.",
    imageHint: "Метромост через реку в крупнейшем городе за Уралом",
    lat: 54.9884, lng: 82.9574, img: "🔬",
    imageUrl: "https://upload.wikimedia.org/wikipedia/commons/thumb/b/bb/Novosibirsk_Metro_Bridge.JPG/640px-Novosibirsk_Metro_Bridge.JPG",
  },
  {
    city: "Ярославль",
    hint: "Золотое кольцо России. На берегу Волги.",
    imageHint: "Золотые купола древних церквей над берегом великой реки",
    lat: 57.6261, lng: 39.8845, img: "⛪",
    imageUrl: "https://upload.wikimedia.org/wikipedia/commons/thumb/2/20/Yaroslavl_Spaso-Preobrazhenskiy_monastery.jpg/640px-Yaroslavl_Spaso-Preobrazhenskiy_monastery.jpg",
  },
  {
    city: "Краснодар",
    hint: "Кубанская столица. Южные сады и станицы.",
    imageHint: "Южный город с широкими бульварами и цветущими каштанами",
    lat: 45.0355, lng: 38.9753, img: "🌻",
    imageUrl: "https://upload.wikimedia.org/wikipedia/commons/thumb/5/53/Krasnodar_-_pedestrian_street.jpg/640px-Krasnodar_-_pedestrian_street.jpg",
  },
];

const ROUNDS = 5;
const TIME_PER_ROUND = 45;

function haversine(lat1: number, lng1: number, lat2: number, lng2: number): number {
  const R = 6371;
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLng = ((lng2 - lng1) * Math.PI) / 180;
  const a = Math.sin(dLat / 2) ** 2 + Math.cos((lat1 * Math.PI) / 180) * Math.cos((lat2 * Math.PI) / 180) * Math.sin(dLng / 2) ** 2;
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

function scoreFromDist(km: number): number {
  if (km < 50) return 1000;
  if (km < 200) return Math.round(1000 - ((km - 50) / 150) * 400);
  if (km < 500) return Math.round(600 - ((km - 200) / 300) * 300);
  if (km < 1500) return Math.round(300 - ((km - 500) / 1000) * 200);
  return Math.max(0, Math.round(100 - ((km - 1500) / 2000) * 100));
}

type Phase = "idle" | "playing" | "result" | "finished";
type RoundResult = { city: string; dist: number; score: number; guessLat: number; guessLng: number; actualLat: number; actualLng: number };

export default function GeoGuesser() {
  const { data: me } = useGetMe();
  const [gameMode, setGameMode] = useState<GameMode | null>(null);
  const [phase, setPhase] = useState<Phase>("idle");
  const [round, setRound] = useState(0);
  const [totalScore, setTotalScore] = useState(0);
  const [roundResults, setRoundResults] = useState<RoundResult[]>([]);
  const [guess, setGuess] = useState<{ lat: number; lng: number } | null>(null);
  const [timeLeft, setTimeLeft] = useState(TIME_PER_ROUND);
  const [lastResult, setLastResult] = useState<RoundResult | null>(null);
  const [usedIndexes] = useState<number[]>([]);
  const [locIdx, setLocIdx] = useState(0);
  const [imgError, setImgError] = useState(false);
  const mapRef = useRef<HTMLDivElement>(null);
  const ymapRef = useRef<any>(null);
  const markerRef = useRef<any>(null);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const currentLoc = LOCATIONS[locIdx];

  const pickNextIndex = useCallback(() => {
    const avail = LOCATIONS.map((_, i) => i).filter((i) => !usedIndexes.includes(i));
    const idx = avail[Math.floor(Math.random() * avail.length)];
    usedIndexes.push(idx);
    return idx;
  }, [usedIndexes]);

  const initMap = useCallback(async () => {
    if (!mapRef.current) return;
    try {
      const ymaps = await loadYandexMaps();
      if (ymapRef.current) { ymapRef.current.destroy(); ymapRef.current = null; }
      const map = new ymaps.Map(mapRef.current, {
        center: [60, 90],
        zoom: 3,
        controls: ["zoomControl"],
      });
      ymapRef.current = map;
      markerRef.current = null;

      map.events.add("click", (e: any) => {
        const coords = e.get("coords") as [number, number];
        if (markerRef.current) map.geoObjects.remove(markerRef.current);
        const placemark = new ymaps.Placemark(coords, {}, { preset: "islands#violetDotIcon" });
        map.geoObjects.add(placemark);
        markerRef.current = placemark;
        setGuess({ lat: coords[0], lng: coords[1] });
      });
    } catch { toast.error("Карта недоступна"); }
  }, []);

  useEffect(() => {
    if (phase === "playing") void initMap();
    return () => { if (ymapRef.current) { ymapRef.current.destroy(); ymapRef.current = null; } };
  }, [phase, round, initMap]);

  useEffect(() => {
    if (phase !== "playing") return;
    if (timerRef.current) clearInterval(timerRef.current);
    timerRef.current = setInterval(() => {
      setTimeLeft((t) => {
        if (t <= 1) { clearInterval(timerRef.current!); handleConfirmGuess(); return 0; }
        return t - 1;
      });
    }, 1000);
    return () => { if (timerRef.current) clearInterval(timerRef.current); };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase, round]);

  const handleConfirmGuess = useCallback(() => {
    if (timerRef.current) clearInterval(timerRef.current);
    const loc = LOCATIONS[locIdx];
    const gLat = guess?.lat ?? loc.lat + (Math.random() - 0.5) * 40;
    const gLng = guess?.lng ?? loc.lng + (Math.random() - 0.5) * 40;
    const dist = Math.round(haversine(gLat, gLng, loc.lat, loc.lng));
    const pts = scoreFromDist(dist);
    const result: RoundResult = { city: loc.city, dist, score: pts, guessLat: gLat, guessLng: gLng, actualLat: loc.lat, actualLng: loc.lng };
    setLastResult(result);
    setRoundResults((prev) => [...prev, result]);
    setTotalScore((s) => s + pts);
    setPhase("result");
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [locIdx, guess]);

  const handleNextRound = () => {
    if (round + 1 >= ROUNDS) { setPhase("finished"); return; }
    const nextIdx = pickNextIndex();
    setLocIdx(nextIdx);
    setGuess(null);
    setImgError(false);
    setTimeLeft(TIME_PER_ROUND);
    setRound((r) => r + 1);
    setPhase("playing");
  };

  const handleStart = (mode: GameMode) => {
    setGameMode(mode);
    usedIndexes.length = 0;
    const idx = pickNextIndex();
    setLocIdx(idx);
    setGuess(null);
    setImgError(false);
    setTotalScore(0);
    setRoundResults([]);
    setRound(0);
    setTimeLeft(TIME_PER_ROUND);
    setPhase("playing");
  };

  const handleSaveScore = async () => {
    if (!me?.user) { toast.error("Войдите, чтобы сохранить результат"); return; }
    try {
      await fetch("/api/minigames/geo_guesser/scores", {
        method: "POST", credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ score: totalScore }),
      });
      toast.success(`Результат сохранён! ${totalScore} очков`);
    } catch { toast.error("Не удалось сохранить результат"); }
  };

  // ── IDLE ──────────────────────────────────────────────────────────────────
  if (phase === "idle") {
    return (
      <div className="container max-w-2xl mx-auto py-6 px-4">
        <Link href="/games">
          <Button variant="ghost" className="-ml-3 mb-6"><ChevronLeft className="h-4 w-4 mr-1" /> Все игры</Button>
        </Link>
        <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} className="border-2 border-primary bg-card p-6 md:p-8 text-center space-y-6">
          <div className="text-6xl">🌍</div>
          <h1 className="text-3xl md:text-4xl font-black uppercase">ГеоГэссер</h1>
          <p className="text-muted-foreground font-mono text-sm leading-relaxed">
            Определи российский город и кликни на карте, где он находится.<br />
            {ROUNDS} раундов · {TIME_PER_ROUND} сек · Точнее — больше очков!
          </p>

          <div className="border-t border-border pt-5">
            <p className="text-xs font-mono uppercase text-muted-foreground mb-4 tracking-widest">Выбери режим</p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <button
                onClick={() => handleStart("text")}
                className="group border-2 border-border hover:border-primary bg-card hover:bg-primary/5 p-5 text-left transition-all"
              >
                <FileText className="h-8 w-8 text-primary mb-3" />
                <div className="font-black uppercase text-base mb-1">По тексту</div>
                <div className="text-xs text-muted-foreground font-mono leading-relaxed">Читай подсказку и угадывай город по описанию</div>
                <div className="mt-3 text-[10px] font-mono uppercase text-muted-foreground border border-border px-2 py-1 inline-block">Сложность: средняя</div>
              </button>
              <button
                onClick={() => handleStart("image")}
                className="group border-2 border-border hover:border-secondary bg-card hover:bg-secondary/5 p-5 text-left transition-all"
              >
                <Camera className="h-8 w-8 text-secondary mb-3" />
                <div className="font-black uppercase text-base mb-1">По фотографии</div>
                <div className="text-xs text-muted-foreground font-mono leading-relaxed">Угадывай город по фото известных мест</div>
                <div className="mt-3 text-[10px] font-mono uppercase text-muted-foreground border border-border px-2 py-1 inline-block">Сложность: высокая</div>
              </button>
            </div>
          </div>
        </motion.div>
      </div>
    );
  }

  // ── FINISHED ──────────────────────────────────────────────────────────────
  if (phase === "finished") {
    return (
      <div className="container max-w-xl mx-auto py-8 px-4">
        <motion.div initial={{ scale: 0.9, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} className="border-2 border-primary bg-card p-6 md:p-8 space-y-5">
          <Trophy className="h-16 w-16 text-primary mx-auto" />
          <h1 className="text-3xl md:text-4xl font-black uppercase text-center">Игра окончена!</h1>
          <p className="text-center text-xl font-mono">Итог: <span className="text-primary font-black text-3xl">{totalScore}</span> / 5000</p>
          <div className="space-y-2 border-t border-border pt-3">
            {roundResults.map((r, i) => (
              <div key={i} className="flex items-center justify-between font-mono text-sm">
                <span className="font-bold">{r.city}</span>
                <span className="text-muted-foreground">{r.dist} км</span>
                <span className={cn("font-black", r.score >= 700 ? "text-primary" : r.score >= 400 ? "text-yellow-500" : "text-muted-foreground")}>+{r.score}</span>
              </div>
            ))}
          </div>
          <div className="flex gap-3">
            <Button onClick={() => { setPhase("idle"); setGameMode(null); }} variant="outline" className="flex-1 rounded-none font-bold uppercase">Сменить режим</Button>
            <Button onClick={() => handleStart(gameMode!)} variant="outline" className="flex-1 rounded-none font-bold uppercase">Ещё раз</Button>
          </div>
          <Button onClick={() => void handleSaveScore()} className="w-full rounded-none font-bold uppercase">Сохранить результат</Button>
          <Link href="/games"><Button variant="ghost" className="w-full">← Все игры</Button></Link>
        </motion.div>
      </div>
    );
  }

  // ── RESULT ────────────────────────────────────────────────────────────────
  if (phase === "result" && lastResult) {
    const accuracy = lastResult.score >= 800 ? "Отлично!" : lastResult.score >= 500 ? "Неплохо!" : lastResult.score >= 200 ? "Близко!" : "Мимо...";
    return (
      <div className="container max-w-xl mx-auto py-6 px-4">
        <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} className="border-2 border-primary bg-card p-5 md:p-6 space-y-4 text-center">
          <div className="text-4xl">{LOCATIONS[locIdx].img}</div>
          <h2 className="text-2xl md:text-3xl font-black uppercase">{lastResult.city}</h2>
          {gameMode === "image" && (
            <div className="text-xs font-mono text-muted-foreground italic px-2">{currentLoc.imageHint}</div>
          )}
          <div className="grid grid-cols-3 gap-2 md:gap-3">
            <div className="border border-border p-2 md:p-3">
              <div className="text-[10px] font-mono text-muted-foreground uppercase">Точность</div>
              <div className="text-base md:text-lg font-black text-primary">{accuracy}</div>
            </div>
            <div className="border border-border p-2 md:p-3">
              <div className="text-[10px] font-mono text-muted-foreground uppercase">Расстояние</div>
              <div className="text-base md:text-lg font-black">{lastResult.dist} км</div>
            </div>
            <div className="border border-border p-2 md:p-3">
              <div className="text-[10px] font-mono text-muted-foreground uppercase">Очки</div>
              <div className="text-base md:text-lg font-black text-primary">+{lastResult.score}</div>
            </div>
          </div>
          <div className="text-sm font-mono text-muted-foreground">
            Всего: <span className="text-primary font-black">{totalScore}</span> | Раунд {round + 1}/{ROUNDS}
          </div>
          <Button onClick={handleNextRound} className="w-full rounded-none font-bold uppercase h-12">
            {round + 1 >= ROUNDS ? "Результаты" : "Следующий город →"}
          </Button>
        </motion.div>
      </div>
    );
  }

  // ── PLAYING ───────────────────────────────────────────────────────────────
  return (
    <div className="container max-w-screen-lg mx-auto py-3 px-3 md:px-4">
      {/* HUD */}
      <div className="flex items-center justify-between mb-3 gap-2">
        <div className="flex items-center gap-2">
          <Link href="/games"><Button variant="ghost" size="sm" className="h-8 px-2">← Выйти</Button></Link>
          <span className={cn("text-[10px] font-mono border px-2 py-0.5 uppercase", gameMode === "image" ? "border-secondary text-secondary" : "border-primary text-primary")}>
            {gameMode === "image" ? "По фото" : "По тексту"}
          </span>
        </div>
        <div className="flex items-center gap-3 font-mono text-sm">
          <span className="text-muted-foreground hidden sm:inline">Раунд <span className="text-primary font-black">{round + 1}</span>/{ROUNDS}</span>
          <span className="flex items-center gap-1">
            <Timer className="h-3.5 w-3.5 text-muted-foreground" />
            <span className={cn("font-black text-sm", timeLeft > 15 ? "text-primary" : timeLeft > 7 ? "text-yellow-500" : "text-destructive animate-pulse")}>{timeLeft}с</span>
          </span>
          <span className="text-primary font-black">{totalScore}</span>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-[360px_1fr] gap-3">
        {/* Clue panel */}
        <motion.div key={round} initial={{ opacity: 0, x: -20 }} animate={{ opacity: 1, x: 0 }}
          className="border-2 border-primary bg-card p-4 md:p-5 space-y-4 flex flex-col">

          {gameMode === "image" ? (
            /* ── IMAGE MODE ── */
            <div className="space-y-3">
              <div className="text-xs font-mono uppercase text-primary tracking-widest text-center">Какой это город?</div>
              <div className="relative w-full aspect-video border border-border overflow-hidden bg-muted">
                {!imgError ? (
                  <img
                    src={currentLoc.imageUrl}
                    alt="Угадай город"
                    className="w-full h-full object-cover"
                    onError={() => setImgError(true)}
                    loading="eager"
                  />
                ) : (
                  <div className="flex flex-col items-center justify-center h-full text-muted-foreground gap-2">
                    <Camera className="h-10 w-10 opacity-30" />
                    <div className="text-xs font-mono">Фото недоступно</div>
                    <div className="text-xs text-center px-4">{currentLoc.imageHint}</div>
                  </div>
                )}
              </div>
              <p className="text-xs font-mono text-muted-foreground text-center leading-relaxed">
                Посмотри на фото и поставь метку на карте
              </p>
            </div>
          ) : (
            /* ── TEXT MODE ── */
            <div className="space-y-3">
              <div className="text-5xl text-center">{currentLoc.img}</div>
              <div className="text-xs font-mono uppercase text-primary tracking-widest text-center">Какой это город?</div>
              <p className="text-sm md:text-base leading-relaxed text-center font-medium">{currentLoc.hint}</p>
            </div>
          )}

          <div className="border border-border/50 p-3 bg-muted/20 mt-auto">
            <div className="flex items-center gap-2 text-xs font-mono text-muted-foreground mb-1">
              <MapPin className="h-3.5 w-3.5 text-primary shrink-0" />
              <span>Кликни на карте, чтобы отметить город</span>
            </div>
            {guess ? (
              <div className="text-xs font-mono text-primary">✓ Метка установлена</div>
            ) : (
              <div className="text-xs font-mono text-muted-foreground/60">Метка не установлена</div>
            )}
          </div>

          <Button onClick={handleConfirmGuess} className="w-full rounded-none h-12 font-black uppercase">
            <Target className="h-4 w-4 mr-2" />
            {guess ? "Подтвердить ответ" : "Пропустить (0 очков)"}
          </Button>
        </motion.div>

        {/* Map */}
        <div ref={mapRef} className="h-[320px] sm:h-[400px] lg:h-auto border-2 border-border" style={{ minHeight: 280 }} />
      </div>
    </div>
  );
}
