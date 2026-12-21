# TransTour — Gestão de Frota V2 Firebase

Versão de homologação conectada ao projeto Firebase `trans-tour-gestao-de-frota`.

## Recursos ativos
- Login com Firebase Authentication (e-mail/senha)
- Cadastro de veículos no Cloud Firestore (`veiculos`)
- Lavagens semanais no Firestore (`lavagens`)
- Checklists mensais no Firestore (`checklists`)
- Usuário autenticado registrado em `usuarios`
- Dashboard e histórico sincronizados em tempo real
- Bloqueio de duplicidade por veículo + competência + semana/mês
- Duas fotos obrigatórias na lavagem, comprimidas e armazenadas no documento **somente para homologação**
- Relatório imprimível / PDF pelo navegador

## Publicação
Suba todos os arquivos desta pasta para um repositório GitHub separado e publique via GitHub Pages.

Antes de testar no GitHub Pages, adicione o domínio do Pages em:
Firebase Console > Authentication > Configurações > Domínios autorizados.

Exemplo de domínio: `kaskatas10-oss.github.io`.

## Próxima etapa recomendada
Migrar as fotos para Cloud Storage e implementar RBAC (Administrador / Gestor / Operador / Consulta) com regras mais restritivas.
