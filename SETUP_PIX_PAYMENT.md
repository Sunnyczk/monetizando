# Sistema de Pagamento PIX - Guia de Configuração

## Visão Geral

Este projeto agora inclui um sistema completo e funcional de pagamento via PIX usando a API da **Asaas**. O sistema inclui:

- ✅ Geração real de QR Codes PIX
- ✅ Chaves PIX aleatórias (EVP) geradas automaticamente
- ✅ Confirmação automática de pagamentos via webhooks
- ✅ Integração com Supabase para armazenamento de dados
- ✅ Interface de usuário responsiva e intuitiva

## Pré-requisitos

1. **Conta Asaas** (https://asaas.com)
2. **Chave de API Asaas**
3. **ID da Carteira Asaas**

## Configuração Passo a Passo

### 1. Criar Conta na Asaas

1. Acesse https://asaas.com
2. Clique em "Criar Conta"
3. Complete o registro com seus dados
4. Após confirmação de email, acesse o dashboard

### 2. Obter Credenciais de API

1. No dashboard Asaas, vá para **Integrações → API**
2. Gere uma nova chave de API
3. Copie a chave de API (você precisará dela)
4. Anote o ID da sua carteira (wallet ID)

### 3. Configurar Secrets no Supabase

A API Key deve ser configurada como **secret** no Supabase (não como variável VITE):

#### **Opção A: Via CLI (Recomendado)**

```bash
# Configure o secret no Supabase
supabase secrets set ASAAS_API_KEY "your_api_key_here"
supabase secrets set ASAAS_WEBHOOK_TOKEN "your_webhook_token_here"

# Verifique se foi configurado
supabase secrets list
```

#### **Opção B: Via Painel Web**

1. Acesse https://app.supabase.com
2. Selecione seu projeto
3. Vá para **Edge Functions** (ou Integrations)
4. Procure por "Environment Variables" ou "Secrets"
5. Adicione: `ASAAS_API_KEY` = sua chave de API
6. Adicione: `ASAAS_WEBHOOK_TOKEN` = token configurado no webhook da Asaas

#### **Localização da Chave:**
- Acesse Asaas → **Integrações → API**
- A chave começa com `$aact_prod_`

### 4. Verificar Configuração

As Edge Functions automaticamente usarao os secrets `ASAAS_API_KEY` e `ASAAS_WEBHOOK_TOKEN` que voce configurou.

### 4. Configurar Webhooks da Asaas

Os webhooks notificam o sistema quando um PIX é confirmado. Para configurar:

1. No dashboard Asaas, vá para **Integrações → Webhooks**
2. Clique em **Adicionar Webhook**
3. Configure com os seguintes dados:

**URL do Webhook:**
```
https://seu-dominio.com/functions/v1/asaas-webhook
```

**Nota:** Se está em desenvolvimento local, você pode usar um serviço como ngrok para expor sua máquina local:
```bash
ngrok http 3000
# Use o URL fornecido (ex: https://abc123.ngrok.io/functions/v1/asaas-webhook)
```

**Eventos a Habilitar:**
- PAYMENT_CONFIRMED
- PAYMENT_RECEIVED
- PAYMENT_DELETED
- PAYMENT_REFUNDED

**Token do webhook:**
- Configure um `authToken` na Asaas
- Salve o mesmo valor em `ASAAS_WEBHOOK_TOKEN` no Supabase

4. Salve a configuração do webhook

### 5. Deploy das Edge Functions

Você precisa fazer deploy de 3 Edge Functions:

```bash
# Deploy das funções de pagamento
supabase functions deploy create-pix-payment
supabase functions deploy get-pix-qrcode
supabase functions deploy asaas-webhook

# Verifique se foram deployadas
supabase functions list
```

**Resultado esperado:**
```
✓ create-pix-payment
✓ get-pix-qrcode
✓ asaas-webhook
```

Se estiver em produção (Fly.io, Vercel, etc), faça redeploy do projeto após adicionar as funções.

### 6. Migração de Banco de Dados

A migração `20260227_add_asaas_pix_fields.sql` adiciona os campos necessários:

```bash
# Aplicar migração
supabase migration list  # Para verificar
supabase migration up    # Para aplicar
```

## Como Funciona

### Fluxo do Usuário

1. **Usuário acessa Dashboard** → Clica em "Depositar via PIX"
2. **Insere valor** → Sistema cria pagamento na Asaas
3. **QR Code gerado** → Exibe QR Code e chave PIX (copia e cola)
4. **Usuário escaneia/copia** → Envia PIX via seu banco
5. **Pagamento confirmado** → Webhook notifica o sistema
6. **Depósito creditado** → Automaticamente confirmado no sistema

### Componentes Técnicos

#### Frontend
- **DepositSection.tsx**: Interface de depósito
- **asaas.ts**: Serviço de integração com API Asaas

#### Backend (Supabase)
- **asaas-webhook**: Edge Function para processar webhooks
- **handle_asaas_webhook**: Função PL/pgSQL para atualizar status de depósitos

#### Banco de Dados
- Campos adicionados: `asaas_payment_id`, `pix_qr_code`, `pix_payload`, `pix_expiry_date`

## Testando Localmente

### Sem Webhook (Teste Manual)

Para testes locais onde você confirma manualmente os depósitos:

1. O sistema criará a ordem de pagamento
2. Use o painel admin para aprovar manualmente em "Depósitos"
3. Os webhooks funcionarão em produção

### Com Webhook (Recomendado)

Para testar webhooks localmente:

1. Use ngrok para expor localhost:
   ```bash
   ngrok http 3000
   ```

2. Configure o webhook da Asaas com a URL do ngrok

3. Faça transferências PIX de teste (alguns bancos permite isso em ambiente sandbox)

## Valores Configuráveis

- **Valor mínimo de depósito**: R$ 100,00 (configurável em DepositSection.tsx)
- **Expiração de QR Code**: 30 minutos (configurável em asaas.ts)
- **Tipo de chave PIX**: EVP - Chave Aleatória (automático)

## Troubleshooting

### Erro: "API Key não válida"
- Verifique se copiou a chave completa
- Certifique-se de estar usando a chave de produção (não sandbox)
- Regenere a chave se necessário

### Webhook não funciona
- Verifique a URL do webhook está acessível
- Confirme que o evento foi habilitado na configuração Asaas
- Verifique logs no dashboard Asaas

### QR Code não aparece
- Verifique conexão com internet
- Confirme se o Wallet ID está correto
- Veja logs do navegador (F12) para erros específicos

### Depósito não é confirmado automaticamente
- Verifique se a função `asaas-webhook` está deployada
- Confirme se a migração de banco de dados foi aplicada
- Verifique logs da função no Supabase

## Segurança

- ✅ Chaves de API armazenadas em variáveis de ambiente
- ✅ Funções de banco de dados com SECURITY DEFINER
- ✅ Validações de montante em RPC
- ✅ Webhook sem autenticação (Asaas envia de IP confiável)
- ⚠️ **TODO**: Implementar validação de assinatura de webhook (HMAC SHA256)

## Próximos Passos Opcionais

1. **Validação de Assinatura de Webhook**: Implementar verificação HMAC SHA256
2. **Histórico de Pagamentos**: Armazenar mais dados de Asaas
3. **Suporte a Outros Métodos**: Adicionar boleto, cartão de crédito
4. **Dashboard Admin**: Painel para gerenciar pagamentos
5. **Notificações**: Email/SMS quando pagamento é confirmado

## Suporte

- **Documentação Asaas**: https://docs.asaas.com
- **Suporte Supabase**: https://supabase.com/docs
- **Status da Asaas**: https://status.asaas.com

---

**Versão**: 1.0  
**Data**: Fevereiro de 2026  
**Status**: Produção Pronta
