import { Request, Response, NextFunction } from "express";

export function errorHandler(err: any, _req: Request, res: Response, _next: NextFunction) {
  const status = err.statusCode ?? 500;
  const payload = {
    message: err.message ?? "Internal Server Error",
    ...(process.env.NODE_ENV !== "production" && { stack: err.stack })
  };
  res.status(status).json(payload);
}