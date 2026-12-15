// Formato entregue ao PDV: a transação carrega os dados do QR Code guardados na ordem.
export const presentTransaction = (transaction, order) => {
  if (!transaction) return null;
  return {
    ...transaction,
    status_detail: transaction.status_detail || order?.status_detail || "",
    qr_code: order?.qr_code || "",
    qr_code_base64: order?.qr_code_base64 || "",
    ticket_url: order?.ticket_url || "",
  };
};