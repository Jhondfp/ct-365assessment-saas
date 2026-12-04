# Segurança — pendências (levantamento de 04/12/2026)

Microsoft Defender for Cloud: Secure Score da assinatura 10,3 de 21 (49%); 14 recomendações pendentes no `rg-365gov-prod` (4 altas, 10 médias). Levantamento só leitura; nada foi alterado.

## Fase 1 — sem impacto (não precisa publicar)
- [ ] **Administrador do Entra ID no SQL** (`ctassess-sql-…`): adicionar um grupo da TI como admin do Entra. Mantém os logins SQL atuais. *Falta definir o grupo.*
- [ ] **Exceções no Defender** para decisões de projeto (pedir a quem tem permissão de Policy; Contributor não cria):
  - Key Vault com access policies em vez de RBAC (o operador só tem Contributor).
  - ACR Basic sem restrição de rede/private link (Basic não suporta; pull anônimo desligado, imagens sem segredos).
- [ ] **Não** ligar "Azure SQL só com autenticação Entra ID": portal, coletor e a regra de escala (`queue_reader`) usam usuários SQL.

## Fase 2 — depois da coleta em andamento (exige publicar o portal)
- [ ] `npm audit` (produção): 3 altas e 1 baixa.
  - `effect` ≤ 3.22.0 (ReDoS, GHSA-7589-6fvf-x4pw), via `prisma`/`@prisma/config`: forçar versão corrigida com `overrides` no `package.json`. Risco prático baixo (o Prisma só roda migrações no início do portal).
  - `node-forge` 1.4.3 (GHSA-w73w-hhm4-q25p, baixa): atualizar para 1.4.4.
- [ ] Trocar o segredo do app de login Microsoft (foi colado no chat em 24/11), se ainda não foi trocado: novo segredo no App Registration → `deploy-entra-client-secret` no Key Vault → secret `entra-secret` do portal.

## Fase 3 — rede privada (janela de manutenção, ~1 dia)
Resolve 6 das 14 recomendações (SQL público/private endpoint, Key Vault firewall/private link).
- [ ] Container Apps Environment integrado a uma VNet (exige recriar o ambiente; refazer domínio `assessment.cloudtarget.com.br` e certificado gerenciado).
- [ ] Private endpoints para o Azure SQL e o Key Vault; desligar acesso público e a regra "AllowAzureServices" (0.0.0.0).
- [ ] Ajustar a regra KEDA `mssql` do coletor e o acesso do coletor aos bancos externos (ex.: `assess-sql-server`).
- [ ] ACR: private link só no Premium (~US$ 45/mês a mais, preço de tabela); avaliar se compensa.

## Decisão de custo
- [ ] Microsoft Defender for SQL (~US$ 15/servidor/mês, preço de tabela) — habilita também a avaliação de vulnerabilidades do SQL (2 recomendações altas).

## Fora do projeto
- `stg365archive` (criada em 03/11/2026, antes do portal; não está no Bicep): 3 recomendações (chave compartilhada ligada, rede aberta, sem private link). Avaliar com o dono do recurso.

## Já está bom
HTTPS obrigatório + HSTS; CSP, X-Frame-Options, nosniff, Referrer-Policy e Permissions-Policy; TLS 1.2 no SQL; auditoria do SQL e do Key Vault no Log Analytics; segredos só no Key Vault (purge protection e soft delete de 30 dias); pull anônimo do ACR desligado.
