# martiGiochi™

Quiz a voce senza un limite fisso al numero di giocatori. Il tablet o telefono del presentatore conserva lo stato ufficiale. Puoi giocare senza account e caricare un pacchetto di domande se vuoi.

**Per giocare dal telefono, apri [martiGiochi™](https://play.martigiochi.net/).**

## Per provare subito

Dopo la build, apri `martiGiochi.html` in un browser e premi **Prova in solitaria**. Nella demo puoi simulare i tocchi di quattro persone dopo aver aperto il buzzer. La demo funziona anche senza Internet e non conserva i punti.

## Per giocare sui telefoni

1. Pubblica il contenuto di dist su GitHub Pages mantenendo index.html e assets nella stessa posizione relativa. In alternativa carica il solo `martiGiochi.html` rinominato index.html nella cartella pubblicata. Servono HTTPS e Internet. Un QR generato da un file locale non è condivisibile.
2. Dal telefono del presentatore apri il sito e premi **Crea stanza**. Aspetta “Stanza attiva”. Tocca il codice per mostrare il QR o copiare il link. I giocatori possono anche inserire codice e nome dalla pagina iniziale.
3. Controlla le connessioni con l’icona del segnale e fai un giro di prova. Tieni il telefono dell’admin in primo piano e, se possibile, in carica.
4. Assegna il turno per permettere al giocatore di scegliere il tema e lanciare i due dadi dal telefono. Puoi anche gestire tutto dal tablet. A buzzer chiuso tocca il nome della modalità o del tipo di quiz per sceglierli manualmente, oppure premi **Lancia** sul dado corrispondente. In cronologia trovi le scelte manuali e i tiri. Solo i tiri incrementano il contatore del dado.
5. Leggi la domanda e premi **Apri buzzer**. Ogni telefono abilita il pulsante appena riceve l’apertura, anche durante la sincronizzazione. Ogni giocatore può prenotarsi una volta. **Chiudi buzzer** conserva la coda. Attendi mezzo secondo per i tocchi in transito. Se vedi **Tocchi in sincronizzazione**, attendi che compaiano in classifica prima di riaprire. Ogni riapertura azzera la coda e cancella anche i tocchi ancora in attesa.
6. In **Coda** assegna **−1**, **+1** o **+2** a chi si è prenotato. In **Punti** puoi correggere il punteggio di qualsiasi giocatore, anche sotto zero. Usa **Annulla** entro cinque secondi o apri **Cronologia** e annulla una singola assegnazione tra gli ultimi 150 eventi. La correzione conserva le assegnazioni successive.

### Turno, tema e dadi

- Il turno è facoltativo. Usa le frecce per passare al giocatore precedente o successivo, anche a buzzer aperto. L’ordine è circolare. Tocca il nome o l’icona della lista per assegnare il turno a chi vuoi, saltare un giocatore o scegliere **Nessun turno attivo**. Il giocatore vede **È il tuo turno!**. Gli altri vedono il suo nome. Il microfono lo identifica anche in classifica.
- In **Ordine di gioco** trascina le maniglie, usa le frecce verticali o premi **Mescola ordine**. Il giocatore di turno mantiene il turno. Chi si disconnette conserva la posizione e i nuovi arrivati si aggiungono in fondo. Il tablet conserva ordine e selezioni quando riprendi la stanza.
- Chi è di turno può scegliere uno dei temi disponibili e premere **Lancia** per la modalità e il tipo di quiz. Può ripetere i tiri finché il conduttore non estrae una domanda, avvia il conto alla rovescia, apre il buzzer o cambia turno. La cronologia indica chi ha effettuato la scelta.
- Il conduttore può sempre intervenire nella preparazione. Solo lui può scegliere manualmente la modalità e il tipo di quiz, estrarre la domanda o togliere il filtro con **Nessun tema**. **Tema casuale** sceglie uno dei temi disponibili. Il tema resta selezionato anche cambiando turno. Quando cambi tema, il tipo di quiz resta selezionato se ancora disponibile.
- Il dado **Modalità** ha tre facce Normale, una 1 v 1, una Jolly e una Tutti contro tutti. Il dado **Tipo di quiz** estrae con uguale probabilità fra i tipi disponibili nel tema. Senza pacchetto ogni tipo ha il 25% di probabilità.
- Le scelte sono visibili a tutti. Il dispositivo del conduttore esegue i tiri e verifica il turno e i temi disponibili. Il turno e la modalità lasciano invariati la coda, l’assegnazione manuale dei punti e l’accesso al buzzer. La stessa domanda può comprendere più aperture del buzzer senza cambiare giocatore.

### Condurre la manche

- **Passa** segna chi ha già risposto ed evidenzia il prossimo in coda. **Ripristina** corregge la scelta. Sono comandi indipendenti dai punti.
- Dopo **Chiudi buzzer** puoi continuare con la coda esistente, scegliere **Riapri a tutti** oppure **Riapri senza…**. Quest’ultima opzione esclude i nomi indicati, compresi quelli saltati nelle precedenti riaperture con esclusioni. Se hai saltato tutti, puoi riaprire a tutti. Le esclusioni terminano con la domanda o con una nuova apertura a tutti.
- Sul tablet tocca le cifre del timer per scegliere 5, 10, 15 o 30 secondi e l’avvio manuale, all’apertura o alla prima prenotazione confermata a buzzer aperto. Puoi mettere in pausa, ripartire, aggiungere cinque secondi o ripristinare la durata. Segnale acustico e chiusura automatica sono facoltativi e inizialmente disattivati. Ogni apertura ripristina la durata configurata. Riprendendo la stanza ritrovi le opzioni e il timer fermo.


## Editor domande

Apri [Editor domande](https://play.martigiochi.net/#editor) dalla schermata iniziale. Puoi preparare la serata senza creare una stanza.

1. Premi **Crea pacchetto** e dagli un nome oppure usa **Importa pacchetto** per aprire uno ZIP o un JSON esistente. Ogni importazione crea un nuovo progetto. Se alcune domande sono illeggibili, controlla il rapporto prima di importare quelle valide.
2. Scegli **Nuova domanda**, tema e tipo. Per le multiple indica la risposta corretta con il selettore accanto alla lettera. Per le canzoni puoi provare il lettore con un link HTTPS a un video di YouTube o YouTube Music. L’opera e il titolo del brano compaiono solo quando riveli la risposta. Le note e il link restano privati.
3. Per le immagini usa il selettore dei file, trascina una foto o incolla uno screenshot. Con **Importa immagini** scegli tema e tipo, poi aggiungi più foto insieme. Ogni immagine valida diventa una bozza. Aggiungi le risposte e regola i ritagli di **Chi è?**.
4. In **Anteprima giocatore** verifica le opzioni mescolate, il dettaglio, l’immagine intera e la risposta rivelata. **Salva e crea un’altra** conserva tema e tipo. Puoi cercare tra testi, risposte e note, filtrare per tema, tipo o bozze, duplicare una domanda e annullare l’ultima eliminazione.
5. In **Bilanciamento** il conteggio considera solo le domande pronte. L’obiettivo iniziale è 5 per ogni combinazione. Puoi modificarlo per quel progetto. Seleziona una cella per filtrare l’elenco o aggiungere una domanda.
6. Premi **Esporta ZIP**. Controlla la dimensione, le eventuali bozze escluse e i possibili doppioni. Puoi correggere le bozze oppure esportare solo le domande pronte. Trasferisci lo ZIP sul tablet e caricalo dalla stanza usando **Domande**.

Il salvataggio automatico usa IndexedDB nel browser in cui lavori. Attendi **Salvato in questo browser** prima di chiudere. Puoi riaprire, duplicare o eliminare un progetto da **I miei pacchetti**. Lo ZIP contiene solo le domande pronte e le relative immagini. Le bozze e l’obiettivo della matrice rimangono nel progetto locale. Conserva una copia dello ZIP prima di cancellare i dati del browser o cambiare dispositivo. Per lavorare senza connessione puoi usare il file autonomo `martiGiochi.html` e trasferire lo ZIP sul sito quando giochi.


### Copiare domande da altri pacchetti

1. Apri o crea il pacchetto di destinazione. In **Elenco domande** premi **Importa domande**.
2. Scegli un altro progetto salvato nel browser, anche se contiene bozze, oppure premi **Scegli ZIP o JSON**. L’editor legge il file senza aggiungere un progetto all’archivio e segnala le domande escluse.
3. Cerca per testo o filtra per tema e tipo. Spunta le singole domande o usa **Seleziona visibili**. Cambiando filtro conservi le scelte precedenti. Con **Solo selezionate** puoi rivederle tutte. Se ci sono possibili doppioni rispetto alla destinazione, puoi tenerli o deselezionarli in blocco.
4. Controlla la destinazione e premi **Importa**. Le copie vengono aggiunte in fondo, nell’ordine del pacchetto di origine, con immagini, ritagli e note. Puoi annullare l’intera importazione con **Annulla** prima di aggiungere, modificare o eliminare altre domande.

Puoi ripetere l’operazione per combinare più pacchetti. Le copie sono indipendenti e rimangono disponibili anche se elimini il progetto di origine.

## Pacchetto di domande facoltativo

[Scarica la serata di prova](https://raw.githubusercontent.com/RaesakAce/raesakace.github.io/martigiochi/examples/serata-demo.zip) e tieni lo ZIP chiuso. Dal tablet, a buzzer chiuso, premi **Domande → Scegli ZIP o JSON**. Controlla il riepilogo e premi **Usa pacchetto**. La demo contiene 25 domande, cinque per tema, e 10 illustrazioni originali. I brani sono indicati per titolo, senza audio. Puoi provare l’importazione anche in solitaria.

1. Imposta tema e tipo sopra il buzzer. **Estrai domanda** mostra il numero di domande disponibili e apre direttamente l’anteprima privata. Puoi anche usare **Domande** per cambiare combinazione. Il conduttore decide quando mostrare l’indizio ai giocatori.
2. **Risposta Multipla** mostra al conduttore le quattro opzioni mescolate con quella corretta in verde. **Mostra ai giocatori** invia testo e opzioni nello stesso ordine. I giocatori si prenotano e rispondono a voce. Quando riveli la risposta, l’opzione corretta si colora di verde.
3. Per **Canzoni** con un link a un video di YouTube o YouTube Music, premi **Apri lettore** e poi Play. Il video si carica solo sul dispositivo del conduttore. Puoi usare il buzzer senza uscire dalla pagina. Se il video non consente la riproduzione integrata, usa **Apri su YouTube**. Gli altri link si aprono in una nuova scheda. Puoi rivelare la risposta insieme al titolo del brano oppure chiudere con **Segna usata** senza mostrare nulla.
4. **Dove siamo?** usa **Prepara immagine** per trasferire la foto. Attendi le conferme e premi **Mostra a tutti**. Puoi ritentare l’invio oppure procedere con **Mostra comunque** se manca qualcuno. I giocatori possono ingrandire la foto.
5. **Chi è?** permette di spostare e ridimensionare il ritaglio con il dito. **Prepara dettaglio** invia solo il ritaglio. Mostralo per la manche da 2 punti. Se serve un secondo indizio, chiudi il buzzer, premi **Prepara intera**, mostrala e riapri per 1 punto.

A buzzer chiuso, **Rivela risposta** mostra ai giocatori la soluzione e, se presente, l’opera. Il comando è facoltativo per tutti i tipi di quiz. Per **Chi è?**, se stai mostrando il dettaglio, la rivelazione mostra automaticamente anche la foto intera senza aprire un altro turno o cambiare i punti.

Apri e chiudi il buzzer quando vuoi. La domanda rimane sullo schermo per più aperture del buzzer. Assegna sempre i punti a mano. Una domanda mostrata o saltata esce dal mazzo. **Termina domanda** pulisce i telefoni. **Rimetti nel mazzo** la rende di nuovo disponibile. Da **Gestisci pacchetto** puoi ricominciare il mazzo, cambiarlo o rimuoverlo mantenendo i punti.

### Estrarre e mostrare le domande

- **Estrazione rapida** è disponibile sotto il pulsante Domande. **Prossima domanda** ripete la combinazione selezionata. **Stesso tema** pesca un’altra domanda di quel tema. **Rilancia tutto** tira entrambi i dadi e pesca una domanda nel tema selezionato. Se togli il filtro, puoi ripetere la combinazione, il tema o il tipo dell’ultima domanda, oppure scegliere **Casuale** per pescare dall’intero mazzo. Il tema estratto senza filtro è visibile per quella domanda soltanto.
- In **Domande → Mazzo** tocca un numero nella griglia per estrarre direttamente da quella combinazione. In **Usate** puoi cercare una singola domanda e rimetterla nel mazzo.
- Per le multiple e le immagini, **Mostra e apri buzzer** invia l’indizio e l’apertura insieme per tutti. Il comando aspetta la fine della tolleranza sui tocchi, le sincronizzazioni in sospeso e, per le immagini, la preparazione e tutte le conferme. Puoi attivare un conto alla rovescia di tre secondi e annullarlo prima del via. Se durante il conto alla rovescia manca una conferma per l’immagine, l’avvio viene sospeso. I comandi separati rimangono disponibili.
- Con **Segnala domanda** puoi salvare una nota privata facoltativa. Quando hai terminato la domanda, apri **Domande → Segnalate** per consultare le segnalazioni, scaricare l’elenco in testo o esportare uno ZIP da aprire nell’editor. Lo ZIP contiene solo le domande segnalate, le loro immagini e le note. Il pacchetto originale resta invariato. Le segnalazioni si conservano se ricominci il mazzo. Esportale prima di sostituire o rimuovere il pacchetto.

### Preparare una serata

Scompatta lo ZIP di esempio per usare `quiz.json` come modello. Puoi anche importare un singolo JSON per le sole domande di testo. Salva il file in UTF-8. Ecco un esempio minimo.

```json
{
  "version": 1,
  "titolo": "Serata fra amici",
  "domande": [
    {
      "id": "q1", "tema": "Cultura Pop", "tipo": "multipla",
      "domanda": "Quante corde ha di solito una chitarra classica?",
      "corretta": "6", "errate": ["4", "5", "7"]
    }
  ]
}
```

Il gioco e l’editor leggono anche i pacchetti precedenti. L’editor aggiorna automaticamente il nome del campo e del tema quando esporti lo ZIP.

Per ogni domanda scegli un `id` testuale univoco e un `tema` fra **Anime**, **Cultura Pop**, **Lungometraggi animati**, **Videogiochi**, **Serie TV**. Puoi aggiungere `note` per il conduttore e `opera` da mostrare con la risposta.

| `tipo` | Campi da inserire | Facoltativi |
| --- | --- | --- |
| `multipla` | `domanda`, `corretta`, `errate` con tre stringhe diverse | |
| `canzone` | `risposta` | `titolo`, `url` HTTPS |
| `luogo` | `risposta`, `immagine` | |
| `personaggio` | `risposta`, `immagine` | `crop` |

Per le immagini inserisci un percorso relativo come `immagini/ritratto.jpg` rispettando maiuscole e minuscole. Comprimi insieme il file `quiz.json` e la cartella delle immagini. Per suggerire un ritaglio usa per esempio `"crop": {"x": 0.1, "y": 0.2, "larghezza": 0.3, "altezza": 0.4}`. Le coordinate partono in alto a sinistra e sono frazioni delle dimensioni della foto. Puoi sempre regolarle sul tablet.

Ogni serata accetta da 1 a 1000 domande, testi fino a 2000 caratteri, file JSON fino a 3 MiB, ZIP fino a 100 MiB, contenuti utili fino a 160 MiB estratti e immagini JPEG, PNG o WebP fino a 16 MiB e 40 megapixel ciascuna. Se solo alcune domande hanno problemi, verifica il rapporto e scegli se usare quelle valide.

Il pacchetto resta nel browser del presentatore, salvato in IndexedDB per la ripresa della stanza. Conserva lo ZIP originale. Se il salvataggio del pacchetto fallisce, l’app avvisa e puoi continuare in memoria. In solitaria il pacchetto è temporaneo. Le immagini viaggiano via WebRTC in blocchi, ricodificate senza nomi dei file e metadati. **Prepara** consegna già i pixel ai dispositivi prima della visualizzazione coordinata. Con giocatori fidati è un modo per ridurre le differenze di latenza. Aspetta la fine della manche sul dettaglio prima di preparare la foto intera.


## Recupero e precisione

- Dati locali in IndexedDB con ripiego su localStorage anche se falliscono letture o transazioni. Le modifiche dell’admin e i tocchi in attesa di conferma hanno una copia immediata usata al ripristino. Riapri nello stesso browser e sullo stesso sito, quindi premi **Riprendi**. La home propone l’ultima sessione. Un tentativo di ingresso rifiutato lascia disponibile la sessione precedente. Eliminare i dati del sito o chiudere una sessione privata può cancellarla. Evita più schede per la stessa persona.
- Heartbeat ogni 2 s, avviso dopo 4 s e tentativo di riconnessione dopo 8 s. Dopo il riavvio dell’admin la coda resta visibile e il buzzer si chiude. La ripresa richiede che il codice sia di nuovo disponibile sul servizio di segnalazione. Se il dispositivo del presentatore è perso definitivamente non c’è subentro automatico.
- Il telefono salva subito l’ora del tocco. A sincronizzazione completata usa la misura più rapida delle ultime tre per correggerla. Durante la sincronizzazione invia il tocco insieme a una richiesta di misura e usa la prima risposta valida per calcolare l’ora corretta. Se il primo messaggio arriva entro 500 ms dalla chiusura, la correzione può arrivare anche dopo, per la stessa apertura. Il presentatore vede i nomi in attesa nella coda. Se il primo messaggio arriva più di 500 ms dopo la chiusura, il tocco viene escluso anche se il giocatore aveva premuto in tempo. Su reti molto lente conviene lasciare il buzzer aperto qualche istante in più.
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

## Gruppi numerosi

Il numero in **Punteggi** indica i giocatori registrati nella stanza, compresi quelli temporaneamente disconnessi. Il presentatore mantiene una connessione WebRTC per giocatore. Quando tutti si prenotano, il tablet invia ogni aggiornamento della coda a tutti i partecipanti. Le immagini vengono compresse e inviate separatamente a ciascuno.

Per giocare in 16 o più, prova un giro di buzzer tutti insieme e una domanda con immagine sulla rete della serata. **Prepara immagine** permette di aspettare la conferma di tutti i telefoni prima di mostrare l’indizio. La capacità effettiva dipende dalla rete e dal dispositivo del presentatore.

## Verifica su dispositivi reali

Prova una prenotazione contemporanea su Wi-Fi e rete mobile, poi un cambio di rete e un blocco schermo. Controlla la conferma “Ricevuto”, il ritorno online e il punteggio. Ricarica infine il telefono dell’admin e riprendi la stanza. Ripeti con VPN attiva e disattivata se necessario.

## Sviluppo

Con Node.js 26 LTS (con nvm, esegui `nvm install` nella cartella del progetto), esegui `npm ci`, poi `npm run dev`. Per la versione statica usa `npm run build`. Il comando `npm test` comprende compilazione TypeScript, build Vite, test di sincronizzazione e storage e una partita con 20 giocatori in jsdom. Un test separato verifica gli aggiornamenti della coda con 32 giocatori e la cronologia piena. Il trasporto simulato perde e duplica messaggi, ritarda le consegne e riproduce un salto di revisione, una replica obsoleta, la perdita del signaling e il recupero di un tocco dopo refresh.

### Mappa del codice

| Area | File | Responsabilità |
| --- | --- | --- |
| Avvio e interfaccia | `src/main.tsx`, `src/ui/` | Navigazione, stanza, dadi, buzzer, classifica e stato rete |
| Turni | `src/ui/turn/`, `src/session/turns.ts`, `src/session/turnSetup.ts` | Ordine privato del conduttore, indicazione del turno e verifica delle richieste di tema e tiro |
| Selezione della manche | `src/ui/setup/`, `src/ui/Dice.tsx`, `src/quiz/draw.ts` | Tema, modalità, tipo di quiz, disponibilità e tiri dei dadi |
| Conduzione della manche | `src/ui/round/`, `src/session/timer.ts`, `src/session/launch.ts` | Comandi della coda, annullamento punti, timer e conto alla rovescia con apertura del buzzer |
| Regole | `src/game.ts` | Stato della partita, turni, punteggi, coda e cronologia |
| Sessione | `src/session/` | `live.ts` coordina le connessioni, `host.ts` gestisce la stanza e `playerBuzzer.ts` conserva e invia i tocchi. Qui si trovano anche la replica, i salvataggi e gli eventi della pagina |
| Rete | `src/network/` | PeerJS, messaggi, sincronizzazione degli orologi, accesso TURN e percorso ICE |
| Domande | `src/quiz/` | Tipi, validazione condivisa, lettura ZIP, estrazione, ritaglio e trasferimento immagini |
| Indizi e soluzioni | `src/quiz/slides.ts`, `src/ui/quiz/Slide.tsx` | Dati condivisi alla rivelazione e vista dei giocatori |
| Temi | `src/quiz/themes.ts` | Elenco dei temi e compatibilità con pacchetti, salvataggi e dispositivi precedenti |
| Gestione del mazzo | `src/quiz/director.ts`, `library.ts`, `draw.ts`, `flags.ts` | Anteprima, recupero del pacchetto, estrazione rapida e segnalazioni private |
| Lettore del conduttore | `src/quiz/youtube.ts`, `src/ui/quiz/SongPlayer.tsx` | Riconoscimento dei link video e lettore condiviso tra partita ed editor |
| Schermate del quiz | `src/ui/quiz/` | Importazione, comandi del conduttore, ritaglio e contenuti visibili sul telefono |
| Archivio dell’editor | `src/editor/`, `src/editor/data/` | Elenco progetti, bozze, verifica, salvataggio automatico ed esportazione ZIP |
| Modifica | `src/editor/workspace/`, `src/editor/images/` | Selezione, filtri, moduli, annullamento e acquisizione di foto singole o in blocco |
| Importazione selettiva | `src/editor/transfer/`, `src/editor/data/transfer.ts` | Scelta del pacchetto di origine, confronto con le domande esistenti e copia della selezione |
| Riepiloghi | `src/editor/reports/` | Bilanciamento, anteprima giocatore e conferma di esportazione |
| Stili | `src/styles/` | `index.css` stabilisce l’ordine dei fogli comuni, della stanza, del quiz e dell’editor |
| Servizio TURN | `worker/` | Autorizzazione e rilascio delle credenziali temporanee |

Le indicazioni di manutenzione per le modifiche future sono in [AGENTS.md](AGENTS.md).

Il presentatore condivide lo stato `Game` e le immagini preparate. Il mazzo resta privato. L’identità, i dati per il rientro e le ricevute in attesa restano nella `Session` locale. Il relay gestisce le proprie credenziali separatamente. Per mantenere la compatibilità con le stanze esistenti, conserva i prefissi di PeerJS e del database quando cambi l’interfaccia.

I test in `tests/` coprono regole, replica, salvataggi, rientro e connessioni. Per ripetere una prova specifica, ad esempio quella del rientro, usa `node --test tests/resume.test.mjs`. I test che aprono l’interfaccia usano `martiGiochi.html` e richiedono una build aggiornata. I test del Worker usano risposte simulate e si eseguono anche senza account Cloudflare. Modifica i sorgenti e rigenera con `npm run build` sia `dist/` sia il file autonomo.

## Pubblicazione su GitHub Pages

GitHub Pages usa GitHub Actions e il dominio personalizzato `play.martigiochi.net`. L’ambiente `github-pages` autorizza il branch `martigiochi`. Il workflow martiGiochi verifica ogni push su `martigiochi`. Per pubblicare la versione scelta, esegui questi comandi sul branch `martigiochi`, dopo aver committato i sorgenti.

```sh
git commit --allow-empty -m "Pubblica martiGiochi"
git push origin martigiochi
```

Il messaggio del commit in cima al push deve corrispondere esattamente. Il job **verifica** testa la build e prepara `martiGiochi.html` come `index.html` alla radice. Il percorso `/martigiochi/` sul nuovo dominio rimanda alla radice conservando il codice stanza e il frammento dell’invito. Il job **pubblica** distribuisce direttamente l’artefatto su Pages e controlla che la versione HTTPS coincida con quella testata.

Il branch `gh-pages` conserva la vecchia pubblicazione di Riichi ed è indipendente dal sito attivo. Mantieni la sorgente di Pages su GitHub Actions. Il pulsante **Run workflow** richiede che il workflow sia presente anche sul branch predefinito `master`. Il rilascio tramite commit funziona dal solo branch di lavoro.

Il Worker TURN accetta l’origine `https://play.martigiochi.net`. Se cambi dominio, aggiorna anche il Worker, i test, il link di attivazione privato e il controllo HTTPS del workflow. I progetti dell’editor e le sessioni salvate sono locali al dominio e al percorso. Esporta i pacchetti prima di un trasferimento e riattiva il relay sul nuovo dominio con il link privato.
