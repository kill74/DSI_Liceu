# Cyber Archipelago AR

MVP educativo original inspirado nos onze temas de cibersegurança do Cyber Siege. A-Frame, AR.js e JavaScript, com base para backend Supabase.

## Executar
```sh
npm install
npm run dev
```
Abre o endereço indicado pelo Vite. Para AR num telemóvel é necessário HTTPS e o marcador Hiro: https://ar-js-org.github.io/AR.js-Docs/marker-based/

## Estado
A demonstração local tem 11 ilhas, perguntas originais, pontuação e progresso persistente no navegador, modo 3D e cena AR com marcador. O dashboard local apresenta os resultados da demonstração. Os modelos são geometrias temporárias.
A integração Supabase e a migração fornecem a base de validação e sincronização. A autenticação, entrada em equipas, painel React multi-equipa e ligação do UI ao backend ainda precisam de implementação; nunca usar as respostas de demonstração locais numa partida competitiva. Antes de publicar, testar no Android e iOS, verificar políticas RLS e permissões de organizadores.
