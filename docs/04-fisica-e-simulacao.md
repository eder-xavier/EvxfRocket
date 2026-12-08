# 04 — Física e simulação

Este documento descreve os modelos usados pelo Evxf Rocket IDE, suas hipóteses e limites. Os módulos estão em `js/physics/` e `js/model/`.

## 1. Geometria e massa (`model/geometry.js`, `model/rocketModel.js`)

- **Perfis de coifa** r(x): ogiva tangente, cônica, parabólica, elíptica, série de potência `R·(x/L)^n` e Von Kármán (Haack, C = 0).
- **Integração numérica** por troncos de cone (120 fatias): volume, área molhada e centroides.
- **Massa de cascas**: `(V_externo − V_interno + fill·V_interno)·ρ` — permite peças impressas com preenchimento (infill).
- Tubos: `π/4·(D² − (D−2t)²)·L·ρ`. Aletas: `N·área·espessura·ρ`. Anéis automáticos encaixam no Ø interno do pai.
- Paraquedas: área do velame × gramatura + cordas (~0,6 g/m). Rotor: pás + massa do mecanismo, CG com pás dobradas.
- `massOverride` substitui o cálculo (pese as peças reais!).

## 2. Estabilidade — método de Barrowman (`physics/barrowman.js`)

Para pequenos ângulos de ataque e escoamento subsônico:

| Componente | CNα | Posição do CP |
|------------|-----|---------------|
| Corpo de revolução (coifa/transição) | `2·(A₂ − A₁)/A_ref` | `x + (L·A₂ − V)/(A₂ − A₁)` |
| Aletas (N) | `K·4N(s/d)² / [1 + √(1 + (2L_f/(C_r+C_t))²)]`, `K = 1 + R/(s+R)` | `x_LE + (x_s/3)(C_r+2C_t)/(C_r+C_t) + (1/6)[(C_r+C_t) − C_rC_t/(C_r+C_t)]` |

- `L_f` = comprimento da linha de meia-corda; para N > 4 aplica-se o fator de interferência (0,948 para 5 … 0,81 para 8).
- **Margem estática** = (CP − CG)/d_ref, em calibres. Recomendado 1–2 cal.
- Para foguetes de água usa-se a margem **sem água** (a água sai em ~0,1 s ainda na base).
- *Não incluído*: sustentação do corpo em ângulo de ataque (desloca o CP para frente em foguetes curtos e largos — ver backlog), efeitos de Mach.

## 3. Arrasto (`physics/drag.js`)

Soma de componentes referidos a `A_ref = π d²/4` (inspirado no método de Niskanen/OpenRocket):

1. **Atrito**: `Cf = max(1/(1,5·ln Re − 5,6)², 0,032·(k/L)^0,2)` (turbulento × rugosidade), `Cf = 0,0148` para Re < 10⁴; correção `×(1 − 0,1M²)`.
   `Cd_f = Cf·[(1 + 1/(2f_B))·S_corpo + S_aletas·(1 + 2t/c)] / A_ref`.
2. **Pressão da coifa**: cônica `0,8·sin²φ`; formas ogivais/elípticas ≈ 0 em subsônico.
3. **Base**: `0,12 + 0,13M²` sobre a área da base (descontada a área do motor enquanto há empuxo).
4. **Bordas das aletas**: bordo de ataque (reto 0,85; arredondado 0,12; aerofólio 0,02) × `(1 + M²/4)`; bordo de fuga reto/arredondado como base.
5. **Protuberâncias**: guias de lançamento (Cd ≈ 1,2 da área frontal) e pás do rotor dobradas.
6. Fator `cdMultiplier` (padrão 1,0) para calibrar com voos reais.

## 4. Atmosfera (`physics/atmosphere.js`)

ISA troposférica com temperatura do local ajustável: `T = T_local − 0,0065·h`, `p = 101325·(1 − 0,0065·h/288,15)^5,256`, viscosidade de Sutherland, gravidade variando com a altitude.

## 5. Voo (`physics/flightSim.js`)

Modelo de **ponto-massa 2D (3 GL)**: estado `[x, z, vx, vz]`, integração **Runge–Kutta 4** com passo 5 ms durante a propulsão e 10 ms depois.

1. **Na base**: movimento restrito à direção da haste/trilho (ângulo θ da vertical). `a = (T − D)/m − g·cosθ`.
2. **Voo livre**: o eixo do foguete segue o vento relativo `v − w` (cata-vento ideal, válido para foguetes estáveis) — o empuxo é aplicado nessa direção. Isso reproduz o efeito de “voar contra o vento”.
3. **Massa**: `m(t) = m_seca + m_prop·(1 − I(t)/I_total)` (consumo proporcional ao impulso entregue).
4. **Eventos**: ignição, decolagem, saída da base, fim da queima, apogeu (vz cruza 0), abertura de cada dispositivo (apogeu + atraso, ejeção do motor, altitude, tempo), pouso.
5. **Recuperação**: soma `Cd·A` do dispositivo (paraquedas `Cd·πD²/4`; fita; rotor `Cd_disco·πR²`) com abertura linear em 0,4 s.
6. **Saídas**: apogeu, tempos, velocidade/aceleração/Mach máximos, velocidade na saída da base, alcance no pouso, velocidade de descida, retardo ideal da ejeção.

### Verificações automáticas
- Velocidade de saída da base < 10 m/s (erro) ou < 15 m/s (aviso).
- Empuxo/peso < 3 (erro) ou < 5 (aviso).
- Margem < 0 (erro), < 1 (aviso), > 3,5 (informação).
- Abertura da recuperação > 25 m/s; dispositivo que não abre; ejeção configurada em motor sem carga de ejeção.

### Testes de consistência (`tests/physics.test.js`)
Volume do cone, ISA ao nível do mar, classe NAR, impulso das curvas Estes, ida-e-volta `.eng`, Mach/Cf isentrópicos, `Pc = Kn·ρ·r·c*`, voo vertical sem vento com alcance ≈ 0, apogeu sem arrasto ≤ limite balístico.

## 6. Rotor de autorrotação

Modelado como disco de arrasto: `v = √(2mg / (ρ·Cd_disco·πR²))`, com `R = R_corpo + L_pá·sin(ângulo de abertura)`. Valores típicos de `Cd_disco` para autorrotação ficam entre 1,0 e 1,4 (semelhantes a um paraquedas de mesma área). O passo das pás e a solidez afetam esse valor — calibre com testes de queda (soltar de uma altura conhecida e cronometrar).

## 7. Limitações conhecidas
- 3 GL: não simula oscilação, rolagem, cata-vento dinâmico, instabilidade real.
- Ventos constantes (sem rajadas, sem perfil vertical).
- Curvas Estes aproximadas (importe `.eng` para precisão).
- Motor de açúcar sem queima erosiva, sem erosão da garganta, tail-off simplificado.
- Foguete de água sem efeito da aceleração no escoamento.
