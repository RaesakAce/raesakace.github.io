# martiGiochi!

Quiz a voce con un presentatore e fino a 12 giocatori. Il tablet o telefono del presentatore conserva lo stato ufficiale. Nessuna domanda da caricare e nessun account.

**Per giocare dal telefono, apri [martiGiochi!](https://git.raesak.cloud/martigiochi/).** La pagina principale del dominio ospita Riichi Helper.

## Per provare subito

Dopo la build, apri `martiGiochi.html` in un browser e premi **Prova in solitaria**. Nella demo puoi simulare i tocchi di quattro persone dopo aver aperto il buzzer. La demo funziona anche senza Internet e non conserva i punti.

## Per giocare sui telefoni

1. Pubblica il contenuto di dist su GitHub Pages mantenendo index.html e assets nella stessa posizione relativa. In alternativa carica il solo `martiGiochi.html` rinominato index.html nella cartella pubblicata. Servono HTTPS e Internet. Un QR generato da un file locale non è condivisibile.
2. Dal telefono del presentatore apri il sito e premi **Crea stanza**. Aspetta “Stanza attiva”. Tocca il codice per mostrare il QR o copiare il link. I giocatori possono anche inserire codice e nome dalla pagina iniziale.
3. Controlla le connessioni con l’icona del segnale e fai un giro di prova. Tieni il telefono dell’admin in primo piano e, se possibile, in carica.
4. A buzzer chiuso, premi **Lancia** sul dado che vuoi usare. **Modalità** mantiene le sei facce Normale, Normale, Normale, 1 v 1, Jolly e Tutti contro tutti. **Tipo di quiz** estrae Risposta Multipla, Canzoni, Dove siamo? o Chi è? con il 25% di probabilità ciascuno. I due dadi sono indipendenti. Puoi mantenere un risultato per più turni o rilanciarlo. Ogni tiro è visibile a tutti e finisce nella cronologia.
5. Leggi la domanda e premi **Apri buzzer**. Ogni telefono abilita il pulsante appena riceve l’apertura, anche durante la sincronizzazione. Ogni giocatore può prenotarsi una volta. **Chiudi buzzer** conserva la coda. Attendi mezzo secondo per i tocchi in transito. Se vedi **Tocchi in sincronizzazione**, attendi che compaiano in classifica prima di riaprire. Ogni riapertura inizia un nuovo turno e cancella anche i tocchi ancora in attesa.
6. In **Punti** usa + e − per modificare il punteggio di un punto per tocco, anche sotto zero. La cronologia mostra gli ultimi 150 eventi.

## Recupero e precisione

- Dati locali in IndexedDB con ripiego su localStorage anche se falliscono letture o transazioni. Le modifiche dell’admin e i tocchi in attesa di conferma hanno una copia immediata usata al ripristino. Riapri nello stesso browser e sullo stesso sito, quindi premi **Riprendi**. La home propone l’ultima sessione. Un tentativo di ingresso rifiutato lascia disponibile la sessione precedente. Eliminare i dati del sito o chiudere una sessione privata può cancellarla. Evita più schede per la stessa persona.
- Heartbeat ogni 2 s, avviso dopo 4 s e tentativo di riconnessione dopo 8 s. Dopo il riavvio dell’admin la coda resta visibile e il buzzer si chiude. La ripresa richiede che il codice sia di nuovo disponibile sul servizio di segnalazione. Se il dispositivo del presentatore è perso definitivamente non c’è subentro automatico.
- Il telefono salva subito l’ora del tocco. A sincronizzazione completata usa la misura più rapida delle ultime tre per correggerla. Durante la sincronizzazione invia il tocco insieme a una richiesta di misura e usa la prima risposta valida per calcolare l’ora corretta. Se il primo messaggio arriva entro 500 ms dalla chiusura, la correzione può arrivare anche dopo, nello stesso turno. Il presentatore vede i nomi in attesa nella coda. Se il primo messaggio arriva più di 500 ms dopo la chiusura, il tocco viene escluso anche se il giocatore aveva premuto in tempo. Su reti molto lente conviene lasciare il buzzer aperto qualche istante in più.
- Le misure si azzerano dopo risveglio, cambio rete segnalato o discontinuità rilevata. Il margine indicato è orientativo e non misura il ritardo del touchscreen. L’ordine può cambiare se arriva un tocco precedente. Il presentatore decide come gestire le sovrapposizioni segnalate.
- I dati viaggiano via WebRTC. PeerJS 1.5.5 è incluso nella build e nel file HTML autonomo. PeerJS Cloud gestisce il contatto iniziale e i server STUN di Google e Cloudflare aiutano a trovare la connessione. Il browser può usare Cloudflare TURN se la rete impedisce la connessione diretta. Serve comunque raggiungere il servizio di segnalazione.
- Il giocatore ritenta lo stesso evento dopo circa 130 e 300 ms. La coda o l’ACK confermano il tocco. Una revisione mancante provoca la richiesta di una copia completa; gli aggiornamenti ordinari trasmettono solo lo stato modificato e una voce di cronologia.
- Il codice stanza è un invito. Evita informazioni personali e non diffonderlo pubblicamente.

## Giocare con hotspot o reti mobili

Sul tablet del presentatore apri il **link privato di attivazione** oppure inquadra il QR corrispondente. Usa il browser con cui giocherai. Puoi salvare il link completo, inclusa la parte dopo `#`, nel gestore di password. Il Mac può restare spento. Attendi “Relay abilitato su questo dispositivo”. Poi usa **Crea stanza** come sempre. Il pulsante **Rimuovi** cancella l’accesso da quel browser. Se cancelli i dati del sito o cambi browser dovrai riaprire il link o scansionare di nuovo il QR.

Mostra agli amici soltanto il **QR della stanza** o copia il link dalla finestra **Invita**. Il giocatore inserisce il nome come al solito. Il QR e il link permettono a entrambi i dispositivi di usare TURN. Con il solo codice manuale il giocatore può ancora raggiungere il relay del presentatore, ma sulle reti più restrittive conviene usare il link. In **Stato rete** il presentatore vede il percorso effettivo di ciascun giocatore e ogni giocatore vede il proprio collegamento. **Diretta** significa che i dispositivi comunicano fra loro. **TURN** indica che almeno uno dei due usa un relay. Se il browser non espone il percorso scelto, compare **Percorso non rilevabile**. Il pannello aggiorna la lettura ogni due secondi finché è aperto. La dicitura “TURN disponibile” indica solo che il dispositivo ha le credenziali.

Il sito resta utilizzabile senza attivazione. Se il Worker è irraggiungibile l’app prova il collegamento diretto. Se il presentatore vede l’avviso di relay non disponibile, può riprendere la stanza dopo aver ripristinato la connessione. Per partite oltre 12 ore riprendi la stanza e condividi il nuovo link.

### Accesso e gestione

- Il QR privato è riutilizzabile. Conservalo come una password. Il browser rimuove il frammento dall’indirizzo e salva l’accesso in localStorage. Usa solo dispositivi e pagine fidate sullo stesso dominio. Il QR non contiene la chiave API di Cloudflare.
- Il Worker verifica il presentatore tramite un hash SHA-256 e firma con HMAC un invito valido fino a 12 ore per quel codice. L’invito è conservato nella scheda del giocatore. Chi riceve il link può usarlo fino alla scadenza, anche dopo la chiusura della stanza. Non pubblicarlo. Le [credenziali TURN temporanee](https://developers.cloudflare.com/realtime/turn/generate-credentials/) ottenute dal browser sono utilizzabili fino a scadenza anche fuori dal gioco.
- Il Worker riceve il codice stanza e la prova di accesso. Non gestisce nomi, punti o tocchi. Il [limite di emissione](https://developers.cloudflare.com/workers/runtime-apis/bindings/rate-limit/) è di 40 richieste autorizzate al minuto per sede Cloudflare. Non equivale a un tetto ai costi o ai byte trasferiti. Consulta i [prezzi di Realtime](https://developers.cloudflare.com/realtime/sfu/platform/pricing/).
- Il Worker `martigiochi-turn` è separato da GitHub Pages. Per aggiornare il codice su un account già configurato, dalla cartella `worker` esegui `npx wrangler deploy --keep-vars` usando l’account corretto. Le impostazioni sono in `wrangler.jsonc`. Configura come segreti Workers `TURN_KEY_ID`, `TURN_KEY_API_TOKEN`, `HOST_HASH` e `INVITE_SECRET`. Non inserirli nella build, nel repository o nelle variabili Vite.
- Per cambiare attivazione genera 32 byte casuali, codificali in esadecimale minuscolo e usa come `HOST_HASH` il digest SHA-256 esadecimale di quel testo UTF-8. Il QR privato punta al sito con il frammento `#attiva=` seguito dal testo casuale. Ruota anche `INVITE_SECRET` con altri 32 byte casuali per invalidare gli inviti. Per bloccare il rilascio di nuove credenziali puoi disabilitare il Worker. Le credenziali già rilasciate hanno una propria scadenza.

## Verifica su dispositivi reali

Prova una prenotazione contemporanea su Wi-Fi e rete mobile, poi un cambio di rete e un blocco schermo. Controlla la conferma “Ricevuto”, il ritorno online e il punteggio. Ricarica infine il telefono dell’admin e riprendi la stanza. Ripeti con VPN attiva e disattivata se necessario.

## Sviluppo

Con Node.js 26 LTS (con nvm, esegui `nvm install` nella cartella del progetto), esegui `npm ci`, poi `npm run dev`. Per la versione statica usa `npm run build`. Il comando `npm test` comprende compilazione TypeScript, build Vite, test di sincronizzazione e storage e una partita con 12 giocatori in jsdom. Il trasporto simulato perde e duplica messaggi, ritarda le consegne e riproduce un salto di revisione, una replica obsoleta, la perdita del signaling e il recupero di un tocco dopo refresh.

### Mappa del codice

| Area | File | Responsabilità |
| --- | --- | --- |
| Interfaccia | `src/main.tsx`, `src/ui/`, `src/styles/` | Avvio e chiusura della sessione, schermate e stili |
| Partita | `src/game.ts`, `src/replica.ts` | Regole, coda, punteggi, cronologia e aggiornamenti incrementali |
| Presentatore | `src/host.ts` | Ingressi, sostituzione dei canali, prima ricezione dei tocchi e conferme |
| Comunicazione | `src/live.ts`, `src/protocol.ts`, `src/peer.ts` | Ciclo della connessione, tipi dei messaggi, ritrasmissioni e recupero del signaling |
| Tempo e salvataggi | `src/sync.ts`, `src/storage.ts` | Stima dello scarto tra orologi e recupero della sessione |
| TURN | `src/relay.ts`, `src/route.ts`, `worker/` | Accesso privato, inviti temporanei e rilevamento del percorso effettivo |

Il presentatore condivide solo `Game`. L’identità, i dati per il rientro e le ricevute in attesa restano nella `Session` locale. Il relay gestisce le proprie credenziali separatamente. Per mantenere la compatibilità con le stanze esistenti, conserva i prefissi di PeerJS e del database quando cambi l’interfaccia.

I test in `tests/` coprono regole, replica, salvataggi, rientro e connessioni. Per ripetere una prova specifica, ad esempio quella del rientro, usa `node --test tests/resume.test.mjs`. I test che aprono l’interfaccia usano `martiGiochi.html` e richiedono una build aggiornata. I test del Worker usano risposte simulate e si eseguono anche senza account Cloudflare. Modifica i sorgenti e rigenera con `npm run build` sia `dist/` sia il file autonomo.

## Pubblicazione su GitHub Pages

Il sito usa la radice di `gh-pages` per Riichi. Il workflow martiGiochi verifica ogni push su `martigiochi`. Per pubblicare la versione scelta, esegui questi comandi sul branch `martigiochi`, dopo aver committato i sorgenti.

```sh
git commit --allow-empty -m "Pubblica martiGiochi"
git push origin martigiochi
```

Il messaggio del commit in cima al push deve corrispondere esattamente. Dopo i test il job **pubblica** aggiorna il solo file `martigiochi/index.html` su `gh-pages`, richiede una build Pages e confronta la copia online con quella testata. Un conflitto con un aggiornamento contemporaneo interrompe il push. La destinazione è [git.raesak.cloud/martigiochi/](https://git.raesak.cloud/martigiochi/).

Il workflow di Riichi ricostruisce la radice di `gh-pages` e un suo deploy può rimuovere la sottocartella. In quel caso ripeti il rilascio di martiGiochi. Il pulsante **Run workflow** richiede che il workflow sia presente anche sul branch predefinito `master`. Il rilascio tramite commit funziona dal solo branch di lavoro.
