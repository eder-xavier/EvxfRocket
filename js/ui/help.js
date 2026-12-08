import { h } from './dom.js';
import { openModal } from './modal.js';

const SHORTCUTS = [
  ['Ctrl + S', 'Salvar no navegador'], ['Ctrl + Z / Ctrl + Y', 'Desfazer / refazer'], ['Ctrl + Enter', 'Simular voo'],
  ['Alt + 1…4', 'Trocar de aba'], ['Del', 'Excluir componente selecionado (na árvore)'], ['↑ / ↓', 'Navegar na árvore'], ['F1', 'Esta ajuda'], ['Esc', 'Fechar diálogos'],
];

export function openHelp() {
  openModal({
    title: 'Ajuda — Evxf Rocket IDE', wide: true,
    body: h('div', {},
      h('h4', {}, 'Fluxo de trabalho'),
      h('ol', { class: 'small' },
        h('li', {}, h('strong', {}, 'Projeto: '), 'arraste peças do Inventário (por categoria) para a vista 2D/3D, ou clique para adicionar. Na Montagem, arraste para reordenar. Clique numa peça para editar; arraste uma peça interna selecionada no 2D para mudar sua posição.'),
        h('li', {}, h('strong', {}, 'Propulsão: '), 'escolha um motor comercial, projete um motor de açúcar (KNSB/KNDX/KNSU) ou configure um foguete de água.'),
        h('li', {}, h('strong', {}, 'Simulação: '), 'defina base, ângulo e vento e simule. Veja apogeu, alcance, velocidade de saída da base e a descida.'),
        h('li', {}, h('strong', {}, 'Projetos: '), 'salve vários projetos no navegador, exporte como .rocket.js/.ts/.json e importe colando o texto.')),
      h('h4', {}, 'Leitura rápida'),
      h('ul', { class: 'small' },
        h('li', {}, h('span', { style: { color: 'var(--cg-color)', fontWeight: 700 } }, '● CG'), ' centro de gravidade; ', h('span', { style: { color: 'var(--cp-color)', fontWeight: 700 } }, '◉ CP'), ' centro de pressão. O CP deve ficar atrás do CG por 1–2 diâmetros (calibres).'),
        h('li', {}, 'Na barra inferior: valor sublinhado pontilhado = atenção; ondulado = corrigir. Clique em “Verificações” para ver os detalhes.'),
        h('li', {}, 'Todo campo com “?” tem uma dica. Valores fora do limite ficam vermelhos e não são aplicados.')),
      h('h4', {}, 'Atalhos'),
      h('table', { class: 'table' }, h('tbody', {}, SHORTCUTS.map(([k, d]) => h('tr', {}, h('td', {}, h('kbd', {}, k)), h('td', {}, d))))),
      h('p', { class: 'small muted', style: { marginTop: '10px' } }, 'Documentação completa na pasta docs/ do repositório. Os resultados são estimativas: valide com testes reais e siga as regras de segurança.')),
    actions: [{ label: 'Entendi', class: 'btn-primary' }],
  });
}
