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


## V3 - ajustes de homologação
- Logo e áreas institucionais com fundo branco.
- Opções Sim / Não / N/A podem ser desmarcadas clicando novamente na opção selecionada.
- Impressão corrigida para iniciar o relatório na primeira página.
- Cabeçalho de impressão com logo TransTour, dados do registro e identificação do responsável.

## V4 — trilha ambiente

- Trilha `assets/audio/gentle-talk.mp3` em loop, com volume padrão de 14%.
- Controle `🔊 Música / 🔇 Silenciado` no topo do painel.
- A preferência do usuário fica salva no navegador via `localStorage`.
- Se o navegador bloquear autoplay, a reprodução é iniciada na primeira interação do usuário.
- Ao concluir um registro com sucesso, o painel toca um breve sinal sonoro de confirmação.
- A música não é reproduzida durante a impressão/PDF e é pausada ao sair da sessão.

A V4 também mantém os ajustes da V3: fundo branco nas áreas de logo, seleção/desseleção de Sim/Não/N/A e relatório iniciando corretamente na primeira página com cabeçalho e logo.

