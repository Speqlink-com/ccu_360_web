"use client";
import { buttonClasses } from "@/lib/presentation";
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { usePathname } from "next/navigation";
import Link from "next/link";
import { useIdentity } from "@/features/identity/queries";
import { apiRequest } from "@/lib/api/client";
import {
  challenge,
  grant,
  hasLocationAccess,
  worksiteStatus,
  type WorksiteStatus,
} from "./contract";
import { Notice } from "@/features/live/shared";
import { FacilityPicker } from "@/components/auth/facility-picker";
import { Icon } from "@/components/ui/icon";
import { ConnectionNotice } from "./connection-notice";
import {
  LocationCheckError,
  observedServerTime,
  sampleLocation,
} from "./location";

type Access = {
  allowed: boolean;
  foreground: boolean;
  required: boolean;
  status?: WorksiteStatus;
  checking: boolean;
  error: Error | null;
  verify: () => void;
  refresh: () => void;
};
const AccessContext = createContext<Access>({
  allowed: true,
  foreground: true,
  required: false,
  checking: false,
  error: null,
  verify: () => {},
  refresh: () => {},
});
export const useFacilityAccess = () => useContext(AccessContext);
export function WorksiteAccessProvider({ children }: { children: ReactNode }) {
  const user = useIdentity().data;
  const client = useQueryClient();
  const [now, setNow] = useState(0);
  const [clockOffsetMs, setClockOffsetMs] = useState(0);
  const [foreground, setForeground] = useState(true);
  const [denied, setDenied] = useState(false);
  const automatic = useRef(true);
  const attempted = useRef(false);
  const clockOffset = useRef(0);
  const renewing = useRef(false);
  const renewAt = useRef(0);
  const alive = useRef(true);
  const inFlight = useRef<AbortController | null>(null);
  const member = user?.memberships.find(
    (item) => item.organization_id === user.organization_id,
  );
  const bypass =
    !user?.organization_id ||
    user.platform_role === "ahs_admin" ||
    member?.role === "provider_admin";
  const key = ["worksite", user?.organization_id, user?.id, user?.session_id];
  const status = useQuery({
    queryKey: key,
    queryFn: ({ signal }) =>
      apiRequest("/api/v1/worksite/status", worksiteStatus, { signal }).then(
        (data) => {
          if (data.server_time) {
            clockOffset.current = Date.parse(data.server_time) - Date.now();
            setClockOffsetMs(clockOffset.current);
          }
          return data;
        },
      ),
    enabled: !!user?.organization_id && user.platform_role !== "ahs_admin",
    staleTime: 0,
    gcTime: 0,
    refetchInterval: 15_000,
    refetchOnWindowFocus: "always",
    retry: false,
  });
  const verification = useMutation({
    mutationFn: async () => {
      if (renewing.current) return;
      renewing.current = true;
      const controller = new AbortController();
      inFlight.current = controller;
      try {
        const nonce = await apiRequest(
          "/api/v1/worksite/location/challenges",
          challenge,
          { method: "POST", body: {}, signal: controller.signal },
        );
        const receivedAt = performance.now();
        const serverTime =
          nonce.server_time ??
          new Date(Date.parse(nonce.expires_at) - 60_000).toISOString();
        clockOffset.current = Date.parse(serverTime) - Date.now();
        setClockOffsetMs(clockOffset.current);
        const position = await sampleLocation({
          maximumAccuracy: nonce.maximum_accuracy_meters,
          signal: controller.signal,
          sites: status.data?.sites?.filter((site) => site.active),
        });
        if (!alive.current || document.visibilityState !== "visible") return;
        const result = await apiRequest(
          "/api/v1/worksite/location/attestations",
          grant,
          {
            method: "POST",
            signal: controller.signal,
            body: {
              challenge_token: nonce.challenge_token,
              latitude: position.coords.latitude,
              longitude: position.coords.longitude,
              accuracy_meters: position.coords.accuracy,
              observed_at: observedServerTime({
                serverTime,
                receivedAt,
                sampledAt: performance.now(),
                sampleTimestamp: position.timestamp,
                localNow: Date.now(),
              }),
            },
          },
        );
        renewAt.current =
          Date.now() +
          (Date.parse(result.expires_at) - (Date.now() + clockOffset.current)) *
            0.65;
        return result;
      } finally {
        inFlight.current = null;
        renewing.current = false;
      }
    },
    onSuccess: async (result) => {
      if (!result || !alive.current) return;
      automatic.current = true;
      setDenied(false);
      await client.invalidateQueries({ queryKey: ["worksite"] });
    },
    onError: () => {
      if (!alive.current) return;
      automatic.current = false;
      attempted.current = true;
      setDenied(true);
      void client.invalidateQueries({ queryKey: ["worksite"] });
    },
  });
  const verify = verification.mutate;
  const refresh = useCallback(() => {
    void client.invalidateQueries({ queryKey: ["worksite"] });
  }, [client]);
  useEffect(() => {
    alive.current = true;
    const tick = () => setNow(Date.now());
    const visibility = () => {
      setNow(Date.now());
      setForeground(document.visibilityState === "visible");
      refresh();
    };
    const invalidate = () => {
      setDenied(true);
      automatic.current = true;
      attempted.current = false;
      renewAt.current = 0;
      refresh();
    };
    const rotated = () => {
      setDenied(true);
      automatic.current = true;
      attempted.current = false;
      renewAt.current = 0;
      refresh();
    };
    const interval = window.setInterval(tick, 1000);
    document.addEventListener("visibilitychange", visibility);
    window.addEventListener("ccu360-location-required", invalidate);
    window.addEventListener("ccu360-session-rotated", rotated);
    return () => {
      alive.current = false;
      inFlight.current?.abort();
      clearInterval(interval);
      document.removeEventListener("visibilitychange", visibility);
      window.removeEventListener("ccu360-location-required", invalidate);
      window.removeEventListener("ccu360-session-rotated", rotated);
    };
  }, [refresh]);
  // A fresh server status can recover a grant after refresh; never trust a failed refetch.
  const fresh =
    !status.isError &&
    hasLocationAccess(
      status.data,
      now ? now + clockOffsetMs : Number.MAX_SAFE_INTEGER,
    );
  const allowed = bypass || (!denied && fresh);
  // One automatic attempt on entry. Failures wait for an explicit retry.
  useEffect(() => {
    if (
      !bypass &&
      status.data?.required &&
      !status.data.allowed &&
      foreground &&
      !attempted.current &&
      !renewing.current &&
      !status.isFetching
    ) {
      attempted.current = true;
      verify();
    }
  }, [bypass, status.data, foreground, status.isFetching, verify]);
  useEffect(() => {
    if (
      status.data?.required &&
      !bypass &&
      automatic.current &&
      !verification.isError &&
      status.data.allowed &&
      foreground &&
      now >= renewAt.current &&
      !renewing.current
    )
      verify();
  }, [now, status.data, foreground, verify, bypass, verification.isError]);
  useEffect(() => {
    if (!allowed && !bypass) {
      const filter = {
        predicate: (query: { queryKey: readonly unknown[] }) =>
          query.queryKey[0] === "communication" ||
          (query.queryKey[0] === "live" &&
            !String(query.queryKey[3]).startsWith("auth/")),
      };
      void client
        .cancelQueries(filter)
        .then(() => client.removeQueries(filter));
    }
  }, [allowed, bypass, client]);
  // A disabled policy or a newly refreshed valid status ends a server denial.
  useEffect(() => {
    if (
      status.data &&
      !status.isError &&
      (!status.data.required ||
        (status.data.allowed &&
          hasLocationAccess(status.data, Date.now() + clockOffset.current)))
    ) {
      // Defer to the next event turn so an explicit denial immediately hides data.
      const task = setTimeout(() => setDenied(false), 0);
      return () => clearTimeout(task);
    }
  }, [status.data, status.dataUpdatedAt, status.isError]);
  return (
    <AccessContext.Provider
      value={{
        allowed,
        foreground,
        required: !!status.data?.required && !bypass,
        status: status.data,
        checking: status.isPending || verification.isPending,
        error: verification.error ?? status.error,
        verify: () => {
          automatic.current = true;
          attempted.current = true;
          verify();
        },
        refresh,
      }}
    >
      {children}
    </AccessContext.Provider>
  );
}
export function WorksiteBoundary({ children }: { children: ReactNode }) {
  const access = useFacilityAccess();
  const pathname = usePathname();
  const user = useIdentity().data;
  if (pathname === "/dashboard/security") return children;
  if (!access.allowed)
    return (
      <section className="location-check" aria-busy={access.checking}>
        <span className="location-check-icon">
          <Icon name="location" size={32} />
        </span>
        <h1>
          {access.checking
            ? "Checking your location…"
            : "Location check needed"}
        </h1>
        <p>
          {access.checking
            ? "Allow location when your browser asks. Your workspace will open automatically."
            : "Be inside an approved facility site and allow precise location. Any internet connection is supported."}
        </p>
        <Notice error={access.error} />
        {!access.checking && (
          <button
            className={buttonClasses.primary}
            disabled={!access.foreground}
            onClick={access.status?.required ? access.verify : access.refresh}
          >
            {access.status?.required
              ? "Retry location check"
              : "Check access again"}
          </button>
        )}
        <details className="location-help">
          <summary>Location help</summary>
          {access.error instanceof LocationCheckError && (
            <p>{access.error.diagnostics}</p>
          )}
          <p>
            Enable precise location in your browser and device settings. A
            registered network does not replace the location check.
          </p>
          {!!access.status?.sites?.length && (
            <p>
              Approved sites:{" "}
              {access.status.sites.map((site) => site.name).join(" · ")}
            </p>
          )}
          <ConnectionNotice network={access.status?.network} />
        </details>
        <Link href="/dashboard/security">Account & security</Link>
        {user &&
          user.memberships.filter(
            (m) => m.status === "active" && m.provider_status === "active",
          ).length > 1 && <FacilityPicker user={user} />}
      </section>
    );
  return (
    <>
      {access.required && (
        <div className="worksite-status" role="status">
          <Icon name="shield" size={16} /> Location verified
          <button onClick={access.verify} disabled={access.checking}>
            {access.checking ? "Checking…" : "Recheck"}
          </button>
        </div>
      )}
      {children}
    </>
  );
}
