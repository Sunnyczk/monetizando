# Deploy Asaas Pix no Fly.io

## 🚀 Instruções Rápidas

### 1. Configurar Secrets no Supabase

```bash
# Adicione o secret do Asaas ao Supabase
supabase secrets set ASAAS_API_KEY "sua_chave_asaas"
supabase secrets set ASAAS_WEBHOOK_TOKEN "seu_token_de_webhook"

# Ou via interface web: https://app.supabase.com
# Seu Projeto → Database → Edge Functions → Secrets
```

### 2. Deploy das Edge Functions

```bash
# Faça deploy das 3 functions necessárias
supabase functions deploy create-pix-payment
supabase functions deploy get-pix-qrcode
supabase functions deploy asaas-webhook

# Verifique se funcionam
supabase functions list
```

### 3. Redeploy no Fly.io

```bash
# Vá para o diretório do projeto
cd seu-projeto

# Deploy para o Fly.io (recompila com as novas Edge Functions)
flyctl deploy

# Acompanhe o deploy
flyctl logs
```

### 4. Testar

1. Acesse seu app em produção
2. Vá para Dashboard → Depositar
3. Digite um valor e teste
4. Verifique os logs: `flyctl logs`

---

## 🔍 Troubleshooting

### Erro: "Erro ao criar pagamento PIX" após deploy

**Possível causa:** Edge Functions não foram deployadas

**Solução:**
```bash
# Verifique se as functions existem
supabase functions list

# Se não aparecerem, faça deploy
supabase functions deploy create-pix-payment
supabase functions deploy get-pix-qrcode

# Depois redeploy no Fly
flyctl deploy
```

### Erro: "Asaas não está configurado"

**Possível causa:** Secret não foi configurado

**Solução:**
```bash
# Verifique os secrets
supabase secrets list

# Configure se estiver faltando
supabase secrets set ASAAS_API_KEY "sua_chave"
supabase secrets set ASAAS_WEBHOOK_TOKEN "seu_token_de_webhook"

# Redeploy as functions
supabase functions deploy create-pix-payment
supabase functions deploy get-pix-qrcode
```

### Logs da aplicação

```bash
# Ver logs em tempo real
flyctl logs -f

# Ver logs dos últimos 24h
flyctl logs --hours 24
```

### Resetar tudo

Se algo der muito errado:

```bash
# Limpar e fazer deploy completo
rm -rf .supabase/
supabase functions deploy create-pix-payment --force
supabase functions deploy get-pix-qrcode --force
supabase functions deploy asaas-webhook --force
flyctl deploy
```

---

## 📝 Checklist Pré-Deploy

- [ ] Criei conta na Asaas (https://asaas.com)
- [ ] Gerei chave de API em Asaas → Integrações → API
- [ ] Configurei ASAAS_API_KEY no Supabase: `supabase secrets set ASAAS_API_KEY "..."`
- [ ] Configurei ASAAS_WEBHOOK_TOKEN no Supabase
- [ ] Fiz deploy das Edge Functions: `supabase functions deploy create-pix-payment`
- [ ] Fiz deploy de `get-pix-qrcode`
- [ ] Fiz deploy de `asaas-webhook`
- [ ] Redeploy no Fly: `flyctl deploy`
- [ ] Testei em produção (https://seu-app.fly.dev)

---

## Estrutura de Funcionamento

```
Frontend (React)
    ↓
DepositSection.tsx
    ↓
asaas.ts (serviço)
    ↓
Supabase Edge Functions (Backend Seguro)
    ├─ create-pix-payment → Asaas API
    ├─ get-pix-qrcode → Asaas API
    └─ asaas-webhook ← Asaas (confirmação)
    ↓
Database (Supabase)
```

**Vantagens dessa arquitetura:**
- ✅ API Key segura (no servidor, não no cliente)
- ✅ Sem problemas de CORS
- ✅ Logs centralizados no Supabase
- ✅ Escalável e confiável

---

## Monitoramento

### Logs do Edge Function

```bash
# Ver logs do create-pix-payment
supabase functions logs create-pix-payment

# Ver em tempo real
supabase functions logs create-pix-payment --follow
```

### Verificar Pagamentos na Asaas

1. Acesse https://app.asaas.com
2. Vá para **Transações → Cobranças**
3. Procure pelo seu pagamento recente
4. Verifique o status

---

## Próximas Melhorias (Opcionais)

- [ ] Adicionar validação de assinatura de webhook
- [ ] Implementar retry automático
- [ ] Adicionar suporte a outras formas de pagamento
- [ ] Dashboard admin para acompanhar pagamentos
