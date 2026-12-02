# Doomsday, Guia de Fã

Site informativo e interativo sobre **Vingadores: Doomsday**, feito como projeto de estudo de front-end. Reúne os poderes dos personagens em animações, o elenco confirmado organizado por grupos, uma ordem para assistir sem spoilers e dois brinquedos interativos.

> Projeto de fã, sem fins lucrativos. Não é afiliado nem endossado pela Marvel ou pela Disney. Todas as artes são efeitos originais feitos em código.

## O que tem no site

- **Hero do Doom** com contagem regressiva para a estreia no Brasil (16/12/2026) e energia arcana animada em canvas.
- **Thor, Ciclope e Capitão América**, cada um com um efeito próprio e interativo (raios, raio óptico que segue o cursor, ondas de impacto).
- **Elenco** com abas (Heróis, Anti-heróis, Vilões), grupos recolhíveis e um efeito diferente para cada personagem ao clicar.
- **Laboratório**: quiz "Qual personagem é você?" e a Escala Pym, em que um herói encolhe ou cresce ao lado de formiga, árvore e prédio (escala logarítmica) e, pequeno o bastante, entra no Reino Quântico.
- **Forja do Doom**: no card do Doutor Destino, uma arena em canvas para misturar ciência e magia e disparar.
- **Cena pós-créditos**: créditos que rolam e uma cidade noturna interativa com um easter egg escondido.
- **Ordem para assistir** com filtro, marcação de títulos vistos e progresso salvo no navegador.
- **Termos para saber**, um glossário curto.

## Estrutura

```
index.html   marcação e conteúdo estático
styles.css   estilos (tokens, layout responsivo, animações)
script.js    efeitos em canvas, dados do elenco, quiz, Escala Pym, ordem
```

Não há build nem dependências. As fontes (Big Shoulders Display e Instrument Sans) vêm do Google Fonts.

## Como rodar

Abra o `index.html` no navegador. Para um servidor local:

```bash
python3 -m http.server 8000
```

Depois acesse http://localhost:8000.

## Como publicar no GitHub Pages

```bash
git init
git add .
git commit -m "Primeira versão do guia"
git branch -M main
git remote add origin https://github.com/SEU-USUARIO/doomsday-guia.git
git push -u origin main
```

No repositório, abra **Settings, Pages**, escolha **Deploy from a branch**, selecione `main` e a pasta `/ (root)`. Em alguns minutos o site fica disponível em `https://SEU-USUARIO.github.io/doomsday-guia/`.

## O que este projeto pratica

- HTML semântico, navegação por teclado e rótulos de acessibilidade
- CSS moderno: variáveis, `color-mix()`, grid, `clamp()`, `:has()` e animação de altura com `grid-template-rows`
- Canvas 2D: partículas, raios gerados por deslocamento do ponto médio, pausa fora da tela com `IntersectionObserver`
- Dados em objetos JavaScript renderizados no DOM, sem frameworks
- Respeito a `prefers-reduced-motion`
- Estado salvo com `localStorage`

## Dados e fontes

Datas e elenco conforme divulgado até 30/11/2026 e sujeitos a mudança. Elenco baseado na [página da Disney+](https://www.disneyplus.com/explore/articles/avengers-doomsday-cast-characters).

## Autor

**Gabriel de Meireles Bueno**, desenvolvedor Full Stack Jr., formado em Análise e Desenvolvimento de Sistemas pelo Senac.

- LinkedIn: https://www.linkedin.com/in/gabrielbueno15
- Instagram: [@gbbueno_](https://www.instagram.com/gbbueno_)
