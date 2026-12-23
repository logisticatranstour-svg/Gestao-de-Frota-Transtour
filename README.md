# TransTour — Gestão Integrada de Frota V6

Painel web responsivo para lavagem semanal, checklist/manutenção mensal, evidências, motoristas, vencimentos documentais e rastreabilidade por cliente.

## Arquitetura

- GitHub Pages: interface web.
- Firebase Authentication: login.
- Cloud Firestore: usuários, clientes, veículos, motoristas, documentos protegidos, lavagens e checklists.
- Google Drive: fotos, assinaturas e PDF vigente do MOPP, via gateway autenticado.
- Impressão/PDF: gerado sob demanda a partir do histórico.

## Segurança

A V6 separa o perfil operacional do motorista do cofre documental. Clientes não acessam a coleção de motoristas; operadores visualizam somente dados operacionais; número da CNH, telefone e PDF do MOPP ficam restritos ao Master e à Coordenação autorizada.

Leia `MIGRACAO_V6.md` antes de publicar. O arquivo `PLANO_DEFESA_CIBERNETICA_V1.md` contém a próxima frente de proteção interna.
