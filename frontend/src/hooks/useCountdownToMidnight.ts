import { useEffect, useState } from "react"
import { formatTimeUntilMidnight } from "../lib/daily"

/** Live "HH:MM:SS" until the next daily puzzle. Only ticks while `enabled`. */
export function useCountdownToMidnight(enabled: boolean): string {
  const [timeLeft, setTimeLeft] = useState(formatTimeUntilMidnight);

  useEffect(() => {
    if (!enabled) return;
    const tick = () => setTimeLeft(formatTimeUntilMidnight());
    tick();
    const interval = setInterval(tick, 1000);
    return () => clearInterval(interval);
  }, [enabled]);

  return timeLeft;
}
