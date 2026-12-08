# 07 — Guia de uso

## Primeiros passos
1. Abra o site (GitHub Pages) ou rode localmente (ver [10-deploy-github-pages.md](10-deploy-github-pages.md)).
2. Na primeira visita o exemplo **Evxf‑01** é aberto. Pressione **F1** a qualquer momento para ajuda e atalhos.
3. **Idioma**: escolha Português, English ou Français no cabeçalho (a página recarrega no idioma escolhido). Um link com `?lang=en` ou `?lang=fr` abre direto no idioma.

## Aba 1 — Projeto
- **Inventário (esquerda)**: mais de 75 peças em 7 categorias (Estrutura, Aerodinâmica, Propulsão, Recuperação, Eletrônica, Carga útil, Fixações), com busca e filtros.
  - **Arraste** um cartão para a vista 2D, a vista 3D ou a árvore. Um marcador mostra onde a peça vai entrar (e por que não pode, quando for o caso). No celular, toque e segure. **Esc** cancela.
  - **Clique** num cartão para adicioná-lo perto do item selecionado. Um aviso permite desfazer.
- **Montagem (esquerda)**: a árvore de componentes.
- **Árvore**: o primeiro item é o foguete completo (nome, acabamento, fator de Cd, descrição). Abaixo, os componentes externos na ordem da ponta para a cauda e, recuados, seus componentes internos.
  - Passe o mouse sobre um item: ↑ ↓ (reordenar), ⧉ (duplicar), ✕ (excluir — pede confirmação e pode ser desfeito).
  - Teclado: ↑/↓ navega, **Del** exclui.
  - Arraste itens da árvore para reordenar ou mudar de compartimento.
- **Vistas**: 2D (perfil com cotas, CG, CP e vista traseira), 3D (arraste para girar, roda para zoom, **duplo clique numa peça para aproximar**) ou **Dividido**. *Interior/raio‑X* mostra os internos; *Recuperação aberta* abre o rotor (que gira no 3D) ou o paraquedas. Clique numa peça para editá-la. Na vista 2D, arraste a peça selecionada para mudar sua posição.
- **Informações da peça**: passe o mouse sobre qualquer peça (2D ou 3D) para ver o nome, a subpeça e o material. Com *Interior/raio‑X* ligado, **clique** para abrir a ficha: o que é a peça ou subpeça (por exemplo, o bocal, o pino da dobradiça, o laço de náilon), o material (densidade, temperatura máxima e observações), a massa, a posição e o diâmetro. No raio‑X o clique atravessa as cascas transparentes e pega o que está dentro; clicar no motor mostra designação, impulso, tempo de queima e dimensões. Feche com ×.
- **Girar na vista 2D**: use ⟲/⟳ (15° por clique), arraste o fundo da vista para os lados ou arraste a vista traseira (canto superior direito) em círculo. O número entre os botões mostra o ângulo; clique nele para voltar a 0°. O botão ⇅/⇄ põe o foguete de pé ou o deita. O ângulo e a orientação ficam salvos no navegador.
- **Peças 3D realistas**: cada material tem textura própria no 3D (linhas de camada da impressão, espiral do tubo kraft, veios da madeira, canais do polionda, trama da fibra, metal escovado).
- **Modelos de massa**: as massas têm um campo *Modelo 3D* (Arduino Nano, BMP280, ESP32, GPS, LoRa, MOSFET, LiPo, 9 V, 18650, servo, fio de queima, olhal, elo, cordão…) que define a forma na vista 3D sem mudar a massa. Com raio‑X, a fiação vai de cada atuador, sensor ou bateria até o computador de voo, e o motor aparece em corte (grãos, núcleo, bocal e ignitor).
- **Rotor**: além das pás, escolha o *formato da pá*, a *dobradiça* (impressa com pino ou fita), a *abertura* (elástico, mola de torção ou só o vento) e a *trava na subida* (laço de náilon com fio de queima ou pinos de servo). No 3D aparecem a base da dobradiça, o pino, os elásticos, o berço das pontas e o laço de náilon; com *Recuperação aberta*, a linha aparece cortada.
- **Ponta do motor e retenção**: no tubo-motor, *Retenção do motor* escolhe atrito (fita crepe), gancho metálico, fita envolvendo motor e tubo ou tampa rosqueada. A vista 2D e a 3D mostram a ponta do motor que sai da cauda (carcaça, face do bocal e fios do ignitor), mesmo sem raio‑X; com raio‑X o motor aparece em corte (tampão, grãos, inibidor, bocal De Laval, ignitor).
- **Fixações**: a categoria *Fixações* do inventário traz parafusos, rebites, barras roscadas, espaçadores, fita de emenda, junta de epóxi, abraçadeiras e velcro. Cada uma tem quantidade (distribuída em volta do corpo), diâmetro/largura, comprimento, ângulo, material e a opção *Somar a massa ao foguete*. Nas aletas, *Fixação no corpo* escolhe superfície, fendas (fin-can) ou através da parede (TTW, com a aba até o tubo-motor) e o *Filete de cola*; nas massas, *Fixação* desenha trenó, abraçadeiras, velcro, parafusos, cola ou espuma.
- **Lista de materiais**: o botão *Lista de materiais* (barra das vistas) lista tudo o que é preciso para construir o foguete, com quantidades: peças, garrafas, chapas e filamento (com margem de perda), eletrônica, parafusos e porcas, fitas, epóxi, fios e, para o motor caseiro, KNO₃, sorbitol, bentonita e tubo. Marque o que já comprou (fica salvo por projeto), copie como texto, baixe em CSV (planilha) ou imprima.
- **Propriedades (direita)**: campos com unidade; “?” mostra dicas; valores inválidos ficam vermelhos e não são aplicados. “Avançado” guarda opções menos usadas. “Massa medida” sobrepõe o cálculo.
- **Garrafa PET**: no corpo, escolha um preset (600 mL, 2 L…) para preencher Ø, parede e material.
- **Barra inferior**: massa, CG, CP, estabilidade, comprimento, motor, empuxo/peso e o botão de verificações (verde/amarelo/vermelho).

## Aba 2 — Propulsão
- **Comercial**: escolha motor e retardo; *Importar .eng* adiciona motores do ThrustCurve.org.
- **Açúcar (KN)**: propelente, grãos BATES, invólucro, bocal, tampão, ignição e retardo opcional. À direita: designação, impulso, pressão, Kn, fator de segurança, curva de empuxo/pressão, verificações e formulação (gramas de cada ingrediente).
- **Água/ar**: volume da garrafa, água, pressão e bocal.
- *Exportar .eng* leva a curva para outros simuladores.

## Aba 3 — Simulação
- Escolha a base (preenche o comprimento da guia), ângulo, vento, temperatura e altitude do local.
- **Simular voo** (Ctrl+Enter). Resultados: apogeu, alcance, velocidades, aceleração, saída da base, estabilidade, descida, tempo de voo, retardo ideal, gráficos (altitude/velocidade, trajetória, aceleração/empuxo, Mach/Cd/massa), eventos e avisos.
- **Comparar ângulos** simula 0–30° e destaca o ângulo que pousa mais perto da base.
- Se você mudar o projeto, aparece “Simular novamente”.

## Aba 4 — Projetos
- Projetos ficam **no seu navegador** (cada pessoa/navegador tem os seus). Salvamento automático; Ctrl+S força.
- **Novo**, **Abrir**, **Duplicar**, **Exportar** (.rocket.js, .rocket.ts, .json ou copiar texto), **Excluir**.
- **Importar**: arraste um arquivo, escolha-o ou **cole o texto**. O conteúdo é validado antes (mensagem verde/vermelha) e nunca é executado.
- **Exemplos**: Evxf‑01, Evxf‑01T, mini foguete 18 mm (C6), foguete de água 2 L.

## Atalhos
| Tecla | Ação |
|-------|------|
| Ctrl+S | Salvar |
| Ctrl+Z / Ctrl+Y | Desfazer / refazer |
| Ctrl+Enter | Simular |
| Alt+1…4 | Trocar aba |
| ← / → (na barra de abas) | Navegar abas |
| F1 | Ajuda |
| Esc | Fechar diálogo |

## Dicas de projeto
- Margem baixa? Aumente/enflechar aletas, alongue o corpo ou ponha massa na coifa.
- Saída da base lenta? Haste mais longa ou motor com maior empuxo inicial.
- Descida rápida? Aumente o paraquedas/rotor; deriva grande? Fita ou abertura em altitude menor.
