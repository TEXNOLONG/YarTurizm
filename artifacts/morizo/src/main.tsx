import { createRoot } from "react-dom/client";
import App from "./App";
import "./index.css";
import { applyTheme, loadStoredTheme } from "@/lib/themes";

applyTheme(loadStoredTheme());

window.addEventListener("unhandledrejection", (e) => {
  try {
    const msg = String(e.reason?.message ?? e.reason ?? "");
    const stack = String(e.reason?.stack ?? "");
    if (
      stack.includes("unpkg.com/@vkid") ||
      stack.includes("vkid/sdk") ||
      stack.includes("vk.com") ||
      msg.includes("vkid") ||
      msg === "Failed to fetch"
    ) {
      e.preventDefault();
    }
  } catch {
  }
});

if ("serviceWorker" in navigator) {
  window.addEventListener("load", () => {
    navigator.serviceWorker
      .register(`${import.meta.env.BASE_URL}sw.js`)
      .catch(() => {});
  });
}

createRoot(document.getElementById("root")!).render(<App />);
