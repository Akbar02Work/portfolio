import { useEffect, useState } from "react";

const fmt = new Intl.DateTimeFormat("en-GB", { timeZone: "Asia/Tashkent", hour: "2-digit", minute: "2-digit", second: "2-digit", hour12: false });

export function useTashkentClock() {
  const [text, setText] = useState("");
  useEffect(() => {
    let id = 0;
    const tick = () => setText(fmt.format(new Date()));
    const sync = () => {
      window.clearInterval(id);
      if (document.hidden) return;
      tick();
      id = window.setInterval(tick, 1000);
    };
    sync();
    document.addEventListener("visibilitychange", sync);
    return () => { window.clearInterval(id); document.removeEventListener("visibilitychange", sync); };
  }, []);
  return text;
}
