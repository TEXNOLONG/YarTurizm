let _swReg: ServiceWorkerRegistration | null = null;

async function getSW(): Promise<ServiceWorkerRegistration | null> {
  if (!("serviceWorker" in navigator)) return null;
  if (_swReg) return _swReg;
  try {
    _swReg = await navigator.serviceWorker.ready;
    return _swReg;
  } catch {
    return null;
  }
}

export async function requestNotificationPermission(): Promise<boolean> {
  if (!("Notification" in window)) return false;
  if (Notification.permission === "granted") return true;
  if (Notification.permission === "denied") return false;
  const result = await Notification.requestPermission();
  return result === "granted";
}

export async function showPushNotification(opts: {
  title: string;
  body: string;
  url?: string;
  tag?: string;
}): Promise<void> {
  if (Notification.permission !== "granted") return;
  const sw = await getSW();
  if (sw) {
    sw.active?.postMessage({
      type: "SHOW_NOTIFICATION",
      title: opts.title,
      body: opts.body,
      url: opts.url,
      tag: opts.tag,
    });
  } else {
    new Notification(opts.title, { body: opts.body, icon: "/favicon.svg" });
  }
}

export function notifyNewMessage(channelName: string, senderName: string, body: string) {
  return showPushNotification({
    title: `${senderName} → ${channelName}`,
    body: body.length > 80 ? body.slice(0, 80) + "…" : body,
    url: "/chat",
    tag: `chat-${channelName}`,
  });
}

export function notifyLobbyReady(questTitle: string, lobbyCode: string) {
  return showPushNotification({
    title: "🚀 Лобби готово!",
    body: `Квест «${questTitle}». Код: ${lobbyCode}`,
    url: `/play/lobby/${lobbyCode}`,
    tag: `lobby-${lobbyCode}`,
  });
}
