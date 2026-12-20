// Pages are prerendered, so there is no request origin to follow (it is http://localhost at build time).
export const SITE_ORIGIN = "https://rotaryzcwest.org";

export function defaultSocialImage(
  matches: readonly ({ id: string; data?: unknown } | undefined)[] = [],
): string {
  const rootData = matches.find((match) => match?.id === "root")?.data as
    | { siteOrigin?: string }
    | undefined;

  return new URL(
    "/og-image.jpg?v=redesign-2026",
    rootData?.siteOrigin || SITE_ORIGIN,
  ).href;
}
