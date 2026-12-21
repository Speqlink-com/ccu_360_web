/** Keep location freshness independent of a device's wall-clock offset. */
export function observedServerTime({
  serverTime,
  receivedAt,
  sampledAt,
  sampleTimestamp,
  localNow,
}: {
  serverTime: string;
  receivedAt: number;
  sampledAt: number;
  sampleTimestamp: number;
  localNow: number;
}) {
  const age = localNow - sampleTimestamp;
  const elapsed = sampledAt - receivedAt;
  const server = Date.parse(serverTime);
  if (
    !Number.isFinite(server) ||
    !Number.isFinite(age) ||
    !Number.isFinite(elapsed)
  )
    throw new Error(
      "Your device returned an invalid location reading. Try again.",
    );
  if (
    age < -5_000 ||
    age > 30_000 ||
    age > elapsed + 4_000 ||
    elapsed < 0 ||
    elapsed > 45_000
  )
    throw new Error(
      "A fresh location reading is needed. Check location services and try again.",
    );
  return new Date(server + elapsed - Math.max(0, age)).toISOString();
}

type LocationProvider = Pick<Geolocation, "watchPosition" | "clearWatch">;
type FacilityBoundary = {
  latitude: number;
  longitude: number;
  radius_meters: number;
};

/** A sampling hint only: the backend independently authorizes every reading. */
export function fitsFacility(
  position: GeolocationPosition,
  sites: FacilityBoundary[],
) {
  const { latitude, longitude, accuracy } = position.coords;
  if (![latitude, longitude, accuracy].every(Number.isFinite) || accuracy <= 0)
    return false;
  const radians = (n: number) => (n * Math.PI) / 180;
  return sites.some((site) => {
    const a =
      Math.sin(radians(site.latitude - latitude) / 2) ** 2 +
      Math.cos(radians(latitude)) *
        Math.cos(radians(site.latitude)) *
        Math.sin(radians(site.longitude - longitude) / 2) ** 2;
    const distance =
      6_371_000 * 2 * Math.asin(Math.sqrt(Math.min(1, Math.max(0, a))));
    return distance + accuracy <= site.radius_meters;
  });
}
export function freshPosition(
  provider: LocationProvider,
  {
    maximumAccuracy = 250,
    signal,
    timeoutMs = 20_000,
    sites,
  }: {
    maximumAccuracy?: number;
    signal?: AbortSignal;
    timeoutMs?: number;
    sites?: FacilityBoundary[];
  } = {},
) {
  return new Promise<GeolocationPosition>((resolve, reject) => {
    let settled = false;
    let watch: number | undefined;
    let outside = false;
    const abort = () =>
      finish(
        undefined,
        new DOMException("Location check cancelled", "AbortError"),
      );
    const finish = (position?: GeolocationPosition, error?: Error) => {
      if (settled) return;
      settled = true;
      if (watch !== undefined) {
        provider.clearWatch(watch);
        watch = undefined;
      }
      clearTimeout(deadline);
      signal?.removeEventListener("abort", abort);
      if (position) resolve(position);
      else
        reject(
          error ??
            new Error(
              "Location is unavailable. Enable precise location and retry.",
            ),
        );
    };
    const deadline = setTimeout(
      () =>
        finish(
          undefined,
          new Error(
            outside
              ? "Your location uncertainty does not fit inside an approved facility boundary. Enable precise location and retry; your administrator can review the site boundary."
              : "A fresh, precise location reading is unavailable. Check your device location services and retry.",
          ),
        ),
      timeoutMs,
    );
    if (signal?.aborted) {
      abort();
      return;
    }
    signal?.addEventListener("abort", abort, { once: true });
    watch = provider.watchPosition(
      (position) => {
        const age = Date.now() - position.timestamp;
        // Some providers emit an old or imprecise first fix despite maximumAge=0.
        if (
          age >= -5_000 &&
          age <= 4_000 &&
          position.coords.accuracy > 0 &&
          position.coords.accuracy <= maximumAccuracy
        ) {
          if (sites?.length && !fitsFacility(position, sites)) {
            outside = true;
            return;
          }
          finish(position);
        }
      },
      (error) =>
        finish(
          undefined,
          new Error(
            error.code === 1
              ? "Allow location for this site in your browser settings, then retry."
              : error.code === 3
                ? "Location timed out. Check your device location services and retry."
                : "Location is unavailable. Enable precise location and retry.",
          ),
        ),
      { enableHighAccuracy: true, maximumAge: 0, timeout: timeoutMs },
    );
    if (settled && watch !== undefined) provider.clearWatch(watch);
  });
}
export function sampleLocation(options?: {
  maximumAccuracy?: number;
  signal?: AbortSignal;
  sites?: FacilityBoundary[];
}) {
  if (!window.isSecureContext || !navigator.geolocation)
    return Promise.reject(
      new Error("Enable location services in a secure browser to continue."),
    );
  return freshPosition(navigator.geolocation, options);
}
