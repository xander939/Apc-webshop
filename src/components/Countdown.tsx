import { useEffect, useState } from "react";

function parts(endsAt: string, now: number) {
  const diff = Math.max(0, new Date(endsAt).getTime() - now);
  const total = Math.floor(diff / 1000);
  return {
    done: diff <= 0,
    days: Math.floor(total / 86400),
    hours: Math.floor((total % 86400) / 3600),
    minutes: Math.floor((total % 3600) / 60),
    seconds: total % 60,
  };
}

export function Countdown({ endsAt, compact = false }: { endsAt: string; compact?: boolean }) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, []);
  const value = parts(endsAt, now);
  if (value.done) return <span className="countdown">Afgelopen</span>;
  const label = `${value.days}d ${value.hours}u ${value.minutes}m ${value.seconds}s`;
  return (
    <span className={compact ? "countdown compact" : "countdown"} aria-label={`Nog ${label}`}>
      {compact ? label : (
        <>
          <span><strong>{value.days}</strong> dagen</span>
          <span><strong>{value.hours}</strong> uur</span>
          <span><strong>{value.minutes}</strong> min</span>
          <span><strong>{value.seconds}</strong> sec</span>
        </>
      )}
    </span>
  );
}
