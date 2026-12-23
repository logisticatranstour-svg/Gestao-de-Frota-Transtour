# TransTour Gestão Integrada de Frota — base V5 e evolução V6

## O que mudou

> Para publicar a evolução atual, siga primeiro `MIGRACAO_V6.md`.

- Segregação por cliente/operação (`clientId`) em veículos, lavagens e checklists.
- Perfis: Master, Coordenação, Supervisor/Gestor, Operador/Inspetor, Cliente e Consulta.
- Perfil Cliente: somente leitura da operação vinculada, incluindo dashboard, frota, histórico, fotos e impressão/PDF.
- Lavagem semanal: 2 fotos obrigatórias.
- Checklist/manutenção mensal: até 2 fotos opcionais.
- Evidências preparadas para Google Drive por gateway seguro; Firestore guarda apenas referências aos arquivos.
- Administração Master para cadastrar clientes e definir perfis por e-mail.
- Migração assistida para registros antigos sem `clientId`.

## 1. Atualizar o GitHub Pages

Substitua os arquivos da versão anterior pelos arquivos desta pasta, mantendo `assets/`.
Novos arquivos importantes:

- `storage-config.js`
- `storage-adapter.js`
- `firestore.rules`
- `apps-script-drive-gateway/Code.gs`
- `apps-script-drive-gateway/appsscript.json`

## 2. Publicar as novas regras do Firestore

No Firebase Console:

Firestore Database > Regras > substitua pelo conteúdo de `firestore.rules` > Publicar.

O e-mail `roberto.cardoso@transtour.com.br` está configurado como Master de bootstrap para permitir a migração inicial. Depois que o cadastro de perfis estiver estabilizado, essa exceção pode ser removida e o Master ficar somente no documento `usuarios`.

## 3. Google Drive para fotos

A pasta raiz já criada é:

`TransTour - Gestão de Frota - Evidências`

ID atual: `17su0wWP5HtjHdg7RXB0J2l1Np43EnneB`

O gateway organiza os arquivos automaticamente em:

`cliente / placa / ano / mês / lavagem-ou-manutencao / arquivo.jpg`

### Implantar o gateway do Apps Script

1. Crie um projeto em https://script.google.com com a mesma conta que administra o Drive/Firebase.
2. Cole `Code.gs` no projeto.
3. Em Configurações do projeto, habilite a exibição do arquivo de manifesto e substitua pelo conteúdo de `appsscript.json`.
4. Implantar > Nova implantação > Aplicativo da Web.
5. Executar como: você (proprietário da pasta de evidências).
6. Permita acesso ao Web App conforme a política da sua organização. O gateway valida também o token do Firebase e o perfil do usuário antes de gravar/ler arquivos.
7. Autorize os escopos de Drive, Cloud Platform e requisições externas.
8. Copie a URL final `/exec`.
9. Em `storage-config.js`, preencha:

```js
gatewayUrl: 'COLE_AQUI_A_URL_EXEC'
```

10. Após validar os uploads no Drive, altere:

```js
allowInlineFallback: false
```

Como o gateway do Drive já foi validado, mantenha `allowInlineFallback: false` para impedir que novas imagens sejam gravadas dentro dos documentos do Firestore.

## 4. Clientes

No primeiro acesso Master, se não existir nenhum cliente, a V5 cria como base:

- A.C. Camargo
- Hospital Israelita Albert Einstein
- Hapvida

Use Administração > Clientes / operações para incluir os demais.

## 5. Usuários e perfis

O usuário deve existir no Firebase Authentication.

No painel, o Master acessa Administração > Perfis de usuários e define:

- e-mail;
- nome;
- papel;
- clientes permitidos.

É possível criar o pré-perfil antes do primeiro login. Quando o usuário entrar pela primeira vez, o painel aplica o perfil pré-definido ao UID autenticado.

### Matriz de acesso

| Perfil | Escopo |
|---|---|
| Master | Todos os clientes, configurações, usuários, frota e registros |
| Coordenação | Somente clientes atribuídos; pode administrar a frota e registros do escopo |
| Supervisor/Gestor | Somente clientes atribuídos; pode registrar e consultar |
| Operador/Inspetor | Somente clientes atribuídos; pode registrar e consultar |
| Cliente | Somente leitura da própria operação, registros e evidências |
| Consulta | Somente leitura dos clientes atribuídos |

## 6. Migração dos dados já existentes

Antes de liberar perfis não-Master:

1. Master entra em Frota.
2. Edita cada veículo legado e escolhe o cliente/operação.
3. Em Administração, executa `Vincular registros aos clientes dos veículos`.
4. Verifica se lavagens/checklists antigos receberam `clientId` e `clientName`.

Isso é necessário porque os registros das versões anteriores não possuíam segregação por cliente.

## 7. PDF

O relatório é reconstruído a partir do Firestore e das evidências no Drive e pode ser impresso/salvo como PDF pelo navegador. Assim, o histórico continua disponível dentro do programa sem duplicar o PDF a cada registro.

