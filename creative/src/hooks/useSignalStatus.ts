import { useEffect, useState } from "react";

export function useTashkentClock() {
  const [text, setText] = useState("");

  useEffect(() => {
    const formatter = new Intl.DateTimeFormat("en-GB", {
      timeZone: "Asia/Tashkent", hour: "2-digit", minute: "2-digit",
      second: "2-digit", hour12: false,
    });
    const formatTime = () => {
      const now = new Date();
      const time = formatter.format(now);
      setText(time);
    };

    formatTime();
    const id = window.setInterval(formatTime, 1000);
    return () => window.clearInterval(id);
  }, []);

  return text;
}
