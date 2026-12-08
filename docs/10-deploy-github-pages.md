# 10 — Rodar localmente e publicar no GitHub Pages

## Local
Módulos ES não funcionam via `file://`; use qualquer servidor estático na raiz do repositório:

```powershell
npm run serve
```
Abra http://localhost:8080. O `npm run serve` roda `tools/serve.py`, um servidor estático **sem cache**: ao editar um módulo JS, basta recarregar a página. Qualquer outro servidor estático também funciona (`python -m http.server 8080`), mas o navegador pode guardar versões antigas dos módulos; nesse caso, use Ctrl+Shift+R.

Testes de física (Node ≥ 20):
```powershell
npm test
```

## GitHub Pages
1. Faça push do branch `main` para o GitHub.
2. No repositório: **Settings → Pages → Build and deployment → Source: Deploy from a branch**.
3. Branch **main**, pasta **/ (root)** → Save.
4. Em ~1 min o site fica em `https://<usuario>.github.io/<repositorio>/`.

O arquivo `.nojekyll` evita que o Jekyll ignore pastas/arquivos. Todos os caminhos são relativos, então funciona em subpasta.

## Dependências externas
Nenhuma em tempo de execução. O **Three.js r170** fica no próprio repositório, em `vendor/three/` (`three.module.js` e `OrbitControls.js`), e o `importmap` de `index.html` aponta para lá. Assim a vista 3D funciona offline e não depende de CDN, bloqueadores ou firewalls. Se o 3D não carregar, a vista mostra a causa e um botão **Tentar novamente**; a vista 2D e as simulações continuam funcionando.

## Dados dos usuários
Ficam no `localStorage` do navegador de cada pessoa — o GitHub Pages não armazena nada. Limpar dados do site apaga os projetos: oriente a exportar backups.
