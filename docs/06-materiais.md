# 06 — Materiais

Banco em `js/data/materials.js`. Valores típicos; **pese suas peças** e use “Massa medida” para precisão.

## Estruturais

| Material | ρ (kg/m³) | Tração (MPa) | T. máx (°C) | Onde usar | Dica |
|----------|-----------|--------------|-------------|-----------|------|
| PLA (impressão) | 1240 | 50 | 55 | Coifas, anéis, aletas | Amolece no sol/carro; longe do motor |
| **PETG** (impressão) | 1270 | 50 | 75 | Coifas, fin-cans, colares | Melhor custo-benefício geral |
| ABS / ASA | 1040–1070 | 40–45 | 95 | Peças perto do motor | Empena sem câmara fechada |
| Nylon / TPU | 1140 / 1210 | 60 / 35 | 120 / 80 | Peças tenazes / ponta macia | — |
| **PET (garrafa)** | 1380 | ~100 | 70 | Corpos, coifas, foguete de água | Liso (baixo atrito), leve |
| PVC (cano) | 1400 | 48 | 60 | Corpos, bases | **Não** como invólucro de motor |
| **Polionda** (PP corrugado) | 170 (efetiva) | 8 | 100 | Aletas, pás de rotor | Papelarias; leve e impermeável |
| **Balsa** | 160 | 12 | — | Aletas | Arredonde o bordo de ataque, sele com cola |
| Compensado 3 mm | 630 | 30 | — | Anéis, aletas robustas | — |
| MDF | 750 | 15 | — | Anteparas | Pesado |
| **Tubo de papelão kraft** | 800 | ~20 | — | Corpos, tubo-motor, invólucro | Falha sem estilhaços |
| Cartolina / papel cartão | 700 | 15 | — | Corpos pequenos, transições | — |
| Depron/XPS, EPS, EVA | 20–120 | < 2 | 70 | Coifas leves, pontas | — |
| Fibra de vidro / carbono | 1850 / 1600 | 300 / 600 | 120–140 | Aletas finas, corpos | — |
| Alumínio 6063 | 2700 | 150 | — | Invólucros, anéis | — |
| Bentonita prensada | 1600 | — | 1000 | Bocal e tampão de motor de papel | Areia sanitária de bentonita moída |

## Recuperação (gramatura)

| Material | g/m² | Uso |
|----------|------|-----|
| Nylon ripstop | 45 | Paraquedas duráveis |
| Sacola plástica (PEBD) | 25 | Paraquedas baratos |
| TNT | 40 | Paraquedas |
| Mylar (manta térmica) | 20 | Fitas (streamers) muito visíveis |
| Papel crepom | 30 | Fitas de foguetes pequenos |

## Acabamentos (rugosidade)

Polido 2 µm · pintura lisa 20 µm · pintura comum 60 µm · sem acabamento 150 µm · áspero 500 µm. Peças impressas em 3D têm ~60 µm (linhas de camada): lixar e pintar reduz o arrasto de atrito.

## Garrafas PET (presets)

| Garrafa | Ø (mm) | Trecho reto (mm) | Parede (mm) | Massa (g) |
|---------|--------|------------------|-------------|-----------|
| 500 mL água | 64 | 110 | 0,25 | 14 |
| 600 mL refrigerante | 66 | 130 | 0,30 | 21 |
| 1,5 L | 88 | 190 | 0,32 | 35 |
| 2 L refrigerante | 104 | 200 | 0,35 | 46 |
| 2,5 L | 110 | 230 | 0,35 | 54 |

Gargalo padrão PCO 1881: rosca Ø ≈ 27,4 mm, furo interno ≈ 21,7 mm. **Meça a sua garrafa**: as medidas variam por marca.
