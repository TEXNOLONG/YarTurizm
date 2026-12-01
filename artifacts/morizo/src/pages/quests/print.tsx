import { useParams, Link } from "wouter";
import { useGetQuest } from "@workspace/api-client-react";
import { Loader2, ArrowLeft, Printer, MapPin, Clock, Star, BookOpen } from "lucide-react";
import { Button } from "@/components/ui/button";
import { TASK_TYPE_LABEL } from "@/lib/api";

export default function QuestPrint() {
  const params = useParams();
  const id = Number(params.id);
  const { data, isLoading } = useGetQuest(id);

  if (isLoading || !data) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    );
  }

  const { quest, checkpoints } = data;

  return (
    <div className="max-w-2xl mx-auto p-6">
      {/* Controls - hidden on print */}
      <div className="flex items-center gap-3 mb-6 no-print">
        <Link href={`/quests/${id}`}>
          <Button variant="ghost" className="rounded-none -ml-3">
            <ArrowLeft className="h-4 w-4 mr-2" /> Назад к квесту
          </Button>
        </Link>
        <Button
          onClick={() => window.print()}
          className="rounded-none ml-auto"
        >
          <Printer className="h-4 w-4 mr-2" /> Печатать
        </Button>
      </div>

      {/* Print content */}
      <div className="print-content space-y-6">
        {/* Header */}
        <div className="border-b-2 border-black pb-4">
          <div className="text-xs font-mono uppercase tracking-widest text-gray-500 mb-1">
            ЯрТуризм · Городской квест
          </div>
          <h1 className="text-3xl font-black uppercase">{quest.title}</h1>
          <div className="flex flex-wrap gap-4 mt-2 text-sm font-mono text-gray-600">
            <span className="flex items-center gap-1">
              <MapPin className="h-4 w-4" /> {quest.city}, {quest.district}
            </span>
            <span className="flex items-center gap-1">
              <Clock className="h-4 w-4" /> {quest.durationMin} мин
            </span>
            <span className="flex items-center gap-1">
              <Star className="h-4 w-4" /> Сложность {quest.difficulty}/5
            </span>
          </div>
        </div>

        {/* Description */}
        {quest.description && (
          <div>
            <p className="text-sm leading-relaxed whitespace-pre-line text-gray-700">
              {quest.description}
            </p>
          </div>
        )}

        {/* Rules */}
        {quest.rules && (
          <div className="border border-gray-300 p-4 bg-gray-50">
            <p className="text-xs font-bold uppercase tracking-wide mb-2">Правила безопасности</p>
            <p className="text-sm text-gray-700 whitespace-pre-line">{quest.rules}</p>
          </div>
        )}

        {/* Theory */}
        {(quest as any).theory && (
          <div className="border border-gray-300 p-4">
            <div className="flex items-center gap-2 mb-2">
              <BookOpen className="h-4 w-4" />
              <p className="text-xs font-bold uppercase tracking-wide">Теория</p>
            </div>
            <p className="text-sm text-gray-700 whitespace-pre-line">{(quest as any).theory}</p>
          </div>
        )}

        {/* Tasks */}
        <div>
          <h2 className="text-xl font-black uppercase border-b-2 border-black pb-2 mb-4">
            Задания ({checkpoints.length})
          </h2>
          <div className="space-y-6">
            {checkpoints.map((cp: any, i: number) => (
              <div key={cp.id} className="border border-gray-300 p-4">
                <div className="flex items-start gap-3">
                  <div className="shrink-0 w-9 h-9 border-2 border-black flex items-center justify-center font-black text-lg">
                    {i + 1}
                  </div>
                  <div className="flex-1">
                    <div className="flex items-center gap-2 mb-1">
                      <h3 className="font-bold text-base uppercase">{cp.name}</h3>
                      <span className="text-[10px] font-mono uppercase border border-gray-400 px-1.5 py-0.5 text-gray-500">
                        {TASK_TYPE_LABEL[cp.taskType] ?? cp.taskType}
                      </span>
                    </div>
                    <p className="text-sm leading-relaxed mb-3">{cp.task}</p>

                    {cp.hint && (
                      <div className="border-l-2 border-gray-400 pl-3 mb-3">
                        <p className="text-xs font-bold uppercase text-gray-500 mb-0.5">Подсказка</p>
                        <p className="text-sm text-gray-600">{cp.hint}</p>
                      </div>
                    )}

                    {cp.choiceOptions && Array.isArray(cp.choiceOptions) && (
                      <div className="space-y-1 mt-2">
                        <p className="text-xs font-bold uppercase text-gray-500">Варианты ответа:</p>
                        {(cp.choiceOptions as string[]).map((opt, j) => (
                          <div key={j} className="flex items-center gap-2">
                            <div className="w-5 h-5 border border-gray-400 flex items-center justify-center text-xs font-mono">
                              {String.fromCharCode(65 + j)}
                            </div>
                            <span className="text-sm">{opt}</span>
                          </div>
                        ))}
                      </div>
                    )}

                    {/* Answer area for QR/code tasks */}
                    {(cp.taskType === "qr" || cp.taskType === "code" || cp.taskType === "photo") && (
                      <div className="mt-3 border border-dashed border-gray-400 p-3 min-h-[60px]">
                        <p className="text-xs text-gray-400 font-mono">
                          {cp.taskType === "photo" ? "Место для фото" : "Ответ:"}
                        </p>
                      </div>
                    )}

                    <div className="flex gap-4 mt-2 text-[10px] font-mono text-gray-400">
                      <span>📍 {cp.lat.toFixed(4)}, {cp.lng.toFixed(4)}</span>
                    </div>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Footer */}
        <div className="border-t-2 border-black pt-4 text-xs font-mono text-gray-400 flex justify-between">
          <span>ЯрТуризм · квест #{quest.id}</span>
          <span>Распечатано: {new Date().toLocaleDateString("ru-RU")}</span>
        </div>
      </div>

      <style>{`
        @media print {
          .no-print { display: none !important; }
          body { font-family: "Arial", sans-serif; color: black; background: white; }
          .print-content { padding: 0; }
          * { box-shadow: none !important; }
          .border-primary { border-color: black !important; }
          .text-primary { color: black !important; }
        }
      `}</style>
    </div>
  );
}
