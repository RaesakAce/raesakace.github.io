export const pathStats = (local, remote, legacy = false) => ({
  getStats: async () =>
    new Map([
      [
        "unused",
        {
          type: "candidate-pair",
          state: "succeeded",
          nominated: true,
          localCandidateId: "relay",
          remoteCandidateId: "remote",
        },
      ],
      ["relay", { candidateType: "relay" }],
      [
        "transport",
        {
          type: "transport",
          selectedCandidatePairId: legacy ? undefined : "active",
        },
      ],
      [
        "active",
        {
          type: "candidate-pair",
          id: "active",
          selected: legacy,
          localCandidateId: "local",
          remoteCandidateId: "remote",
        },
      ],
      ["local", { candidateType: local }],
      ["remote", { candidateType: remote }],
    ]),
});
