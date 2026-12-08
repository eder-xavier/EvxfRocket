# 03 — Modelo de dados

Todo projeto é um objeto JSON puro. **Unidades internas: SI** (m, kg, s, Pa, m³); ângulos em graus. A interface converte para mm, g, bar, L etc. (`js/core/units.js`).

## 1. Projeto

```js
{
  format: "evxfrocket",          // identificador do formato
  version: 1,                    // versão do esquema (migrações em js/model/migrate.js)
  id: "prj_…", name, description, notes,
  createdAt, updatedAt,          // ISO 8601
  rocket: {
    name,
    finish: "material" | "polished" | "smooth-paint" | "regular-paint" | "unfinished" | "rough",
    cdMultiplier: 1.0,           // fator de correção do arrasto
    components: [ /* pilha externa, da ponta para a cauda */ ]
  },
  propulsion: { type, overhang, commercial, sugar, water },
  simulation: { launcherId, railLength, launchAngle, windSpeed, windDirection, siteAltitude, temperature, dt, maxTime }
}
```

## 2. Componentes

Todos têm `id`, `type`, `name`, `color` e `massOverride` (kg ou `null` = calcular).

### Externos (formam o perfil, empilhados na ordem do array)

| type | Campos principais |
|------|-------------------|
| `nose` | `shape` (ogive, conical, parabolic, elliptical, power, haack), `shapeParam`, `length`, `diameter`, `wallThickness`, `fill` (0–1, infill), `shoulderLength`, `material`, `children` |
| `body` | `length`, `diameter`, `wallThickness`, `material`, `bottle` (preset PET opcional), `children` |
| `transition` | `length`, `foreDiameter`, `aftDiameter`, `wallThickness`, `material`, `children` |

### Internos / anexos (`children` de um externo)

Posição: `anchor` (`top` | `bottom` do pai) + `position` (deslocamento em m).

| type | Campos principais |
|------|-------------------|
| `fins` | `count`, `planform` (trapezoidal, elliptical), `rootChord`, `tipChord`, `span`, `sweep`, `thickness`, `profile` (square, rounded, airfoil), `rotation`, `material` |
| `innerTube` | `isMotorMount`, `length`, `diameter`, `wallThickness`, `material` |
| `ring` | `outerDiameter` (0 = encaixa no pai), `innerDiameter` (0 = antepara), `thickness`, `material` |
| `mass` | `category`, `mass`, `length`, `diameter` |
| `parachute` | `diameter`, `cd`, `surfaceMaterial`, `lineCount`, `packedLength`, acionamento |
| `streamer` | `stripLength`, `stripWidth`, `surfaceMaterial`, `packedLength`, acionamento |
| `rotor` | `bladeCount`, `bladeLength`, `bladeChord`, `bladeThickness`, `bladeMaterial`, `pitch`, `deployAngle`, `hubLength`, `mechanismMass`, `cdDescent`, acionamento |
| `launchLug` | `length`, `diameter`, `innerDiameter`, `rotation`, `material` |

**Acionamento** (recuperação): `deployEvent` = `apogee` | `ejection` | `altitude` | `timer`, com `deployDelay`, `deployAltitude`, `deployTime`.

O catálogo com rótulos, unidades, limites, dicas e grupos do formulário está em `js/model/componentTypes.js`: o painel de propriedades é **gerado** a partir dele.

## 3. Propulsão

```js
propulsion: {
  type: "commercial" | "sugar" | "water",
  overhang: 0.005,                         // saliência do motor (m)
  commercial: { motorId: "estes-c6-5", delay: 5 },
  sugar: {
    propellant: "KNSB" | "KNDX" | "KNSU",
    densityRatio: 0.95, combustionEfficiency: 0.95, igniter: "skib",
    grains:  { count, outerDiameter, coreDiameter, length, inhibitOuter, inhibitEnds },
    casing:  { material, innerDiameter, wallThickness, length },
    nozzle:  { type: "cd" | "drilled", throatDiameter, exitDiameter, length, material, efficiency },
    bulkhead:{ length, material },
    delayCharge: { enabled, delay }
  },
  water: { bottleVolume, waterVolume, pressure /* manométrica, Pa */, nozzleDiameter, dischargeCoef, bodyId }
}
```

## 4. Armazenamento local

| Chave | Conteúdo |
|-------|----------|
| `evxf:index` | `[{id, name, updatedAt, motor, description}]` |
| `evxf:project:<id>` | projeto completo |
| `evxf:last` | id do último projeto aberto |
| `evxf:motors` | motores importados de `.eng` |
| `evxf:tab`, `evxf:viewMode` | preferências de interface |

## 5. Arquivos exportados

```js
// .rocket.js
export default { "format": "evxfrocket", "version": 1, ... };

// .rocket.ts
const project = { ... } as const;
export default project;
```

A importação extrai o objeto entre o primeiro `{` e o último `}` e usa `JSON.parse` — **nenhum código é executado**. Depois `normalizeProject()` valida tipos, preenche campos ausentes com padrões e gera ids novos se houver colisão.

## 6. Versionamento

Ao mudar o esquema: incremente `FORMAT_VERSION` em `js/model/factory.js` e adicione a conversão em `normalizeProject()` (`js/model/migrate.js`). Arquivos de versão maior que a suportada são recusados com mensagem clara.
