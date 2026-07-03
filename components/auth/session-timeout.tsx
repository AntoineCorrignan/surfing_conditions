"use client";

import { useEffect, useRef } from "react";
import {
  INACTIVITY_TIMEOUT_MS,
  SESSION_LAST_ACTIVITY_COOKIE,
  SESSION_LAST_ACTIVITY_KEY,
  SESSION_REMEMBER_COOKIE,
  SESSION_REMEMBER_KEY
} from "@/lib/auth/session-policy";
import { createSupabaseBrowserClient } from "@/lib/supabase/browser";

const ACTIVITY_EVENTS = ["click", "keydown", "mousemove", "scroll", "touchstart"] as const;
const ACTIVITY_WRITE_THROTTLE_MS = 30 * 1000;
const CHECK_INTERVAL_MS = 15 * 1000;
const COOKIE_MAX_AGE_SECONDS = 60 * 60 * 24 * 365;

function setCookie(name: string, value: string, maxAge = COOKIE_MAX_AGE_SECONDS) {
  document.cookie = `${name}=${encodeURIComponent(value)}; path=/; max-age=${maxAge}; SameSite=Lax`;
}

function removeCookie(name: string) {
  document.cookie = `${name}=; path=/; max-age=0; SameSite=Lax`;
}

function rememberSession() {
  return window.localStorage.getItem(SESSION_REMEMBER_KEY) === "true";
}

function getLastActivity() {
  const value = window.localStorage.getItem(SESSION_LAST_ACTIVITY_KEY);
  const timestamp = value ? Number(value) : 0;
  return Number.isFinite(timestamp) ? timestamp : 0;
}

function markActivity(now = Date.now()) {
  window.localStorage.setItem(SESSION_LAST_ACTIVITY_KEY, String(now));
  setCookie(SESSION_LAST_ACTIVITY_COOKIE, String(now));
}

function clearSessionPolicy() {
  window.localStorage.removeItem(SESSION_LAST_ACTIVITY_KEY);
  removeCookie(SESSION_LAST_ACTIVITY_COOKIE);
}

export function SessionTimeout() {
  const lastWriteRef = useRef(0);
  const signingOutRef = useRef(false);

  useEffect(() => {
    const supabase = createSupabaseBrowserClient();

    function syncRememberCookie() {
      setCookie(SESSION_REMEMBER_COOKIE, rememberSession() ? "true" : "false");
    }

    async function logoutForInactivity() {
      if (signingOutRef.current) return;
      signingOutRef.current = true;
      clearSessionPolicy();
      syncRememberCookie();
      await supabase.auth.signOut();
      window.location.assign("/auth/login?reason=timeout");
    }

    async function trackActivity() {
      if (rememberSession()) {
        clearSessionPolicy();
        syncRememberCookie();
        return;
      }

      const { data } = await supabase.auth.getUser();
      if (!data.user) return;

      const now = Date.now();
      if (now - lastWriteRef.current < ACTIVITY_WRITE_THROTTLE_MS) return;
      lastWriteRef.current = now;
      markActivity(now);
      syncRememberCookie();
    }

    function checkTimeout() {
      if (rememberSession()) {
        clearSessionPolicy();
        syncRememberCookie();
        return;
      }

      const lastActivity = getLastActivity();
      if (lastActivity > 0 && Date.now() - lastActivity >= INACTIVITY_TIMEOUT_MS) {
        void logoutForInactivity();
      }
    }

    function onVisibilityChange() {
      if (document.visibilityState === "visible") {
        checkTimeout();
        void trackActivity();
      }
    }

    syncRememberCookie();
    void trackActivity();

    const timeoutCheck = window.setInterval(checkTimeout, CHECK_INTERVAL_MS);
    ACTIVITY_EVENTS.forEach((eventName) => {
      window.addEventListener(eventName, trackActivity, { passive: true });
    });
    document.addEventListener("visibilitychange", onVisibilityChange);

    const { data: listener } = supabase.auth.onAuthStateChange((event, session) => {
      if (event === "SIGNED_OUT" || !session?.user) {
        clearSessionPolicy();
        return;
      }

      syncRememberCookie();
      if (!rememberSession()) markActivity();
    });

    return () => {
      window.clearInterval(timeoutCheck);
      ACTIVITY_EVENTS.forEach((eventName) => {
        window.removeEventListener(eventName, trackActivity);
      });
      document.removeEventListener("visibilitychange", onVisibilityChange);
      listener.subscription.unsubscribe();
    };
  }, []);

  return null;
}

