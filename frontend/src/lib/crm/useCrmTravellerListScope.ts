import { useEffect, useState } from "react";

/** Admin / team lead: default to team scope (most leads are owned by agents, not the login user). */
export function useCrmTravellerListScope(canTeam: boolean, profileReady: boolean) {
  const [scope, setScope] = useState<"me" | "team">("me");
  const [defaulted, setDefaulted] = useState(false);

  useEffect(() => {
    if (!profileReady || defaulted) return;
    if (canTeam) setScope("team");
    setDefaulted(true);
  }, [canTeam, profileReady, defaulted]);

  return [scope, setScope] as const;
}