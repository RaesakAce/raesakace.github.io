# Manutenzione di martiGiochi!

- Mantieni il codice leggibile e suddiviso per responsabilità. Il README contiene la mappa dei moduli. Aggiornala se cambi la struttura.
- Prima di allungare un file, controlla se una parte ha già un compito autonomo. Separa la gestione dello stato, la logica di gioco, la persistenza e l’interfaccia quando evolvono indipendentemente. Tieni insieme le parti che si leggono e si modificano insieme.
- Scegli nomi espliciti per moduli, funzioni e variabili. Riusa le regole comuni, in particolare la validazione delle domande tra editor e partita.
- Commenta vicino al codice le decisioni difficili da dedurre, come l’ordine degli eventi asincroni, il recupero dei tocchi, i confini dei dati privati e la compatibilità con i salvataggi. Mantieni i commenti aggiornati ed evita di ripetere operazioni evidenti.
- Lavora sui sorgenti. La build genera `dist/` e `martiGiochi.html`. Usa `npm test` con la versione Node in `.nvmrc` per ricompilare e verificare il comportamento. Quando sposti logica delicata, verifica i casi limite con test mirati.
