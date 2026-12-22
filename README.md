# TransTour — Gestão de Frota V5

Painel web responsivo para lavagem semanal, checklist/manutenção mensal, evidências fotográficas, dashboard e rastreabilidade de frota com segregação por cliente.

## Arquitetura

- GitHub Pages: interface web.
- Firebase Authentication: login.
- Cloud Firestore: usuários, clientes, veículos, lavagens, checklists e metadados.
- Google Drive: fotos/evidências, via gateway autenticado.
- Impressão/PDF: gerado sob demanda a partir do histórico.

## Segurança

A V5 implementa controle de acesso por função e por cliente. O filtro da interface não é a única proteção: publique `firestore.rules` para que o Firestore aplique a mesma segregação no backend.

Leia `SETUP_V5.md` antes de publicar.
