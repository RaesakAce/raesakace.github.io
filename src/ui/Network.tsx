import { useEffect, useState } from "react";
import type { Live } from "../session/live";
import { now } from "../game";
import type { Link } from "../network/peer";
import { selectedRoute, type Route } from "../network/route";
import { suspect } from "../network/sync";

function ConnectionRoute({ link }: { link?: Link }) {
  const [sample, setSample] = useState<{ link: Link; route: Route }>();
  useEffect(() => {
    if (!link) return;
    let stopped = false,
      timer = 0;
    async function refresh(current: Link) {
      const route = await selectedRoute(current.peerConnection);
      if (stopped) return;
      setSample({ link: current, route });
      timer = window.setTimeout(() => refresh(current), 2000);
    }
    refresh(link);
    return () => {
      stopped = true;
      clearTimeout(timer);
    };
  }, [link]);
  if (!link?.open) return null;
  const label = sample?.link === link ? sample.route : "Verifica…";
  return (
    <span className="route" data-route={label}>
      {label}
    </span>
  );
}
export function playerStatus(live: Live, id: string) {
  const stats = live.room.stats.get(id);
  if (live.demo) return { label: "Simulato", unstable: false };
  if (!stats) return { label: "Offline", unstable: true };
  const age = now() - stats.last;
  const unstable = age > suspect;
  const label = unstable
    ? "Instabile"
    : stats.rtt === undefined
      ? "Sincronizzo…"
      : Math.round(stats.rtt) + " ms";
  return { label, unstable, age, error: stats.error };
}

export function Network({ live }: { live: Live }) {
  const { game, guest } = live;
  const best = live.buzzer.best;
  return (
    <>
      <h2>Connessioni</h2>
      <p>
        {live.state} · {guest ? "Giocatore" : "Presentatore"}
      </p>
      {!live.demo && (
        <p className="note">
          {live.relay.servers.length
            ? "TURN disponibile su questo dispositivo."
            : live.relay.failed
              ? "Relay non disponibile su questo dispositivo."
              : guest
                ? "Questo dispositivo può usare il relay del presentatore. Per abilitare TURN anche qui, entra dal QR o dal link della stanza."
                : "TURN non attivo su questo dispositivo."}
        </p>
      )}
      {guest && live.online && (
        <div className="event network-line">
          <span>Con il presentatore</span>
          <ConnectionRoute link={live.host} />
        </div>
      )}
      {guest && best && (
        <p>
          Ping {Math.round(best.rtt)} ms · Correzione {Math.round(best.offset)}{" "}
          ms
        </p>
      )}
      {!guest &&
        game.players.map((p) => {
          const net = playerStatus(live, p.id);
          return (
            <div key={p.id} className="event">
              <div className="network-line">
                <span>
                  {p.name} · {net.label}
                </span>
                <ConnectionRoute link={live.room.links.get(p.id)} />
              </div>
              {net.age !== undefined && (
                <small>
                  Ultimo segnale {Math.round(net.age / 1000)} s fa · incertezza
                  ±{net.error ?? "…"} ms
                </small>
              )}
            </div>
          );
        })}
      <p>
        {live.demo
          ? "Partita simulata su questo dispositivo."
          : "Con una connessione diretta i dispositivi comunicano tra loro. Con TURN i dati passano dal relay di Cloudflare."}
      </p>
    </>
  );
}
