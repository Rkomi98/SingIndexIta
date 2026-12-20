# Singularity Index Italia

Prima versione di un osservatorio italiano sull’AI, realizzata in TypeScript e Vite. La direzione visiva riprende il carattere editoriale di [Singularity Index](https://singularity-index.org/), con CSS e grafici SVG originali. Il progetto è indipendente.

## Avvio locale

```sh
npm ci
npm run dev -- --port 5173
```

Aprire [localhost:5173](http://localhost:5173/).

```sh
npm run build
npm run preview
```

La cartella `dist` contiene il sito statico distribuibile. Per il funzionamento non servono un server applicativo, credenziali o richieste alle API esterne da parte dei visitatori.

## GitHub Pages

Il workflow `.github/workflows/pages.yml` verifica i dati, compila il sito e controlla nel browser la build sotto `/SingIndexIta/`. Pubblica quindi `dist` su GitHub Pages a ogni push su `main`, oppure con avvio manuale da Actions.

Nel repository selezionare **Settings → Pages → Build and deployment → Source → GitHub Actions**. Dopo il primo deploy riuscito, l’indirizzo previsto è [rkomi98.github.io/SingIndexIta/](https://rkomi98.github.io/SingIndexIta/).

Per provare localmente la stessa build impiegata nel deploy, eseguire i comandi seguenti.

```sh
npm run build:pages
npm run preview:pages
```

Aprire [localhost:4173/SingIndexIta/](http://localhost:4173/SingIndexIta/). Il test dedicato si esegue con `npm run test:pages` e richiede Chromium installato per Playwright. Il workflow lo installa automaticamente.

La build ordinaria `npm run build` mantiene il percorso `/`. La build Pages imposta esplicitamente `/SingIndexIta/`, usato anche per richieste JSON, download CSV e copie dei dati originali. Se si cambia nome al repository o si configura un dominio personalizzato, aggiornare i comandi `build:pages` e `preview:pages` e il test dedicato.

## Funzioni

- Otto grafici con tooltip e navigazione tramite frecce della tastiera.
- Filtri per argomento e periodo.
- Confronto delle traiettorie con base 2023 uguale a 100.
- Dettaglio con definizione, limiti, fonti, dati originali e tabella delle osservazioni.
- Otto CSV scaricabili e un JSON completo.
- Layout adattivo, dialogo nativo accessibile e gestione degli errori di caricamento.

## Dati

La prima raccolta è del 20 dicembre 2026. Contiene 108 osservazioni, incluse le osservazioni UE nella prima misura. I dati sono snapshot locali e gli aggiornamenti non avvengono automaticamente. Non sono presenti valori simulati, previsioni proprie o interpolazioni delle osservazioni mancanti.

| Indicatore | Fonte e selezione |
| --- | --- |
| Imprese che utilizzano AI | Eurostat `isoc_eb_ai`, Italia e UE27, imprese con almeno 10 addetti, `E_AI_TANY` |
| Mercato AI | Comunicati annuali dell’Osservatorio Artificial Intelligence del Politecnico di Milano, milioni di euro correnti |
| Occupati nei servizi informatici | Eurostat `nama_10_a64_e`, `J62_J63`, `EMP_DC`, migliaia di persone |
| Domanda di tecnici informatici | Excelsior, entrate programmate nei soli mesi di gennaio 2023–2026 |
| Immatricolati in informatica | MUR, classi `L-31` e precedente `26`, somma dei sessi, anno accademico |
| Produttività per ora | Eurostat `nama_10_lp_ulc`, `RLPR_HW`, `I15`, totale economia |
| Git push in Italia | GitHub Innovation Graph, `iso2_code=IT`, trimestri |
| Articoli italiani | OpenAlex, `type:article`, almeno un’affiliazione in Italia, 2010–2025 |

Le URL esatte e le copie dei dati elaborabili sono in `scripts/build_data.py`, `public/data/raw` e nei dettagli del sito. I valori Politecnico ed Excelsior sono trascrizioni curate in `public/data/editorial.json`, con fonte associata a ogni punto. Non sono ricavati a ritroso dai tassi di crescita arrotondati. Per questo la serie di mercato omette il 2020.

### Ricostruzione e aggiornamento

```sh
npm run data:build
npm run data:check
```

La ricostruzione usa esclusivamente i file locali. Per scaricare nuovamente le sei fonti elaborabili serve accesso alla rete e `curl`.

```sh
npm run data:refresh
```

Le fonti editoriali restano da aggiornare confrontando i comunicati originali. Dopo l’aggiornamento occorre controllare copertura temporale, cambi di classificazione, eventuali revisioni e data di raccolta. Gli URL e i filtri possono cambiare. OpenAlex può applicare limiti alle richieste senza chiave API. Lo script interrompe l’esecuzione su errori HTTP o risposte API non valide.

### Criteri del confronto

Ogni serie è divisa per il proprio valore del 2023 e moltiplicata per 100. Per GitHub si usano somme annuali dei quattro trimestri, escludendo anni incompleti. Per Excelsior si usa gennaio. Per il MUR si usa l’anno di inizio dell’anno accademico. I livelli assoluti e le popolazioni delle diverse serie non sono direttamente confrontabili. Il confronto non costituisce un indice aggregato.

## Verifiche

```sh
npm run data:check
npm run build
npx playwright install chromium
npm test
```

Per usare un eseguibile Chromium già installato, impostare `PLAYWRIGHT_EXECUTABLE_PATH`. La suite controlla filtri, periodi, confronto, download CSV, gestione degli errori, tastiera e layout a 1440, 820, 390 e 320 pixel. I file AppleDouble `._*`, generati dal filesystem del volume esterno, sono esclusi da Git e dai test.

## Limiti della prima edizione

- L’adozione utilizza la serie armonizzata scaricata da Eurostat, che termina nel 2025, anche se possono esistere comunicati nazionali più recenti.
- L’occupazione riguarda il settore dell’impresa e comprende autonomi e dipendenti. Non rappresenta la professione di sviluppatore o il segmento dei giovani.
- Il confronto Excelsior attraversa il passaggio da CP2011 a CP2021. Il segmento interessato è tratteggiato.
- Le stime di mercato sono nominali e includono l’export dei fornitori italiani.
- Le affiliazioni e la copertura di OpenAlex possono essere riviste. Non si misura la qualità delle pubblicazioni.
- Le scale dei grafici sono indipendenti. Il grafico della produttività mostra un asse verticale ristretto, con i valori dell’asse espliciti.
- Il segno temporale del lancio di ChatGPT non identifica un effetto causale. Il sito non calcola un punteggio nazionale sintetico.

## Git

Repository locale inizializzato. Nessun commit o remote viene creato automaticamente. Le fonti conservano le rispettive licenze e condizioni di riutilizzo. Il progetto non attribuisce una nuova licenza ai dataset di terzi.
