export class MpPointError extends Error {
  constructor(message, status = 502, detail = null) {
    super(message);
    this.name = "MpPointError";
    this.status = status;
    this.detail = detail;
  }
}

export const errorResponse = (error) => {
  if (error instanceof MpPointError) {
    return Response.json({ error: error.message }, { status: error.status });
  }
  console.log("mp-point error:", error?.message || error);
  return Response.json(
    { error: "Não foi possível concluir a operação com o Mercado Pago." },
    { status: 500 },
  );
};