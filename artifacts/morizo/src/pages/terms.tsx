import { Link } from "wouter";
import { ArrowLeft } from "lucide-react";

export default function Terms() {
  return (
    <div className="min-h-screen bg-background">
      <div className="container max-w-3xl mx-auto px-4 py-10">
        <Link href="/" className="inline-flex items-center gap-2 text-sm font-mono text-muted-foreground hover:text-primary transition-colors mb-8 uppercase">
          <ArrowLeft className="h-4 w-4" />
          На главную
        </Link>

        <h1 className="font-black text-3xl uppercase tracking-tight mb-2">
          Пользовательское соглашение
        </h1>
        <p className="text-sm font-mono text-muted-foreground mb-10">
          Последнее обновление: апрель 2026
        </p>

        <div className="prose prose-sm max-w-none text-foreground space-y-8">

          <section>
            <h2 className="font-black text-lg uppercase tracking-tight mb-3">1. Общие положения</h2>
            <div className="space-y-3 text-muted-foreground leading-relaxed">
              <p>1.1. Настоящее Пользовательское соглашение (далее — «Соглашение») регулирует порядок использования онлайн-сервиса (далее — «Сервис»), предоставляемого Администрацией.</p>
              <p>1.2. Используя Сервис, включая регистрацию и получение доступа к материалам, Пользователь подтверждает, что полностью ознакомился с условиями настоящего Соглашения и принимает их в полном объёме.</p>
              <p>1.3. В случае несогласия с условиями Соглашения Пользователь обязан прекратить использование Сервиса.</p>
            </div>
          </section>

          <section>
            <h2 className="font-black text-lg uppercase tracking-tight mb-3">2. Характер услуг</h2>
            <div className="space-y-3 text-muted-foreground leading-relaxed">
              <p>2.1. Сервис предоставляет доступ к городским квестам, образовательным материалам и игровым механикам нематериального характера.</p>
              <p>2.2. Материалы, предоставляемые через Сервис, могут включать:</p>
              <ul className="list-disc list-inside space-y-1 pl-2">
                <li>информацию из открытых источников;</li>
                <li>авторские материалы Администрации и/или третьих лиц;</li>
                <li>аналитические обзоры, подборки, рекомендации, структурированные данные.</li>
              </ul>
              <p>2.3. Сервис не заявляет и не гарантирует уникальность или исключительность отдельных элементов материалов вне Сервиса.</p>
            </div>
          </section>

          <section>
            <h2 className="font-black text-lg uppercase tracking-tight mb-3">3. Отказ от гарантий и ответственности</h2>
            <div className="space-y-3 text-muted-foreground leading-relaxed">
              <p>3.1. Сервис предоставляется на условиях «AS IS» («как есть»).</p>
              <p>3.2. Администрация не гарантирует:</p>
              <ul className="list-disc list-inside space-y-1 pl-2">
                <li>соответствие Сервиса ожиданиям Пользователя;</li>
                <li>достижение каких-либо результатов;</li>
                <li>бесперебойную и безошибочную работу Сервиса.</li>
              </ul>
              <p>3.3. Администрация не несёт ответственности за любые прямые или косвенные убытки, действия третьих лиц, временные технические сбои.</p>
              <p>3.4. Все решения о применении материалов принимаются Пользователем самостоятельно и на его риск.</p>
            </div>
          </section>

          <section>
            <h2 className="font-black text-lg uppercase tracking-tight mb-3">4. Законность использования</h2>
            <div className="space-y-3 text-muted-foreground leading-relaxed">
              <p>4.1. Сервис не предназначен для поощрения, организации или содействия противоправной деятельности.</p>
              <p>4.2. Пользователь обязуется использовать Сервис исключительно в рамках применимого законодательства.</p>
              <p>4.3. Ответственность за законность использования материалов полностью возлагается на Пользователя.</p>
            </div>
          </section>

          <section>
            <h2 className="font-black text-lg uppercase tracking-tight mb-3">5. Интеллектуальная собственность</h2>
            <div className="space-y-3 text-muted-foreground leading-relaxed">
              <p>5.1. Все материалы, размещённые в Сервисе, охраняются законодательством об интеллектуальной собственности.</p>
              <p>5.2. Пользователю запрещается копировать, распространять, перепродавать или иным образом использовать материалы Сервиса без разрешения правообладателя.</p>
              <p>5.3. Нарушение прав интеллектуальной собственности может повлечь ограничение доступа к Сервису без компенсации.</p>
            </div>
          </section>

          <section>
            <h2 className="font-black text-lg uppercase tracking-tight mb-3">6. Ограничение доступа</h2>
            <div className="space-y-3 text-muted-foreground leading-relaxed">
              <p>6.1. Администрация вправе приостановить или ограничить доступ Пользователя к Сервису в случае нарушения условий настоящего Соглашения, выявления злоупотреблений или требований законодательства.</p>
              <p>6.2. Ограничение доступа не освобождает Пользователя от обязательств, возникших ранее.</p>
            </div>
          </section>

          <section>
            <h2 className="font-black text-lg uppercase tracking-tight mb-3">7. Конфиденциальность</h2>
            <div className="space-y-3 text-muted-foreground leading-relaxed">
              <p>7.1. Администрация может собирать минимально необходимые технические данные для обеспечения работы Сервиса.</p>
              <p>7.2. Администрация принимает разумные меры для защиты данных. Подробнее — в{" "}
                <Link href="/privacy" className="text-primary hover:underline">Политике конфиденциальности</Link>.
              </p>
            </div>
          </section>

          <section>
            <h2 className="font-black text-lg uppercase tracking-tight mb-3">8. Изменение условий</h2>
            <div className="space-y-3 text-muted-foreground leading-relaxed">
              <p>8.1. Администрация вправе вносить изменения в настоящее Соглашение.</p>
              <p>8.2. Актуальная версия Соглашения публикуется в Сервисе.</p>
              <p>8.3. Продолжение использования Сервиса означает согласие Пользователя с обновлёнными условиями.</p>
            </div>
          </section>

          <section>
            <h2 className="font-black text-lg uppercase tracking-tight mb-3">9. Контактная информация</h2>
            <div className="space-y-3 text-muted-foreground leading-relaxed">
              <p>9.1. По всем вопросам Пользователь может обратиться в службу поддержки через форму обратной связи в Сервисе.</p>
            </div>
          </section>

          <div className="border-t-2 border-border pt-6 mt-6">
            <p className="text-sm text-muted-foreground font-mono">
              Используя Сервис, Пользователь подтверждает, что ознакомлен с настоящим Соглашением и принимает его условия в полном объёме.
            </p>
          </div>

        </div>

        <div className="mt-12 pt-8 border-t-2 border-border flex gap-6 text-xs font-mono uppercase text-muted-foreground">
          <Link href="/privacy" className="hover:text-primary transition-colors">Политика конфиденциальности</Link>
          <Link href="/" className="hover:text-primary transition-colors">На главную</Link>
        </div>
      </div>
    </div>
  );
}
