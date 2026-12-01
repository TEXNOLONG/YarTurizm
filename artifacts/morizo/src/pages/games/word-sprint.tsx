import { useState, useEffect, useRef, useCallback } from "react";
import { Link, useLocation } from "wouter";
import { motion, AnimatePresence } from "framer-motion";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useGetMe } from "@workspace/api-client-react";
import { toast } from "sonner";
import { ChevronLeft, Shuffle, Timer, Trophy, Star, Zap } from "lucide-react";
import { cn } from "@/lib/utils";

const WORDS = [
  { scrambled: "СВАМОРОК", answer: "МОСКВА", hint: "Столица России" },
  { scrambled: "КТЕПБУРГРАСЕН", answer: "САНКТПЕТЕРБУРГ", hint: "Северная Пальмира" },
  { scrambled: "КЛОВАНСОРИВОО", answer: "НОВОСИБИРСК", hint: "Город в Сибири" },
  { scrambled: "НГЕЛИКАБАВОТ", answer: "ЕКАТЕРИНБУРГ", hint: "На границе Европы и Азии" },
  { scrambled: "ЗАНЬАК", answer: "КАЗАНЬ", hint: "Столица Татарстана" },
  { scrambled: "НЖИЙНОВГОРОД", answer: "НИЖНИЙНОВГОРОД", hint: "На слиянии Оки и Волги" },
  { scrambled: "СЛЕЯБЬ", answer: "ЯРОСЛАВЛЬ", hint: "Золотое кольцо России" },
  { scrambled: "ТУЛАА", answer: "ТУЛА", hint: "Город самоваров и пряников" },
  { scrambled: "ИДЖАММЧС", answer: "ЧЕБОКСАРЫ", hint: "Столица Чувашии" },
  { scrambled: "РОАВОВЛГА", answer: "ВОЛГОГРАД", hint: "Город-герой на Волге" },
  { scrambled: "ТРАМАСАХЬНА", answer: "АСТРАХАНЬ", hint: "У Каспийского моря" },
  { scrambled: "ДКОСРАНА", answer: "КРАСНОДАР", hint: "Кубанская столица" },
  { scrambled: "ФАЫУ", answer: "УФА", hint: "Столица Башкортостана" },
  { scrambled: "МЕРЬП", answer: "ПЕРМЬ", hint: "Город на Каме" },
  { scrambled: "АКАРАЧНЕЙГИЯ", answer: "КРАСНОЯРСК", hint: "Сибирский мегаполис" },
];

type GamePhase = "idle" | "playing" | "finished";

function shuffle(str: string) {
  const arr = str.split("");
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr.join("");
}

const TOTAL_ROUNDS = 10;
const TIME_PER_ROUND = 20;

export default function WordSprint() {
  const [, setLocation] = useLocation();
  const { data: me } = useGetMe();
  const [phase, setPhase] = useState<GamePhase>("idle");
  const [round, setRound] = useState(0);
  const [score, setScore] = useState(0);
  const [timeLeft, setTimeLeft] = useState(TIME_PER_ROUND);
  const [input, setInput] = useState("");
  const [shakeWrong, setShakeWrong] = useState(false);
  const [showCorrect, setShowCorrect] = useState<string | null>(null);
  const [currentWord, setCurrentWord] = useState(WORDS[0]);
  const [displayScramble, setDisplayScramble] = useState("");
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const usedIndexes = useRef<number[]>([]);
  const inputRef = useRef<HTMLInputElement>(null);

  const pickWord = useCallback(() => {
    const available = WORDS.map((_, i) => i).filter((i) => !usedIndexes.current.includes(i));
    if (available.length === 0) {
      usedIndexes.current = [];
      return WORDS[Math.floor(Math.random() * WORDS.length)];
    }
    const idx = available[Math.floor(Math.random() * available.length)];
    usedIndexes.current.push(idx);
    return WORDS[idx];
  }, []);

  const startRound = useCallback((rnd: number) => {
    if (rnd >= TOTAL_ROUNDS) {
      setPhase("finished");
      if (timerRef.current) clearInterval(timerRef.current);
      return;
    }
    const word = pickWord();
    setCurrentWord(word);
    setDisplayScramble(shuffle(word.scrambled));
    setInput("");
    setShowCorrect(null);
    setShakeWrong(false);
    setTimeLeft(TIME_PER_ROUND);
    setRound(rnd);
    inputRef.current?.focus();
  }, [pickWord]);

  useEffect(() => {
    if (phase !== "playing") return;
    if (timerRef.current) clearInterval(timerRef.current);
    timerRef.current = setInterval(() => {
      setTimeLeft((t) => {
        if (t <= 1) {
          clearInterval(timerRef.current!);
          setShowCorrect(currentWord.answer);
          setTimeout(() => startRound(round + 1), 1800);
          return 0;
        }
        return t - 1;
      });
    }, 1000);
    return () => { if (timerRef.current) clearInterval(timerRef.current); };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase, round]);

  const handleStart = () => {
    usedIndexes.current = [];
    setScore(0);
    setPhase("playing");
    startRound(0);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const normalized = input.trim().toUpperCase().replace(/\s/g, "");
    if (normalized === currentWord.answer) {
      const speedBonus = Math.round((timeLeft / TIME_PER_ROUND) * 50);
      const earned = 100 + speedBonus;
      setScore((s) => s + earned);
      if (timerRef.current) clearInterval(timerRef.current);
      setShowCorrect(currentWord.answer);
      setTimeout(() => startRound(round + 1), 1200);
    } else {
      setShakeWrong(true);
      setInput("");
      setTimeout(() => setShakeWrong(false), 600);
    }
  };

  const handleFinish = async () => {
    if (!me?.user) { setLocation("/login"); return; }
    try {
      await fetch("/api/minigames/word_sprint/scores", {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ score }),
      });
      toast.success(`Результат сохранён! ${score} очков`);
    } catch { toast.error("Не удалось сохранить результат"); }
  };

  const timerPercent = (timeLeft / TIME_PER_ROUND) * 100;

  if (phase === "idle") {
    return (
      <div className="container max-w-2xl mx-auto py-10 px-4">
        <Link href="/games">
          <Button variant="ghost" className="-ml-3 mb-6">
            <ChevronLeft className="h-4 w-4 mr-1" /> Все игры
          </Button>
        </Link>
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className="border-2 border-primary bg-card p-8 text-center space-y-5"
        >
          <div className="text-6xl">🔀</div>
          <h1 className="text-4xl font-black uppercase">Слово-Спринт</h1>
          <p className="text-muted-foreground font-mono text-sm leading-relaxed">
            Собери из перемешанных букв название российского города!<br/>
            {TOTAL_ROUNDS} раундов · {TIME_PER_ROUND} сек на каждый · Скорость влияет на очки
          </p>
          <div className="grid grid-cols-3 gap-3 text-sm font-mono text-muted-foreground border-t border-border pt-4">
            <div className="text-center"><Zap className="h-4 w-4 text-primary mx-auto mb-1" /><div className="text-xs">Хардкор</div></div>
            <div className="text-center"><Timer className="h-4 w-4 text-primary mx-auto mb-1" /><div className="text-xs">3–4 мин</div></div>
            <div className="text-center"><Star className="h-4 w-4 text-primary mx-auto mb-1" /><div className="text-xs">до 1500</div></div>
          </div>
          <Button onClick={handleStart} className="w-full font-black uppercase text-lg h-14 rounded-none">
            Начать игру
          </Button>
        </motion.div>
      </div>
    );
  }

  if (phase === "finished") {
    return (
      <div className="container max-w-xl mx-auto py-10 px-4 text-center">
        <motion.div
          initial={{ scale: 0.8, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          className="border-2 border-primary bg-card p-8 space-y-5"
        >
          <Trophy className="h-16 w-16 text-primary mx-auto" />
          <h1 className="text-4xl font-black uppercase">Игра окончена!</h1>
          <p className="text-xl font-mono">
            Итог: <span className="text-primary font-black text-3xl">{score}</span> очков
          </p>
          <div className="flex gap-3">
            <Button onClick={handleStart} variant="outline" className="flex-1 rounded-none font-bold uppercase">Ещё раз</Button>
            <Button onClick={() => void handleFinish()} className="flex-1 rounded-none font-bold uppercase">Сохранить</Button>
          </div>
          <Link href="/games">
            <Button variant="ghost" className="w-full">← Все игры</Button>
          </Link>
        </motion.div>
      </div>
    );
  }

  return (
    <div className="container max-w-xl mx-auto py-8 px-4">
      <div className="flex items-center justify-between mb-4">
        <Link href="/games">
          <Button variant="ghost" size="sm">← Выйти</Button>
        </Link>
        <div className="font-mono text-sm">
          <span className="text-muted-foreground">Раунд </span>
          <span className="text-primary font-black">{round + 1}</span>
          <span className="text-muted-foreground">/{TOTAL_ROUNDS}</span>
        </div>
        <div className="font-mono text-sm">
          <span className="text-primary font-black">{score}</span>
          <span className="text-muted-foreground"> очков</span>
        </div>
      </div>

      <div className="mb-4">
        <div className={cn(
          "h-2 border border-border bg-card transition-all duration-1000",
        )}>
          <div
            className={cn(
              "h-full transition-all duration-1000",
              timeLeft > 10 ? "bg-primary" : timeLeft > 5 ? "bg-yellow-500" : "bg-destructive",
            )}
            style={{ width: `${timerPercent}%` }}
          />
        </div>
        <div className={cn(
          "text-right font-mono text-xs mt-1",
          timeLeft > 10 ? "text-muted-foreground" : timeLeft > 5 ? "text-yellow-500" : "text-destructive animate-pulse",
        )}>
          <Timer className="inline h-3 w-3 mr-1" />{timeLeft}с
        </div>
      </div>

      <AnimatePresence mode="wait">
        <motion.div
          key={round}
          initial={{ opacity: 0, x: 40 }}
          animate={{ opacity: 1, x: 0 }}
          exit={{ opacity: 0, x: -40 }}
          className="border-2 border-primary bg-card p-6 space-y-5"
        >
          <div className="text-xs font-mono uppercase text-primary tracking-widest">Разгадай анаграмму</div>

          <div className="flex items-center justify-center gap-1 flex-wrap">
            {displayScramble.split("").map((ch, i) => (
              <motion.div
                key={i}
                initial={{ y: -10, opacity: 0 }}
                animate={{ y: 0, opacity: 1 }}
                transition={{ delay: i * 0.04 }}
                className="w-9 h-9 border-2 border-primary bg-primary/10 flex items-center justify-center font-black font-mono text-lg text-primary"
              >
                {ch}
              </motion.div>
            ))}
          </div>

          <button
            type="button"
            onClick={() => setDisplayScramble(shuffle(currentWord.scrambled))}
            className="flex items-center gap-1 text-xs font-mono text-muted-foreground hover:text-primary transition-colors mx-auto"
          >
            <Shuffle className="h-3 w-3" /> Перемешать ещё раз
          </button>

          <div className="text-sm text-muted-foreground font-mono text-center border border-border/50 px-3 py-1.5">
            💡 {currentWord.hint}
          </div>

          <AnimatePresence>
            {showCorrect && (
              <motion.div
                initial={{ opacity: 0, scale: 0.9 }}
                animate={{ opacity: 1, scale: 1 }}
                className="text-center text-2xl font-black text-primary py-2"
              >
                ✓ {showCorrect}
              </motion.div>
            )}
          </AnimatePresence>

          {!showCorrect && (
            <form onSubmit={handleSubmit} className="flex gap-2">
              <motion.div
                animate={shakeWrong ? { x: [-8, 8, -6, 6, -4, 4, 0] } : {}}
                transition={{ duration: 0.5 }}
                className="flex-1"
              >
                <Input
                  ref={inputRef}
                  value={input}
                  onChange={(e) => setInput(e.target.value)}
                  placeholder="Введи название города"
                  className={cn(
                    "rounded-none border-2 h-12 font-mono uppercase tracking-widest transition-colors",
                    shakeWrong && "border-destructive bg-destructive/10",
                  )}
                  autoComplete="off"
                />
              </motion.div>
              <Button type="submit" className="rounded-none h-12 font-bold uppercase px-5">
                ОК
              </Button>
            </form>
          )}
        </motion.div>
      </AnimatePresence>
    </div>
  );
}
