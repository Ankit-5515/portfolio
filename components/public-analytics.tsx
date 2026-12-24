"use client";

import { Analytics } from "@vercel/analytics/next";
import { useSyncExternalStore } from "react";
import { publicPageview } from "@/lib/analytics";

const subscribe = () => () => {};
function permitted() {
  return location.origin === "https://www.ankitkumar.tech" && navigator.doNotTrack !== "1" &&
    !("globalPrivacyControl" in navigator && navigator.globalPrivacyControl) &&
    !/[?#&](?:access_token|refresh_token|token_hash|code)=/i.test(location.href);
}

export function PublicAnalytics() {
  const allowed = useSyncExternalStore(subscribe, permitted, () => false);
  return allowed ? <Analytics beforeSend={publicPageview} /> : null;
}
