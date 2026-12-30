import assert from "node:assert/strict";
import { test } from "node:test";
import { source } from "./source.mjs";

const { youtubeEmbed } = await source("src/quiz/youtube.ts");
const id = "Demo_Ab-123";
const embed = `https://www.youtube-nocookie.com/embed/${id}?playsinline=1`;

test("Il lettore riconosce YouTube, Music e link condivisi senza aprire playlist o avviare il brano", () => {
  for (const link of [
    `www.youtube.com/watch?v=${id}&list=PLdemo&autoplay=1`,
    `music.youtube.com/watch?list=RDdemo&v=${id}&si=privato`,
    `m.youtube.com/watch?v=${id}`,
    `youtu.be/${id}?si=privato`,
    `youtube.com/shorts/${id}`,
    `www.youtube-nocookie.com/embed/${id}`,
  ])
    assert.equal(youtubeEmbed("https://" + link), embed);
});

test("Il lettore conserva il punto di partenza del link", () => {
  for (const time of ["?t=93", "?start=93", "#t=1m33s", "?t=93s"]) {
    assert.equal(
      youtubeEmbed(`https://youtu.be/${id}${time}`),
      embed + "&start=93",
    );
  }
  assert.equal(youtubeEmbed(`https://youtu.be/${id}?t=-10`), embed);
});

test("Nessuna pagina arbitraria o playlist viene caricata nel lettore", () => {
  for (const link of [
    "invalid",
    "https://youtube.com/playlist?list=abc",
    `https://www.youtube.com.example.org/watch?v=${id}`,
    `https://youtube.com@other.example/watch?v=${id}`,
    `https://example.org/embed/${id}`,
    `http://youtu.be/${id}`,
    `https://youtu.be/${id}/more`,
    "https://youtube.com/watch?v=bad",
    `https://youtube.com/watch?v=${id}%26other`,
  ])
    assert.equal(youtubeEmbed(link), undefined);
});
