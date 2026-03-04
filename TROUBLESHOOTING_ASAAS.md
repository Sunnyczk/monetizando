# Troubleshooting - Pix Asaas com Supabase

## Erro: `Failed to fetch`

Esse erro costuma indicar um destes problemas:

- Edge Function nao foi deployada
- `ASAAS_API_KEY` nao foi configurada no Supabase
- sessao do usuario esta invalida
- webhook ou chamada externa da Asaas falhou

## Checklist rapido

```bash
supabase functions list
supabase secrets list
```

Confirme que existem:

- `create-pix-payment`
- `get-pix-qrcode`
- `asaas-webhook`
- `ASAAS_API_KEY`
- `ASAAS_WEBHOOK_TOKEN`

## Desenvolvimento local

O frontend local precisa apenas destas variaveis:

```bash
VITE_SUPABASE_URL=...
VITE_SUPABASE_PUBLISHABLE_KEY=...
```

Nao configure `VITE_ASAAS_API_KEY` no cliente. A chave da Asaas deve ficar apenas nas Edge Functions do Supabase.

Se voce acabou de alterar `.env`, reinicie o dev server:

```bash
npm run dev
```

## Producao

As credenciais da Asaas devem ficar no Supabase, nao no Fly.io/Vercel/Netlify como variaveis `VITE_*`.

Configure:

```bash
supabase secrets set ASAAS_API_KEY "sua_chave_asaas"
supabase secrets set ASAAS_WEBHOOK_TOKEN "seu_token_de_webhook"
supabase functions deploy create-pix-payment
supabase functions deploy get-pix-qrcode
supabase functions deploy asaas-webhook
```

## Erros comuns

### `Asaas nao esta configurado`

Causa:
- `ASAAS_API_KEY` ausente no Supabase

Correcao:

```bash
supabase secrets set ASAAS_API_KEY "sua_chave_asaas"
supabase functions deploy create-pix-payment
supabase functions deploy get-pix-qrcode
```

### `Webhook nao autorizado`

Causa:
- `ASAAS_WEBHOOK_TOKEN` no Supabase nao bate com o `authToken` configurado na Asaas

Correcao:

```bash
supabase secrets set ASAAS_WEBHOOK_TOKEN "mesmo_token_configurado_na_asaas"
supabase functions deploy asaas-webhook
```

### `Usuario nao autenticado`

Causa:
- JWT ausente ou expirado ao chamar `create-pix-payment` ou `get-pix-qrcode`

Correcao:
- faca login novamente
- confirme que `verify_jwt = true` continua habilitado nas functions autenticadas

### `Deposito nao encontrado`

Causa:
- o `depositId` enviado nao pertence ao usuario autenticado
- o deposito nao foi criado com `safe_deposit`

Correcao:
- gere o deposito novamente pelo fluxo normal da tela

### `Deposito ja possui um PIX vinculado`

Causa:
- foi tentada uma segunda geracao de PIX para o mesmo deposito

Correcao:
- reutilize o QR Code existente
- ou crie um novo deposito

## Validar a Asaas manualmente

```bash
curl -X GET "https://api.asaas.com/v3/accounts" ^
  -H "access_token: SUA_CHAVE_ASAAS" ^
  -H "Content-Type: application/json"
```

Se a resposta for `200`, a credencial esta valida.

## Logs uteis

```bash
supabase functions logs create-pix-payment
supabase functions logs get-pix-qrcode
supabase functions logs asaas-webhook
```

## Webhook

URL esperada:

```text
https://<seu-projeto>.supabase.co/functions/v1/asaas-webhook
```

Na Asaas:

- configure um `authToken`
- use o mesmo valor em `ASAAS_WEBHOOK_TOKEN`
- habilite `PAYMENT_CONFIRMED`, `PAYMENT_RECEIVED`, `PAYMENT_DELETED` e `PAYMENT_REFUNDED`

## Proximos passos

1. Rodar a migration `20260228223000_harden_asaas_webhook.sql`
2. Fazer deploy das 3 Edge Functions
3. Testar um deposito PIX completo com usuario autenticado
