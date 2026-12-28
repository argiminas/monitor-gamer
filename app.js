/* monitor-gamer — telas. Os dados e a sincronização ficam em dados.js. */
'use strict';
const $ = (s, p = document) => p.querySelector(s);
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const num = (n) => (n || 0).toLocaleString('pt-BR');
const limpa = (s) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();

const PAIS = { US: 'Estados Unidos', WW: 'Mundial', JP: 'Japão', EU: 'Europa', UK: 'Reino Unido', DE: 'Alemanha', FR: 'França', ES: 'Espanha', IT: 'Itália', NL: 'Holanda', SE: 'Suécia', NO: 'Noruega', DK: 'Dinamarca', FI: 'Finlândia', PT: 'Portugal', SC: 'Escandinávia', RU: 'Rússia', PL: 'Polônia', GR: 'Grécia', BE: 'Bélgica', AT: 'Áustria', CH: 'Suíça', IE: 'Irlanda', CZ: 'Tchéquia', HU: 'Hungria', HR: 'Croácia', TR: 'Turquia', UA: 'Ucrânia', RO: 'Romênia', BG: 'Bulgária', SK: 'Eslováquia', IS: 'Islândia', GL: 'Groenlândia', AU: 'Austrália', NZ: 'Nova Zelândia', BR: 'Brasil', CN: 'China', KR: 'Coreia', TW: 'Taiwan', HK: 'Hong Kong', AS: 'Ásia', CA: 'Canadá', LA: 'América Latina', MX: 'México', AR: 'Argentina', IN: 'Índia', IL: 'Israel', ZA: 'África do Sul', SG: 'Singapura', TH: 'Tailândia', AE: 'Emirados Árabes', XX: 'Região não informada' };
const EUROPA = new Set('EU UK DE FR ES IT NL SE NO DK FI PT SC RU PL GR BE AT CH IE CZ HU HR TR UA RO BG SK IS GL'.split(' '));
const LINGUA = { En: 'inglês', Ja: 'japonês', Fr: 'francês', De: 'alemão', Es: 'espanhol', It: 'italiano', Pt: 'português', Nl: 'holandês', Sv: 'sueco', No: 'norueguês', Da: 'dinamarquês', Fi: 'finlandês', Ko: 'coreano', Zh: 'chinês', Ru: 'russo', Pl: 'polonês' };
const TIPO = { M: 'De mesa', P: 'Portáteis', C: 'Computadores', A: 'Arcade' };
const REG = [['todos', 'Todos'], ['us', 'Americanos'], ['eu', 'Europeus'], ['jp', 'Japoneses'], ['ou', 'Outros']];
const SIGLA = { us: 'NTSC', eu: 'PAL', jp: 'NTSC-J' };
const grupo = (r) => (r === 'XX' ? 'xx' : r === 'US' ? 'us' : r === 'JP' ? 'jp' : EUROPA.has(r) ? 'eu' : r === 'WW' ? 'ww' : 'ou');
const gruposDe = (regs) => new Set(regs.flatMap((r) => (r === 'WW' ? ['us', 'eu', 'jp'] : [grupo(r)])));

let consoles = [];
const cache = {};
const est = { tela: 'inicio', con: null, reg: 'todos', pais: '', fmt: '', so: false, meus: false, q: '', aba: 'jogos' };

const idJogo = (con, j) => `${con.id}|${j.n}`;
const tenho = (id) => Object.keys(meus[id] || {}).some((k) => k.startsWith('v:'));

// ---------- dados
const cacheTxt = {};
const textos = (id, n) => { const b = `${id}-${Math.floor(n / 500)}`; return (cacheTxt[b] ||= pegar(`textos/${b}.json`).catch((e) => { delete cacheTxt[b]; throw e; })); };
const carregar = (id) => (cache[id] ||= pegar(`${id}.json`).catch((e) => { delete cache[id]; throw e; }));
// "L/" = LaunchBox, só imagens do tipo "Box - Front" (caixa oficial)
// "E/" = arte oficial da eShop, usada quando o jogo não tem foto de caixa
// "P/" = imagem oficial da PlayStation Store, já pedida em tamanho menor
// "G/" = GameTDB e "X/" = coleção do xlenore, as duas pelo código do disco
// "I/" = imagem da IGDB (não garante que é a caixa oficial)
// "T/" = TheGamesDB, só caixas com a faixa do console conferida
const urlCapa = (con, c) => (c.startsWith('G/') ? `https://art.gametdb.com/${c.slice(2)}` : c.startsWith('X/') ? `https://raw.githubusercontent.com/xlenore/${c.slice(2).replace('/', '/main/covers/default/')}` : c.startsWith('T/') ? `https://cdn.thegamesdb.net/images/medium/boxart/front/${c.slice(2)}` : c.startsWith('I/') ? `https://images.igdb.com/igdb/image/upload/t_cover_big_2x/${c.slice(2)}.jpg` : c.startsWith('S/') ? `https://store.playstation.com/store/api/chihiro/00_09_000/container/${c.slice(2)}/image?w=440&h=440` : c.startsWith('P/') ? `https://image.api.playstation.com/${c.slice(2)}?w=440` : c.startsWith('E/') ? `https://img-eshop.cdn.nintendo.net/i/${encodeURIComponent(c.slice(2))}` : c.startsWith('L/') ? `https://images.launchbox-app.com/${encodeURIComponent(c.slice(2))}` : `https://raw.githubusercontent.com/libretro-thumbnails/${con.capas}/master/Named_Boxarts/${encodeURIComponent(c)}.png`);
// na grade vai uma versão pequena (uns 20 KB em vez de até 900 KB). LaunchBox, eShop e libretro não têm versão
// pequena: quem reduz é o wsrv.nl, que recebe só o endereço da capa
function urlPequena(con, c) {
  const u = urlCapa(con, c);
  if (c.startsWith('T/')) return u.replace('/medium/', '/thumb/');
  if (c.startsWith('I/')) return u.replace('t_cover_big_2x', 't_cover_big');
  if (c.startsWith('P/')) return u.replace('w=440', 'w=240');
  return `https://wsrv.nl/?w=240&output=webp&q=78&url=${encodeURIComponent(u)}`;
}
// a conexão às vezes cai no meio de muitas capas: tenta mais 3 vezes antes de desistir
function deNovo(img, desistir = () => img.remove()) {
  const n = +(img.dataset.n || 0) + 1; img.dataset.n = n;
  if (n > 3 || img.src.includes('/chihiro/')) { desistir(); return; }
  if (n > 1 && img.dataset.g) { img.dataset.u = img.dataset.g; } // a pequena falhou duas vezes: usa a original
  const url = (img.dataset.u ||= img.src);
  setTimeout(() => { if (img.isConnected) img.src = url.startsWith('https://img-eshop') ? url : `${url}${url.includes('?') ? '&' : '?'}t=${n}`; }, 700 * n + Math.random() * 600); // a Nintendo recusa endereço com número no fim
}
// se quem reduz estiver lento, a capa que está na tela há mais de 2 segundos vem direto da fonte
setInterval(() => {
  if (document.hidden) return;
  for (const img of document.querySelectorAll('img[data-g]:not([data-d])')) {
    if (img.complete && img.naturalWidth) { img.dataset.d = 1; continue; }
    const r = img.getBoundingClientRect(); if (r.bottom < 0 || r.top > innerHeight) continue;
    const s = +(img.dataset.s || 0) + 1; img.dataset.s = s;
    if (s > 2) { img.dataset.d = 1; img.dataset.u = img.dataset.g; img.src = img.dataset.g; }
  }
}, 1000);
const arte = (con, c, nome) => `<span class="sem">${esc(nome)}</span>${c ? `<img loading="lazy" decoding="async" alt="" referrerpolicy="origin" data-g="${esc(urlCapa(con, c))}" src="${esc(urlPequena(con, c))}" onload="this.previousElementSibling?.remove()" onerror="deNovo(this)">` : ''}`;

/** versão mostrada: a lista já vem na ordem Americano > Europeu > Japonês > Outros */
// na Europa: britânica, depois europeia, depois a que é a mesma dos Estados Unidos; por último as de um só país. Física antes de digital
const ordemEu = (v) => (v[0].includes('UK') ? 0 : v[0].includes('EU') ? (v[0].includes('US') ? 4 : 2) : v[0].includes('IE') ? 5 : 6) + (v[4] === 1 ? 1 : 0);
function versaoPara(j, reg, pais) {
  if (reg === 'todos') return j.v[0];
  if (reg === 'eu' && !pais) return j.v.filter((v) => gruposDe(v[0]).has('eu')).sort((a, b) => !!a[6] - !!b[6] || ordemEu(a) - ordemEu(b))[0];
  return j.v.find((v) => (pais ? v[0].includes(pais) : gruposDe(v[0]).has(reg)));
}
const nomeV = (j, v) => (v[6] ? j.n : v[1] || j.n); // v[6] = edição (Collector's, Deluxe...)
const chaveV = (j, v) => `v:${v[0].join('/')}:${v[1] || j.n}:${v[4]}`;
const capaV = (j, v) => v[5] || (v[5] === 0 ? j.c : '') || '';
const pontos = (j) => { const g = new Set(j.v.flatMap((v) => [...gruposDe(v[0])])); return ['us', 'eu', 'jp', 'ou'].filter((x) => g.has(x)).map((x) => `<i class="${x}"></i>`).join(''); };

// ---------- telas
const telas = {
  inicio() {
    const jogos = consoles.reduce((s, c) => s + c.jogos, 0), dlc = consoles.reduce((s, c) => s + (c.dlc || 0), 0);
    const total = Object.keys(meus).filter(tenho).length;
    $('#lista').innerHTML = `
      <div class="topo"><div><h1>Minha coleção</h1><p class="sub">${num(consoles.filter((c) => c.jogos).length)} consoles no catálogo</p></div>
        <button class="redondo" id="abre-ajustes" aria-label="Ajustes"><svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="3.2"/><path d="M12 3v3M12 18v3M3 12h3M18 12h3M5.6 5.6l2.2 2.2M16.2 16.2l2.2 2.2M18.4 5.6l-2.2 2.2M7.8 16.2l-2.2 2.2"/></svg></button></div>
      <input class="campo" id="q" type="search" placeholder="Buscar em todos os consoles" autocomplete="off" value="${esc(est.q)}">
      <div id="achados"></div>
      <div id="resumo"><h2>Catálogo</h2>
        <div class="numeros"><div><b>${num(jogos)}</b><span>jogos</span></div><div><b>${num(dlc)}</b><span>DLCs e expansões</span></div><button data-meus><b>${num(total)}</b><span>eu tenho</span></button></div>
        <h2>Maiores bibliotecas</h2><div class="consoles">${[...consoles].sort((a, b) => b.jogos - a.jogos).slice(0, 8).map(cartao).join('')}</div></div>`;
    $('#abre-ajustes').onclick = () => ir('ajustes');
    const q = $('#q'); let espera;
    q.oninput = () => { est.q = q.value; clearTimeout(espera); espera = setTimeout(buscarTudo, 200); };
    if (est.q) buscarTudo();
  },
  consoles() {
    const fabs = [...new Set(consoles.map((c) => c.fab))].sort((a, b) => soma(b) - soma(a));
    $('#lista').innerHTML = `<h1>Consoles</h1><p class="sub">A barra colorida mostra jogos americanos, europeus, japoneses e de outras regiões.</p>
      ${fabs.map((f) => `<h2>${esc(f)}</h2><div class="consoles">${consoles.filter((c) => c.fab === f).sort((a, b) => a.ano - b.ano).map(cartao).join('')}</div>`).join('')}`;
  },
  async jogos() {
    const con = est.con ||= consoles.find((c) => c.id === 'snes');
    $('#lista').innerHTML = `<div class="topo"><div><h1>${esc(con.nome)}</h1><p class="sub">${esc(con.fab)}, ${con.ano}</p></div></div>
      <select class="campo" id="troca" aria-label="Console">${Object.entries(TIPO).map(([t, n]) => `<optgroup label="${n}">${consoles.filter((c) => c.tipo === t).map((c) => `<option value="${c.id}"${c === con ? ' selected' : ''}>${esc(c.nome)}${c.jogos ? ` (${num(c.jogos)})` : ''}</option>`).join('')}</optgroup>`).join('')}</select>
      <div id="corpo"></div>`;
    $('#troca').onchange = (e) => abrirConsole(e.target.value);
    if (!con.jogos) { $('#corpo').innerHTML = '<p class="vazio-msg">Nenhum jogo cadastrado.</p>'; return; }
    $('#corpo').innerHTML = '<p class="vazio-msg">Abrindo a lista…</p>';
    const d = await carregar(con.id);
    if (est.con !== con || est.tela !== 'jogos') return;
    $('#corpo').innerHTML = `<div style="height:10px"></div><input class="campo" id="q" type="search" placeholder="Buscar por qualquer nome regional" autocomplete="off" value="${esc(est.q)}">
      <div class="faixa" id="regs"></div><div class="faixa" id="filtros"></div><p class="sub" id="conta" style="margin:14px 0 0"></p><div id="grade"></div><div id="fim" style="height:1px"></div>`;
    let espera;
    $('#q').oninput = (e) => { est.q = e.target.value; clearTimeout(espera); espera = setTimeout(() => grade(con, d), 150); };
    filtros(con, d); grade(con, d);
  },
  guias() { $('#lista').innerHTML = '<h1>Guias</h1><p class="vazio-msg">Nenhum guia cadastrado.</p>'; },
  updates() { $('#lista').innerHTML = '<h1>Updates</h1><p class="vazio-msg">Nenhuma atualização cadastrada.</p>'; },
};
telas.ajustes = () => {
  const claro = document.documentElement.dataset.tema === 'claro';
  $('#lista').innerHTML = `<div class="topo"><h1>Ajustes</h1></div>
    <h2>Sincronização</h2><div class="cartao-aj"><p id="sync"></p>${ligada() ? '<button class="botao" id="agora">Sincronizar agora</button>' : ''}</div>
    ${NO_PC ? '' : `<h2>Listas dos consoles</h2><div class="cartao-aj"><p>Download de 45 MB. As capas precisam de internet.</p><button class="botao" id="baixa">Baixar para usar sem internet</button></div>`}
    <h2>Aparência</h2><div class="cartao-aj"><button class="botao" id="tema">Usar modo ${claro ? 'escuro' : 'claro'}</button></div>
    ${CHAVE ? '<h2>Chave de acesso</h2><div class="cartao-aj"><button class="botao" id="sai">Remover chave</button></div>' : ''}
    <p class="sub" style="margin-top:26px">Capas e dados: LaunchBox Games Database, TheGamesDB, IGDB.com, libretro, Nintendo e PlayStation. Uso pessoal.</p>`;
  mostraSync();
  $('#tema').onclick = () => { const t = claro ? 'escuro' : 'claro'; document.documentElement.dataset.tema = t; try { localStorage.setItem('mg-tema', t); } catch { /* sem armazenamento */ } $('#cor-tema').content = getComputedStyle(document.body).backgroundColor; ir('ajustes'); };
  if ($('#agora')) $('#agora').onclick = () => sincronizar();
  if ($('#sai')) $('#sai').onclick = () => { if (confirm(PEND ? 'Há alterações não sincronizadas. Remover a chave mesmo assim?' : 'Remover a chave deste aparelho?')) { sair(); location.reload(); } };
  if ($('#baixa')) $('#baixa').onclick = async (e) => {
    const b = e.currentTarget, arqs = Object.keys(ARVORE.sha); let n = 0, falhou = 0; b.disabled = true;
    const um = async () => { for (let a; (a = arqs.pop());) { try { await guardar(a); } catch { falhou++; } n++; if (b.isConnected) b.textContent = `Baixando… ${Math.round(n / (n + arqs.length) * 100)}%`; } };
    await Promise.all([um(), um(), um(), um()]);
    if (b.isConnected) { b.disabled = false; b.textContent = falhou ? `${falhou} arquivos pendentes. Continuar` : 'Download concluído'; }
  };
};
function mostraSync(girando) {
  const el = $('#sync'); if (!el) return;
  el.textContent = !ligada() ? 'Sincronização desligada.' : girando ? 'Sincronizando…' : SYNC.erro ? `${SYNC.erro}. ${PEND ? 'Alterações pendentes.' : ''}` : SYNC.ultima ? `Sincronizado ${new Date(SYNC.ultima).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' })}.` : 'Não sincronizado.';
}
function boasVindas(msg = '') {
  $('#barra').hidden = true; vazioDetalhe();
  $('#lista').innerHTML = `<div class="entrada"><img src="icones/icone-192.png" alt="" width="96" height="96"><h1>monitor gamer</h1><p class="sub">Informe a chave de acesso</p>
    <form><input class="campo" id="chave" type="password" autocomplete="off" autocapitalize="off" spellcheck="false" placeholder="Chave de acesso" aria-label="Chave de acesso"><button class="botao cheio">Entrar</button></form><p id="erro" class="erro" role="alert">${esc(msg)}</p></div>`;
  $('form').onsubmit = async (e) => {
    e.preventDefault(); const b = $('form .botao'); b.disabled = true; b.textContent = 'Conferindo…'; $('#erro').textContent = '';
    try { await entrar($('#chave').value); await comecar(); } catch (x) { $('#erro').textContent = `${x.message}.`; b.disabled = false; b.textContent = 'Entrar'; }
  };
}
const soma = (f) => consoles.filter((c) => c.fab === f).reduce((s, c) => s + c.jogos, 0);
const cartao = (c) => `<button class="console${c.jogos ? '' : ' vazio'}" data-con="${c.id}"><strong>${esc(c.nome)}</strong><small>${c.jogos ? `${num(c.jogos)} jogos` : 'Nenhum jogo'}</small>${c.jogos ? `<span class="barra-reg">${['us', 'eu', 'jp', 'ou'].filter((r) => c[r]).map((r) => `<i class="${r}" style="flex:${c[r]}"></i>`).join('')}</span>` : ''}</button>`;

function filtros(con, d) {
  $('#regs').innerHTML = REG.filter(([r]) => r === 'todos' || con[r]).map(([r, n]) => `<button class="pilula ${r}${est.reg === r ? ' on' : ''}" data-reg="${r}" aria-pressed="${est.reg === r}">${r === 'todos' ? '' : '<i></i>'}${n}${SIGLA[r] ? ` · ${SIGLA[r]}` : ''}</button>`).join('');
  const paises = est.reg === 'eu' || est.reg === 'ou' ? [...new Set(d.jogos.flatMap((j) => j.v.flatMap((v) => v[0].filter((r) => grupo(r) === est.reg))))].sort((a, b) => PAIS[a].localeCompare(PAIS[b])) : [];
  const p = (on, attr, txt) => `<button class="pilula${on ? ' on' : ''}" ${attr} aria-pressed="${!!on}">${txt}</button>`;
  $('#filtros').innerHTML = (paises.length > 1 ? `<select class="pilula" id="pais" aria-label="País"><option value="">Todos os países</option>${paises.map((x) => `<option value="${x}"${est.pais === x ? ' selected' : ''}>${PAIS[x]}</option>`).join('')}</select>` : '')
    + (est.reg !== 'todos' ? p(est.so, 'data-so', 'Só exclusivos') : '')
    + (con.fis && con.dig ? p(est.fmt === 'f', 'data-fmt="f"', 'Físicos') + p(est.fmt === 'd', 'data-fmt="d"', 'Digitais') : '')
    + p(est.meus, 'data-tenho', 'Eu tenho') + (con.dlc ? p(est.aba === 'dlc', 'data-dlc', `DLCs e expansões (${num(con.dlc)})`) : '');
  const muda = (f) => () => { f(); filtros(con, d); grade(con, d); };
  document.querySelectorAll('[data-reg]').forEach((b) => { b.onclick = muda(() => { est.reg = b.dataset.reg; est.pais = ''; if (est.reg === 'todos') est.so = false; }); });
  document.querySelectorAll('[data-fmt]').forEach((b) => { b.onclick = muda(() => { est.fmt = est.fmt === b.dataset.fmt ? '' : b.dataset.fmt; }); });
  if ($('[data-so]')) $('[data-so]').onclick = muda(() => { est.so = !est.so; });
  $('[data-tenho]').onclick = muda(() => { est.meus = !est.meus; });
  if ($('[data-dlc]')) $('[data-dlc]').onclick = muda(() => { est.aba = est.aba === 'dlc' ? 'jogos' : 'dlc'; });
  if ($('#pais')) $('#pais').onchange = (e) => muda(() => { est.pais = e.target.value; })();
}

let olho;
function grade(con, d) {
  const q = limpa(est.q).split(' ').filter(Boolean);
  const bate = (t) => { const x = limpa(t); return q.every((p) => x.includes(p)); };
  let itens, desenha;
  if (est.aba === 'dlc') {
    itens = d.dlc.filter((x) => (est.reg === 'todos' || (est.pais ? x[2].includes(est.pais) : gruposDe(x[2]).has(est.reg))) && (!q.length || bate(x[0])));
    desenha = (x) => { const j = d.jogos[x[1]]; return `<button class="linha"${j ? ` data-j="${x[1]}"` : ' disabled'}><div>${esc(x[0])}<small>${j ? `Para ${esc(j.n)}` : ''}</small></div></button>`; };
  } else {
    itens = [];
    d.jogos.forEach((j, n) => {
      let v = versaoPara(j, est.reg, est.pais);
      if (!v) return;
      if (est.fmt) { const f = est.fmt === 'd' ? 1 : 0; v = v[4] === f ? v : j.v.find((x) => x[4] === f && (est.reg === 'todos' || (est.pais ? x[0].includes(est.pais) : gruposDe(x[0]).has(est.reg)))); if (!v) return; }
      if (est.so && !j.v.filter((x) => !x[6]).every((x) => { const g = gruposDe(x[0]); return g.size === 1 && g.has(est.reg); })) return;
      if (est.meus && !tenho(idJogo(con, j))) return;
      if (q.length && ![j.n, ...j.v.map((x) => x[1])].some((t) => t && bate(t))) return;
      itens.push([n, j, v]);
    });
    if (est.reg !== 'todos') itens.sort((a, b) => nomeV(a[1], a[2]).localeCompare(nomeV(b[1], b[2])));
    desenha = ([n, j, v]) => `<button class="jogo" data-j="${n}" data-v="${j.v.indexOf(v)}"><span class="arte">${arte(con, capaV(j, v) || (est.reg === 'todos' ? j.c : ''), nomeV(j, v))}${tenho(idJogo(con, j)) ? '<span class="tenho">Tenho</span>' : ''}</span><span class="nome">${esc(nomeV(j, v))}</span><span class="pontos">${pontos(j)}${j.a ? `<span>${esc(j.a)}</span>` : ''}</span></button>`;
  }
  $('#conta').textContent = `${num(itens.length)} ${est.aba === 'dlc' ? 'DLCs e expansões' : itens.length === 1 ? 'jogo' : 'jogos'}`;
  const g = $('#grade'); g.className = est.aba === 'dlc' ? '' : 'capas'; g.innerHTML = itens.length ? '' : '<p class="vazio-msg">Nada encontrado com esses filtros.</p>';
  let feito = 0;
  const mais = () => { if (feito >= itens.length) return; g.insertAdjacentHTML('beforeend', itens.slice(feito, feito + 60).map(desenha).join('')); feito += 60; };
  mais(); olho?.disconnect();
  olho = new IntersectionObserver((e) => { if (e[0].isIntersecting) { mais(); olho.unobserve($('#fim')); if (feito < itens.length) olho.observe($('#fim')); } }, { rootMargin: '900px' });
  olho.observe($('#fim'));
  g.onclick = (e) => { const b = e.target.closest('[data-j]'); if (b) detalhe(con, d, +b.dataset.j, +(b.dataset.v || 0), est.reg); };
}

let indice;
async function buscarTudo() {
  const alvo = $('#achados'), q = limpa(est.q).split(' ').filter(Boolean);
  $('#resumo').hidden = q.join('').length > 1;
  if (q.join('').length < 2) { alvo.innerHTML = ''; return; }
  const pedido = est.q;
  indice ||= pegar('busca.json').then((b) => Object.entries(b).flatMap(([c, l]) => { const con = consoles.find((x) => x.id === c); return l.map((n, i) => [con, i, n, limpa(n)]); })).catch((e) => { indice = null; throw e; });
  const tudo = await indice;
  if (pedido !== est.q || est.tela !== 'inicio') return;
  const alvoQ = q.join(' ');
  const achou = tudo.filter((x) => q.every((p) => x[3].includes(p))).sort((a, b) => b[3].startsWith(alvoQ) - a[3].startsWith(alvoQ) || a[2].length - b[2].length);
  alvo.innerHTML = `<p class="sub" style="margin-top:14px">${num(achou.length)} encontrados${achou.length > 80 ? ', mostrando os 80 primeiros' : ''}</p>` + achou.slice(0, 80).map(([c, i, n]) => { const [a, ...o] = n.split('|'); return `<button class="linha" data-c="${c.id}" data-i="${i}"><div>${esc(a)}<small>${esc(c.nome)}${o.length ? ` · ${esc(o.join(', '))}` : ''}</small></div></button>`; }).join('');
  alvo.onclick = async (e) => { const b = e.target.closest('[data-c]'); if (b) detalhe(consoles.find((c) => c.id === b.dataset.c), await carregar(b.dataset.c), +b.dataset.i, 0); };
}

const GRUPOS = [['us', 'Americano'], ['eu', 'Europeu'], ['jp', 'Japonês'], ['ou', 'Outros'], ['xx', 'Versão']];
function detalhe(con, d, n, vi, aba) {
  const j = d.jogos[n], v = j.v[vi], id = idJogo(con, j), m = meus[id] || {}, el = $('#detalhe');
  const dlc = d.dlc.filter((x) => x[1] === n), capa = capaV(j, v) || j.c || '';
  const comuns = j.v.map((x, i) => [x, i]).filter(([x]) => !x[6]), edicoes = j.v.map((x, i) => [x, i]).filter(([x]) => x[6]);
  const abas = GRUPOS.map(([g, t]) => [g, t, comuns.filter(([x]) => gruposDe(x[0]).has(g)).sort(([a], [b]) => (g === 'eu' ? ordemEu(a) - ordemEu(b) : 0))]).filter((x) => x[2].length);
  const atual = abas.find((x) => x[0] === aba && x[2].some(([, i]) => i === vi)) || abas.find((x) => x[2].some(([, i]) => i === vi)) || abas[0];
  const pais = (x, g) => { const r = x[0].filter((y) => gruposDe([y]).has(g)); return r.map((y) => PAIS[y] || y).join(', '); };
  const rotulo = (x) => pais(x, atual[0]) + (x[4] === 1 && atual[2].some(([y]) => y[4] !== 1) ? ' · Digital' : '');
  const f = [['Console', con.nome], ['Edição', v[6]], ['Ano', j.a], ['Desenvolvedora', j.d], ['Publicadora', j.p], ['Gênero', j.g], ['Jogadores', j.j], ['Idiomas', v[2] && v[2].split(/[,+]/).map((l) => LINGUA[l.slice(0, 2)] || l).join(', ')], ['Código', v[3]], ['Formato', ['Físico', 'Digital', ''][v[4]]]].filter((x) => x[1]);
  const botao = (x) => { const k = chaveV(j, x), on = !!m[k]; return `<button class="pilula ou tem${on ? ' on' : ''}" data-m="${esc(k)}" aria-pressed="${on}">${on ? 'Tenho' : 'Não tenho'}</button>`; };
  const nome = nomeV(j, v);
  el.innerHTML = `<div class="topo"><button class="pilula fechar">‹ Voltar</button><span></span></div>
    <div class="capa-grande">${capa ? `<img referrerpolicy="origin" src="${esc(urlCapa(con, capa))}" alt="Capa de ${esc(nome)}">` : `<span class="sem">${esc(nome)}</span>`}</div>
    <h1>${esc(nome)}</h1>${nome !== j.n ? `<p class="sub">${esc(j.n)}</p>` : ''}
    ${abas.length ? `<div class="faixa abas" role="tablist">${abas.map(([g, t, l]) => `<button class="pilula ${g}${atual && g === atual[0] && !v[6] ? ' on' : ''}" role="tab" aria-selected="${!!atual && g === atual[0] && !v[6]}" data-g="${g}" data-vi="${l[0][1]}"><i></i>${t}</button>`).join('')}</div>` : ''}
    ${atual && !v[6] && atual[2].length > 1 ? `<div class="faixa sub-abas" role="tablist">${atual[2].map(([x, i]) => `<button class="${i === vi ? 'on' : ''}" role="tab" aria-selected="${i === vi}" data-g="${atual[0]}" data-vi="${i}">${esc(rotulo(x))}${atual[2].filter(([y]) => rotulo(y) === rotulo(x)).length > 1 && x[2] ? ` · ${esc(LINGUA[x[2].slice(0, 2)] || x[2])}` : ''}</button>`).join('')}</div>` : ''}
    <div class="acoes">${botao(v)}${[['fav', 'Favorito'], ['zer', 'Zerado'], ['qro', 'Quero jogar']].map(([k, t]) => `<button class="pilula${m[k] ? ' on' : ''}" data-m="${k}" aria-pressed="${!!m[k]}">${t}</button>`).join('')}</div>
    <dl class="ficha">${f.map(([a, b]) => `<dt>${a}</dt><dd>${esc(b)}</dd>`).join('')}</dl>
    <div id="texto"></div>
    ${edicoes.length ? `<h2>Edições</h2>${edicoes.map(([x, i]) => { const c = capaV(j, x); return `<div class="versao${i === vi ? ' on' : ''}"><button data-vi="${i}"><span class="mini">${c ? `<img loading="lazy" alt="" referrerpolicy="origin" data-g="${esc(urlCapa(con, c))}" src="${esc(urlPequena(con, c))}" onerror="deNovo(this)">` : ''}</span><span><b>${esc(x[6])}</b><small>${x[0].filter((r) => r !== 'XX').map((r) => PAIS[r] || r).join(', ')}</small></span></button>${botao(x)}</div>`; }).join('')}` : ''}
    ${dlc.length ? `<h2>DLCs e expansões (${num(dlc.length)})</h2>${dlc.slice(0, 200).map((x) => `<div class="linha"><div>${esc(x[0])}<small>${x[2].map((r) => PAIS[r] || r).join(', ')}</small></div></div>`).join('')}` : ''}`;
  const img = $('.capa-grande img', el); if (img) img.onerror = () => deNovo(img, () => { img.outerHTML = `<span class="sem">${esc(nome)}</span>`; });
  if (!el.classList.contains('aberto')) { el.classList.add('aberto'); history.pushState({ det: 1 }, ''); }
  textos(con.id, n).then((t) => { if (t[n] && el.dataset.id === id) $('#texto', el).innerHTML = `<h2>Descrição</h2><p>${esc(t[n])}</p>`; }).catch(() => {});
  if (el.dataset.id !== id) el.scrollTop = 0;
  el.dataset.id = id;
  $('.fechar', el).onclick = () => history.back();
  el.onclick = (e) => {
    const a = e.target.closest('[data-vi]'), b = e.target.closest('[data-m]');
    if (a) { detalhe(con, d, n, +a.dataset.vi, a.dataset.g); if (!a.dataset.g) el.scrollTop = 0; }
    if (b) { marcar(id, b.dataset.m); detalhe(con, d, n, vi, atual?.[0]); const t = $(`#grade [data-j="${n}"] .arte`); if (t) { $('.tenho', t)?.remove(); if (tenho(id)) t.insertAdjacentHTML('beforeend', '<span class="tenho">Tenho</span>'); } }
  };
}
const vazioDetalhe = () => { const el = $('#detalhe'); el.classList.remove('aberto'); el.dataset.id = ''; el.onclick = null; el.innerHTML = '<p class="vazio-msg" style="padding-top:38vh;text-align:center">Selecione um jogo</p>'; };
addEventListener('popstate', () => { if ($('#detalhe').classList.contains('aberto')) vazioDetalhe(); });

function ir(tela) {
  est.tela = tela; olho?.disconnect(); scrollTo(0, 0);
  document.querySelectorAll('#barra button').forEach((b) => { b.classList.toggle('on', b.dataset.vai === (tela === 'ajustes' ? 'inicio' : tela)); });
  Promise.resolve(telas[tela]()).catch((e) => { $('#lista').insertAdjacentHTML('beforeend', `<div class="aviso">${esc(e.message)}.</div>`); });
}
function abrirConsole(id) { Object.assign(est, { con: consoles.find((c) => c.id === id), reg: 'todos', pais: '', fmt: '', so: false, meus: false, q: '', aba: 'jogos' }); ir('jogos'); }
$('#barra').onclick = (e) => { const b = e.target.closest('[data-vai]'); if (b) { est.q = ''; ir(b.dataset.vai); } };
$('#lista').addEventListener('click', (e) => {
  const c = e.target.closest('[data-con]'); if (c) abrirConsole(c.dataset.con);
  if (e.target.closest('[data-meus]')) { // vai para o console onde há mais jogos marcados
    const n = {}; Object.keys(meus).filter(tenho).forEach((k) => { const x = k.split('|')[0]; n[x] = (n[x] || 0) + 1; });
    const id = Object.keys(n).sort((a, b) => n[b] - n[a])[0]; if (id) { abrirConsole(id); est.meus = true; }
  }
});

async function comecar() {
  consoles = await pegar('consoles.json');
  $('#barra').hidden = false; ir('inicio');
}
aoSync = mostraSync;
aoMudar = () => { // chegaram marcações de outro aparelho
  if (est.tela === 'inicio' && !est.q) telas.inicio();
  if (est.tela === 'jogos' && est.con && cache[est.con.id]) cache[est.con.id].then((d) => { if ($('#grade')) document.querySelectorAll('#grade .jogo').forEach((b) => { const j = d.jogos[b.dataset.j], a = $('.arte', b), t = $('.tenho', a); if (!tenho(idJogo(est.con, j))) t?.remove(); else if (!t) a.insertAdjacentHTML('beforeend', '<span class="tenho">Tenho</span>'); }); });
};
vazioDetalhe();
if (!NO_PC && !CHAVE) boasVindas();
else {
  comecar().catch((e) => { if ([401, 403, 404].includes(e.status)) boasVindas('Chave inválida'); else $('#lista').innerHTML = `<h1>Minha coleção</h1><div class="aviso">${esc(e.message)}.</div>`; });
  agendar(800);
  // procura catálogo novo depois de abrir; se houver, ele entra na próxima vez
  if (!NO_PC && ARVORE) setTimeout(() => procurarNovo().catch(() => {}), 4000);
}
if ('serviceWorker' in navigator && (!NO_PC || location.search.includes('sw'))) navigator.serviceWorker.register('sw.js').catch(() => {});
