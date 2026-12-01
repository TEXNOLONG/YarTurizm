import { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { LifeBuoy, X, Send, CheckCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { toast } from "sonner";

export function SupportButton() {
  const [open, setOpen] = useState(false);
  const [subject, setSubject] = useState("");
  const [body, setBody] = useState("");
  const [loading, setLoading] = useState(false);
  const [sent, setSent] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (subject.trim().length < 3) {
      toast.error("Тема слишком короткая — минимум 3 символа");
      return;
    }
    if (body.trim().length < 10) {
      toast.error("Опишите проблему подробнее — минимум 10 символов");
      return;
    }
    setLoading(true);
    try {
      const res = await fetch("/api/support", {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ subject: subject.trim(), body: body.trim() }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data?.message ?? "Ошибка отправки");
      setSent(true);
      setSubject("");
      setBody("");
    } catch (e: unknown) {
      toast.error(e instanceof Error ? e.message : "Не удалось отправить обращение");
    } finally {
      setLoading(false);
    }
  }

  function handleClose() {
    setOpen(false);
    setTimeout(() => setSent(false), 300);
  }

  return (
    <>
      <motion.button
        whileHover={{ scale: 1.08 }}
        whileTap={{ scale: 0.95 }}
        onClick={() => setOpen(true)}
        className="fixed bottom-24 right-4 md:bottom-8 md:right-6 z-50 flex items-center gap-2 bg-card border-2 border-primary text-primary px-3 py-2 shadow-lg font-bold font-mono uppercase text-xs tracking-widest hover:bg-primary hover:text-primary-foreground transition-colors"
        aria-label="Тех. поддержка"
      >
        <LifeBuoy className="h-4 w-4" />
        <span className="hidden sm:inline">Поддержка</span>
      </motion.button>

      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-[60] flex items-end sm:items-center justify-center p-4 bg-black/60 backdrop-blur-sm"
            onClick={(e) => e.target === e.currentTarget && handleClose()}
          >
            <motion.div
              initial={{ opacity: 0, y: 40 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 40 }}
              transition={{ type: "spring", damping: 25, stiffness: 300 }}
              className="w-full max-w-md bg-background border-2 border-border"
            >
              <div className="flex items-center justify-between px-5 py-4 border-b-2 border-border">
                <div className="flex items-center gap-2">
                  <LifeBuoy className="h-5 w-5 text-primary" />
                  <h2 className="font-black uppercase text-base">Тех. поддержка</h2>
                </div>
                <button
                  onClick={handleClose}
                  className="text-muted-foreground hover:text-foreground transition-colors"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>

              <div className="p-5">
                {sent ? (
                  <motion.div
                    initial={{ opacity: 0, scale: 0.9 }}
                    animate={{ opacity: 1, scale: 1 }}
                    className="flex flex-col items-center gap-3 py-8 text-center"
                  >
                    <CheckCircle className="h-12 w-12 text-primary" />
                    <p className="font-black uppercase text-lg">Обращение отправлено!</p>
                    <p className="text-sm text-muted-foreground font-mono">
                      Модератор скоро рассмотрит твой запрос.
                    </p>
                    <Button
                      onClick={handleClose}
                      className="mt-2 rounded-none font-bold uppercase"
                    >
                      Закрыть
                    </Button>
                  </motion.div>
                ) : (
                  <form onSubmit={handleSubmit} className="space-y-4">
                    <p className="text-xs font-mono text-muted-foreground uppercase tracking-widest">
                      Опиши проблему — модератор получит уведомление
                    </p>
                    <div className="space-y-1">
                      <label className="text-xs font-bold uppercase font-mono">Тема</label>
                      <Input
                        value={subject}
                        onChange={(e) => setSubject(e.target.value)}
                        placeholder="Например: не работает чат"
                        className="rounded-none border-2 font-mono"
                        maxLength={200}
                        required
                      />
                    </div>
                    <div className="space-y-1">
                      <label className="text-xs font-bold uppercase font-mono">Описание</label>
                      <Textarea
                        value={body}
                        onChange={(e) => setBody(e.target.value)}
                        placeholder="Подробно опиши что произошло, какие ошибки видишь, когда это случилось…"
                        className="rounded-none border-2 font-mono min-h-[110px] resize-none"
                        maxLength={5000}
                        required
                      />
                      <div className="text-right text-[10px] font-mono text-muted-foreground">
                        {body.length}/5000
                      </div>
                    </div>
                    <Button
                      type="submit"
                      disabled={loading}
                      className="w-full rounded-none font-black uppercase"
                    >
                      <Send className="h-4 w-4 mr-2" />
                      {loading ? "Отправка…" : "Отправить"}
                    </Button>
                  </form>
                )}
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}
