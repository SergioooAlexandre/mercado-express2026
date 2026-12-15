export class MpOnlineError extends Error {
  constructor(message, status = 502, detail = null) {
    super(message);
    this.name = "MpOnlineError";
    this.status = status;
    this.detail = detail;
  }
}

export const onlineErrorResponse = (error) => {
  if (error instanceof MpOnlineError) {
    return Response.json({ error: error.message }, { status: error.status });
  }
  const status = Number(error?.status) || 500;
  console.log("mp-online error:", error?.message || error);
  return Response.json(
    { error: error?.message || "Não foi possível processar o pagamento online." },
    { status: status >= 400 && status < 600 ? status : 500 },
  );
};