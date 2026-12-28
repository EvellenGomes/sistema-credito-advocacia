const $ = (s) => document.querySelector(s);
const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => '&#' + c.charCodeAt(0) + ';');
const rs = (v) => Number(v).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
const dia = (iso) => iso ? iso.slice(8) + '/' + iso.slice(5, 7) + '/' + iso.slice(2, 4) : '';
const dias = (a, b) => Math.round((Date.parse(b) - Date.parse(a)) / 864e5);
const plural = (n, um, muitos) => n + ' ' + (n === 1 ? um : muitos);
const limpo = (s) => String(s).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
let D = null, demo = false, sessao = null;
const ui = { filtro: 'Todos', busca: '', area: 'Todas', op: 'Em aberto', regra: 'venda', sim: { cliente: '', consultor_id: '', valor: 8000, parcelas: 12, taxa: 3, primeiro: '' } };
try { sessao = sessionStorage.getItem('sessao'); } catch (e) { /* sem armazenamento: pede login de novo */ }
const guardar = (s) => { sessao = s; try { s ? sessionStorage.setItem('sessao', s) : sessionStorage.removeItem('sessao'); } catch (e) { /* idem */ } };
function hoje() {
  if (demo) return '2026-12-23';
  const d = new Date();
  return [d.getFullYear(), String(d.getMonth() + 1).padStart(2, '0'), String(d.getDate()).padStart(2, '0')].join('-');
}

async function chamar(acao, dados) {
  let r;
  try {
    // text/plain evita a consulta prévia do navegador, que o Apps Script não responde.
    r = await (await fetch(SERVICO, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify({ ...dados, acao, sessao }) })).json();
  } catch (e) { throw new Error('Sem resposta da planilha. Confira a internet e tente de novo.'); }
  if (r.sessao === false) { guardar(null); D = null; telaEntrar(r.erro); }
  if (!r.ok) throw new Error(r.erro);
  return r;
}
let relogio;
function avisar(t) { $('#aviso').textContent = t; clearTimeout(relogio); relogio = setTimeout(() => { $('#aviso').textContent = ''; }, 5000); }

// ---------- Contas ----------
const achar = (t, id) => D[t].find((x) => x.id === id) || {};
const nomeCli = (id) => achar('clientes', id).nome || 'Cliente';
function contratos() {
  return D.contratos.map((c) => {
    const ps = D.parcelas.filter((p) => p.contrato_id === c.id).sort((a, b) => a.numero - b.numero);
    const prox = ps.find((p) => !p.pago_em), pagas = ps.filter((p) => p.pago_em).length;
    const atraso = prox ? Math.max(0, dias(prox.vencimento, hoje())) : 0;
    return { ...c, n: ps.length, cliente: nomeCli(c.cliente_id), consultor: achar('consultores', c.consultor_id).nome || '', prox, pagas, atraso };
  }).sort((a, b) => (a.prox?.vencimento || '9') < (b.prox?.vencimento || '9') ? -1 : 1);
}
const processos = () => D.processos.filter((p) => p.situacao === 'ativo').map((p) => ({ ...p, cliente: nomeCli(p.cliente_id), falta: dias(hoje(), p.prazo) })).sort((a, b) => (a.prazo < b.prazo ? -1 : 1));
const soma = (l, f) => l.reduce((s, x) => s + Number(f(x)), 0);
const situacao = (c) => !c.prox ? '<span class="s ok">Quitado</span>' : c.atraso ? `<span class="s at">${plural(c.atraso, 'dia', 'dias')} de atraso</span>` : '<span class="s ok">Em dia</span>';
const quando = (f) => f < 0 ? 'vencido há ' + plural(-f, 'dia', 'dias') : f === 0 ? 'hoje' : 'em ' + plural(f, 'dia', 'dias');
const prazo = (p) => p.falta <= 7 ? `<span class="s pz">${dia(p.prazo)}</span>` : dia(p.prazo);

// Operações com ativos judiciais: a análise tem prazo de 24 horas a partir da entrada.
function ativos() {
  const agora = demo ? Date.parse('2026-12-23T10:00') : Date.now();
  return (D.ativos || []).map((o) => ({ ...o, cliente: nomeCli(o.cliente_id), investidor: o.investidor_id ? achar('investidores', o.investidor_id).nome || '' : '', resta: Math.ceil((Date.parse(String(o.entrada_em).replace(' ', 'T')) + 864e5 - agora) / 36e5) }));
}
function sitAtivo(o) {
  if (o.situacao === 'em análise') return o.resta > 0 ? `<span class="s pz">Análise: resta${o.resta === 1 ? '' : 'm'} ${o.resta} h</span>` : '<span class="s at">Análise passou de 24 h</span>';
  if (o.situacao === 'comprado') return o.previsao < hoje() ? '<span class="s at">Recebimento atrasado</span>' : '<span class="s ok">A receber</span>';
  return o.situacao === 'recebido' ? '<span class="s ok">Recebido</span>' : '<span class="s">Recusado</span>';
}

// ---------- Peças ----------
const kpi = (l) => `<div class="c kpi">${l.map(([a, b, c, k]) => `<div><span>${a}</span><b class="${k || ''}">${b}</b><span>${c}</span></div>`).join('')}</div>`;
function tabela(cab, linhas, pe) {
  const c = (x, i, t) => `<${t}${cab[i][1] ? ' class="r"' : ''}>${x}</${t}>`;
  return linhas.length ? `<div class="rol"><table><thead><tr>${cab.map(([x, d]) => `<th scope="col"${d ? ' class="r"' : ''}>${x}</th>`).join('')}</tr></thead><tbody>${linhas.map((l) => `<tr>${l.map((x, i) => i ? c(x, i, 'td') : `<th scope="row">${x}</th>`).join('')}</tr>`).join('')}</tbody>${pe ? `<tfoot><tr>${pe.map((x, i) => c(x, i, 'td')).join('')}</tr></tfoot>` : ''}</table></div>` : '<div class="vazio">Nada por aqui ainda.</div>';
}
const cartao = (t, extra, corpo) => `<section class="c"><div class="p linha"><h2>${t}</h2>${extra}</div>${corpo}</section>`;
const cabeca = (t, sub, acao = '') => `<header><div><h1>${t}</h1><div class="m">${sub}</div></div>${acao}</header>`;
const opcoes = (l, atual, chave, k = '') => `<div class="linha" style="justify-content:flex-start;gap:8px">${l.map(([v, t]) => `<button class="s2 ${k}" data-op="${chave}" data-v="${esc(v)}" aria-pressed="${v === atual}">${esc(t)}</button>`).join('')}</div>`;
const campo = (n, rotulo, extra = '') => `<label>${rotulo}<input name="${n}" ${extra}></label>`;
// O nome das empresas vem da aba Config e só aparece depois do login.
const grupo = (chave, tipo) => `<div class="emp">${esc(D.config['nome_' + chave] || tipo)}</div>`;
const pode = (p) => D.usuario.perfil === 'administrador' || D.usuario.perfil === p;
const temCredito = () => pode('credito'), temJuridico = () => pode('advocacia'), temCapital = () => pode('capital');

// ---------- Telas ----------
const TELAS = {
  inicio() {
    const c = contratos().filter((x) => x.prox), a = c.filter((x) => x.atraso), p = processos(), k = [];
    if (temCredito()) k.push(['Crédito emprestado', rs(soma(c, (x) => x.valor)), plural(c.length, 'contrato ativo', 'contratos ativos')], ['Contratos atrasados', a.length + ' de ' + c.length, rs(soma(a, (x) => x.valor)) + ' emprestados', a.length ? 'at-t' : '']);
    if (temCapital() && D.ativos) { const o = ativos(), e = o.filter((x) => x.situacao === 'em análise'), r = o.filter((x) => x.situacao === 'comprado'); k.push(['Ativos em análise', e.length, 'prazo de 24 horas', e.some((x) => x.resta <= 0) ? 'at-t' : ''], ['Ativos a receber', rs(soma(r, (x) => x.valor_ativo)), plural(r.length, 'operação', 'operações')]); }
    if (temJuridico()) k.push(['Processos ativos', p.length, 'no escritório'], ['Próximo prazo', p[0] ? dia(p[0].prazo) : 'Nenhum', p[0] ? quando(p[0].falta) + ', ' + esc(p[0].area.toLowerCase()) : '', 'v']);
    return cabeca('Início', demo ? 'Quarta, 23 de dezembro de 2026. Dados de exemplo.' : new Date().toLocaleDateString('pt-BR', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }), temCredito() ? '<a class="b" href="#simulacao">Nova simulação</a>' : '') + kpi(k) + '<div class="cols">' +
      (temCredito() ? cartao('Contratos que pedem atenção', '<a href="#contratos">Ver contratos</a>', tabela([['Cliente'], ['Vencimento'], ['Situação']], c.slice(0, 5).map((x) => [esc(x.cliente), dia(x.prox.vencimento), situacao(x)]))) : '') +
      (temJuridico() ? cartao('Próximos prazos', '<a class="v" href="#processos">Ver processos</a>', tabela([['Cliente'], ['Próximo passo'], ['Data']], p.slice(0, 5).map((x) => [esc(x.cliente), esc(x.proximo_passo), prazo(x)]))) : '') + '</div>';
  },
  simulacao() {
    const s = ui.sim;
    if (!s.primeiro) s.primeiro = somaMeses(hoje(), 1);
    const cons = D.consultores.filter((c) => c.ativo === 'sim');
    if (!s.consultor_id && cons[0]) s.consultor_id = cons[0].id;
    return cabeca('Simulação', 'Simule com o cliente e gere o contrato na planilha.') + `<div class="cols"><form class="c p f" id="sim"><h2>Condições</h2>
${campo('cliente', 'Cliente', `required maxlength="120" list="lc" autocomplete="off" value="${esc(s.cliente)}"`)}<datalist id="lc">${D.clientes.map((c) => `<option value="${esc(c.nome)}">`).join('')}</datalist>
<label>Consultor<select name="consultor_id">${cons.map((c) => `<option value="${esc(c.id)}"${c.id === s.consultor_id ? ' selected' : ''}>${esc(c.nome)}</option>`).join('')}</select></label>
${campo('valor', 'Valor do crédito (R$)', `type="number" min="1" max="10000000" step="0.01" required value="${esc(s.valor)}"`)}
${campo('parcelas', 'Número de parcelas', `type="number" min="1" max="120" step="1" required value="${esc(s.parcelas)}"`)}
${campo('taxa', 'Taxa ao mês (%)', `type="number" min="0" max="100" step="0.01" required value="${esc(s.taxa)}"`)}
${campo('primeiro', 'Primeiro vencimento', `type="date" required value="${esc(s.primeiro)}"`)}
<button>Gerar contrato</button></form><section class="c p" id="proposta">${proposta()}</section></div>`;
  },
  contratos() {
    const t = contratos(), ativos = t.filter((x) => x.prox), at = t.filter((x) => x.atraso);
    return cabeca('Contratos e parcelas', demo ? 'Dados de exemplo.' : 'Dados da planilha.', '<a class="b" href="#simulacao">Nova simulação</a>') +
      kpi([['Crédito emprestado', rs(soma(ativos, (x) => x.valor)), plural(ativos.length, 'contrato ativo', 'contratos ativos')], ['Em dia', ativos.length - at.length, 'contratos'], ['Atrasados', at.length, rs(soma(at, (x) => x.valor)) + ' emprestados', at.length ? 'at-t' : '']]) +
      `<section class="c"><div class="p linha">${opcoes(['Todos', 'Em dia', 'Atrasados', 'Quitados'].map((x) => [x, x]), ui.filtro, 'filtro')}<input id="busca" type="search" aria-label="Buscar cliente ou consultor" placeholder="Buscar cliente ou consultor" value="${esc(ui.busca)}" style="max-width:260px"></div><div id="lista">${listaContratos()}</div></section>`;
  },
  consultores() {
    const def = String(D.config.regra_participacao || 'a definir'), regra = def === 'a definir' ? ui.regra : def, pc = Number(D.config.participacao) || 0, cs = contratos();
    const l = D.consultores.map((q) => {
      const m = cs.filter((c) => c.consultor_id === q.id);
      return { nome: q.nome, v: soma(m, (c) => c.valor), n: m.length, a: m.filter((c) => c.atraso).length, p: soma(m, (c) => c.valor * pc * (regra === 'venda' ? 1 : c.n ? c.pagas / c.n : 0)) };
    });
    return cabeca('Consultores', 'Quem vendeu o quê e a participação de cada um até hoje.') +
      `<section class="c p linha"><div><h2>Quando o consultor recebe?</h2><div class="m">${def === 'a definir' ? 'Regra a definir. Compare as duas opções com ' + (100 * pc).toLocaleString('pt-BR') + '% de participação.' : 'Regra definida na aba Config: ' + (regra === 'venda' ? 'tudo na venda.' : 'conforme o cliente paga.')}</div></div>${def === 'a definir' ? opcoes([['venda', 'Tudo na venda'], ['parcela', 'Conforme o cliente paga']], regra, 'regra') : ''}</section>` +
      cartao('Participação por consultor', '', tabela([['Consultor'], ['Crédito vendido', 1], ['Contratos', 1], ['Atrasados', 1], ['Participação', 1]], l.map((x) => [esc(x.nome), rs(x.v), x.n, x.a, `<b>${rs(x.p)}</b>`]), ['Total', rs(soma(l, (x) => x.v)), soma(l, (x) => x.n), soma(l, (x) => x.a), rs(soma(l, (x) => x.p))]));
  },
  processos() {
    const t = processos(), u = t[0], areas = [...new Set(t.map((p) => p.area))].sort();
    if (!areas.includes(ui.area)) ui.area = 'Todas';
    return cabeca('Processos e prazos', 'Do prazo mais próximo ao mais distante.', '<button class="j" data-novo="processo">Novo processo</button>') +
      (u ? `<section class="alerta"><div><b>${esc(u.proximo_passo)} de ${esc(u.cliente)}</b><div>Prazo em ${dia(u.prazo)}. ${esc(u.observacao)}</div></div><b class="v" style="font-size:20px">${quando(u.falta)}</b></section>` : '') +
      `<section class="c"><div class="p">${opcoes(['Todas', ...areas].map((x) => [x, x]), ui.area, 'area', 'j')}</div>${tabela([['Cliente'], ['Área'], ['Próximo passo'], ['Prazo'], ['Advogado']], t.filter((p) => ui.area === 'Todas' || p.area === ui.area).map((p) => [`<a class="v" href="#processo/${esc(p.id)}">${esc(p.cliente)}</a>`, esc(p.area), esc(p.proximo_passo), prazo(p), esc(p.advogado)]))}</section>`;
  },
  operacoes() {
    if (!D.ativos) return cabeca('Operações', 'Falta atualizar o código da planilha para usar este módulo.');
    const t = ativos(), e = t.filter((x) => x.situacao === 'em análise'), r = t.filter((x) => x.situacao === 'comprado'), pago = soma(r, (x) => x.valor_compra), tot = soma(r, (x) => x.valor_ativo);
    const grupos = { 'Em aberto': (x) => x.situacao === 'em análise' || x.situacao === 'comprado', 'Em análise': (x) => x.situacao === 'em análise', 'A receber': (x) => x.situacao === 'comprado', Recebidas: (x) => x.situacao === 'recebido', Recusadas: (x) => x.situacao === 'recusado' };
    const l = t.filter(grupos[ui.op]).sort((a, b) => (a.situacao !== b.situacao ? (a.situacao === 'em análise' ? -1 : 1) : (a.previsao || a.entrada_em) < (b.previsao || b.entrada_em) ? -1 : 1));
    const acao = (x) => x.situacao === 'em análise' ? `<div class="ac"><button class="s2" data-ativo="aprovar" data-id="${esc(x.id)}">Comprar</button><button class="s2" data-ativo="recusar" data-id="${esc(x.id)}">Recusar</button></div>` : x.situacao === 'comprado' ? `<div class="ac"><button class="s2" data-ativo="receber" data-id="${esc(x.id)}">Registrar recebimento</button></div>` : '';
    return cabeca('Operações', 'Acordos trabalhistas e cíveis e RPVs previdenciárias.', '<button class="j" data-novo="operacao">Nova operação</button>') +
      kpi([['Em análise', e.length, e.some((x) => x.resta <= 0) ? plural(e.filter((x) => x.resta <= 0).length, 'passou', 'passaram') + ' de 24 h' : 'prazo de 24 horas', e.some((x) => x.resta <= 0) ? 'at-t' : ''], ['Valor pago', rs(pago), 'em ' + plural(r.length, 'ativo a receber', 'ativos a receber')], ['Valor a receber', rs(tot), 'valor dos ativos'], ['Diferença esperada', rs(tot - pago), 'antes de custos e investidor', 'v']]) +
      `<section class="c"><div class="p">${opcoes(Object.keys(grupos).map((x) => [x, x]), ui.op, 'op', 'j')}</div>${tabela([['Cedente'], ['Ativo'], ['Valor do ativo', 1], ['Valor pago', 1], ['Previsão'], ['Situação']], l.map((x) => [esc(x.cliente), `${esc(x.tipo)}<div class="m">${esc(x.devedor)}</div>`, rs(x.valor_ativo), x.valor_compra ? rs(x.valor_compra) + `<div class="m">${x.investidor ? 'por ' + esc(x.investidor) : 'compra direta'}</div>` : '', dia(x.recebido_em || x.previsao), sitAtivo(x) + (x.observacao ? `<div class="m">${esc(x.observacao)}</div>` : '') + acao(x)]))}</section>`;
  },
  investidores() {
    if (!D.ativos) return cabeca('Investidores', 'Falta atualizar o código da planilha para usar este módulo.');
    const t = ativos();
    return cabeca('Investidores', 'Quem entrou com o dinheiro nas operações intermediadas.', '<button class="j" data-novo="investidor">Novo investidor</button>') +
      `<section class="c">${tabela([['Investidor'], ['Contato'], ['Aplicado hoje', 1], ['Ativos a receber', 1], ['Já recebidos', 1]], D.investidores.map((i) => { const m = t.filter((x) => x.investidor_id === i.id), r = m.filter((x) => x.situacao === 'comprado'); return [esc(i.nome), esc(i.telefone || i.email), rs(soma(r, (x) => x.valor_compra)), r.length, m.filter((x) => x.situacao === 'recebido').length]; }))}</section>`;
  },
  processo(id) {
    const p = processos().find((x) => x.id === id);
    if (!p) return cabeca('Processo não encontrado', '<a href="#processos">Voltar aos processos</a>');
    const do_ = (t) => D[t].filter((x) => x.processo_id === id), h = do_('honorarios').sort((a, b) => a.numero - b.numero), pg = h.filter((x) => x.pago_em), prox = h.find((x) => !x.pago_em);
    const and = do_('andamentos').sort((a, b) => (a.data > b.data ? -1 : a.data < b.data ? 1 : a.id > b.id ? -1 : 1)), docs = do_('documentos');
    return cabeca(esc(p.cliente), 'Processo ' + esc(p.area.toLowerCase()) + (p.numero ? ', nº ' + esc(p.numero) : ''), '<button class="j" data-novo="andamento">Novo andamento</button>') +
      kpi([['Próximo prazo', dia(p.prazo), esc(p.proximo_passo) + ', ' + quando(p.falta), 'v'], ['Advogado', esc(p.advogado), 'Responsável'], ['Honorários a receber', rs(soma(h, (x) => x.valor) - soma(pg, (x) => x.valor)), 'de ' + rs(soma(h, (x) => x.valor))]]) +
      `<div class="cols"><section class="c p"><h2>Andamento</h2><ol>${and.map((a) => `<li><span>${dia(a.data).slice(0, 5)}</span><div><b>${esc(a.titulo)}</b><div class="m">${esc(a.detalhe)}</div></div></li>`).join('') || '<li class="m">Nenhum andamento.</li>'}</ol></section>
<div style="display:grid;gap:20px"><section class="c p"><h2>Honorários</h2>${h.length ? `<div class="linha" style="margin:12px 0 8px"><span>${pg.length} de ${h.length} parcelas recebidas</span></div>${h.map((x) => `<div class="d"><span>${x.numero}ª, vence ${dia(x.vencimento)}</span><span>${rs(x.valor)} ${x.pago_em ? '<span class="s ok">Recebida</span>' : ''}</span></div>`).join('')}${prox ? `<button class="s2" data-pagar="Honorario" data-id="${esc(prox.id)}">Registrar ${prox.numero}ª parcela</button>` : ''}` : '<p class="m">Cadastre na aba Honorarios da planilha.</p>'}</section>
<section class="c p"><h2>Documentos</h2>${docs.map((d) => `<div class="d"><span>${/^https:\/\//.test(d.link) ? `<a href="${esc(d.link)}" target="_blank" rel="noopener">${esc(d.nome)}</a>` : esc(d.nome)}</span><span class="m">${dia(d.data)}</span></div>`).join('') || '<p class="m">Cadastre na aba Documentos da planilha.</p>'}</section></div></div>`;
  }
};
function proposta() {
  const s = ui.sim, v = Number(s.valor), n = Number(s.parcelas), t = Number(s.taxa) / 100;
  if (!(v > 0 && n >= 1 && n <= 120 && n % 1 === 0 && t >= 0)) return '<h2>Proposta</h2><p class="m">Preencha valor, parcelas e taxa.</p>';
  const p = valoresParcelas(v, t, n)[0];
  return `<h2>Proposta</h2><p class="m" style="margin:12px 0 0">${plural(n, 'parcela', 'parcelas')} de</p><b class="n" style="font-size:40px;line-height:1.2;font-weight:600">${rs(p)}</b>${[['Cliente recebe', rs(v)], ['Juros no período', rs(p * n - v)], ['Total a pagar', rs(p * n)]].map(([a, b]) => `<div class="d"><span class="m">${a}</span><b>${b}</b></div>`).join('')}`;
}
function listaContratos() {
  const f = ui.filtro, q = limpo(ui.busca.trim());
  const l = contratos().filter((c) => (f === 'Todos' || (f === 'Quitados' ? !c.prox : c.prox && (f === 'Atrasados') === c.atraso > 0)) && limpo(c.cliente + ' ' + c.consultor).includes(q));
  return tabela([['Cliente'], ['Consultor'], ['Valor', 1], ['Parcelas pagas'], ['Vencimento'], ['Situação'], ['Pagamento']], l.map((c) => [esc(c.cliente), esc(c.consultor), rs(c.valor), `${c.pagas} de ${c.n}<div class="barra"><i style="width:${c.n ? Math.round(100 * c.pagas / c.n) : 0}%"></i></div>`, c.prox ? dia(c.prox.vencimento) : '', situacao(c), c.prox ? `<button class="s2" data-pagar="Parcela" data-id="${esc(c.prox.id)}">Registrar</button>` : '']));
}

// ---------- Barra flutuante do celular ----------
const icone = (d) => `<svg viewBox="0 0 24 24" width="25" height="25" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
function barra(t) {
  const casa = '<path d="M4 11l8-7 8 7v9h-5.500v-6h-5v6H4z"/>', grafico = '<path d="M4 20h16M7 16v-4M12 16V8M17 16v-6M5 7l5-4 4 3 5-4"/>', balanca = '<path d="M12 4v16M8 20h8M5 7h14M5 7l-3 7a3 3 0 006 0zM19 7l-3 7a3 3 0 006 0z"/>', moeda = '<circle cx="12" cy="12" r="8.500"/><path d="M14.800 9.200c-.5-1-1.500-1.400-2.800-1.400-1.600 0-2.800.7-2.800 2s1 1.800 2.800 2.200 3 .9 3 2.200-1.300 2-3 2c-1.400 0-2.500-.5-3-1.500M12 6v12"/>';
  const grupos = [['credito', temCredito(), 'Crédito', grafico, [['simulacao', 'Simulação'], ['contratos', 'Contratos e parcelas'], ['consultores', 'Consultores']]], ['advocacia', temJuridico(), 'Advocacia', balanca, [['processos', 'Processos e prazos']]], ['gestao', temCapital(), 'Ativos judiciais', moeda, [['operacoes', 'Operações'], ['investidores', 'Investidores']]]].filter((g) => g[1]);
  const atual = t === 'processo' ? 'processos' : t, marca = (sim) => (sim ? ' aria-current="page"' : '');
  const folhas = grupos.filter((g) => g[4].length > 1).map(([k, , tipo, , l]) => `<div class="folha" id="f-${k}" hidden><b>${esc(D.config['nome_' + k] || tipo)}</b>${l.map(([r, n]) => `<a href="#${r}"${marca(r === atual)}>${n}</a>`).join('')}</div>`).join('');
  const botoes = grupos.map(([k, , tipo, d, l]) => { const nome = esc(D.config['nome_' + k] || tipo), on = marca(l.some(([r]) => r === atual)); return l.length > 1 ? `<button type="button" data-aba="${k}" aria-expanded="false" aria-label="${nome}"${on}>${icone(d)}</button>` : `<a href="#${l[0][0]}" aria-label="${nome}"${on}>${icone(d)}</a>`; }).join('');
  return `<div class="flut" role="navigation" aria-label="Menu">${folhas}<div class="folha" id="f-perfil" hidden><b>${esc(D.usuario.nome)}</b><button type="button" class="s2" data-sair>Sair</button></div><div class="barra-f"><a href="#inicio" aria-label="Início"${marca(t === 'inicio')}>${icone(casa)}</a>${botoes}<button type="button" data-aba="perfil" aria-expanded="false" aria-label="Seu perfil"><span class="foto">${esc(String(D.usuario.nome).trim().charAt(0).toUpperCase())}</span></button></div></div>`;
}
function abrirFolha(k) {
  document.querySelectorAll('.folha').forEach((f) => { f.hidden = f.id !== 'f-' + k || !f.hidden; });
  document.querySelectorAll('[data-aba]').forEach((b) => b.setAttribute('aria-expanded', String(!$('#f-' + b.dataset.aba).hidden)));
}

// ---------- Navegação ----------
function desenhar() {
  if (!D) return;
  const [rota, id] = location.hash.slice(1).split('/');
  const credito = ['simulacao', 'contratos', 'consultores'], juridico = ['processos', 'processo'], capital = ['operacoes', 'investidores'];
  let t = TELAS[rota] ? rota : 'inicio';
  if ((credito.includes(t) && !temCredito()) || (juridico.includes(t) && !temJuridico()) || (capital.includes(t) && !temCapital())) t = 'inicio';
  const a = (r, n, j) => `<a href="#${r}" class="${j ? 'j' : ''}"${r === t || (r === 'processos' && t === 'processo') ? ' aria-current="page"' : ''}>${n}</a>`;
  $('#app').innerHTML = `<div class="app"><nav aria-label="Menu principal"><div class="marca">Sistema único</div>${a('inicio', 'Início', 1)}${temCredito() ? grupo('credito', 'Crédito') + a('simulacao', 'Simulação') + a('contratos', 'Contratos e parcelas') + a('consultores', 'Consultores') : ''}${temJuridico() ? grupo('advocacia', 'Advocacia') + a('processos', 'Processos e prazos', 1) : ''}${temCapital() ? grupo('gestao', 'Ativos judiciais') + a('operacoes', 'Operações', 1) + a('investidores', 'Investidores', 1) : ''}</nav>
<div class="corpo"><div class="topo"><span class="m">${demo ? 'Demonstração: nada é gravado' : 'Ligado à planilha'}</span><span class="quem">${esc(D.usuario.nome)} <button class="s2" data-sair>Sair</button></span></div><main>${TELAS[t](id)}</main></div>${barra(t)}</div>`;
}
function telaEntrar(erro = '') {
  $('#app').innerHTML = `<div class="entrar"><div class="marca"><i></i>Sistema único</div><form class="c p f" id="entrar"><h1>Entrar</h1><div class="erro" role="alert">${esc(erro)}</div>${SERVICO ? campo('usuario', 'Usuário', 'required autocomplete="username" autocapitalize="none"') + campo('senha', 'Senha', 'type="password" required autocomplete="current-password"') + '<button class="j">Entrar</button>' : '<p class="m">A planilha ainda não foi ligada a este site.</p>'}<button type="button" class="s2" id="demo">Ver demonstração</button></form></div>`;
}
function janela(titulo, campos, acao, montar) {
  const j = $('#janela');
  j.innerHTML = `<form class="f"><h2>${titulo}</h2><div class="erro" role="alert"></div>${campos}<div class="linha" style="justify-content:flex-end"><button type="button" class="s2" id="fechar">Cancelar</button><button>Salvar</button></div></form>`;
  j.querySelector('form').onsubmit = (e) => { e.preventDefault(); salvar(e.target, acao, montar(Object.fromEntries(new FormData(e.target))), () => j.close()); };
  j.showModal();
}
async function salvar(form, acao, dados, depois) {
  if (demo) { depois(); avisar('Na demonstração nada é gravado.'); return; }
  const b = form.querySelector('button:not([type=button])'), er = form.querySelector('.erro');
  b.disabled = true;
  try { D = (await chamar(acao, dados)).dados; depois(); desenhar(); avisar('Salvo na planilha.'); } catch (e) { if (er) er.textContent = e.message; else avisar(e.message); } finally { b.disabled = false; }
}
document.addEventListener('submit', async (e) => {
  if (e.target.id === 'entrar') {
    e.preventDefault();
    const f = Object.fromEntries(new FormData(e.target)), b = e.target.querySelector('button'), er = e.target.querySelector('.erro');
    b.disabled = true; er.textContent = '';
    try { const r = await chamar('entrar', f); demo = false; guardar(r.sessao); D = r.dados; desenhar(); } catch (x) { er.textContent = x.message; b.disabled = false; }
  }
  if (e.target.id === 'sim') {
    e.preventDefault();
    const s = ui.sim;
    salvar(e.target, 'novoContrato', { cliente: s.cliente, consultor_id: s.consultor_id, valor: s.valor, taxa: Number(s.taxa) / 100, parcelas: s.parcelas, primeiro_vencimento: s.primeiro }, () => { s.cliente = ''; location.hash = 'contratos'; });
  }
});
document.addEventListener('input', (e) => {
  if (e.target.id === 'busca') { ui.busca = e.target.value; $('#lista').innerHTML = listaContratos(); }
  if (e.target.form?.id === 'sim') { ui.sim[e.target.name] = e.target.value; $('#proposta').innerHTML = proposta(); }
});
document.addEventListener('click', (e) => {
  const b = e.target.closest('button');
  if (!b?.dataset.aba && document.querySelector('.folha:not([hidden])') && !e.target.closest('.folha button')) abrirFolha('');
  if (!b) return;
  if (b.dataset.aba) abrirFolha(b.dataset.aba);
  if (b.id === 'demo') { demo = true; D = { ...dadosExemplo(), usuario: { nome: 'Visitante', perfil: 'administrador' } }; ui.sim.primeiro = ''; desenhar(); }
  if ('sair' in b.dataset) { if (!demo) chamar('sair').catch(() => {}); guardar(null); D = null; demo = false; ui.sim = { cliente: '', consultor_id: '', valor: 8000, parcelas: 12, taxa: 3, primeiro: '' }; telaEntrar(); }
  if (b.id === 'fechar') $('#janela').close();
  if (b.dataset.op) { ui[b.dataset.op] = b.dataset.v; desenhar(); }
  if (b.dataset.pagar) {
    const t = b.dataset.pagar, x = achar(t === 'Parcela' ? 'parcelas' : 'honorarios', b.dataset.id);
    const quem = t === 'Parcela' ? nomeCli(achar('contratos', x.contrato_id).cliente_id) : nomeCli(achar('processos', x.processo_id).cliente_id);
    janela('Registrar pagamento', `<div>${x.numero}ª parcela de ${esc(quem)}: <b>${rs(x.valor)}</b>, vencimento em ${dia(x.vencimento)}.</div>` + campo('pago_em', 'Data do pagamento', `type="date" required max="${hoje()}" value="${hoje()}"`), 'pagar' + t, (f) => ({ ...f, id: x.id }));
  }
  if (b.dataset.novo === 'processo') janela('Novo processo', campo('cliente', 'Cliente', 'required maxlength="120"') + campo('numero', 'Número do processo (opcional)', 'maxlength="40"') + `<label>Área<select name="area">${['Cível', 'Criminal', 'Trabalhista', 'Família', 'Previdenciário', 'Tributário', 'Outra'].map((x) => `<option>${x}</option>`).join('')}</select></label>` + campo('proximo_passo', 'Próximo passo', 'required maxlength="80"') + campo('prazo', 'Prazo', 'type="date" required') + campo('advogado', 'Advogado', 'required maxlength="80"') + campo('observacao', 'Observação (opcional)', 'maxlength="300"'), 'novoProcesso', (f) => f);
  if (b.dataset.novo === 'operacao') janela('Nova operação', campo('cliente', 'Cedente (quem vende o direito)', 'required maxlength="120"') + `<label>Tipo de ativo<select name="tipo">${['Acordo trabalhista', 'Acordo cível', 'RPV previdenciária'].map((x) => `<option>${x}</option>`).join('')}</select></label>` + campo('numero', 'Número do processo (opcional)', 'maxlength="40"') + campo('devedor', 'Quem vai pagar', 'required maxlength="120"') + campo('valor_ativo', 'Valor do ativo (R$)', 'type="number" min="1" step="0.01" required') + campo('observacao', 'Observação (opcional)', 'maxlength="300"'), 'novaOperacao', (f) => f);
  if (b.dataset.novo === 'investidor') janela('Novo investidor', campo('nome', 'Nome', 'required maxlength="120"') + campo('telefone', 'Telefone (opcional)', 'type="tel" maxlength="30"') + campo('email', 'E-mail (opcional)', 'type="email" maxlength="120"'), 'novoInvestidor', (f) => f);
  if (b.dataset.ativo) {
    const o = achar('ativos', b.dataset.id), info = `<div>${esc(o.tipo)} de ${esc(nomeCli(o.cliente_id))}, valor de <b>${rs(o.valor_ativo)}</b>.</div>`, com = (f) => ({ ...f, id: o.id });
    if (b.dataset.ativo === 'aprovar') janela('Comprar ativo', info + campo('valor_compra', 'Valor pago ao cedente (R$)', `type="number" min="1" max="${esc(o.valor_ativo)}" step="0.01" required`) + campo('previsao', 'Previsão de recebimento', 'type="date" required') + `<label>Origem do dinheiro<select name="investidor_id"><option value="">Capital próprio (compra direta)</option>${D.investidores.filter((i) => i.ativo === 'sim').map((i) => `<option value="${esc(i.id)}">${esc(i.nome)} (investidor)</option>`).join('')}</select></label>`, 'aprovarOperacao', com);
    if (b.dataset.ativo === 'recusar') janela('Recusar ativo', info + campo('motivo', 'Motivo', 'required maxlength="300"'), 'recusarOperacao', com);
    if (b.dataset.ativo === 'receber') janela('Registrar recebimento', info + campo('valor_recebido', 'Valor recebido (R$)', `type="number" min="0" step="0.01" required value="${esc(o.valor_ativo)}"`) + campo('recebido_em', 'Data do recebimento', `type="date" required max="${hoje()}" value="${hoje()}"`), 'receberOperacao', com);
  }
  if (b.dataset.novo === 'andamento') janela('Novo andamento', campo('data', 'Data', `type="date" required value="${hoje()}"`) + campo('titulo', 'O que aconteceu', 'required maxlength="80"') + campo('detalhe', 'Detalhe (opcional)', 'maxlength="300"') + campo('proximo_passo', 'Novo próximo passo (se mudou)', 'maxlength="80"') + campo('prazo', 'Novo prazo (se mudou)', 'type="date"'), 'novoAndamento', (f) => ({ ...f, processo_id: location.hash.split('/')[1] }));
});
addEventListener('keydown', (e) => { if (e.key === 'Escape' && $('.folha:not([hidden])')) abrirFolha(''); });
addEventListener('hashchange', () => { desenhar(); scrollTo(0, 0); });
(async () => {
  if (!SERVICO || !sessao) return telaEntrar();
  $('#app').innerHTML = '<p class="vazio">Carregando os dados da planilha...</p>';
  try { D = (await chamar('dados')).dados; desenhar(); } catch (e) { if (sessao) telaEntrar(e.message); }
})();
