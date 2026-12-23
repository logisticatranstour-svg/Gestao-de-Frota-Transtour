# Plano interno de defesa cibernética — Gestão Integrada de Frota V7

**Objetivo:** permitir utilização segregada por clientes e equipes sem conceder aos usuários poder administrativo sobre o ambiente Google. Implantação em etapas, com homologação antes da abertura geral.

## Camadas implementadas no pacote V7 (pendentes de homologação no ambiente)

| Controle | Componente | Critério de verificação |
|---|---|---|
| Identidade e menor privilégio | Firebase Auth + perfil Firestore + autorização no Apps Script | Conta desativada não acessa; perfil inferior não concede privilégios superiores |
| Segregação de clientes | Regras Firestore e gateway | Conta AC não lê documentos, registros ou usuários de outro cliente |
| Master único | E-mail de bootstrap e fixação do UID no documento de segurança | UID confirmado pelo responsável antes de iniciar |
| Acesso documental | Gateway privado para PDFs, viewer local, marca d'água e auditoria | Cliente consulta, gateway nega download; conferir Drive sem links públicos |
| Governança de usuários | Criação administrativa, senha definida pelo destinatário, delegação limitada | Conta criada, perfil persistido e e-mail solicitado; sem senha exposta |
| Rastreabilidade | `auditoriaSeguranca`, logs de execução, carimbo dos registros | Consultas, pedidos de reset e alterações rastreáveis |
| Integridade do KM | Transação Firestore e regras de criação | Bloquear KM repetido e gravação sem atualização correspondente |
| Proteção de front-end | Escapes nas principais renderizações, PDF.js local com licença, ausência de links públicos de certificados | Verificar entradas malformadas; manter dependências atualizadas |

## Ações operacionais antes de abrir o portal

| Responsável | Ação | Evidência |
|---|---|---|
| Master | Validar UID próprio, conta de recuperação e MFA da conta Google proprietária do projeto | Checklist de segurança aprovado |
| Master/TI | Avaliar MFA para perfis críticos do Firebase (requer suporte/configuração adequados; não ativado pela V7) | Decisão de implantação e teste |
| Master/TI | IAM mínimo para Apps Script: Drive, Firestore, Authentication; nenhum papel Google Cloud para usuários do portal | Revisão IAM |
| Master/TI | Conferir compartilhamento da pasta raiz, subpastas e arquivos do Drive; revogar links públicos | Relatório de permissões |
| Master | Revisar usuários, perfis e escopo de clientes; homologar perfis de cada nível | Evidências de testes positivos e negativos |
| Master/TI | Estabelecer backups periódicos Firestore e Drive, testar restauração; verificar custos, cotas de Apps Script, Firebase, e-mail e capacidade | Registro de backup e teste |
| Master/TI | Definir retenção e descarte de certificados, logs, registros, fotos e arquivos substituídos | Política de retenção aprovada |
| Master/TI | Definir monitoramento de falhas repetidas, volume de uploads, solicitações de senha e acessos anômalos; avaliar App Check e proteção adicional | Monitoramento aprovado |
| Coordenação/Supervisão | Manter lista de usuários ativos por operação e revogar acesso de desligados no mesmo dia | Revisão periódica |

## Indicadores de acompanhamento sugeridos

- 100% das contas vinculadas a cliente(s) ou Master legítimo.
- 100% dos testes de segregação e bloqueio de role aprovados antes do go-live.
- 100% dos arquivos documentais com acesso restrito no Drive.
- Contas inativas ou desligadas: prazo interno sugerido de revogação no mesmo dia.
- Periodicidade sugerida: revisão mensal de acessos, revisão trimestral de dependências e teste de restauração trimestral. Ajustar ao volume e política interna.

## Resposta a incidente

1. Suspender a conta ou implantação suspeita; se necessário, isolar o Drive e interromper o acesso externo ao portal.
2. Preservar logs, eventos de auditoria, referências de dados e versões dos códigos. Não apagar evidências.
3. Identificar período, contas e clientes potencialmente afetados; rotacionar acessos comprometidos e revisar IAM.
4. Acionar o responsável interno por segurança e proteção de dados para avaliação de impacto e obrigações aplicáveis.
5. Restabelecer acesso após corrigir a causa e repetir os testes de isolamento.

## Limites e riscos remanescentes

- O gateway executa com privilégios da conta proprietária: erros de programação ou IAM excessivo exigem revisão antes da produção.
- Marca d'água não é DRM. Um usuário autorizado pode reproduzir, capturar ou recuperar o PDF entregue ao navegador; não existe garantia de impossibilidade de cópia.
- A V7 não configura automaticamente MFA, SIEM, alertas ativos, backup, antivírus de arquivos enviados ou rate limiting por usuário. A checagem de assinatura de arquivo não equivale a análise antimalware.
- O log de segurança é de somente leitura para o portal; administradores do projeto Google ainda podem alterar dados. Não é armazenamento à prova de adulteração.
- O desempenho sob 100–120 usuários e volume real de anexos depende das cotas e da concorrência; medir com dados fictícios e monitorar.
- O cliente recebe somente projeção operacional do motorista. Usuários internos que dispõem de consulta de motorista podem acessar os dados operacionais V6, inclusive campos internos já existentes; não armazenar dados pessoais excessivos em observações.
- Não há teste de integração em Firebase/Apps Script reais nesta entrega. A homologação em ambiente real é obrigatória antes de disponibilizar informações a clientes.
