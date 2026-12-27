/* monitor-gamer — dados e sincronização.
   O catálogo e as marcações ficam num repositório PRIVADO do GitHub. Cada aparelho guarda o que já abriu.
   Marcações: cada uma tem a hora em que mudou; se dois aparelhos mexerem, vale a mudança mais nova de cada marcação. */
'use strict';
const TESTE = ['localhost', '127.0.0.1'].includes(location.hostname) ? new URLSearchParams(location.search).get('teste') : null;
// no PC o catálogo vem da pasta, sem chave. "?github=porta" (só no PC) liga o caminho do celular num GitHub de mentira
const FALSO = ['localhost', '127.0.0.1'].includes(location.hostname) ? new URLSearchParams(location.search).get('github') : null;
const NO_PC = ['localhost', '127.0.0.1'].includes(location.hostname) && !FALSO;
const PRE = TESTE ? `mg-teste-${TESTE}-` : FALSO ? 'mg-falso-' : 'mg-';
const ler = (k, d) => { try { return JSON.parse(localStorage.getItem(PRE + k)) ?? d; } catch { return d; } };
const gravar = (k, v) => localStorage.setItem(PRE + k, JSON.stringify(v));

const GH = FALSO ? `http://localhost:${+FALSO}/` : 'https://api.github.com/repos/argiminas/monitor-gamer-dados/';
let CHAVE = ler('chave', '');
async function gh(caminho, opc = {}, chave = CHAVE) {
  const { tipo = 'application/vnd.github+json', ...resto } = opc;
  let r;
  try { r = await fetch(GH + caminho, { cache: 'no-store', ...resto, headers: { Accept: tipo, Authorization: `Bearer ${chave}`, 'X-GitHub-Api-Version': '2022-11-28', ...resto.headers } }); } catch { const e = new Error('Sem internet'); e.rede = true; throw e; }
  if (r.ok || r.status === 304) return r;
  const e = new Error([401, 403, 404].includes(r.status) ? 'A chave de acesso não foi aceita' : `O GitHub não respondeu (${r.status})`);
  e.status = r.status; throw e;
}

// ---------- catálogo: cada arquivo tem um código (sha) que só muda quando o conteúdo muda
let ARVORE = ler('arvore', null); // { etag, sha: { 'ps2.json': '…' } }
async function atualizarArvore(chave = CHAVE) {
  const r = await gh('git/trees/main:catalogo?recursive=1', ARVORE ? { headers: { 'If-None-Match': ARVORE.etag } } : {}, chave);
  if (r.status === 304) return false;
  const j = await r.json(), nova = { etag: r.headers.get('ETag') || '', sha: Object.fromEntries(j.tree.filter((x) => x.type === 'blob').map((x) => [x.path, x.sha])) };
  gravar('arvore', nova);
  return nova;
}
/** troca de catálogo só entre uma abertura e outra, para as listas abertas não se misturarem */
async function procurarNovo() {
  await limparAntigos();
  const nova = await atualizarArvore();
  if (nova) for (const a of ['consoles.json', 'busca.json']) if (nova.sha[a]) await guardar(a, nova.sha[a]);
}
const enderecoCache = (sha) => new URL(`guardado/${sha}`, location.href).href;
async function pegar(arq) {
  if (NO_PC) { const r = await fetch(`../dados/catalogo/${arq}`); if (!r.ok) throw new Error(`Não consegui abrir ${arq}`); return r.json(); }
  if (!ARVORE) ARVORE = await atualizarArvore();
  const sha = ARVORE.sha[arq]; if (!sha) throw new Error(`Não achei ${arq}`);
  return (await guardar(arq, sha)).json();
}
async function guardar(arq, sha = ARVORE.sha[arq]) {
  const c = await caches.open('mg-dados'), url = enderecoCache(sha), tem = await c.match(url);
  if (tem) return tem;
  const b = await (await gh(`git/blobs/${sha}`, { tipo: 'application/vnd.github.raw+json' })).blob();
  try { await c.put(url, new Response(b)); } catch { /* sem espaço: funciona, só não fica guardado */ }
  return new Response(b);
}
async function limparAntigos() { // apaga do aparelho as listas que já têm versão mais nova
  const usados = new Set(Object.values(ARVORE.sha).map(enderecoCache)), c = await caches.open('mg-dados');
  for (const k of await c.keys()) if (!usados.has(k.url)) await c.delete(k);
}

// ---------- marcações: { 'ps2|Nome do jogo': { fav: [1, hora] } } (0 = desmarcado)
let MARCAS = ler('marcas', {});
let PEND = ler('pend', false);
(function aproveitaAntigas() {
  if (TESTE || !localStorage.getItem('mg-meus')) return;
  for (const [id, m] of Object.entries(ler('meus', {}))) for (const k of Object.keys(m)) ((MARCAS[id] ||= {})[k] ||= [1, Date.now()]);
  gravar('marcas', MARCAS); gravar('pend', PEND = true); localStorage.removeItem('mg-meus');
})();
const meus = {};
function refazMeus() {
  for (const k of Object.keys(meus)) delete meus[k];
  for (const [id, m] of Object.entries(MARCAS)) for (const [k, [v]] of Object.entries(m)) if (v) (meus[id] ||= {})[k] = 1;
}
refazMeus();
function marcar(id, chave) {
  const antes = MARCAS[id]?.[chave];
  (MARCAS[id] ||= {})[chave] = [antes?.[0] ? 0 : 1, Math.max(Date.now(), (antes?.[1] || 0) + 1)];
  gravar('marcas', MARCAS); gravar('pend', PEND = true); refazMeus(); agendar();
}
function juntar(outro) { // devolve true se veio algo novo
  let veio = false;
  for (const [id, m] of Object.entries(outro || {})) for (const [k, x] of Object.entries(m)) {
    if (!Array.isArray(x) || x.length !== 2) continue;
    if (!MARCAS[id]?.[k] || x[1] > MARCAS[id][k][1]) { (MARCAS[id] ||= {})[k] = [x[0] ? 1 : 0, +x[1] || 0]; veio = true; }
  }
  if (veio) { gravar('marcas', MARCAS); refazMeus(); }
  return veio;
}
const paraB64 = (t) => { const b = new TextEncoder().encode(t); let s = ''; for (let i = 0; i < b.length; i += 0x8000) s += String.fromCharCode(...b.subarray(i, i + 0x8000)); return btoa(s); };
const deB64 = (t) => new TextDecoder().decode(Uint8Array.from(atob(t.replace(/\s/g, '')), (c) => c.charCodeAt(0)));
const Remoto = TESTE ? { // GitHub de mentira para testar no PC com duas abas: ?teste=celular e ?teste=tablet
  async ler() { const t = localStorage.getItem('mg-teste-remoto'); return t ? JSON.parse(t) : { marcas: {}, sha: '' }; },
  async gravar(marcas, sha) { const a = await this.ler(); if (a.sha !== sha) { const e = new Error('conflito'); e.status = 409; throw e; } localStorage.setItem('mg-teste-remoto', JSON.stringify({ marcas, sha: `s${Date.now()}${Math.random()}` })); },
} : {
  async ler() {
    let j;
    try { j = await (await gh('contents/marcacoes.json')).json(); } catch (e) { if (e.status === 404) return { marcas: {}, sha: '' }; throw e; }
    if (!j.content) j.content = (await (await gh(`git/blobs/${j.sha}`)).json()).content; // acima de 1 MB
    return { marcas: JSON.parse(deB64(j.content)), sha: j.sha };
  },
  async gravar(marcas, sha) {
    await gh('contents/marcacoes.json', { method: 'PUT', body: JSON.stringify({ message: 'marcações', content: paraB64(JSON.stringify(marcas)), ...(sha ? { sha } : {}) }) });
  },
};
const SYNC = { ultima: ler('ultima', 0), erro: '' };
let aoMudar = () => {}, aoSync = () => {}, relogio, rodando = null;
const ligada = () => !!(TESTE || CHAVE);
function agendar(ms = 1500) { clearTimeout(relogio); if (ligada()) relogio = setTimeout(sincronizar, ms); }
function sincronizar() { return (rodando ||= passada().finally(() => { rodando = null; aoSync(); if (PEND && !SYNC.erro) agendar(); })); }
async function passada() {
  if (!ligada()) return;
  aoSync(true);
  try {
    for (let n = 0; ; n++) {
      const r = await Remoto.ler();
      if (juntar(r.marcas)) aoMudar();
      if (!PEND) break;
      const foto = JSON.stringify(MARCAS);
      try { await Remoto.gravar(MARCAS, r.sha); } catch (e) { if ((e.status === 409 || e.status === 422) && n < 4) continue; throw e; }
      if (JSON.stringify(MARCAS) === foto) gravar('pend', PEND = false); // se marcou algo durante o envio, manda de novo
      break;
    }
    SYNC.erro = ''; gravar('ultima', SYNC.ultima = Date.now());
  } catch (e) { SYNC.erro = e.message; }
}
addEventListener('online', () => agendar(300));
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') agendar(300); else if (PEND) sincronizar(); });

/** confere a chave antes de guardar */
async function entrar(chave) {
  chave = chave.trim();
  if (!/^github_pat_\w+$|^ghp_\w+$/.test(chave)) throw new Error('Isso não parece a chave. Ela começa com github_pat_');
  ARVORE = null; ARVORE = await atualizarArvore(chave);
  gravar('chave', CHAVE = chave);
  navigator.storage?.persist?.().catch(() => {});
  agendar(100);
}
function sair() { CHAVE = ''; localStorage.removeItem(`${PRE}chave`); }
