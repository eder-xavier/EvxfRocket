# 02 — Arquitetura do Evxf Rocket IDE

## 1. Visão geral

O **Evxf Rocket IDE** é uma aplicação **100 % estática** (HTML + CSS + JavaScript ES Modules). Não há servidor: todo o cálculo roda no navegador e os projetos ficam no `localStorage`. Isso permite hospedar no **GitHub Pages** sem build.

```
┌───────────────────────────── index.html ─────────────────────────────┐
│  importmap (three)   css/*.css   <script type="module" js/main.js>   │
└──────────────────────────────────┬───────────────────────────────────┘
                                   │
            ┌──────────────────────┼─────────────────────────┐
            ▼                      ▼                         ▼
       js/ui/* (abas,         js/views/*               js/storage/*
       painéis, forms)   (view2d SVG, view3d Three)  (localStorage, arquivos)
            │                      │                         │
            └──────────┬───────────┴───────────┬─────────────┘
                       ▼                       ▼
                 js/core/store.js  ◄──► js/core/eventBus.js
                 (estado + undo/redo)
                       │
                       ▼
       js/model/* (esquema, fábricas, layout, massa)   js/data/* (bancos)
                       │                                       │
                       └──────────────┬────────────────────────┘
                                      ▼
                     js/physics/* (atmosfera, Barrowman, arrasto,
                     propulsão, balística interna, voo RK4)
```

**Regra de dependência:** `physics` e `model` **não** conhecem DOM; dependem apenas de `data` e `core/mathUtils`. Por isso são testáveis no Node (`tests/`). A UI só conversa com o modelo através do `store`.

## 2. Estrutura de pastas

```
index.html              Página única; importmap aponta para vendor/three
.nojekyll               Desativa Jekyll no GitHub Pages
package.json            Apenas scripts de teste/servidor local
vendor/three/           Three.js r170 (módulo + OrbitControls), sem CDN
assets/starfield.svg    Fundo de estrelas (cabeçalho, vista 3D, miniaturas)
tools/
  serve.py              Servidor local sem cache (npm run serve)
  i18n-extract.mjs      Extrai textos traduzíveis e lista os que faltam por idioma
css/
  variables.css         Design tokens (cores, tipografia, espaçamentos)
  base.css              Reset, tipografia, elementos nativos
  layout.css            Grade da aplicação (header, abas, painéis)
  components.css        Botões, campos, cartões, árvore, modais, toasts
  views.css             Vistas 2D/3D, gráficos, tabelas de resultado
js/
  main.js               Ponto de entrada: cria store, UI e carrega projeto
  core/
    eventBus.js         Pub/sub simples
    store.js            Estado do projeto, desfazer/refazer, autosave
    units.js            Conversão SI ⇄ unidades de exibição (mm, g, bar…)
    mathUtils.js        Interpolação, integração, clamp…
    ids.js              Geração de IDs
  data/
    materials.js        Materiais estruturais e de superfície
    motorsEstes.js      Motores comerciais (curvas aproximadas)
    motorRegistry.js    Junta motores Estes + motores .eng importados
    propellants.js      KNSB, KNSU, KNDX (Nakka)
    launchers.js        Hastes e trilhos
    petBottles.js       Garrafas PET padrão
    catalog.js          Inventário: ~60 peças em 6 categorias + ícones SVG
  model/
    componentTypes.js   Catálogo de tipos + metadados de campos do editor
    factory.js          Criação de componentes/projetos com padrões
    geometry.js         Perfis de coifa, integrais de corpos de revolução
    rocketModel.js      Layout (posições absolutas), massa e CG
    migrate.js          Validação e migração de versões de arquivo
  physics/
    atmosphere.js       Atmosfera padrão (ISA)
    barrowman.js        CP e estabilidade
    drag.js             Coeficiente de arrasto por componentes
    thrustCurve.js      Utilitários de curvas, classe NAR, parser .eng
    solidMotor.js       Balística interna (grãos BATES, bocal, invólucro)
    waterRocket.js      Foguete de água / ar comprimido
    propulsion.js       Resolve o motor do projeto num modelo único
    recovery.js         CdA de paraquedas, fita e rotor
    flightSim.js        Integração RK4 do voo + eventos
    analysis.js         Agrega massa, CG, CP, estabilidade
  storage/
    projectStorage.js   CRUD de projetos no localStorage
    fileFormat.js       Exportar/importar .rocket.js/.rocket.ts/.json
    customMotors.js     Motores .eng do usuário
  ui/
    app.js              Orquestra abas, cabeçalho, análise ao vivo, autosave e atalhos
    dom.js              Helpers de criação de elementos
    formFields.js       Gera formulários a partir de metadados
    componentTree.js    Árvore de componentes + adicionar/remover/mover
    propertyPanel.js    Editor de propriedades do componente selecionado
    designTab.js        Aba Projeto (árvore + vistas + propriedades)
    propulsionTab.js    Aba Propulsão
    simulationTab.js    Aba Simulação
    projectsTab.js      Aba Projetos
    statusBar.js        Massa/CG/CP/estabilidade ao vivo
    chart.js            Gráficos de linha em canvas
    modal.js, toast.js  Diálogos, menus e notificações
    tooltip.js          Dicas acessíveis (hover e foco)
    help.js             Ajuda e lista de atalhos (F1)
    inventoryPanel.js   Inventário com busca, filtros por categoria e cartões arrastáveis
    dragDrop.js         Arrastar e soltar com Pointer Events (mouse, toque longo, Esc cancela)
    placement.js        Decide pai, posição e ordem de uma peça solta no 2D, 3D ou árvore
    partInfoCard.js     Dica ao passar o mouse e ficha da peça/material ao clicar (2D e 3D)
    bomDialog.js        Diálogo da lista de materiais (marcar comprados, copiar, CSV, imprimir)
  i18n/
    i18n.js             t(texto, {params}); a chave é o próprio texto em português
    domTranslate.js     Traduz textos e atributos do DOM fora do português
    en.js, fr.js        Dicionários inglês e francês
  views/
    view2d.js           Desenho SVG (perfil, internos, motor em corte, fixações, CG/CP, cotas);
                        giro em torno do eixo (rolagem) e orientação horizontal/vertical
    view3d.js           Cena Three.js (lathe, extrusões, raio-X, fiação, duplo clique aproxima,
                        seleção que atravessa cascas transparentes)
    parts3d.js          Peças 3D detalhadas: placas, baterias, servo, fio de queima,
                        ferragens, rotor completo (dobradiça, elástico, trava), motor em corte,
                        ponta do motor, retenção, fixações, trenó e raiz das aletas.
                        Cada malha leva userData.part (chave da subpeça) via P()
    textures3d.js       Texturas procedurais por material (camadas de impressão, kraft,
                        madeira, polionda, espuma, fibra, metal escovado, argila)
  data/partInfo.js      Descrição de cada tipo, subpeça e modelo (fichas) e material das subpeças
  model/bom.js          Lista de materiais: peças, matéria-prima (com perdas), eletrônica,
                        fixações e propulsão (KNO₃/sorbitol, bentonita, tubo) a partir do projeto
  examples/             Projetos de exemplo (inclui Evxf-01)
tests/                  Testes de física, formato de arquivo, traduções e peças 3D (node:test)
.claude/launch.json     Servidor local sem cache (python tools/serve.py 8081)
docs/                   Esta documentação
```

## 3. Fluxo de dados

1. O usuário altera um campo → `propertyPanel` chama `store.updateComponent(id, patch)`.
2. O `store` grava um *snapshot* para desfazer (digitações seguidas no mesmo campo viram um único passo), aplica o patch e emite `project:changed`.
3. `app.js` agenda `analyzeRocket()` para o próximo quadro (várias edições no mesmo quadro = um cálculo) e emite `analysis:updated`.
4. Assinantes reagem: vistas 2D/3D redesenham, árvore e barra de status atualizam; painéis de abas ocultas só marcam “sujo” e redesenham ao ficar visíveis. O autosave grava 800 ms após a última edição.
5. A simulação só roda quando o usuário pede (botão ou `Ctrl+Enter`) — é mais cara e evita “piscar” resultados.

Eventos principais (`eventBus`):

| Evento | Carga | Emissor |
|--------|-------|---------|
| `project:loaded` | projeto | store |
| `project:changed` | {reason} | store |
| `selection:changed` | id | store |
| `simulation:done` | resultado | simulationTab |
| `history:changed` | {canUndo, canRedo} | store |
| `analysis:updated` | análise | app (1× por quadro) |
| `saved` | — | autosave |

## 4. Modelo de dados (resumo)

Ver [03-modelo-de-dados.md](03-modelo-de-dados.md). Todos os valores são **SI** (m, kg, s, Pa, graus para ângulos); conversão só na UI.

```js
{
  format: "evxfrocket", version: 1,
  id, name, description, createdAt, updatedAt,
  rocket: { name, finish, components: [ nose, body, transition, ... (cada um com children) ] },
  propulsion: { type: "commercial" | "sugar" | "water", mountId, overhang, commercial, sugar, water },
  simulation: { launcherId, railLength, launchAngle, windSpeed, siteAltitude, temperature, ... }
}
```

## 5. Física (resumo)

Ver [04-fisica-e-simulacao.md](04-fisica-e-simulacao.md) e [05-propulsao.md](05-propulsao.md).
- **Estabilidade:** Barrowman (coifa e transições pela fórmula geral de corpos de revolução; aletas trapezoidais/elípticas com interferência corpo-aleta).
- **Arrasto:** soma de atrito superficial (Reynolds + rugosidade), arrasto de base, pressão da coifa, bordas das aletas, guia de lançamento e pás do rotor dobradas.
- **Voo:** ponto-massa 2D com RK4, empuxo alinhado ao vento relativo (cata-vento ideal), fase no trilho restrita.
- **Motor de açúcar:** regressão de grãos BATES, `Pc = (Kn·ρ·a·c*)^(1/(1-n))` por faixa de pressão, `F = Cf·Pc·At`.

## 6. Interface e usabilidade

### Design system
- **Tipografia:** Helvetica Neue / Helvetica / Arial (pilha de fontes do sistema).
- **Paleta monocromática:** *azul espacial* profundo, inspirado nas imagens de galáxias do James Webb (`#050B22` → `#0B1B47` → `#16317A` → `#2A4C9C`), e *cinza claro* (`#F3F5F8`, `#E4E8EE`, `#C9D1DC`). Sem azul-claro nem verde. Estados (ok/alerta/erro) usam sublinhado pontilhado ou ondulado e um único tom de erro (`#8E2F3F`), não cores chamativas.
- **Estrelas:** `assets/starfield.svg` (com raios de difração como nas fotos do JWST) no cabeçalho, na vista 3D e nas miniaturas.
- Cantos arredondados (6–10 px), sombras suaves, foco visível, transições curtas (150 ms).

### As 10 heurísticas de Nielsen aplicadas

| # | Heurística | Como o Evxf Rocket IDE atende |
|---|------------|--------------------------|
| 1 | Visibilidade do status do sistema | Barra de status ao vivo (massa, CG, CP, margem com sublinhado de alerta); indicador “Salvo/Salvando…”; spinner na simulação; marcador e rótulo de destino ao arrastar peças |
| 2 | Correspondência com o mundo real | Termos de foguetemodelismo (PT/EN/FR); unidades usuais (mm, g, bar); presets de garrafas PET reais; peças 3D com a forma real (placas, baterias, dobradiças, fio de queima) |
| 3 | Controle e liberdade do usuário | Desfazer/refazer (Ctrl+Z / Ctrl+Y), confirmação antes de excluir, duplicar componentes e projetos |
| 4 | Consistência e padrões | Mesma estrutura de formulário em todos os painéis, mesma cor para mesma ação, ícones consistentes |
| 5 | Prevenção de erros | Campos numéricos com limites, validações (aletas maiores que o corpo, garganta maior que o núcleo), alerta para PVC e fator de segurança < 2 |
| 6 | Reconhecer em vez de lembrar | Árvore sempre visível, seleção destacada no 2D/3D e na árvore, rótulos com unidade, dicas (tooltips) |
| 7 | Flexibilidade e eficiência | Atalhos (Ctrl+S, Ctrl+Enter, Del, 1–4 para abas), arrastar do inventário ou clicar para adicionar, duplo clique para aproximar no 3D, exemplos prontos, importação colando texto |
| 8 | Estética e design minimalista | Campos avançados recolhidos em “Avançado”, hierarquia visual clara |
| 9 | Ajudar a reconhecer, diagnosticar e recuperar erros | Mensagens em linguagem simples com a causa e a correção sugerida (“Margem 0,6 cal: aumente as aletas ou adicione massa na coifa”) |
| 10 | Ajuda e documentação | Botão “?” com guia rápido, link para `docs/`, dicas contextuais |

## 7. Persistência e formato de arquivo

- `localStorage["evxf:index"]` → lista `{id, name, updatedAt}`.
- `localStorage["evxf:project:<id>"]` → JSON do projeto.
- Exportação `.rocket.js`: `export default { ...json... };` — importação **não usa `eval`**: extrai o objeto entre o primeiro `{` e o último `}` e faz `JSON.parse`, por segurança.
- `.rocket.ts`: `const project = {...}; export default project;` (mesma leitura).

## 8. Deploy

Ver [10-deploy-github-pages.md](10-deploy-github-pages.md). Settings → Pages → *Deploy from a branch* → `main` / `(root)`.

## 9. Extensibilidade

- **Novo tipo de componente:** adicionar entrada em `componentTypes.js` (campos + padrões), tratar massa em `rocketModel.js`, aerodinâmica em `barrowman.js`/`drag.js` (se externo) e desenho em `view2d.js`/`view3d.js`.
- **Nova peça no inventário:** entrada em `data/catalog.js` (categoria, ícone, `make(ctx)`). Se for uma massa com forma própria, acrescente o modelo em `MASS_VARIANTS` e um `case` em `buildMass` (`views/parts3d.js`).
- **Nova subpeça desenhada:** envolva a malha com `P(malha, 'chave')` (3D) ou `part('chave', …)` (2D) e escreva a ficha em `data/partInfo.js` (`PART_INFO`, e `SUBPART_MATERIAL` se tiver material próprio). O teste `tests/fixings-bom.test.js` falha se faltar a ficha.
- **Nova fixação:** acrescente o `kind` no campo do tipo `fastener` (`componentTypes.js`), a massa em `fastenerMass` e o comprimento em `fastenerLength` (`rocketModel.js`), o desenho em `buildFastener` (3D) e `drawFastener` (2D) e a linha da lista de materiais em `fastenerItems` (`model/bom.js`).
- **Novo material:** entrada em `data/materials.js` (densidade, temperatura, `uses`) e, para a textura 3D, a família em `FAMILY` (`views/textures3d.js`).
- **Novo texto na interface:** escreva em português com `t('…')` e rode `node tools/i18n-extract.mjs --missing en` (e `fr`) para listar o que traduzir; o teste `tests/i18n.test.js` falha se faltar.
- **Novo propelente:** entrada em `propellants.js` com densidade, c*, k e lei de queima.
- **Novo motor comercial:** entrada em `motorsEstes.js` ou importação `.eng` pelo usuário.
