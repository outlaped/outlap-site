# outlap-site

Site do Outlap (nome de trabalho): calendário unificado de automobilismo no fuso de quem acessa, com resultados e classificações.

- `data/` é escrito **só** pelo [`outlap-engine`](https://github.com/outlaped/outlap-engine). Não editar à mão: a próxima coleta sobrescreve.
- O site é gerado com [Astro](https://astro.build) e publicado no GitHub Pages a cada push em `main` (workflow *Publicar site*).

## Rodar localmente

```bash
npm install
npm run dev      # http://localhost:4321/outlap-site/
npm run build    # gera dist/
```

## Páginas

| Caminho | Conteúdo |
|---|---|
| `/pt/`, `/en/` | Próximos 7 dias das categorias seguidas |
| `/pt/categorias/` | Escolha de categorias e preferências (salvas no aparelho) |
| `/pt/<série>/` | Calendário, último resultado e classificação |
| `/ics/<série>.ics` | Calendário assinável |
| `/agenda.json` | Agenda compacta usada pela página inicial |
