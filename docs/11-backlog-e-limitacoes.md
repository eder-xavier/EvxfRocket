# 11 — Backlog e limitações (descobertas com o Evxf‑01)

Modelar o Evxf‑01 expôs pontos onde o software pode evoluir.

## Física
| Prioridade | Item | Por quê |
|-----------|------|---------|
| Alta | **Sustentação do corpo** (correção de Galejs / OpenRocket) | Em foguetes curtos e largos (L/D < 10, como garrafas PET) o CP real fica mais à frente que o Barrowman puro: margem real menor que a mostrada |
| Alta | **Monte Carlo** de dispersão (vento, massa, impulso ±10 %) | A descida lenta do rotor torna a deriva o maior risco; mostrar elipse de pouso |
| Média | **Dinâmica de abertura do rotor** (tempo de spin-up, choque de abertura) | Hoje a abertura é uma rampa de 0,4 s |
| Média | **Cd do rotor a partir das pás** (teoria do elemento de pá: passo, solidez, perfil) | Hoje `Cd_disco` é um parâmetro |
| Média | Simulação **6 GL** (atitude, cata-vento, rolagem) | Validar estabilidade dinamicamente |
| Média | Vento com perfil vertical e rajadas | Realismo |
| Baixa | Queima erosiva, erosão da garganta, ignição progressiva | Motores com porta/garganta < 2 |
| Baixa | Lei de queima com aditivos (Fe₂O₃) e entrada de dados de teste estático | Calibração |

## Modelagem
| Item | Por quê |
|------|---------|
| Perfil real de garrafa (ombro, fundo petaloide) como componente “Garrafa PET” | Hoje o ombro é aproximado por transição/cilindro |
| Luva de emenda como tipo próprio (coupler) | Hoje é um tubo interno |
| Aletas de forma livre e com tabs; aletas fixadas em transições | Projetos mais variados |
| Mecanismos (trava, dobradiças) com massa/posição automática do rotor | Hoje o rotor já desenha dobradiça, elástico e trava no 3D, mas a massa deles ainda é um campo manual |
| Animação da abertura do rotor (queima da linha → pás abrindo) | Comunicar a sequência do mecanismo |
| Modelos 3D importados (glTF/STL) para peças do inventário | Representar peças comerciais exatas |
| ~~Fixações editáveis e retenção do motor~~ | Feito: tipo *Fixação*, aletas TTW/fendas/filete, montagem das massas e retenção do motor |
| Massa das ferragens de retenção do motor calculada automaticamente | Hoje a retenção é só visual (use uma Fixação para somar a massa) |
| Preços e fornecedores na lista de materiais | Estimar o custo do foguete |
| Clusters e multi-estágios | Projetos avançados |
| Exportação de STL das peças impressas (coifa, fin-can, anéis, colar) | Ligação direta com impressão 3D |

## Interface
| Item | Por quê |
|------|---------|
| ~~Arrastar componentes na árvore e no 2D~~ | Feito: inventário com arrastar e soltar para 2D, 3D e árvore |
| Comparar dois projetos lado a lado | Iterações de projeto |
| ~~Ficha de peça/material e giro na vista 2D~~ | Feito: dica ao passar o mouse, ficha ao clicar (raio‑X), rolagem e orientação vertical no 2D |
| Animação do voo no 3D com a trajetória | Comunicabilidade |
| Preferência de unidades (mm/pol, g/oz) | Alcance (o idioma PT/EN/FR já está feito) |
| Números das cotas 2D no formato do idioma (vírgula decimal em PT/FR) | Consistência |
| PWA offline (service worker; o Three.js já é local) | Uso em campo de lançamento |

## Engenharia
- Migrar para **TypeScript + Vite** com GitHub Actions publicando no Pages (o código já está separado por camadas e com JSDoc).
- Testes de interface (Playwright).
