/**
 * Turns whatever link a user pastes as their picture into a URL a browser can
 * actually render in an <img>. Share-page links (Google Drive, Dropbox, Imgur)
 * are not images, so they are rewritten to their direct-image form. Anything that
 * is not https is rejected (no javascript:/data:/http:). Returns null when unusable.
 * The file must be shared as "anyone with the link" for the host to serve it.
 */
export function normalizeAvatarUrl(raw: string | null | undefined): string | null {
  const input = (raw ?? "").trim();
  if (!input) return null;

  let url: URL;
  try {
    url = new URL(input);
  } catch {
    return null;
  }
  if (url.protocol === "http:") url.protocol = "https:";
  if (url.protocol !== "https:") return null;

  const host = url.hostname.toLowerCase();

  if (host === "drive.google.com" || host === "docs.google.com") {
    const id = url.pathname.match(/\/d\/([\w-]{10,})/)?.[1] ?? url.searchParams.get("id");
    if (id) return `https://drive.google.com/thumbnail?id=${id}&sz=w512`;
  }
  if (host === "www.dropbox.com" || host === "dropbox.com") {
    url.hostname = "dl.dropboxusercontent.com";
    url.searchParams.delete("dl");
    return url.toString();
  }
  if (host === "imgur.com" || host === "www.imgur.com") {
    const id = url.pathname.match(/^\/(?:a\/|gallery\/)?([A-Za-z0-9]{5,8})$/)?.[1];
    if (id && !url.pathname.startsWith("/a/") && !url.pathname.startsWith("/gallery/")) {
      return `https://i.imgur.com/${id}.jpg`;
    }
  }
  return url.toString();
}
