import { useEffect, useState } from "react";

export function Clock() {
  const [now, setNow] = useState(() => new Date());

  useEffect(() => {
    const timer = setInterval(() => {
      setNow(new Date());
    }, 1000);
    return () => {
      clearInterval(timer);
    };
  }, []);

  return (
    <time
      dateTime={now.toISOString()}
      className="flex flex-col items-end px-3 text-xs leading-4 tabular-nums"
    >
      <span>{now.toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" })}</span>
      <span className="text-text-secondary">{now.toLocaleDateString("pt-BR")}</span>
    </time>
  );
}
