# TransTour — Gestão Integrada de Frota V7

Painel web responsivo para lavagem semanal, checklist/manutenção mensal, evidências, motoristas, vencimentos documentais e rastreabilidade por cliente.

## Arquitetura

- GitHub Pages: interface web.
- Firebase Authentication: login.
- Cloud Firestore: usuários, clientes, veículos, motoristas, documentos protegidos, lavagens e checklists.
- Google Drive: fotos, assinaturas e certificados (MOPP, integração, treinamento, reciclagem e outras modalidades), via gateway autenticado.
- Impressão/PDF: gerado sob demanda a partir do histórico.

## Segurança

A V7 mantém o cofre documental, disponibiliza uma projeção operacional para clientes, consulta de certificados com marca d'água e download exclusivo do Master no portal. O gateway controla criação de contas e delegação de papéis inferiores, sem permitir ampliação do escopo. Os dados da V6 são preservados. A restrição de download não impede captura dos bytes ou da tela por usuários autorizados.

Leia **`MIGRACAO_V7.md`** antes de publicar. As instruções V5/V6 são referências históricas e não devem ser utilizadas para implantar a V7. Consulte também `PLANO_DEFESA_CIBERNETICA_V2.md`.
