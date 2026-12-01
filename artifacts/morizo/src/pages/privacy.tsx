import { Link } from "wouter";
import { ArrowLeft } from "lucide-react";

export default function Privacy() {
  return (
    <div className="min-h-screen bg-background">
      <div className="container max-w-3xl mx-auto px-4 py-10">
        <Link href="/" className="inline-flex items-center gap-2 text-sm font-mono text-muted-foreground hover:text-primary transition-colors mb-8 uppercase">
          <ArrowLeft className="h-4 w-4" />
          На главную
        </Link>

        <h1 className="font-black text-3xl uppercase tracking-tight mb-2">
          Политика конфиденциальности
        </h1>
        <p className="text-sm font-mono text-muted-foreground mb-10">
          Последнее обновление: апрель 2026
        </p>

        <div className="prose prose-sm max-w-none text-foreground space-y-8">

          <section>
            <h2 className="font-black text-lg uppercase tracking-tight mb-3">1. Общие положения</h2>
            <div className="space-y-3 text-muted-foreground leading-relaxed">
              <p>1.1. Настоящая Политика конфиденциальности (далее — «Политика») регулирует порядок обработки и защиты информации, которую Пользователь передаёт при использовании сервиса (далее — «Сервис»).</p>
              <p>1.2. Используя Сервис, Пользователь подтверждает своё согласие с условиями Политики. Если Пользователь не согласен с условиями — он обязан прекратить использование Сервиса.</p>
            </div>
          </section>

          <section>
            <h2 className="font-black text-lg uppercase tracking-tight mb-3">2. Сбор информации</h2>
            <div className="space-y-3 text-muted-foreground leading-relaxed">
              <p>2.1. Сервис может собирать следующие типы данных:</p>
              <ul className="list-disc list-inside space-y-1 pl-2">
                <li>идентификаторы аккаунта (логин, ID, никнейм и т.п.);</li>
                <li>техническую информацию (IP-адрес, данные о браузере, устройстве и операционной системе);</li>
                <li>историю взаимодействий с Сервисом.</li>
              </ul>
              <p>2.2. Сервис не требует от Пользователя предоставления паспортных данных, документов, фотографий или другой личной информации, кроме минимально необходимой для работы.</p>
            </div>
          </section>

          <section>
            <h2 className="font-black text-lg uppercase tracking-tight mb-3">3. Использование информации</h2>
            <div className="space-y-3 text-muted-foreground leading-relaxed">
              <p>3.1. Сервис может использовать полученную информацию исключительно для:</p>
              <ul className="list-disc list-inside space-y-1 pl-2">
                <li>обеспечения работы функционала;</li>
                <li>связи с Пользователем (в том числе для уведомлений и поддержки);</li>
                <li>анализа и улучшения работы Сервиса.</li>
              </ul>
            </div>
          </section>

          <section>
            <h2 className="font-black text-lg uppercase tracking-tight mb-3">4. Передача информации третьим лицам</h2>
            <div className="space-y-3 text-muted-foreground leading-relaxed">
              <p>4.1. Администрация не передаёт полученные данные третьим лицам, за исключением случаев:</p>
              <ul className="list-disc list-inside space-y-1 pl-2">
                <li>если это требуется по закону;</li>
                <li>если это необходимо для исполнения обязательств перед Пользователем (например, при работе с платёжными системами);</li>
                <li>если Пользователь сам дал на это согласие.</li>
              </ul>
            </div>
          </section>

          <section>
            <h2 className="font-black text-lg uppercase tracking-tight mb-3">5. Хранение и защита данных</h2>
            <div className="space-y-3 text-muted-foreground leading-relaxed">
              <p>5.1. Данные хранятся в течение срока, необходимого для достижения целей обработки.</p>
              <p>5.2. Администрация принимает разумные меры для защиты данных, но не гарантирует абсолютную безопасность информации при передаче через интернет.</p>
            </div>
          </section>

          <section>
            <h2 className="font-black text-lg uppercase tracking-tight mb-3">6. Отказ от ответственности</h2>
            <div className="space-y-3 text-muted-foreground leading-relaxed">
              <p>6.1. Пользователь понимает и соглашается, что передача информации через интернет всегда сопряжена с рисками.</p>
              <p>6.2. Администрация не несёт ответственности за утрату, кражу или раскрытие данных, если это произошло по вине третьих лиц или самого Пользователя.</p>
            </div>
          </section>

          <section>
            <h2 className="font-black text-lg uppercase tracking-tight mb-3">7. Изменения в Политике</h2>
            <div className="space-y-3 text-muted-foreground leading-relaxed">
              <p>7.1. Администрация вправе изменять условия Политики без предварительного уведомления.</p>
              <p>7.2. Продолжение использования Сервиса после внесения изменений означает согласие Пользователя с новой редакцией Политики.</p>
            </div>
          </section>

        </div>

        <div className="mt-12 pt-8 border-t-2 border-border flex gap-6 text-xs font-mono uppercase text-muted-foreground">
          <Link href="/terms" className="hover:text-primary transition-colors">Пользовательское соглашение</Link>
          <Link href="/" className="hover:text-primary transition-colors">На главную</Link>
        </div>
      </div>
    </div>
  );
}
