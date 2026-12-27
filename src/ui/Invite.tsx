import { useEffect, useRef, useState } from "react";
import QR from "qrcode";
import { Check, Copy } from "lucide-react";

// Never copy the presenter's activation fragment into a room invitation.
export function Invite({ code, invite }: { code: string; invite?: string }) {
  const url = new URL(location.href);
  url.search = "";
  url.hash = "";
  url.searchParams.set("stanza", code);
  if (invite) url.hash = "invito=" + invite;
  const input = useRef<HTMLInputElement>(null);
  const [qr, setQR] = useState(""),
    [copied, setCopied] = useState(false);
  useEffect(() => {
    QR.toString(url.href, { type: "svg", margin: 4 }).then((svg) =>
      setQR("data:image/svg+xml;charset=utf-8," + encodeURIComponent(svg)),
    );
  }, [code, invite]);
  return (
    <div className="invite">
      <h2>Invita nella stanza</h2>
      <b>{code}</b>
      {qr && <img src={qr} alt="QR code per entrare nella stanza" />}
      <p>
        {invite
          ? "Usa il QR o il link per connetterti anche da rete mobile."
          : "Inquadra il codice o apri il link"}
      </p>
      <input
        ref={input}
        readOnly
        value={url.href}
        onFocus={(e) => e.target.select()}
      />
      <button
        className="btn yellow"
        onClick={async () => {
          try {
            await navigator.clipboard.writeText(url.href);
            setCopied(true);
          } catch {
            input.current?.select();
          }
        }}
      >
        {copied ? <Check /> : <Copy />}
        {copied ? "Copiato" : "Copia link"}
      </button>
    </div>
  );
}
