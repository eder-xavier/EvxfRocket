# 05 — Propulsão para mini foguetes

O Evxf Rocket IDE oferece três famílias de propulsão, todas comuns em mini foguetes.

## 1. Motores comerciais (pólvora negra — Estes)

| Motor | Ø × comp. (mm) | Impulso (N·s) | Queima (s) | Massa (g) | Uso típico |
|-------|----------------|---------------|------------|-----------|------------|
| 1/2A3-4T, A3-4T, A10-3T | 13 × 45 | 1,25–2,5 | 0,26–0,86 | 6–8 | Mini foguetes muito leves |
| 1/2A6-2, A8-3 | 18 × 70 | 1,25–2,3 | 0,2–0,73 | 15–16 | Primeiros voos |
| B4-4, B6-4 | 18 × 70 | ≈ 4,3 | 0,86–1,2 | ≈ 19 | Foguetes de 18 mm |
| C6-5, C5-3 | 18 × 70 | ≈ 8,8 | 1,6–1,86 | 23–24 | O mais popular |
| D12-5 | 24 × 70 | ≈ 16,8 | 1,65 | 44 | Foguetes médios |
| E12-4, E9-6 | 24 × 95 | ≈ 28 | 2,4–3,1 | 57–58 | Foguetes médios/pesados |
| E16-4 | 29 × 114 | ≈ 38 | 2,1 | 82 | 29 mm |

- Designação `C6-5`: classe de impulso (C = 5–10 N·s), empuxo médio (6 N), retardo da ejeção (5 s).
- Valores aproximados de dados públicos; o impulso **medido** costuma ser 15–20 % menor que o nominal. Para precisão, baixe o `.eng` em **thrustcurve.org** e use *Propulsão → Importar .eng*.
- A carga de ejeção dispara após `queima + retardo`: a simulação mostra o **retardo ideal** para abrir no apogeu.

## 2. Motores “candy” de nitrato de potássio + açúcar

Propelentes compostos de oxidante (KNO₃) e combustível/aglutinante (açúcar), na razão clássica **65/35 em massa**. Dados de R. Nakka.

| Propelente | Composição | ρ ideal (g/cm³) | T₀ (K) | c* (m/s) | Lei de queima | Observações |
|------------|-----------|------------------|--------|----------|---------------|-------------|
| **KNSB** | 65 % KNO₃ + 35 % sorbitol | 1,841 | 1600 | ≈ 889 | 5 faixas (a = 10,7…3,9 mm/s, n = 0,625…−0,31) | **Recomendado**: funde a ~95–110 °C, janela de trabalho longa, pouco higroscópico |
| **KNDX** | 65 % KNO₃ + 35 % dextrose | 1,879 | 1710 | ≈ 891 (medido) | 5 faixas (n até 0,69) | Mais energético; carameliza com facilidade |
| **KNSU** | 65 % KNO₃ + 35 % sacarose | 1,889 | 1720 | ≈ 918 | a = 8,26 mm/s·MPa⁻ⁿ, n = 0,319 | O clássico “rocket candy”; fusão difícil (~185 °C) |

**Aditivos citados na literatura**: ~1 % de óxido de ferro (Fe₂O₃) acelera a queima (catalisador). Não é modelado: exige medir a nova lei de queima. Não é necessário adicionar nada para um primeiro motor — o KNSB puro 65/35 é o ponto de partida recomendado.

### Modelo de balística interna (`physics/solidMotor.js`)

1. **Grãos BATES** (cilindros com furo central), superfície externa inibida (grão moldado num tubo de papel), faces livres.
   Área de queima após regressão `x`: `A_b = N·[π(d+2x)(L−2x) + 2·π/4·(D² − (d+2x)²)]`.
2. **Kn = A_b / A_t** (área de queima / área da garganta).
3. **Pressão de equilíbrio**: `P_c = (Kn·ρ·a·c*)^(1/(1−n))`, resolvida na faixa de pressão correta.
4. **Taxa de queima** `r = a·P^n` → regressão `x += r·dt`.
5. **Empuxo** `F = η_bocal·C_f·P_c·A_t`, com `C_f` isentrópico (k bifásico ≈ 1,04) e Mach de saída da razão de áreas ε.
6. **Estrutura**: tensão circunferencial `σ = P_c·r_i/t` comparada à resistência do material → **fator de segurança**.

Regras de bolso usadas nas verificações:

| Verificação | Limite |
|-------------|--------|
| Razão porta/garganta (A_núcleo/A_t) | ≥ 2 (abaixo: queima erosiva/pico) |
| Pressão máxima | ≥ 3,5 bar (abaixo: “chuffing”) |
| Fator de segurança do invólucro | ≥ 2 (erro abaixo), ≥ 3 recomendado |
| Grão BATES neutro | `L ≈ (3D + d)/2` |

### Invólucro: PVC, papelão ou alumínio?

| Material | Comportamento na falha | Recomendação |
|----------|-----------------------|--------------|
| **PVC** | Frágil: estilhaça em fragmentos cortantes; amolece ~60 °C | **Desaconselhado** (o app gera erro) |
| Plástico impresso (PLA/PETG) | Amolece com calor | Não usar |
| **Tubo de papelão kraft espiralado** + bocal/tampão de bentonita | Rasga, sem estilhaços | **Recomendado para mini motores** de baixa pressão (≤ 2 MPa) |
| Alumínio 6063 | Dúctil (abaula antes de romper) | Bom para motores maiores; exige fixação do bocal por parafusos |

### Bocal “tampa furada” × De Laval

O furo simples numa tampa é só convergente (ε = 1): no Evxf‑01 isso reduziria o empuxo ≈ 20 %. Um bocal de bentonita prensada com garganta e cone divergente (meio-ângulo ≈ 12–15°) é simples de fazer no próprio tubo de papel e é o padrão recomendado.

### Ignição — “skib”
Ignitor elétrico: filamento de nicromo (ou e-match comercial) recoberto com pasta pirotécnica, acionado à distância (≥ 10 m) por caixa de lançamento com **chave de segurança removível** e continuidade. Nunca use pavio em motores caseiros.

## 3. Foguete de água / ar comprimido (`physics/waterRocket.js`)

Garrafa PET pressurizada com bomba de bicicleta. Modelo:
- **Fase de água**: ar expande adiabaticamente (`P·V^γ = cte`); `v_e = √(2(P−P_a)/ρ_água)`, `F = 2·C_d·A_n·(P − P_a)`.
- **Fase de ar**: descarga estrangulada até `P ≈ 1,9·P_a`.
- Ótimo típico: **30–40 % de água**; pressão ≤ 7 bar em garrafas não testadas.

## 4. Exportar curvas

Qualquer motor (inclusive o de açúcar projetado) pode ser exportado como `.eng` (RASP) para OpenRocket/RockSim: *Propulsão → Exportar .eng*.

## Referências
Ver [referencias.md](referencias.md).
