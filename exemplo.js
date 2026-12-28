// Dados fictícios da demonstração. Os mesmos dados iniciam a planilha.
function somaMeses(iso, m) {
  const [a, b, d] = iso.split('-').map(Number);
  const t = a * 12 + b - 1 + m, ano = Math.floor(t / 12), mes = t % 12;
  const dia = Math.min(d, new Date(Date.UTC(ano, mes + 1, 0)).getUTCDate());
  return [ano, String(mes + 1).padStart(2, '0'), String(dia).padStart(2, '0')].join('-');
}
function valoresParcelas(valor, taxa, n) {
  const p = Math.round(100 * (taxa ? valor * taxa / (1 - Math.pow(1 + taxa, -n)) : valor / n)) / 100;
  return Array(n).fill(p);
}
function dadosExemplo() {
  const id = (p, i) => p + '-' + String(i + 1).padStart(4, '0');
  const clientes = ['Sérgio Lopes', 'Mercadinho Boa Vista', 'Antônio Ferreira', 'Patrícia Nunes', 'Lúcia Moreira', 'Joana Pires', 'Paulo Henrique Lima', 'Marta Albuquerque', 'Construtora Litoral', 'Família Andrade', 'Beatriz Rocha', 'Rosana Melo', 'Edson Barros', 'Vera Cunha', 'Cícero Dantas'].map((nome, i) => ({ id: id('CLI', i), nome, telefone: '', email: '' }));
  const consultores = ['Rafaela', 'Diego', 'Camila'].map((nome, i) => ({ id: id('CON', i), nome, ativo: 'sim' }));
  const cli = (n) => clientes.find((c) => c.nome === n).id, con = (n) => consultores.find((c) => c.nome === n).id;
  const parcelas = [];
  const contratos = [
    ['Sérgio Lopes', 'Diego', 12000, 12, 3, '2026-11-20'], ['Mercadinho Boa Vista', 'Rafaela', 20000, 18, 2, '2026-12-15'],
    ['Antônio Ferreira', 'Rafaela', 8000, 12, 4, '2026-12-28'], ['Patrícia Nunes', 'Camila', 6500, 8, 1, '2026-12-30'],
    ['Lúcia Moreira', 'Diego', 5000, 10, 7, '2027-01-05'], ['Joana Pires', 'Camila', 3500, 6, 5, '2027-01-11']
  ].map(([c, q, valor, n, pagas, prox], i) => {
    const primeiro = somaMeses(prox, -pagas), k = id('CTR', i);
    valoresParcelas(valor, 0.03, n).forEach((v, j) => {
      const venc = somaMeses(primeiro, j);
      parcelas.push({ id: id('PAR', parcelas.length), contrato_id: k, numero: j + 1, vencimento: venc, valor: v, pago_em: j < pagas ? venc : '' });
    });
    return { id: k, cliente_id: cli(c), consultor_id: con(q), valor, taxa_mensal: 0.03, parcelas: n, primeiro_vencimento: primeiro, criado_em: somaMeses(primeiro, -1) };
  });
  const processos = [
    ['Paulo Henrique Lima', 'Criminal', 'Resposta à acusação', '2026-12-28', 'Dr. Renato', 'Réu preso: o prazo corre no recesso.'],
    ['Marta Albuquerque', 'Cível', 'Contestação', '2027-01-22', 'Dra. Helena', ''],
    ['Construtora Litoral', 'Trabalhista', 'Audiência', '2027-01-26', 'Dr. Renato', ''],
    ['Família Andrade', 'Família', 'Manifestação', '2027-01-29', 'Dra. Helena', ''],
    ['Beatriz Rocha', 'Previdenciário', 'Perícia', '2027-02-03', 'Dra. Helena', '']
  ].map(([c, area, passo, prazo, adv, obs], i) => ({ id: id('PRO', i), cliente_id: cli(c), numero: '', area, proximo_passo: passo, prazo, advogado: adv, observacao: obs, situacao: 'ativo' }));
  const ativos = [
    ['Rosana Melo', 'RPV previdenciária', 'INSS', 28000, '2026-12-14 09:20', 'comprado', 23800, '', '2027-02-20'],
    ['Edson Barros', 'Acordo trabalhista', 'Transportes Aurora', 42000, '2026-12-16 14:05', 'comprado', 33600, 'INV-0001', '2027-05-10'],
    ['Vera Cunha', 'Acordo cível', 'Seguradora Horizonte', 15000, '2026-12-22 16:00', 'em análise', '', '', ''],
    ['Cícero Dantas', 'RPV previdenciária', 'INSS', 19500, '2026-10-05 10:30', 'recebido', 16900, '', '2026-12-15', 19500, '2026-12-10']
  ].map(([c, tipo, devedor, valor_ativo, entrada_em, situacao, valor_compra, investidor_id, previsao, valor_recebido = '', recebido_em = ''], i) => ({ id: id('ATV', i), cliente_id: cli(c), tipo, numero: '', devedor, valor_ativo, entrada_em, situacao, valor_compra, modalidade: !valor_compra ? '' : investidor_id ? 'intermediação' : 'compra direta', investidor_id, previsao, valor_recebido, recebido_em, observacao: '' }));
  const m = 'PRO-0002';
  return {
    clientes, consultores, contratos, parcelas, processos, ativos,
    investidores: [{ id: 'INV-0001', nome: 'Henrique Prado', telefone: '', email: '', ativo: 'sim' }],
    andamentos: [['2026-12-10', 'Processo cadastrado', 'Procuração assinada'], ['2026-12-14', 'Citação', 'Cliente foi citada'], ['2026-12-18', 'Documentos recebidos', 'Contrato e comprovantes enviados pela cliente']].map(([data, titulo, detalhe], i) => ({ id: id('AND', i), processo_id: m, data, titulo, detalhe })),
    honorarios: [0, 1, 2, 3].map((i) => ({ id: id('HON', i), processo_id: m, numero: i + 1, vencimento: somaMeses('2026-12-10', i), valor: 1500, pago_em: i ? '' : '2026-12-10' })),
    documentos: [['Procuração', '2026-12-10'], ['Contrato', '2026-12-18'], ['Comprovantes', '2026-12-18']].map(([nome, data], i) => ({ id: id('DOC', i), processo_id: m, nome, data, link: '' })),
    config: { participacao: 0.03, regra_participacao: 'a definir' }
  };
}
if (typeof module !== 'undefined') module.exports = { dadosExemplo, somaMeses, valoresParcelas };
