# Mercado Pago Point — estrutura da integração

Integração preparada e **desativada**. Nenhuma cobrança é criada enquanto a conta não estiver
conectada e um terminal não estiver em modo PDV.

## Módulos

| Arquivo | Responsabilidade |
| --- | --- |
| `src/lib/mp-point/endpoints.js` | Base da API e endpoints oficiais usados |
| `src/lib/mp-point/client.server.js` | Cliente HTTP (Orders, dispositivos, lojas, caixas, OAuth) |
| `src/lib/mp-point/auth.server.js` | Resolução de token, credenciais, OAuth |
| `src/lib/mp-point/mappers.js` | Normalização de ordens, pagamentos e terminais |
| `src/lib/mp-point/service.server.js` | Regras: configuração, sincronização, ordens, estorno, auditoria |
| `src/lib/mp-point/present.js` | Formato entregue ao PDV |
| `src/lib/payments-client.js` | Ponte do painel e do PDV com as rotas internas |

## Tabelas

`PaymentProviders`, `PaymentConfigurations`, `PhysicalStores`, `CashRegisters`,
`PaymentTerminals`, `PaymentOrders`, `PaymentTransactions`, `PaymentNotifications`,
`PaymentAuditLogs`. Todas com acesso restrito ao papel `admin`.

## Rotas internas (todas exigem a sessão do painel, exceto webhook e callback OAuth)

- `GET /api/payments/mp/status`
- `POST /api/payments/mp/connect`
- `POST /api/payments/mp/setup`
- `POST /api/payments/mp/test`
- `POST /api/payments/mp/sync`
- `POST /api/payments/mp/terminal`
- `POST /api/payments/mp/disconnect`
- `GET /api/payments/mp/oauth`
- `GET /api/public-routes/mp-oauth-callback`
- `POST /api/payments/orders` · `GET /api/payments/orders`
- `GET | DELETE /api/payments/orders/{referência}`
- `POST /api/payments/orders/{referência}/refund`
- `POST /api/public-routes/mp-webhook`

## Endpoints oficiais do Mercado Pago

- `POST /v1/orders` — ordem de pagamento Point (API de Orders)
- `GET /v1/orders/{id}` — consulta e conciliação
- `POST /v1/orders/{id}/cancel` — cancelamento
- `POST /v1/orders/{id}/refund` e `POST /v1/payments/{id}/refunds` — estorno
- `GET /point/integration-api/devices` e `PATCH /point/integration-api/devices/{id}` — terminais e modo PDV
- `GET/POST /users/{id}/stores` e `/users/{id}/pos` — lojas e caixas
- `GET /users/me` — conta conectada
- `POST /oauth/token` — troca do código OAuth

## Segredos necessários para ativar

`MP_ACCESS_TOKEN` (teste), `MP_ACCESS_TOKEN_PRODUCAO`, `MP_WEBHOOK_SECRET`,
`MP_CLIENT_ID` e `MP_CLIENT_SECRET` (apenas para o fluxo OAuth).

## Como ativar

1. Criar a aplicação no Mercado Pago Developers e copiar o Access Token de teste.
2. Salvar os segredos na página de segredos do app.
3. Abrir Integrações > Mercado Pago Point, escolher o ambiente e salvar a configuração.
4. Usar "Criar loja e caixa" e "Sincronizar terminais".
5. Vincular o Point Smart à conta pelo aplicativo do celular e usar "Usar neste caixa".
6. Cadastrar a URL do webhook: `https://<domínio do app>/api/public-routes/mp-webhook`.
7. Testar a conexão e fazer uma cobrança de teste no PDV.

## Limitações conhecidas

- Pix pelo terminal depende do modelo; quando não suportado, o Pix é gerado como QR Code na tela.
- Impressão silenciosa e gaveta de dinheiro exigem agente local; o comprovante usa a impressão do navegador.
- Leitor USB HID funciona sem driver, direto no PDV.
- A API de Orders substitui a integração antiga de `payment-intents`, que não é usada aqui.
