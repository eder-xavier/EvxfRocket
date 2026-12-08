# Evxf Rocket IDE

Ferramenta web para **modelar, visualizar em 2D/3D e simular** mini foguetes — de foguetes de garrafa PET a motores Estes e motores caseiros de nitrato de potássio + açúcar.

![Evxf Rocket IDE — o Evxf-01 (garrafa PET, motor KNSB e rotor de autorrotação) na vista 3D em raio-X](docs/img/evxf-rocket-ide.png)

- 🧩 **Inventário com arrastar e soltar**: mais de 75 peças em 7 categorias (Estrutura, Aerodinâmica, Propulsão, Recuperação, Eletrônica, Carga útil, Fixações). Arraste para a vista 2D, para a vista 3D ou para a árvore de montagem.
- 🔩 **Peças 3D realistas**: placas (Arduino Nano, BMP280, ESP32, GPS, LoRa, MOSFET), baterias, servo, fio de queima com bobina de nicromo, olhais, elos e cordões, motor em corte com grãos, bocal e ignitor, e fiação até o computador de voo. Dê um duplo clique numa peça para aproximar a câmera.
- 🔎 **Ficha de cada peça**: passe o mouse para ver nome e material; com raio‑X, clique para saber o que é a peça ou subpeça, o material (densidade, temperatura máxima), a massa e a posição.
- 🪛 **Fixações editáveis**: parafusos, rebites, barras roscadas, fitas, juntas de epóxi, abraçadeiras e velcro; aletas coladas, em fendas ou através da parede; trenó de eletrônica; retenção do motor (gancho, fita ou tampa rosqueada) com a ponta do motor visível.
- 🧾 **Lista de materiais** com quantidades (peças, matéria-prima, eletrônica, fixações e propelente), para marcar o que já comprou, copiar, baixar em CSV ou imprimir.
- 🔄 **Vista 2D giratória**: gire o foguete em torno do eixo e ponha-o de pé ou deitado. No 3D, cada material tem textura própria (camadas de impressão, kraft, madeira, polionda).
- 🌀 **Rotor de autorrotação detalhado**: dobradiça com pino, pás de polionda, elástico ou mola de torção, berço das pontas e trava por laço de náilon com fio de queima (ou pinos de servo). Aparece travado na subida e aberto no apogeu.
- 🧱 **Modelagem completa**: coifa (6 formatos), corpos, garrafas PET, transições, aletas, tubo-motor, anéis, paraquedas e fita, com materiais (PLA, PETG, PET, polionda, balsa, papelão…), cores e acabamento.
- 🔥 **Propulsão**: motores Estes (1/2A a E), importação `.eng`, **projeto de motores KNSB/KNDX/KNSU** com balística interna e verificação estrutural, e foguete de água.
- 📐 **Estabilidade ao vivo** (Barrowman): massa e CG por componente, com avisos e sugestões de correção.
- 🚀 **Simulação de voo** RK4: apogeu, alcance, vento, base de lançamento, eventos, gráficos e comparação de ângulos.
- 💾 **Projetos** salvos no navegador, com exportação e importação em `.rocket.js`, `.rocket.ts` e `.json` (também colando o texto).
- 🌐 **Português, English e Français**: o seletor fica no cabeçalho, e `?lang=en` no link abre o app direto no idioma.
- ♿ **Interface responsiva** seguindo as heurísticas de Nielsen, com atalhos de teclado e uma paleta monocromática azul-espacial com estrelas.

![Detalhes 3D do Evxf-01: rotor travado, rotor aberto, dobradiça e motor em corte](docs/img/evxf01-detalhes-3d.png)

## Rodar
```powershell
npm run serve
```
Abra http://localhost:8080. O servidor (`tools/serve.py`) desativa o cache para que as alterações apareçam ao recarregar. Qualquer servidor estático também serve, por exemplo `python -m http.server 8080`.

- Testes: `npm test`
- Publicação: [docs/10-deploy-github-pages.md](docs/10-deploy-github-pages.md)

O Three.js vem junto em `vendor/three`, então a vista 3D funciona sem depender de CDN.

## Documentação
A pasta [docs/](docs/README.md) inclui a arquitetura e o projeto de referência **Evxf‑01** (PET + KNSB + rotor). A versão em Word é [docs/Evxf-01-como-funciona.docx](docs/Evxf-01-como-funciona.docx).

> ⚠️ Resultados são estimativas. Motores caseiros são perigosos e podem exigir autorização legal — leia [docs/09-seguranca.md](docs/09-seguranca.md).
