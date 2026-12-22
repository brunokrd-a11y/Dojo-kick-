# DOJO Kick
É a base do DOJO (decisão do autor, 22/12/2026). Não recriar do zero. Publicada no ramo `gh-pages`; não publicar sem aprovação do autor.

## Antes de entregar
1. `node --test tests/*.test.js` e `tests/navegador.js`.
2. Mudar a versão em três sítios: `APPV` em `index.html`, `CACHE` em `sw.js` e `CHANGELOG.md`. Há um teste que confirma.

## Dados
- Chave `dojo.kick.v1`; cópias em `.auto`, original danificado em `.broken`.
- Mudou a forma dos dados: subir `ESQ` e o `v` de `DEF`, juntar a conversão em `MIGS` e um teste. Uma versão antiga não abre dados de um esquema mais recente.
- O código entre `DADOS:INICIO` e `DADOS:FIM` não pode usar o ecrã nem o localStorage, porque é testado em separado.
- Só texto passado por `esc()` entra em `innerHTML`.
