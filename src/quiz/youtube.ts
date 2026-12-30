const hosts = new Set([
  "youtube.com",
  "www.youtube.com",
  "m.youtube.com",
  "music.youtube.com",
  "www.youtube-nocookie.com",
  "youtube-nocookie.com",
]);

function startSeconds(value: string) {
  const match = /^(?:(\d+)h)?(?:(\d+)m)?(?:(\d+)s?)?$/i.exec(value);
  if (!match) return 0;
  const [, h = "0", m = "0", s = "0"] = match;
  const seconds = Number(h) * 3600 + Number(m) * 60 + Number(s);
  return Number.isSafeInteger(seconds) ? seconds : 0;
}

// A pack may link to any HTTPS page. Only pass a video ID and optional
// start time to the official player, never the supplied URL or playlist.
export function youtubeEmbed(link: string) {
  let url: URL;
  try {
    url = new URL(link);
  } catch {
    return;
  }
  if (url.protocol !== "https:" || url.username || url.password || url.port)
    return;
  const { hostname, pathname, searchParams, hash } = url;
  let id;
  if (hostname === "youtu.be") id = /^\/([^/]+)\/?$/.exec(pathname)?.[1];
  else if (hosts.has(hostname)) {
    id = /^\/watch\/?$/.test(pathname)
      ? searchParams.get("v")
      : /^\/(?:embed|shorts|live)\/([^/]+)\/?$/.exec(pathname)?.[1];
  }
  if (!id || !/^[A-Za-z0-9_-]{11}$/.test(id)) return;
  const embed = new URL("https://www.youtube-nocookie.com/embed/" + id);
  embed.searchParams.set("playsinline", "1");
  const start = startSeconds(
    searchParams.get("t") ??
      searchParams.get("start") ??
      new URLSearchParams(hash.slice(1)).get("t") ??
      "",
  );
  if (start) embed.searchParams.set("start", String(start));
  return embed.href;
}
