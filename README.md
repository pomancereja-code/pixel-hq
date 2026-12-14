# Pixel HQ Lite

Versão independente do [Pixel HQ de bnhan2710](https://github.com/bnhan2710/pixel-hq) para o Herdr App. Use a branch **lite**. A branch **main** mantém a versão original.

![Lince do Pi: livre, trabalhando, precisa de você e concluído](pets/pi-lite.png)

O lince verde identifica o Pi. A ovelha roxa continua sendo o Oh My Pi. A imagem mostra os sprites em poses estáticas, não uma captura da janela.

## O que muda

- Mantém o escritório animado, o tema, as abas, o painel de arquivos, o Git e os indicadores de atividade.
- Usa o estado que o Herdr recebe do agente. Não instala plugins, não edita as configurações dos agentes e não busca o histórico de conversas para estimar contexto. Dados de contexto só aparecem quando fornecidos por rótulos compatíveis.
- Sem MusicBox, rádio, telemetria do player, atalho automático de música ou atualizador do Pixel HQ. As configurações do próprio Herdr continuam independentes.
- Quando o Herdr indica que a janela está oculta, pula verificações periódicas de arquivos e máquinas e atualizações visuais selecionadas. A comparação de conflitos no Git requer ao menos dois agentes locais. Isso não garante uma economia específica de recursos.

## Validação e uso

Na raiz do repositório, execute `bash tests/run-all.sh` com Bash, Node.js e Python 3. Os testes locais da Lite não iniciam agentes reais. Para validar cada módulo, use `herdr-app check <pasta-do-mod>` em ambiente isolado. A verificação inicial não substitui a revisão da interface em execução.

Os arquivos para o Herdr estão em `layouts/`, `themes/` e `mods/`. A Lite reutiliza os identificadores do Pixel HQ. **Não misture as duas edições na mesma pasta.** Use um perfil de teste separado antes de instalar. Não é necessário substituir o layout padrão do Herdr nem editar atalhos para validar os módulos. Os mods são código local com acesso a comandos e arquivos: revise as mudanças antes de usar.

[Manutenção e atualizações](UPDATE.md) · [Licença](LICENSE) · [Créditos](NOTICE.md)
