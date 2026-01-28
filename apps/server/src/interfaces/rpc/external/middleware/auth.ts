import { NextFunction, Request, Response } from "express";

export const protect = async (req: Request, res: Response, next: NextFunction) => {
  // TODO: Implement Privy JWT authentication
  // For now, pass through
  next();
};
