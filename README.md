# TransTour — Gestão de Frota (Protótipo funcional)

Primeira versão do painel eletrônico para:
- Cadastro de veículos por placa;
- Lavagem semanal com progressão automática por semana do mês;
- Checklist/manutenção mensal (1/1);
- Checklists dinâmicos para carro/utilitário e motocicleta;
- Evidências obrigatórias (2 fotos) na lavagem;
- Registro de responsável, data/hora e quilometragem;
- Não conformidades por item;
- Dashboard por mês, modelo, tipo e status;
- Histórico, relatório imprimível/PDF e exportação CSV.

## Executar
Abra `index.html` em um navegador moderno. Para evitar restrições do navegador com arquivos locais, prefira um servidor HTTP simples, por exemplo:

```bash
python -m http.server 8080
```

Depois acesse `http://localhost:8080`.

## Armazenamento desta versão
O protótipo usa `localStorage` do navegador. É adequado para homologação visual e funcional, mas **não para produção multiusuário**.

## Próxima fase — produção online
Migrar persistência para Firebase:
- Firebase Authentication;
- Cloud Firestore;
- Firebase Storage (fotos);
- regras por perfil;
- data/hora do servidor;
- PDFs persistentes;
- implantação em GitHub Pages ou Firebase Hosting.
