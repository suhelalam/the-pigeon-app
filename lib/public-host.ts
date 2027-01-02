/**
 * The address in the visitor's address bar. Behind a proxy or host, `Host` can
 * be an internal name and the real one is forwarded. Another website can't set
 * either header on requests it makes through someone's browser.
 */
export const publicHost = (headers: Pick<Headers, "get">) => (headers.get("x-forwarded-host") ?? headers.get("host") ?? "").split(",")[0].trim();
