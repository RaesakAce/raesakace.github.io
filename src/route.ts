export type Route = "Diretta" | "TURN" | "Percorso non rilevabile";

function classify(local?: string | null, remote?: string | null): Route {
  if (local === "relay" || remote === "relay") return "TURN";
  const direct = (type?: string | null) =>
    type === "host" || type === "srflx" || type === "prflx";
  return direct(local) && direct(remote)
    ? "Diretta"
    : "Percorso non rilevabile";
}

// A configured or even successfully tested TURN candidate may be idle.
// Only inspect the pair selected for the data channel.
export async function selectedRoute(pc: RTCPeerConnection): Promise<Route> {
  try {
    const pair = pc.sctp?.transport.iceTransport.getSelectedCandidatePair?.();
    const route = classify(pair?.local?.type, pair?.remote?.type);
    if (route !== "Percorso non rilevabile") return route;
  } catch {}
  try {
    const report = await pc.getStats();
    let selectedId: string | undefined;
    let legacyId: string | undefined;
    report.forEach((stat) => {
      if (stat.type === "transport" && stat.selectedCandidatePairId)
        selectedId = stat.selectedCandidatePairId;
      // Firefox also exposes selected on the pair itself.
      if (stat.type === "candidate-pair" && stat.selected === true)
        legacyId = stat.id;
    });
    const id = selectedId ?? legacyId;
    const pair = id && report.get(id);
    if (pair)
      return classify(
        report.get(pair.localCandidateId)?.candidateType,
        report.get(pair.remoteCandidateId)?.candidateType,
      );
  } catch {}
  return "Percorso non rilevabile";
}
