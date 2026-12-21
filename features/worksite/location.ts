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
  name?: string;
  latitude: number;
  longitude: number;
  radius_meters: number;
};

function siteDistance(position: GeolocationPosition, site: FacilityBoundary) {
  const { latitude, longitude } = position.coords;
  const radians = (n: number) => (n * Math.PI) / 180;
  const a =
    Math.sin(radians(site.latitude - latitude) / 2) ** 2 +
    Math.cos(radians(latitude)) *
      Math.cos(radians(site.latitude)) *
      Math.sin(radians(site.longitude - longitude) / 2) ** 2;
  return 6_371_008.8 * 2 * Math.asin(Math.sqrt(Math.min(1, Math.max(0, a))));
}

export class LocationCheckError extends Error {
  constructor(
    message: string,
    readonly diagnostics: string,
  ) {
    super(message);
    this.name = "LocationCheckError";
  }
}

/** Diagnostics stay in this check only; coordinates are never persisted here. */
export function locationFailure(
  position: GeolocationPosition | undefined,
  sites: FacilityBoundary[] | undefined,
  maximumAccuracy: number,
) {
  if (!position)
    return new LocationCheckError(
      "No fresh location reading was received.",
      "Location permission is enabled separately from location availability. No fresh, valid coordinates were returned during this check.",
    );
  const accuracy = position.coords.accuracy;
  const reading = `Browser-reported uncertainty: ±${Math.ceil(accuracy)} m. Policy limit: ±${maximumAccuracy} m.`;
  if (accuracy > maximumAccuracy)
    return new LocationCheckError(
      "The browser-reported uncertainty exceeds your facility's accuracy limit.",
      reading,
    );
  if (!sites?.length)
    return new LocationCheckError(
      "No active facility boundary is available.",
      reading,
    );
  const candidates = sites
    .map((site) => {
      const distance = siteDistance(position, site);
      return { site, distance, required: distance + accuracy };
    })
    .sort(
      (a, b) =>
        a.required - a.site.radius_meters - (b.required - b.site.radius_meters),
    );
  const details = candidates
    .slice(0, 3)
    .map(
      ({ site, distance, required }) =>
        `${site.name || "Approved site"}: ${Math.ceil(distance)} m from centre, ${site.radius_meters} m allowed radius; this reading needs at least ${Math.ceil(required)} m to contain its uncertainty circle.`,
    )
    .join(" ");
  return new LocationCheckError(
    candidates.some(({ site, distance }) => distance <= site.radius_meters)
      ? "Your reported position is inside an approved site, but its uncertainty circle crosses the boundary."
      : "Your reported position and uncertainty do not fit any approved site.",
    `${reading} ${details} Boundaries must reflect the actual authorized facility footprint.`,
  );
}

/** A sampling hint only: the backend independently authorizes every reading. */
export function fitsFacility(
  position: GeolocationPosition,
  sites: FacilityBoundary[],
) {
  const { latitude, longitude, accuracy } = position.coords;
  if (![latitude, longitude, accuracy].every(Number.isFinite) || accuracy <= 0)
    return false;
  return sites.some(
    (site) => siteDistance(position, site) + accuracy <= site.radius_meters,
  );
}
export function freshPosition(
  provider: LocationProvider,
  {
    maximumAccuracy = 250,
    signal,
    timeoutMs = 35_000,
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
    let best: GeolocationPosition | undefined;
    const startedAt = Date.now();
    let discarded = "";
    const failure = () => {
      const error = locationFailure(best, sites, maximumAccuracy);
      return !best && discarded
        ? new LocationCheckError(error.message, discarded)
        : error;
    };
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
    const deadline = setTimeout(() => finish(undefined, failure()), timeoutMs);
    if (signal?.aborted) {
      abort();
      return;
    }
    signal?.addEventListener("abort", abort, { once: true });
    watch = provider.watchPosition(
      (position) => {
        const age = Date.now() - position.timestamp;
        const usable =
          age >= -5_000 &&
          age <= 30_000 &&
          position.timestamp >= startedAt - 4_000 &&
          Number.isFinite(position.coords.latitude) &&
          Math.abs(position.coords.latitude) <= 90 &&
          Number.isFinite(position.coords.longitude) &&
          Math.abs(position.coords.longitude) <= 180 &&
          Number.isFinite(position.coords.accuracy) &&
          position.coords.accuracy > 0;
        if (!usable)
          discarded = Number.isFinite(age)
            ? `The last browser reading was ${Math.max(0, Math.round(age / 1000))} seconds old and could not pass the current check's freshness or coordinate validation. No location access was granted.`
            : "The browser returned an invalid location timestamp. No location access was granted.";
        if (
          usable &&
          (!best || position.coords.accuracy < best.coords.accuracy)
        )
          best = position;
        // Wait past cached, invalid or inaccurate first fixes without granting access.
        if (usable && position.coords.accuracy <= maximumAccuracy) {
          if (sites?.length && !fitsFacility(position, sites)) {
            return;
          }
          finish(position);
        }
      },
      (error) =>
        finish(
          undefined,
          error.code === 3
            ? failure()
            : new Error(
                error.code === 1
                  ? "Allow location for this site in your browser settings, then retry."
                  : "The browser could not determine your location. No location access was granted.",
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
