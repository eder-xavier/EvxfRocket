# 01 — Plano de Implementação do Evxf Rocket IDE

> Status: **implementado** (v0.1). Este documento registra o plano original e os critérios usados.

> Ferramenta web (estática, hospedável no GitHub Pages) para **modelar, visualizar (2D/3D) e simular** mini foguetes amadores.

## 1. Objetivos

| # | Objetivo | Resultado esperado |
|---|----------|--------------------|
| O1 | Modelar a estrutura completa do foguete | Coifa, corpos (tubos, garrafas PET), transições, aletas, tubo-motor, anéis de centragem, massas (eletrônica/lastro), recuperação (paraquedas, fita, **rotor de autorrotação**), guia de lançamento |
| O2 | Escolher materiais e personalização | Banco de materiais (filamentos 3D, PET, PVC, papelão, balsa, polionda, compensado…), cores por componente, acabamento superficial |
| O3 | Modelar a propulsão | Motores comerciais (Estes), **motores caseiros de açúcar** (KNSB, KNSU, KNDX) com balística interna, **foguete de água/ar comprimido**, importação de curvas `.eng` (RASP) |
| O4 | Visualizar | Vista 2D (perfil + corte interno + CG/CP) e vista 3D (Three.js, modo raio‑X, rotor dobrado/aberto) |
| O5 | Simular voo | Ângulo, base/trilho, vento, local → apogeu, velocidade, alcance, eventos, gráficos |
| O6 | Gerenciar projetos | Vários projetos salvos no navegador (localStorage), exportação/importação como `.rocket.js`, `.rocket.ts` ou `.json` (inclusive colando o texto) |
| O7 | Documentação | Pasta `docs/` com arquitetura, física, propulsão, materiais, segurança e o projeto de referência |
| O8 | Projeto-teste | Foguete PET + KNSB + rotor de autorrotação (“Evxf‑01”), usado para testar os limites do software |

## 2. Decisões de tecnologia

| Tema | Decisão | Motivo |
|------|---------|--------|
| Linguagem | **JavaScript ES Modules** com anotações JSDoc | Roda direto no GitHub Pages sem etapa de build; JSDoc dá tipagem no editor. Migração para TypeScript é possível depois (ver §6). |
| 3D | **Three.js r170** via `importmap`, cópia local em `vendor/three` | Sem bundler nem CDN; `OrbitControls` dos addons |
| 2D | **SVG** gerado em JS | Nítido em qualquer zoom, fácil de tornar clicável |
| Gráficos | Módulo próprio em `<canvas>` | Zero dependências, leve |
| Persistência | `localStorage` | Funciona em site estático; cada navegador tem seus projetos |
| Testes | `node --test` (sem dependências) | Os módulos de física são puros e rodam no Node |
| Hospedagem | GitHub Pages (raiz do branch `main`) + `.nojekyll` | Simples |

## 3. Fases e entregas

### Fase 0 — Fundação
- Estrutura de pastas, `index.html`, CSS em camadas (variáveis, base, layout, componentes, vistas).
- Núcleo: barramento de eventos, *store* com desfazer/refazer, utilitários de unidades e matemática.

### Fase 1 — Modelo de dados
- Esquema do projeto (`format`, `version`, `rocket`, `propulsion`, `simulation`).
- Fábricas de componentes com valores padrão e **metadados de campos** (o editor de propriedades é gerado automaticamente a partir deles).
- Migração de versões de arquivo.

### Fase 2 — Bancos de dados
- Materiais (densidade, resistência, temperatura máx., rugosidade).
- Motores Estes (curvas aproximadas) + motores personalizados `.eng`.
- Propelentes de açúcar (Nakka): densidade, c*, k, leis de queima por faixa de pressão.
- Garrafas PET (600 mL, 1,5 L, 2 L…), bases de lançamento.

### Fase 3 — Física
- Geometria de corpos de revolução (perfis de coifa, volume, área molhada, centroide).
- Massa e CG de cada componente.
- Aerodinâmica: **Barrowman** (CP, estabilidade) e arrasto por componentes (atrito, base, pressão, bordas).
- Propulsão: balística interna de grãos BATES, bocal isentrópico, verificação estrutural do invólucro; modelo de foguete de água.
- Voo: RK4 em 2D (alcance × altitude), fase no trilho, vento, eventos (queima, apogeu, ejeção, abertura, pouso), recuperação.

### Fase 4 — Interface
- Aba **Projeto**: árvore de componentes, vista 2D/3D, painel de propriedades.
- Aba **Propulsão**: seleção/projeto do motor, curvas de empuxo e pressão, alertas de segurança.
- Aba **Simulação**: configuração de lançamento, resultados, gráficos, trajetória.
- Aba **Projetos**: criar, duplicar, renomear, excluir, exportar/importar, exemplos.
- Barra de status com massa, CG, CP, margem de estabilidade.

### Fase 5 — Validação
- Testes automáticos de física (`npm test`).
- Verificação manual no navegador (exemplos carregam, simulação roda, 3D renderiza).

### Fase 6 — Projeto de referência Evxf‑01
- Modelagem completa no software, iterações de projeto, documento `docs/08-projeto-evxf01-pet-rotor.md`.
- Lista de melhorias descobertas (backlog).

## 3.1 Requisitos não funcionais

| Requisito | Como é atendido |
|-----------|-----------------|
| **Usabilidade** (10 heurísticas de Nielsen) | Ver tabela em [02-arquitetura.md §6](02-arquitetura.md#6-interface-e-usabilidade) |
| **Identidade visual** | Helvetica; paleta azul espacial (`#0B1D3A`…`#3B7BF6`) + cinza claro (`#F3F5F8`…`#C9D1DC`) em `css/variables.css` |
| **Responsividade** | Grade de 3 colunas ≥ 1280 px, 2 colunas ≥ 720 px, 1 coluna em celular; vistas e gráficos com `ResizeObserver` |
| **Desempenho** | Análise agrupada por quadro (`requestAnimationFrame`), Three.js carregado sob demanda e renderização 3D só quando algo muda, curvas de motor em cache, simulação ≈ 30 ms, painéis ocultos não redesenham |
| **Comunicabilidade** | Termos do foguetemodelismo, unidades visíveis em todo campo, dicas “?”, alertas com causa + correção, cores semânticas consistentes, eventos do voo narrados |
| **Acessibilidade** | Navegação por teclado (abas, árvore, menus), foco visível, `aria-*`, contraste AA, `prefers-reduced-motion` |

## 4. Critérios de aceite
1. Abrir `index.html` via servidor estático (ou GitHub Pages) sem build.
2. Criar um foguete do zero, mudar materiais/cores e ver 2D e 3D atualizarem.
3. Selecionar motor Estes **ou** projetar motor de açúcar e ver curva de empuxo.
4. Simular e obter apogeu, alcance e gráficos.
5. Exportar o projeto como `.rocket.js`, apagar e reimportar colando o texto.
6. `npm test` passa.

## 5. Riscos e mitigação
| Risco | Mitigação |
|-------|-----------|
| Dados de motores comerciais aproximados | Rotulados como aproximados; importação `.eng` do thrustcurve.org |
| Modelo 3-DOF não captura instabilidade | Alerta explícito quando margem < 1 cal; resultados marcados como não confiáveis |
| Leis de queima de açúcar variam com o preparo | Parâmetros editáveis (densidade relativa, eficiências) e documentação das fontes |
| Usuário construir motor inseguro | Verificação de fator de segurança do invólucro, alertas para PVC, documento de segurança |

## 6. Evolução futura (backlog)

Backlog detalhado e limitações encontradas ao modelar o Evxf‑01: [11-backlog-e-limitacoes.md](11-backlog-e-limitacoes.md).

- Simulação 6-DOF (atitude, cata-vento dinâmico, rotação do rotor).
- Monte Carlo (dispersão de pouso).
- Multi-estágios e clusters.
- Aletas de forma livre e editor gráfico de perfil.
- Exportação de STL das peças para impressão 3D.
- Migração para TypeScript com Vite + GitHub Actions (o código já é modular para isso).
