export class AppError extends Error {
  constructor(public status: number, message: string) { super(message); }
}
export const notFound = (what = "This item") => new AppError(404, `${what} was not found.`);
export const forbidden = (m = "You do not have access to this.") => new AppError(403, m);
