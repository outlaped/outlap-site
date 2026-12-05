# Conteúdo editado à mão

## destaque.json

Sobrescreve o destaque automático da página inicial durante um período. Lista de objetos:

```json
[
  {
    "from": "2027-03-01T00:00:00Z",
    "to": "2027-03-09T00:00:00Z",
    "series": "f1",
    "title_pt": "A temporada 2027 começa em Melbourne",
    "title_en": "The 2027 season starts in Melbourne",
    "detail_pt": "Primeira etapa com o novo regulamento.",
    "detail_en": "First round under the new rules."
  }
]
```

Fora das datas, vale a regra automática (prioridade por categoria + última etapa e decisão de título). O site é reconstruído todo dia, então o destaque troca sozinho.
