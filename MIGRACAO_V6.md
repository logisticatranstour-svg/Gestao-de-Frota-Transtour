# Migração V6 — Gestão Integrada de Frota e Motoristas

## Resultado da versão

- cadastro de motoristas por cliente e operação;
- vínculo atual entre motorista e veículo, com histórico das alterações;
- alertas de CNH, MOPP e reciclagem Trans Tour;
- faixas: regular acima de 60 dias, atenção de 31 a 60, crítico de 0 a 30 e vencido;
- PDF vigente do MOPP no Google Drive, substituindo o anterior;
- painel integrado e ficha lateral no registro de lavagem/manutenção;
- snapshot do motorista, veículo, cliente e operação em cada novo registro;
- separação dos dados sensíveis na coleção `motoristasDocumentos`.

## Publicação segura

1. Faça uma cópia da versão V5.4 que está funcionando.
2. No GitHub, substitua os arquivos da aplicação e inclua o novo `fleet-domain.js`.
3. No Firebase Console, publique o novo `firestore.rules`.
4. No Apps Script já utilizado pelo Drive, substitua somente o conteúdo de `Code.gs` pela versão V6.
5. Crie uma nova versão da implantação do Aplicativo da Web. A propriedade `DRIVE_ROOT_FOLDER_ID` permanece a mesma e não deve receber o link completo da pasta.
6. Entre primeiro com o perfil Master e cadastre um motorista de homologação.
7. Valide: vínculo com veículo, alerta de vencimento, PDF MOPP, seleção no checklist e gravação do registro.
8. Depois da homologação, cadastre os motoristas reais por cliente/operação.

## Coleções novas

| Coleção | Conteúdo | Acesso |
|---|---|---|
| `motoristas` | Nome, cliente, operação, veículo, datas de validade e histórico de vínculos | Master, Coordenação, Supervisor e Operador do cliente permitido |
| `motoristasDocumentos` | Número/categoria da CNH, telefone e referência do PDF MOPP | Somente Master e Coordenação do cliente permitido |

O perfil Cliente continua visualizando sua operação, veículos e checklists, mas não consulta o cadastro documental dos motoristas.

## Homologação mínima

- Use um motorista e um veículo de teste.
- Defina uma CNH vencendo em até 30 dias para conferir a cor laranja.
- Anexe um PDF de teste com menos de 5 MB.
- Edite o motorista e anexe outro PDF; o novo deve abrir e o anterior deve ir para a lixeira do Drive.
- Gere um checklist e confirme se o relatório mostra motorista e operação.
- Entre com um perfil Cliente e confirme que a aba Motoristas não aparece.

## Retorno à versão anterior

Se a homologação falhar, restaure os arquivos da V5.4 no GitHub e republique as regras anteriores. As novas coleções não interferem nos registros antigos de lavagem e manutenção.
