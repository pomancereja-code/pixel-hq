# Atualizações da Lite

O Herdr não atualiza esta edição por meio do Pixel HQ. A origem do fork é `origin`. O projeto original é `upstream` (https://github.com/bnhan2710/pixel-hq.git). Consulte sem alterar o código local:

    git remote -v
    git fetch upstream main
    git log --oneline lite..upstream/main
    git diff --stat lite...upstream/main

Se a cópia ainda não tiver o remoto upstream, adicione-o uma única vez com `git remote add upstream https://github.com/bnhan2710/pixel-hq.git`.

Com a árvore limpa, crie uma branch de revisão a partir de `lite`. Examine e aplique apenas os commits desejados. Se houver conflitos, resolva-os na branch de revisão ou cancele com `git cherry-pick --abort`. Não substitua a Lite por uma distribuição da edição completa.

Antes de integrar:

1. Confira o diff. Não reintroduza os instaladores de agentes, leituras de sessões, MusicBox, telemetria ou atualizador. Mantenha os dois arquivos `duck.js` em sincronia.
2. Execute `bash tests/run-all.sh`. Confira os módulos com `herdr-app check` em ambiente isolado, sem acesso às configurações reais.
3. Teste o layout em um perfil de teste, inclusive com a janela oculta e com o Pi em estados diferentes. Só então integre na branch `lite`. Guarde a versão anterior e faça backup do perfil antes de trocar a instalação.
