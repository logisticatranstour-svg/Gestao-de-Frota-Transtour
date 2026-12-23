# Plano Interno de Defesa Cibernética — TransTour Gestão de Frota

## Objetivo

Criar defesa em camadas para uma aplicação compartilhada por aproximadamente 100 a 120 usuários, protegendo dados de clientes, motoristas, veículos, documentos e evidências.

## Camadas recomendadas

### 1. Identidade e acesso

- MFA obrigatório para Master, Coordenação e contas administrativas;
- uma conta por pessoa, sem senhas compartilhadas;
- menor privilégio por função e por cliente;
- bloqueio imediato no desligamento ou mudança de operação;
- revisão mensal dos usuários ativos e trimestral das permissões.

### 2. Firebase

- regras do Firestore como controle principal, nunca apenas filtros da tela;
- App Check antes da abertura ampla aos usuários;
- coleções sensíveis separadas das coleções operacionais;
- proibição de gravações anônimas;
- ambiente de homologação separado do ambiente de produção.

### 3. Google Drive e Apps Script

- pasta de evidências sem compartilhamento público;
- acesso somente pelo gateway autenticado;
- validação de tipo, tamanho, cliente e propriedade do arquivo;
- conta proprietária protegida por MFA e conta de recuperação corporativa;
- revisão dos registros de execução e falhas do Apps Script.

### 4. Aplicação e dispositivos

- HTTPS obrigatório;
- atualização periódica das bibliotecas;
- bloqueio de sessão em dispositivos compartilhados;
- política de navegador e sistema operacional atualizado;
- proteção antimalware e criptografia de disco nos equipamentos administrativos.

### 5. Monitoramento e resposta

- registrar logins administrativos, alterações de perfil, troca de vínculos e documentos;
- alertar sobre tentativas repetidas de acesso negado;
- rotina de backup e teste trimestral de restauração;
- plano de incidente com responsáveis, contenção, comunicação, evidências e lições aprendidas;
- canal interno para reporte rápido de suspeitas.

## Prioridades

| Prazo | Prioridade | Entrega |
|---|---|---|
| Imediato | Crítica | Publicar regras V6, MFA administrativo e remover compartilhamentos públicos |
| 30 dias | Alta | Inventário de usuários, matriz de acesso e rotina de desligamento |
| 60 dias | Alta | App Check, logs de auditoria e alertas de eventos suspeitos |
| 90 dias | Média | Simulado de incidente, restauração de backup e revisão independente |

## Indicadores

- 100% das contas administrativas com MFA;
- 0 contas compartilhadas;
- 100% dos usuários vinculados somente aos clientes autorizados;
- prazo máximo de 4 horas para bloquear acesso após desligamento comunicado;
- 100% dos testes trimestrais de restauração concluídos;
- incidentes classificados e tratados dentro do SLA definido.

## Próxima evolução técnica

Implementar uma coleção de auditoria append-only alimentada por funções de backend, alertas de segurança e App Check. Logs gerados apenas pelo navegador não devem ser tratados como trilha forense definitiva.
