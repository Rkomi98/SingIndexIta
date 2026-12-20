import './style.css';
import type { Dataset, Metric, Point, Series } from './types';

const root = document.querySelector<HTMLDivElement>('#app')!;
// BASE_URL is '/' locally and '/SingIndexIta/' in the GitHub Pages build.
const assetUrl = (path: string) => `${import.meta.env.BASE_URL}${path.replace(/^\//, '')}`;
const nf = new Intl.NumberFormat('it-IT', { maximumFractionDigits: 1 });
const colors = ['#244d3b', '#a88147', '#677d91', '#9c5950', '#8a7b9d', '#567e78', '#977c60', '#555b62'];
const escape = (text: string) => text.replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]!));
const time = (p: string) => Number(p.slice(0, 4)) + (p.includes('-Q') ? (Number(p.slice(-1)) - 1) / 4 : 0);
const period = (p: string) => p.includes('-Q') ? `${p.slice(0,4)} · T${p.slice(-1)}` : p.endsWith('-01') ? `Gennaio ${p.slice(0,4)}` : p;
const format = (v: number, m: Metric) => new Intl.NumberFormat('it-IT', {maximumFractionDigits: m.decimals, minimumFractionDigits: m.decimals}).format(v);
function compact(v: number): string {
  return Math.abs(v) >= 1e6 ? `${nf.format(v / 1e6)} mln` : Math.abs(v) >= 10000 ? `${nf.format(v / 1000)} mila` : nf.format(v);
}
let data: Dataset;
let category = 'Tutti';
let startYear = 2010;
let view = 'overview';
let selected = new Set(['mercato', 'occupazione', 'produttivita']);
let previouslyFocused: HTMLElement | null = null;

function change(m: Metric, points = m.series[0].points) {
  if (points.length < 2) return 'Una sola osservazione';
  const first = points[0]; const last = points.at(-1)!;
  const delta = m.unit === '%' ? last.value - first.value : (last.value / first.value - 1) * 100;
  return `${delta > 0 ? '+' : ''}${nf.format(delta)}${m.unit === '%' ? ' p.p.' : '%'} dal ${first.period.slice(0,4)}`;
}
function render() {
  root.innerHTML = `
    <header class="masthead"><a href="#" class="brand" aria-label="Singularity Index Italia, home">Singularity Index <span>Italia</span></a>
      <nav aria-label="Navigazione principale"><a href="#fonti">Fonti</a><a href="#metodo">Metodo</a><a href="https://singularity-index.org/" target="_blank" rel="noopener noreferrer">L’originale <span aria-hidden="true">↗</span></a></nav></header>
    <main>
      <div class="edition"><span>Un osservatorio sull’intelligenza artificiale in Italia</span><span>Dati raccolti il 20 dicembre 2026</span></div>
      <section class="intro" aria-labelledby="page-title"><div><p class="eyebrow">L’AI, nei dati italiani</p><h1 id="page-title">Il futuro sta già<br>cambiando le curve?</h1><p class="intro-copy">Imprese, lavoro, università e ricerca. Otto indicatori per osservare cosa cambia in Italia mentre l’intelligenza artificiale avanza.</p></div><aside class="intro-aside"><span class="big-number">08<span>↗</span></span><p>Indicatori osservati.<br>Ogni curva, una fonte.</p><a href="#indicatori">Esplora i dati ↓</a></aside></section>
      <div class="editor-note"><span class="event-symbol" aria-hidden="true"></span><p>Il 30 novembre 2022 arriva ChatGPT. La linea tratteggiata segna quel momento nei grafici.<br><span>Un cambiamento successivo non dimostra, da solo, un effetto dell’AI.</span></p><a href="#metodo">Come leggere i dati ↗</a></div>
      <section id="indicatori" class="observatory" aria-labelledby="section-title">
        <div class="section-top"><h2 id="section-title">L’Italia, in otto segnali</h2><div class="view-switch" role="group" aria-label="Vista dei grafici"><button data-view="overview" aria-pressed="${view === 'overview'}">Panoramica</button><button data-view="compare" aria-pressed="${view === 'compare'}">Confronta</button></div></div>
        <div class="toolbar"><div class="filters" role="group" aria-label="Filtra per argomento">${['Tutti','Adozione','Lavoro','Formazione','Economia','Software','Ricerca'].map(c => `<button data-category="${c}" aria-pressed="${category === c}">${c}${c === 'Tutti' ? ' <sup>8</sup>' : ''}</button>`).join('')}</div><label class="range-label">Periodo <select id="range" aria-label="Periodo visualizzato"><option value="2010" ${startYear === 2010 ? 'selected':''}>Tutta la serie</option><option value="2020" ${startYear === 2020 ? 'selected':''}>Dal 2020</option><option value="2023" ${startYear === 2023 ? 'selected':''}>Dal 2023</option></select></label></div>
        <div id="chart-content">${view === 'overview' ? grid() : comparison()}</div>
        <p class="chart-help">${view === 'overview' ? 'Passa sui grafici per leggere i valori. Apri un indicatore per consultare dati, fonti e limiti.' : 'Le serie sono riportate a 100 nel 2023. Seleziona gli indicatori da confrontare.'} <span>Le osservazioni mancanti non vengono interpolate.</span></p>
      </section>
      <section id="metodo" class="method"><div><p class="eyebrow">Prima di interpretare</p><h2>Le curve raccontano<br>una parte della storia.</h2><a href="https://github.com/macrogrants/singularity-index/blob/main/METHODOLOGY.md" target="_blank" rel="noopener noreferrer">Il progetto di riferimento ↗</a></div><div class="method-columns"><article><span>01</span><h3>Misure diverse, tempi diversi</h3><p>Ogni indicatore mantiene unità e frequenza della fonte. Gli ultimi periodi disponibili variano. I valori sono una fotografia raccolta il 20 dicembre 2026.</p></article><article><span>02</span><h3>Correlazione e contesto</h3><p>L’AI è una delle forze in gioco. Ciclo economico, pandemia, demografia e politiche pubbliche possono contribuire ai cambiamenti osservati.</p></article><article><span>03</span><h3>Trasparenza, punto per punto</h3><p>Ogni grafico include definizione, limiti e CSV. Gli intervalli senza osservazioni e le discontinuità note sono tratteggiati. Questa edizione non calcola un indice sintetico.</p></article></div></section>
      <section id="fonti" class="sources"><div class="section-top"><h2>I dati, alla fonte.</h2><a href="${assetUrl('/data/indicators.json')}" download="singularity-index-italia.json">Scarica tutti i dati ↓</a></div><p class="sources-intro">Fonti primarie e dataset consultabili. Apri un indicatore per trovare il collegamento esatto alle osservazioni utilizzate.</p><div class="source-list">${[
        ['Eurostat','Adozione, occupazione e produttività','https://ec.europa.eu/eurostat/'],
        ['Politecnico di Milano','Valore del mercato italiano dell’AI','https://www.osservatori.net/comunicato/artificial-intelligence/intelligenza-artificiale-italia/'],
        ['Unioncamere · Excelsior','Domanda programmata di tecnici informatici','https://excelsior.unioncamere.net/'],
        ['MUR · USTAT','Immatricolazioni per classe di laurea','https://ustat.mur.gov.it/opendata/index.html'],
        ['GitHub Innovation Graph','Attività degli sviluppatori in Italia','https://innovationgraph.github.com/economies/it'],
        ['OpenAlex','Articoli con affiliazioni italiane','https://help.openalex.org/api/']
      ].map(([label, desc, url]) => `<a href="${url}" target="_blank" rel="noopener noreferrer"><strong>${label}</strong><span>${desc}</span><span aria-hidden="true">↗</span></a>`).join('')}</div></section>
    </main><footer><a class="footer-brand" href="#">Singularity Index <em>Italia</em></a><p>Un progetto indipendente, ispirato a <a href="https://singularity-index.org/" target="_blank" rel="noopener noreferrer">Singularity Index</a>.<br>Nessuna affiliazione con il progetto originale o con le fonti citate.</p><a href="#">Torna su ↑</a></footer>
    <dialog id="detail" aria-labelledby="detail-title"></dialog>`;
  bind();
}
function grid() {
  const metrics = data.metrics.filter(m => category === 'Tutti' || m.category === category);
  return `<div class="chart-grid">${metrics.map(m => {
    const points = m.series[0].points.filter(p => time(p.period) >= startYear);
    const last = points.at(-1);
    return `<article class="metric" data-metric="${m.id}"><div class="metric-kicker"><span>${m.category}</span><span>${m.frequency}</span></div><h3><button data-detail="${m.id}">${m.title}<span aria-hidden="true">↗</span></button></h3><div class="metric-value">${last ? format(last.value, m) : '—'} <span>${m.unit}</span></div><div class="metric-reading">${last ? period(last.period) : 'Nessun dato nel periodo'}<span>${change(m, points)}</span></div><div class="mini-chart">${chart(m.series.map(s => ({...s, points:s.points.filter(p => time(p.period) >= startYear)})), m, false)}</div><div class="metric-bottom"><span>${m.sources[0].label.split(' · ')[0]}</span><button data-detail="${m.id}" aria-label="Dati e fonti per ${m.title}">Dati e fonti <span aria-hidden="true">↗</span></button></div></article>`;
  }).join('')}</div>`;
}

function normalize(m: Metric): Series {
  let points = m.series[0].points;
  if (m.id === 'software') {
    const years = new Map<string, Point[]>();
    for (const p of points) { const y = p.period.slice(0,4); years.set(y, [...(years.get(y) || []), p]); }
    points = [...years].filter(([,p]) => p.length === 4).map(([year, p]) => ({period:year, value:p.reduce((a,b) => a+b.value,0)}));
  }
  const base = points.find(p => p.period.slice(0,4) === '2023')!;
  return {name:m.title, points:points.filter(p => time(p.period) >= startYear).map(p => ({...p, value:p.value / base.value * 100}))};
}
function comparison() {
  const filtered = data.metrics.filter(m => category === 'Tutti' || m.category === category);
  const series = filtered.filter(m => selected.has(m.id)).map(normalize);
  return `<div class="comparison"><div class="comparison-heading"><div><p class="eyebrow">Un punto di partenza comune</p><h3>Traiettorie a confronto</h3></div><span>Indice · 2023 = 100</span></div><div class="compare-plot">${series.length ? chart(series, data.metrics[0], true, true) : '<div class="empty">Seleziona almeno un indicatore per visualizzare il confronto.</div>'}</div><div class="compare-options">${filtered.map(m => `<label><input type="checkbox" data-compare="${m.id}" ${selected.has(m.id) ? 'checked':''}><span style="--series-color:${colors[filtered.filter(x => selected.has(x.id)).indexOf(m)] || colors[0]}"></span>${m.title}</label>`).join('')}</div><p class="compare-note">Il 2023 vale 100 per ogni serie. Per GitHub si sommano i quattro trimestri e si escludono gli anni incompleti. Per Excelsior si confronta gennaio, per il MUR l’anno accademico che inizia nell’anno indicato. L’adozione UE è esclusa da questa vista.</p></div>`;
}

let plotCounter = 0;
function chart(series: Series[], metric: Metric, large: boolean, normalized = false) {
  const points = series.flatMap(s => s.points);
  if (!points.length) return '<div class="empty">Nessuna osservazione nel periodo selezionato.</div>';
  const width = large ? 1000 : 360, height = large ? 345 : 180;
  const left = large ? 62 : 43, right = large ? 30 : 14, top = 19, bottom = 29;
  const dates = points.map(p => time(p.period));
  const minX = Math.min(...dates), maxX = Math.max(...dates);
  const values = points.map(p => p.value);
  let minY = metric.id === 'produttivita' && !normalized ? Math.floor(Math.min(...values) / 5) * 5 : 0;
  let maxY = Math.max(...values) * 1.12;
  if (maxY <= minY) maxY = minY + 1;
  const x = (n: number) => left + (n-minX) / (maxX-minX || 1) * (width-left-right);
  const y = (n: number) => height-bottom - (n-minY)/(maxY-minY)*(height-top-bottom);
  const id = `plot-${plotCounter++}`;
  const gridLines = [0,.5,1].map(f => {const v = minY+(maxY-minY)*f; return `<line x1="${left}" x2="${width-right}" y1="${y(v)}" y2="${y(v)}" class="grid-line"/><text x="${left-9}" y="${y(v)+4}" text-anchor="end">${compact(v)}</text>`;}).join('');
  const event = 2022 + 333/365;
  const launch = event >= minX && event <= maxX ? `<line x1="${x(event)}" x2="${x(event)}" y1="${top-3}" y2="${height-bottom}" class="event-line"/><text class="event-label" x="${x(event)+5}" y="${top+7}">${large ? 'ChatGPT' : 'GPT'}</text>` : '';
  const lines = series.map((s, j) => {
    const color = colors[j % colors.length];
    const step = metric.frequency === 'Trimestrale' && !normalized ? .25 : 1;
    const segments = s.points.slice(1).map((p,i) => {const prev=s.points[i];const gap=time(p.period)-time(prev.period)>step*1.1 || !!p.flag?.includes('break') || !!p.flag?.includes('b'); return `<line x1="${x(time(prev.period))}" y1="${y(prev.value)}" x2="${x(time(p.period))}" y2="${y(p.value)}" stroke="${color}" class="data-line ${gap?'data-gap':''}"/>`;}).join('');
    return `${segments}${s.points.map((p,i) => `<circle cx="${x(time(p.period))}" cy="${y(p.value)}" r="${large ? 3 : 2.4}" fill="${i===s.points.length-1 ? color : 'var(--paper)'}" stroke="${color}" stroke-width="1.3"/>`).join('')}`;
  }).join('');
  const allPeriods = [...new Set(points.map(p => p.period))].sort((a,b)=>time(a)-time(b));
  const payload = escape(JSON.stringify({series, metric:{unit:normalized?'indice':metric.unit, decimals: normalized?1:metric.decimals}, minX, maxX, left, right, width, xPositions:allPeriods.map(p=>x(time(p))), periods:allPeriods}));
  return `<div class="plot ${large?'plot-large':''}" data-plot="${payload}" tabindex="0" role="group" aria-label="Grafico ${escape(normalized ? 'Confronto con base 2023' : metric.title)}. Usa le frecce destra e sinistra per esplorare i valori."><svg viewBox="0 0 ${width} ${height}" role="img" aria-labelledby="${id}"><title id="${id}">${escape(normalized ? 'Confronto degli indicatori, 2023 uguale a 100' : metric.title)}</title>${gridLines}${launch}${normalized && minY <= 100 && maxY >= 100 ? `<line x1="${left}" x2="${width-right}" y1="${y(100)}" y2="${y(100)}" class="base-line"/>`:''}${lines}<text x="${left}" y="${height-7}">${Math.floor(minX)}</text><text x="${width-right}" y="${height-7}" text-anchor="end">${Math.floor(maxX)}</text><line class="cursor-line" x1="0" x2="0" y1="${top}" y2="${height-bottom}" visibility="hidden"/></svg><output class="plot-tooltip" hidden></output></div>${series.length>1 ? `<div class="legend">${series.map((s,i)=>`<span><i style="background:${colors[i%colors.length]}"></i>${escape(s.name)}</span>`).join('')}</div>`:''}`;
}

function bindPlots(container: ParentNode) {
  container.querySelectorAll<HTMLElement>('[data-plot]').forEach(el => {
    const d = JSON.parse(el.dataset.plot!) as {series:Series[]; metric:Metric; minX:number;maxX:number;left:number;right:number;width:number;xPositions:number[];periods:string[]};
    let index = d.periods.length-1;
    const output = el.querySelector<HTMLOutputElement>('output')!;
    const line = el.querySelector<SVGLineElement>('.cursor-line')!;
    function show(i:number) {
      index = Math.max(0,Math.min(i,d.periods.length-1));
      const p = d.periods[index];
      output.innerHTML = `<b>${escape(period(p))}</b>${d.series.map((s,j) => {const point=s.points.find(v=>v.period===p); return `<span><i style="background:${colors[j%colors.length]}"></i>${escape(s.name)} <strong>${point?format(point.value,d.metric):'—'} ${escape(d.metric.unit)}</strong></span>`;}).join('')}`;
      output.hidden = false;
      line.setAttribute('x1',String(d.xPositions[index])); line.setAttribute('x2',String(d.xPositions[index])); line.setAttribute('visibility','visible');
      output.style.left = `${Math.max(0,Math.min(100*d.xPositions[index]/d.width, el.clientWidth>500?65:15))}%`;
    }
    el.addEventListener('pointermove',e=>{const r=el.getBoundingClientRect();const sx=(e.clientX-r.left)/r.width*d.width;show(d.xPositions.reduce((best,p,i)=>Math.abs(p-sx)<Math.abs(d.xPositions[best]-sx)?i:best,0));});
    const hide = ()=> {output.hidden=true;line.setAttribute('visibility','hidden');};
    el.addEventListener('pointerleave',hide);
    el.addEventListener('focus',()=>show(index)); el.addEventListener('blur',hide);
    el.addEventListener('keydown',e=>{if(e.key==='ArrowRight'||e.key==='ArrowLeft'){e.preventDefault();show(index+(e.key==='ArrowRight'?1:-1));} if(e.key==='Escape') hide();});
  });
}
function openDetail(id: string) {
  const m = data.metrics.find(m=>m.id===id)!;
  const dialog = document.querySelector<HTMLDialogElement>('#detail')!;
  previouslyFocused = document.activeElement as HTMLElement;
  const points = m.series[0].points;
  dialog.innerHTML = `<div class="dialog-bar"><span>${m.category} / ${m.frequency}</span><button id="close-detail" aria-label="Chiudi dettaglio">Chiudi ×</button></div><div class="dialog-body"><p class="eyebrow">${m.question}</p><h2 id="detail-title">${m.title}</h2><p class="detail-description">${m.description}</p><div class="detail-reading"><strong>${format(points.at(-1)!.value,m)}</strong><span>${m.unit}<br>${period(points.at(-1)!.period)}</span></div>${chart(m.series,m,true)}<div class="detail-columns"><section><h3>Cosa stai osservando</h3><p>${m.description}</p><h3>Limiti del confronto</h3><p>${m.caveat}</p></section><section><h3>Fonti e dati originali</h3><ul>${m.sources.map(s=>`<li><a href="${escape(s.url)}" target="_blank" rel="noopener noreferrer">${escape(s.label)} ↗</a>${s.snapshot?`<a class="snapshot" href="${assetUrl(s.snapshot)}" download>Copia dei dati raccolti ↓</a>`:''}</li>`).join('')}</ul><a class="download" href="${assetUrl(`/data/${m.id}.csv`)}" download="${m.id}.csv">Scarica i dati del grafico ↓</a><p class="fine-print">Raccolta del 20 dicembre 2026. ${m.collection || 'Elaborazione da dataset scaricabile'}. I flag della fonte sono conservati nel CSV.</p></section></div><details class="data-table"><summary>Consulta tutte le osservazioni <span>${m.series.reduce((a,s)=>a+s.points.length,0)} valori</span></summary><div class="table-scroll"><table><caption>${m.title} · ${m.unit}</caption><thead><tr><th>Periodo</th>${m.series.map(s=>`<th>${s.name}</th>`).join('')}<th>Nota</th></tr></thead><tbody>${[...new Set(m.series.flatMap(s=>s.points.map(p=>p.period)))].sort().reverse().map(p=>`<tr><th>${period(p)}</th>${m.series.map(s=>`<td>${s.points.find(v=>v.period===p)?format(s.points.find(v=>v.period===p)!.value,m):'—'}</td>`).join('')}<td>${m.series.flatMap(s=>s.points.filter(v=>v.period===p&&v.flag).map(v=>v.flag==='break'?'Cambio classificazione':v.flag?.includes('b')?'Discontinuità della serie':v.flag)).join(', ') || '—'}</td></tr>`).join('')}</tbody></table></div></details></div>`;
  dialog.showModal(); document.body.classList.add('modal-open');
  document.querySelector<HTMLButtonElement>('#close-detail')!.onclick = ()=>dialog.close();
  dialog.onclose = ()=>{document.body.classList.remove('modal-open');previouslyFocused?.focus();};
  dialog.onclick = e=>{if(e.target===dialog){const r=dialog.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)dialog.close();}};
  bindPlots(dialog);
}
function bind() {
  document.querySelectorAll<HTMLButtonElement>('[data-category]').forEach(b=>b.onclick=()=>{category=b.dataset.category!;render(); document.querySelector<HTMLButtonElement>(`[data-category="${category}"]`)?.focus({preventScroll:true});});
  document.querySelectorAll<HTMLButtonElement>('[data-view]').forEach(b=>b.onclick=()=>{view=b.dataset.view!;render();document.querySelector<HTMLButtonElement>(`[data-view="${view}"]`)?.focus({preventScroll:true});});
  document.querySelector<HTMLSelectElement>('#range')!.onchange = e=>{startYear=Number((e.target as HTMLSelectElement).value);render();document.querySelector<HTMLSelectElement>('#range')?.focus({preventScroll:true});};
  document.querySelectorAll<HTMLButtonElement>('[data-detail]').forEach(b=>b.onclick=()=>openDetail(b.dataset.detail!));
  document.querySelectorAll<HTMLInputElement>('[data-compare]').forEach(b=>b.onchange=()=>{b.checked?selected.add(b.dataset.compare!):selected.delete(b.dataset.compare!);render();document.querySelector<HTMLInputElement>(`[data-compare="${b.dataset.compare}"]`)?.focus({preventScroll:true});});
  bindPlots(root);
}
async function init() {
  try {
    const response = await fetch(assetUrl('/data/indicators.json'));
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    data = await response.json() as Dataset;
    if (data.metrics.length !== 8) throw new Error('Dataset incompleto');
    render();
  } catch (error) {
    console.error(error);
    root.innerHTML = `<main class="error"><p class="eyebrow">Singularity Index Italia</p><h1>I dati non sono disponibili.</h1><p>Il caricamento non è riuscito. Riprova tra qualche istante.</p><button id="retry">Riprova</button></main>`;
    document.querySelector<HTMLButtonElement>('#retry')!.onclick = init;
  }
}
void init();
