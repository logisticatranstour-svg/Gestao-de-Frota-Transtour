# TransTour | V7 — Administração delegada e governança documental

## 1. Antes de publicar

Esta versão é uma evolução da V6. Não crie um novo Firebase, projeto Apps Script, banco, pasta raiz ou URL. Preserve a V6, exporte os dados relevantes do Firestore e mantenha uma cópia das regras e do código de produção. Faça a atualização em uma janela de manutenção, sem outros usuários lançando registros.

- No Firebase Authentication, confirme que o e-mail Master `roberto.cardoso@transtour.com.br` corresponde ao seu UID legítimo. Não crie outra conta Master. Na primeira entrada V7, o sistema fixa esse UID em `configuracoes/seguranca.masterUid`. A alteração de UID só deve ser feita por um administrador do projeto no console, após recuperação legítima e verificação de identidade.
- No Google Drive, confirme que a pasta raiz e os arquivos de motoristas NÃO estão em compartilhamento público ou “qualquer pessoa com link”. O cliente acessará os PDFs pelo portal, não por links diretos do Drive. Permissões herdadas na pasta e no próprio Drive devem ser auditadas antes de abrir o portal a terceiros.
- No Google Cloud Console, selecione o projeto **trans-tour-gestao-de-frota**. Confirme que a Identity Toolkit API está habilitada e que a conta Google que executa o Apps Script tem a função IAM **Firebase Authentication Admin** (`roles/firebaseauth.admin`) e as permissões de Firestore/Drive que já utilizava. Não conceda essa função aos motoristas ou supervisores. Caso você já seja proprietário do projeto e o fluxo funcione, não é preciso adicionar uma nova função. Nunca coloque chave privada ou token OAuth no GitHub.
- Confirme que o método E-mail/senha está habilitado no Authentication. Confira os modelos de e-mail de redefinição de senha e limites de envio. Convites são enviados um por vez pelo Firebase, após salvar a conta; se o convite não sair, use **Enviar senha** na lista. Não compartilhe senhas temporárias.

## 2. GitHub — arquivos da interface

Na raiz do repositório existente, substitua ou acrescente:

| Arquivo/pasta | Ação |
|---|---|
| `index.html` | Substituir |
| `app.js` | Substituir |
| `styles.css` | Substituir |
| `storage-adapter.js` | Substituir |
| `access-policy.js` | Novo, na raiz |
| `portal-v7.js` | Novo, na raiz |
| `fleet-domain.js` | Manter/substituir se a versão atual divergir |
| `assets/pdfjs/` | Nova pasta inteira, preservando subpastas e licenças |
| `assets/audio/gentle-talk.mp3` | Manter na mesma pasta; confira o nome exato |
| `assets/audio/under-the-super-moon.mp3` | Opcional, se autorizado a utilizar a faixa |
| `firebase-config.js`, `storage-config.js` | Manter os arquivos de produção (não sobrescrever configurações personalizadas) |

PDF.js 5.6.205 é distribuído localmente (Apache-2.0; licenças também nos subdiretórios). São aproximadamente 200 arquivos, a maior parte mapas de caracteres; prefira enviar a pasta inteira via Git/GitHub Desktop. Se usar o navegador, envie por subpastas/lotes respeitando os limites da interface. Não coloque o ZIP em `assets` nem crie `.gitkeep` para pastas que já contenham arquivos. Os três arquivos principais em `assets/pdfjs` são `pdf.min.mjs`, `pdf.worker.min.mjs` e `LICENSE`; as subpastas `cmaps`, `standard_fonts`, `wasm` e `iccs` permitem renderização dos vários tipos de PDF. Se houver dificuldades com a carga desta pasta, pare e solicite orientação antes de publicar.

**Não é necessário publicar no GitHub Pages:** `apps-script-drive-gateway/`, `firestore.rules`, `tests/`, este manual e o plano de segurança. Os arquivos de infraestrutura são aplicados nos respectivos serviços; os testes são executados localmente. O repositório/front-end não deve armazenar certificados, fotos, PDFs de clientes, planilhas com usuários ou chaves privadas. Se já houver cópias de segurança/configuração em repositório público, revise a exposição.

## 3. Apps Script — mesmo projeto e implantação

1. Abra o projeto do gateway Drive que já funciona.
2. Cole **todo** o novo `apps-script-drive-gateway/Code.gs` no único arquivo `Code.gs` (a política de acesso já está incorporada). Não acrescente o código antigo ao final.
3. Confira `appsscript.json`. Os escopos `drive`, `cloud-platform` e `script.external_request` já existiam na V6; não há alteração obrigatória no manifest se estiver idêntico.
4. Em configurações do projeto, mantenha a propriedade `DRIVE_ROOT_FOLDER_ID` com o ID puro já configurado, e `PROJECT_ID` com o projeto Firebase, se utilizado. Não apague propriedades nem mude a pasta.
5. Em **Implantar > Gerenciar implantações > Editar > Nova versão**, mantenha executar como proprietário e o acesso necessário ao portal; o gateway valida o token Firebase e permissões dentro de cada requisição. Autorize as permissões se o Google solicitar. Salve a nova versão da implantação existente para manter a URL `/exec`.
6. Caso a URL mude, atualize somente `gatewayUrl` em `storage-config.js` no GitHub.

## 4. Firebase — regras

Na mesma janela, abra Firestore Database > Regras. Substitua todo o conteúdo pelas regras de `firestore.rules`, verifique a validação do console e publique. Não misture blocos da V5/V6. A V7 e o gateway V7 devem estar implantados conjuntamente; a interface V6 não é compatível com todas as restrições V7. Publique os arquivos de interface e confirme que o GitHub Pages recompilou.

Entre primeiro como Master. Confirme que `configuracoes/seguranca` contém o UID correto. Depois confira os dois motoristas existentes, veículos, fotos, assinatura e histórico. A V7 não exige excluir ou recriar os dados V6. Coleções novas são escritas sob demanda: `motoristasCertificados/{motoristaId}/itens/{certificadoId}` e `auditoriaSeguranca/{eventoId}`.

### Usuários legados

- `operador` é reconhecido como `colaborador`. `consulta` conserva as permissões de leitura de frota/registros até ser atualizado. Perfis existentes mantêm as permissões padrão do papel quando não têm campo `permissoes`.
- Contas e perfis de acesso existentes não são recriados. Pré-cadastros `perfisPorEmail` que ainda não geraram um perfil vinculado devem ser conferidos pelo Master em Administração. Para um e-mail já no Authentication, selecione **Vincular conta Authentication existente**; não gere outra senha manual.
- Se a criação falhar após o Authentication criar a conta, ela pode ficar desabilitada para evitar acesso sem perfil. Master deve conferir a conta e concluir o vínculo. Se o painel indicar ativação pendente, edite o perfil existente e salve novamente. Não repita a criação de conta indiscriminadamente.

## 5. Matriz de papéis e permissões

| Papel | Escopo | Poder máximo de papel (as caixas podem restringir) |
|---|---|---|
| Master | Todas as operações; UID fixado | Frota, registros, documentos, administração, auditoria e download de certificados |
| Coordenação | Clientes explicitamente selecionados | Consultar, lançar, gerir frota/motoristas, anexar certificados, delegar Colaborador/Motorista |
| Supervisão | Clientes explicitamente selecionados | Consultar, lançar, delegar Colaborador/Motorista |
| Colaborador | Clientes explicitamente selecionados | Consultar e lançar, sem delegar |
| Motorista | Clientes explicitamente selecionados | Consultar e lançar, sem delegar |
| Cliente | Clientes explicitamente selecionados | Somente consultar frota, registros, motoristas e certificados (sem download no portal) |

Master seleciona as caixas de acesso; coordenação/supervisão só conseguem criar, editar, desativar ou solicitar redefinição de senha de Colaborador/Motorista quando **todos** os clientes e permissões do subordinado couberem no seu próprio perfil. Não podem vincular conta já existente, criar ou editar Master/coordenadores/supervisores/clientes, nem ampliar o escopo. Desmarcar uma dependência impede conceder a permissão dependente: lançamento requer frota/registros/motoristas; certificados exigem motoristas; gestão de motoristas exige frota/documentos/gestão de frota. Alteração de perfil encerra sessão não-Master em uso; o servidor e as regras reavaliam o perfil.

## 6. Certificados

Em Motoristas > Detalhes, abra **Documentos e certificados**. Escolha MOPP, Integração, Treinamento, Reciclagem ou Outro, informe nome, emissão, validade quando aplicável e PDF de até 5 MB. MOPP exige validade e sincroniza a data de vencimento no cadastro; a reciclagem e outros prazos do motorista continuam sendo gerenciados no cadastro. Outros certificados podem coexistir; use Substituir quando renovar um documento. Limite V7: 50 documentos ativos por motorista. Os PDFs v6 de MOPP existentes são consultados por compatibilidade, sem migração obrigatória.

Somente o documento vigente aparece quando o MOPP é substituído. O arquivo anterior permanece no Drive (preservação e auditoria), sem referenciar na lista atual; não foi configurada exclusão automática. Defina política de retenção com a gestão antes de excluir registros. Se ocorrer falha após gravar no Drive e antes de persistir a referência, um arquivo órfão pode permanecer para conciliação.

O portal exibe o PDF em canvas com marca d'água da conta, cliente e horário, registra consulta na coleção de auditoria e oferece o botão de download apenas ao Master. A ação de download é negada pelo gateway para outros papéis, assim como o endpoint genérico de fotos nega PDFs. **Não existe bloqueio absoluto de cópia**: o arquivo precisa chegar ao navegador para renderização; um usuário autorizado pode fazer captura, gravar a tela ou recuperar os bytes. A marca d'água é aplicada no leitor, não no arquivo original. A proteção não substitui a política de acesso do Drive.

## 7. Homologação, antes de liberar 100–120 usuários

Use dados fictícios e e-mails de teste sob controle da empresa.

| Caso | Resultado esperado |
|---|---|
| Master autentica | Visualiza todas as operações, fixa UID, vê administração completa |
| Master cria Supervisor AC | Conta aparece no Firebase Auth, perfil em `usuarios`, recebe link de senha |
| Supervisor AC cria Motorista AC | Permitido se `gerenciarUsuarios` ativo; lista somente seus subordinados |
| Supervisor AC tenta criar Einstein/Master ou perfil superior | Bloqueado no gateway |
| Cliente AC entra | Vê apenas AC, motoristas e certificados autorizados; sem lançamento/admin |
| Cliente AC tenta acessar certificado Einstein ou download de MOPP pelo gateway | Bloqueado, mesmo com a interface alterada |
| Coordenação anexa MOPP e integração | Dois anexos; data de MOPP sincronizada, cliente consulta |
| Master baixa PDF | Arquivo original disponível; evento registrado |
| MOPP substituído | Apenas novo documento ativo, referência anterior preservada no Drive |
| Usuário motorista lança lavagem e checklist | Duas fotos, assinatura, KM maior; Firestore salva registro e atualiza KM na mesma transação |
| KM igual/anterior ou duplicidade | Registro não concluído |
| Perfil inativado | Acesso negado e sessão encerrada |
| Filtro de motoristas | Cada caixa filtra resultados de motoristas no cliente selecionado; clique novamente ou Limpar filtro para retornar |
| Música com uma faixa ausente | A faixa disponível é reproduzida; clique em Música se o navegador bloquear autoplay |
| PDF em celular e desktop | Abre páginas, mostra marca d'água, sem botão de download no perfil cliente |

Consulte `auditoriaSeguranca`, no console Firestore, para eventos de criação/alteração de usuário, pedido de redefinição, upload/substituição, visualização e download. Não é um SIEM nem um log imutável contra administradores do projeto.

## 8. Validação feita nesta entrega

- 18 testes Node de domínio, política de papéis e gateway com dependências simuladas: aprovados (`node --test tests/*.test.js`).
- Sintaxe dos scripts do portal/gateway, referências de IDs HTML e ativos locais: conferidas.
- PDF de homologação renderizado em canvas com PDF.js 5.6.205, utilizando o leitor incluído.
- **Não testado em produção:** criação real de contas, envio de e-mail, regras compiladas no Firestore, autenticação real, Apps Script, navegador celular/desktop ou carga concorrente. O ambiente de trabalho não tinha Chromium funcional nem emulador Firestore. Faça os testes da tabela antes de uso real. O teste de gateway é simulado, não substitui as regras reais.

## 9. Referências técnicas

- https://cloud.google.com/identity-platform/docs/reference/rest/v1/projects/accounts
- https://cloud.google.com/identity-platform/docs/reference/rest/v1/projects.accounts/lookup
- https://cloud.google.com/identity-platform/docs/reference/rest/v1/projects.accounts/update
- https://firebase.google.com/docs/auth/web/manage-users?hl=pt-br
- https://firebase.google.com/docs/firestore/security/rules-conditions
- https://github.com/mozilla/pdf.js/releases/tag/v5.6.205

## 10. Retorno seguro

Se houver bloqueio na homologação, interrompa acessos e restaure os arquivos V6, as regras V6 e a implantação V6 do gateway em conjunto, apenas durante a manutenção controlada. Não apague coleções ou PDFs V7. Atenção: a V6 **não entende** novos papéis e permissões V7 e pode ter controle mais amplo de documentos; não volte a expor clientes ou usuários externos até revisar seus perfis e confirmar as regras. Preserve backups e audite as alterações realizadas durante o período V7.
