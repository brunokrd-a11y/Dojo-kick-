# DOJO Kick
App de treino diário de kickboxing, força e mobilidade, com preparação para o próximo cinto. Funciona no telemóvel, instala-se no ecrã principal e abre sem rede.

Os registos ficam só no aparelho. Exportar uma cópia com regularidade, em Mais. Os vídeos e as fotografias da avaliação postural não vão na cópia.

A avaliação postural é uma estimativa a partir de uma foto, não é um diagnóstico.

## Correr
`python3 -m http.server 8000 --bind 127.0.0.1` nesta pasta e abrir `localhost:8000`.

## Testar
- `node --test tests/*.test.js`: dados e versão, sem dependências.
- `NODE_PATH=$(npm root -g) node tests/navegador.js`: percursos no Chromium, com Playwright.

## Ficheiros
- `index.html`: a app inteira.
- `sw.js`: uso sem rede.
- `mp/`: modelo de postura MediaPipe, com licença própria em `mp/LICENSE`.
- `CHANGELOG.md`: alterações por versão.
