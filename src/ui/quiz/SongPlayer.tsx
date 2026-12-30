import { useState } from "react";
import { ExternalLink, Play, X } from "lucide-react";
import { youtubeEmbed } from "../../quiz/youtube";

export function SongPlayer({ url }: { url: string }) {
  const [open, setOpen] = useState(false);
  const embed = youtubeEmbed(url);
  return (
    <div className="song-player">
      {embed && open && (
        <iframe
          title="Lettore YouTube"
          src={embed}
          referrerPolicy="strict-origin-when-cross-origin"
          allow="encrypted-media; picture-in-picture"
          allowFullScreen
        />
      )}
      {embed && (
        <button
          className={open ? "" : "btn yellow"}
          type="button"
          onClick={() => setOpen(!open)}
        >
          {open ? (
            <>
              <X size={18} /> Chiudi lettore
            </>
          ) : (
            <>
              <Play /> Apri lettore
            </>
          )}
        </button>
      )}
      {(!embed || open) && (
        <a
          href={url}
          target="_blank"
          rel="noopener noreferrer"
          className={embed ? "" : "btn yellow"}
        >
          <ExternalLink size={17} />{" "}
          {embed ? "Apri su YouTube" : "Apri in un’altra scheda"}
        </a>
      )}
    </div>
  );
}
