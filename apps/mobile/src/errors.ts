export class ApiError extends Error {
  constructor(public status: number, public body: Record<string, unknown>) {
    super(String(body.detail ?? body.error ?? status));
  }
}
