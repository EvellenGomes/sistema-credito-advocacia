// Liga os {{valores}} e as listas do HTML ao estado de cada tela.
class DCLogic {
  constructor(props) { this.props = props || {}; this.state = {}; }
  setState(parte) { Object.assign(this.state, parte); this.atualizar(); }
}
function iniciar(Tela) {
  const tela = new Tela({});
  const pega = (dados, caminho) => caminho.split('.').reduce((o, k) => (o == null ? o : o[k]), dados);
  const troca = (texto, dados) => texto.replace(/\{\{([\w.]+)\}\}/g, (_, c) => String(pega(dados, c)));
  // Devolve uma função que redesenha o trecho com novos dados.
  function ligar(no) {
    const acoes = [];
    if (no.nodeType === 3) {
      const t = no.data;
      if (t.includes('{{')) acoes.push((d) => { no.data = troca(t, d); });
    } else if (no.nodeName === 'TEMPLATE') {
      const itens = [];
      acoes.push((d) => {
        const lista = pega(d, no.dataset.list);
        while (itens.length > lista.length) itens.pop().nos.forEach((n) => n.remove());
        while (itens.length < lista.length) {
          const nos = [...no.content.cloneNode(true).childNodes];
          no.parentNode.append(...nos);
          itens.push({ nos, redesenhar: nos.map(ligar) });
        }
        itens.forEach((it, i) => it.redesenhar.forEach((f) => f({ ...d, [no.dataset.as]: lista[i] })));
      });
    } else if (no.nodeType === 1) {
      let atual;
      for (const a of [...no.attributes]) {
        if (a.name === 'data-onclick' || a.name === 'data-oninput') {
          no.addEventListener(a.name.slice(7), (e) => pega(atual, a.value)(e));
        } else if (a.value.includes('{{')) {
          const t = a.value;
          acoes.push((d) => {
            const v = troca(t, d);
            no.setAttribute(a.name, v);
            if (a.name === 'value') no.value = v;
          });
        }
      }
      acoes.push((d) => { atual = d; });
      acoes.push(...[...no.childNodes].map(ligar));
    }
    return (d) => acoes.forEach((f) => f(d));
  }
  const redesenhar = ligar(document.querySelector('body > div'));
  tela.atualizar = () => redesenhar(tela.renderVals());
  tela.atualizar();
}
