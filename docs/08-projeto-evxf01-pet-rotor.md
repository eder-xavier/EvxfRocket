# 08 — Projeto Evxf‑01: garrafa PET + motor KNSB + rotor de autorrotação

> Projeto de referência criado **dentro** do Evxf Rocket IDE para testar os limites do software.
> Abra em *Projetos → Exemplos → Evxf‑01* (ou *Evxf‑01T* para a versão de teste com motor Estes).
> Todos os números abaixo saem do próprio app (v0.1) — refaça a simulação com as massas reais das suas peças.

⚠️ **Leia [09-seguranca.md](09-seguranca.md) antes de construir qualquer motor.** Motores caseiros podem explodir; no Brasil o nitrato de potássio é produto controlado e lançamentos devem respeitar o espaço aéreo.

---

## 1. Requisitos
1. Corpo à base de garrafa PET.
2. Coifa e aletas com materiais fáceis de conseguir.
3. Motor sólido KNO₃ + açúcar (proporções, medidas do motor).
4. No apogeu, abrir um mecanismo retrátil aerodinâmico para descer **girando** (autorrotação), sem cair desgovernado.

## 2. Decisões de projeto (e por quê)

### 2.1 O motor passa pela boca da garrafa? — Não.
O gargalo PCO 1881 tem furo de **≈ 21,7 mm**. Um motor que passe por ali teria Ø externo ≤ 21 mm → grão de ~15 mm → só ~12 g de propelente, e o gargalo não centraliza nem aguenta o empuxo com segurança. Além disso, **PVC com tampa (cap) não é recomendado** como invólucro: o PVC é frágil, estilhaça em fragmentos e amolece a ~60 °C (o app marca isso como erro).

**Solução adotada:** cortar o **fundo** da garrafa e encaixar uma **cauda impressa (fin-can)** que segura um **tubo-motor** com dois anéis de centragem. O gargalo fica para a frente, escondido dentro do colar do rotor/coifa (a tampa da garrafa pode ser colada na coifa para rosquear).

### 2.2 Primeira versão foi instável — o software pegou
| Iteração | Mudança | Margem (decolagem) | Observação |
|----------|---------|--------------------|------------|
| v0 | 1 garrafa 600 mL, aletas 90/40/70 mm, anéis PETG 4 mm | **0,37 cal** ❌ | Foguete curto (L/D 5,8) e cauda pesada |
| v1 | Aletas maiores (até 130 mm de raiz) | 0,47–0,66 | Aletas sozinhas não resolvem |
| v2 | **2 garrafas emendadas**, coifa 150 mm, **aletas enflechadas** (bordo de fuga além da cauda), anéis de compensado | **1,23 cal** ✅ (1,58 na queima) | Escolhida |
| v3 | Parede do invólucro 2,5 → 3,0 mm | — | Fator de segurança 2,9 → 3,5 |

## 3. Configuração final

| # | Componente | Material | Dimensões | Massa |
|---|-----------|----------|-----------|-------|
| 1 | Coifa ogival | PETG, parede 1,2 mm | 150 × Ø66 mm, ombro 20 mm | 37 g |
| 1a | Altímetro (Arduino Nano + BMP280 + MOSFET) | — | 45 × 22 mm | 16 g |
| 1b | Bateria LiPo 1S 300 mAh + chave | — | — | 11 g |
| 2 | Colar do rotor (dobradiças) | PETG 1,6 mm | 30 × Ø66 mm | 12 g |
| 2a | Rotor: 3 pás | Polionda 2 mm | 180 × 40 mm cada, passo −6°, abertura 85° | 16 g (com mecanismo) |
| 2b | Trava por fio de queima | nicromo + linha de nylon | — | 3 g |
| 3 | Corpo: 2 garrafas PET 600 mL emendadas | PET | 260 × Ø66 mm | 22 g |
| 3a | Luva de emenda | PETG 1 mm | 40 mm | 10 g |
| 4 | Cauda / fin-can | PETG 1,2 mm | 95 × Ø66 mm | 30 g |
| 4a | Tubo-motor | papelão kraft | Ø31 × 1,25 × 100 mm | 9 g |
| 4b | 2 anéis de centragem | compensado 3 mm | Ø int. 31 mm | 2 × 4,6 g |
| 4c | 3 aletas trapezoidais enflechadas | **polionda 3 mm** | raiz 100, ponta 55, altura 80, enflechamento 100 mm | 9,5 g |
| 4d | Guia de lançamento | canudo rígido PP | Ø6,5 × 50 mm (haste 5 mm) | 0,4 g |
| — | **Motor KNSB** | ver §4 | Ø28 × 100 mm | 68,5 g |

**Total na decolagem ≈ 255 g** · comprimento 535 mm · CG 335 mm · CP 416 mm da ponta.

**Como as peças ficam presas** (todas editáveis no IDE; a massa delas já está nas massas acima, por isso estão com *Somar a massa ao foguete* desmarcado):
- Coifa ↔ colar: 3 parafusos M3 × 6 mm com porca, a 120°.
- Emenda das garrafas: luva de PETG por dentro + 2 voltas de fita isolante por fora.
- Garrafa ↔ fin-can: junta de epóxi.
- Aletas: encaixadas em fendas do fin-can impresso e coladas.
- Motor: 3 voltas de fita isolante envolvendo motor e tubo-motor.
- Eletrônica num trenó de compensado com 2 barras roscadas M3; bateria com 2 abraçadeiras; fio de queima com 2 parafusos M2 na parede do colar.

Alternativas de material: aletas de **balsa 3 mm** (mais leves e aerodinâmicas, com bordo arredondado) ou **PETG impresso** integrado à cauda (≈ +20 g na cauda — reduz a margem; o app mostra o efeito na hora).

## 4. Motor KNSB (E39)

### Propelente
- **KNSB 65/35**: 65 % nitrato de potássio + 35 % sorbitol (em massa). Nada mais é necessário. (1 % de Fe₂O₃ é um aditivo conhecido para acelerar a queima — não use no primeiro motor: muda a curva e não está modelado.)
- Massa nos grãos: **33,1 g** → preparar ≈ **38 g** (+15 % de perdas): **24,7 g de KNO₃ + 13,3 g de sorbitol**.
- Densidade considerada: 95 % da ideal (1,75 g/cm³). Se seus grãos ficarem mais leves, ajuste “Densidade relativa”.

### Geometria
| Item | Valor |
|------|-------|
| Grãos BATES | **2 grãos**, Ø ext. 21 mm, núcleo 8 mm, 32 mm cada, superfície externa inibida (moldados num tubo de papel), faces livres |
| Invólucro | tubo de **papelão kraft espiralado**, Ø int. 22 mm, **parede 3 mm**, 100 mm |
| Bocal | **bentonita prensada**, De Laval: garganta **5,2 mm**, saída 11 mm (ε = 4,5), 16 mm de comprimento |
| Tampão dianteiro | bentonita, 12 mm |
| Ignição | skib/e-match elétrico pela garganta, caixa de lançamento com chave de segurança a ≥ 10 m |

### Desempenho calculado
| Grandeza | Valor |
|----------|-------|
| Impulso total | **34,2 N·s (classe E)** |
| Tempo de queima | 0,88 s |
| Empuxo médio / máximo | 38,7 N / 42,4 N (curva quase neutra) |
| Isp entregue | ≈ 105 s |
| Kn inicial / máximo | 132 / 144 |
| Pressão máxima | **1,66 MPa (16,6 bar)** |
| Razão porta/garganta | 2,37 |
| Tensão na parede / fator de segurança | 5,7 MPa / **3,5** (assumindo kraft ≈ 20 MPa — **teste o seu tubo**) |
| Massa do motor | 68,5 g |

> Por que papelão e não PVC? Em baixa pressão (≤ 2 MPa) o tubo de papel com bocal de bentonita é o arranjo clássico de mini motores: se falhar, rasga em vez de estilhaçar.

## 5. Recuperação por rotor de autorrotação

### Princípio
Três pás articuladas no **colar logo atrás da coifa** viajam **dobradas ao longo do corpo** na subida (pouco arrasto). No apogeu, a trava é liberada, elásticos abrem as pás até um batente a **85°** (leve diedro, mais estável) e o passo negativo (≈ −6°) faz o rotor **girar sozinho** com o ar que sobe durante a queda — como uma semente de bordo. O foguete desce **cauda para baixo** (motor pesado embaixo, rotor em cima: pêndulo estável).

### Mecanismo (simples e leve)
1. **Dobradiças**: impressas no colar (pino de clipe ou arame de aço 1 mm), uma por pá.
2. **Molas**: elástico de dinheiro ou elástico ortodôntico entre pá e colar.
3. **Batente** impresso a 85° com o passo de −6° já embutido no ângulo do encaixe.
4. **Trava**: linha de nylon que circunda as pontas das pás dobradas e passa sobre um **fio de queima** (nicromo ~5 cm). O Arduino aciona um MOSFET que aquece o nicromo e corta a linha.
5. **Eletrônica**: Arduino Nano + **BMP280** detecta o apogeu (pressão mínima + 3 leituras subindo) e dispara 0,5 s depois. **Backup por tempo**: 7 s após a decolagem (detectada por fio de ruptura na base ou aceleração).

### Como aparece no IDE
![Detalhes 3D do Evxf-01](img/evxf01-detalhes-3d.png)

No 3D com raio‑X: a base de cada dobradiça colada no colar, o pino de aço, dois elásticos por pá ligados a um gancho acima da dobradiça, as nervuras da polionda, o berço que segura cada ponta dobrada e o **laço de náilon** em volta das pás. A linha entra no corpo por um ilhó e passa pela **bobina de nicromo** do bloco de terminais, que recebe dois fios do MOSFET no computador de voo. Com *Recuperação aberta*, as pás abrem a 85° com o passo de −6° e a linha aparece cortada. Dê um duplo clique em qualquer peça para aproximar a câmera.

### Números do app
| Grandeza | Valor |
|----------|-------|
| Diâmetro do disco | ≈ 425 mm (66 + 2 × 180·sen 85°) |
| Cd do disco (estimado) | 1,2 → Cd·A = 0,17 m² |
| **Velocidade de descida** | **≈ 4,6 m/s** (equivale a um paraquedas plano de ≈ 52 cm, Cd 0,8) |
| Abertura | 6,2 s após a ignição, a 217 m e 8,1 m/s |

> Calibre o Cd: solte o foguete (sem motor, com massa equivalente) com o rotor aberto de 10–15 m e cronometre a descida. `Cd = 2mg/(ρ·A·v²)`. Atualize “Cd efetivo do disco”.

## 6. Voo simulado
Base: haste 5 mm × 1,2 m, 5° contra o vento, vento 3 m/s, 28 °C.

| Grandeza | Valor |
|----------|-------|
| **Apogeu** | **218 m** em 5,7 s |
| Velocidade máxima | 110 m/s (Mach 0,32) |
| Aceleração máxima | 16,7 g |
| Saída da base | 18,9 m/s ✅ |
| Margem | 1,23 cal (decolagem) → 1,58 (fim da queima) ✅ |
| Tempo de voo | 53 s |
| Pouso | 64 m a barlavento |

Deriva × vento (5°): 0 m/s → 35 m; 3 m/s → 64 m; 6 m/s → 152 m. A comparação de ângulos mostra que **≈ 15°** contra um vento de 3 m/s pousa mais perto da base — mas a descida lenta do rotor deriva muito: **não lance com vento > 5 m/s** e escolha um campo amplo.

## 7. Plano de testes (do mais seguro ao mais arriscado)
1. **Pesar** cada peça e preencher “Massa medida” → refazer a simulação.
2. **Teste de queda do rotor** (calibrar Cd) e teste de bancada da trava (10 acionamentos seguidos).
3. **Teste da eletrônica** num saco plástico com seringa (variação de pressão) ou em elevador/escada.
4. **Voo Evxf‑01T** com **Estes E12-4** (sem motor caseiro): valida estabilidade e rotor. Empuxo/peso fica em 4,9 (limite): retire massa ou use base mais longa (≥ 1,5 m).
5. **Dois testes estáticos** do motor KNSB, à distância, atrás de barreira, de preferência numa bancada com célula de carga — compare impulso e tempo com o app e ajuste densidade/eficiências.
6. **Voo Evxf‑01** com o motor KNSB.

## 8. Lista de materiais
A lista completa, com quantidades e margem de perda, é gerada pelo próprio IDE: botão **Lista de materiais** na aba Projeto (pode ser copiada, baixada em CSV ou impressa). Resumo:
- 2 garrafas PET 600 mL lisas; filamento PETG (~80 g); chapa de polionda 2 e 3 mm; compensado 3 mm; canudo rígido.
- Tubo de papelão kraft Ø int. 22 mm parede 3 mm (motor) e Ø int. ~28,5 mm (tubo-motor); bentonita (areia sanitária pura) moída.
- KNO₃ e sorbitol (ver legislação); balança 0,1 g.
- Arduino Nano, BMP280, MOSFET logic-level (ex.: IRLZ44N), LiPo 1S 300 mAh, chave, nicromo, linha de nylon 0,3 mm, elásticos.
- Caixa de lançamento com chave de segurança e cabos ≥ 10 m; haste 5 mm × 1,2 m.

## 9. O que este projeto revelou sobre o software
Ver [11-backlog-e-limitacoes.md](11-backlog-e-limitacoes.md): sustentação do corpo em foguetes curtos, dinâmica de abertura do rotor, forma real do ombro da garrafa, 6 GL, Monte Carlo de deriva.
