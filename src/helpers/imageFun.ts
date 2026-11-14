import { NextFunction, Request, Response } from 'express';
import { StatusCodes } from 'http-status-codes';
import ApiError from '../errors/ApiError';

export const safeParseJSON = (str: string): any => {
  try {
    return JSON.parse(str);
  } catch {
    // 1. Remove block comments (/* ... */) and line comments (// ...)
    let cleaned = str
      .replace(/\/\*[\s\S]*?\*\//g, '')
      .replace(/\/\/.*$/gm, '')
      .trim();

    // 2. Extract content between the first { and last } (ignores trailing characters like }4)
    const firstBrace = cleaned.indexOf('{');
    const lastBrace = cleaned.lastIndexOf('}');
    if (firstBrace !== -1 && lastBrace !== -1 && lastBrace > firstBrace) {
      cleaned = cleaned.substring(firstBrace, lastBrace + 1);
    }

    // 3. Remove trailing commas before closing braces/brackets (e.g. ,} or ,])
    cleaned = cleaned.replace(/,\s*([}\]])/g, '$1');

    return JSON.parse(cleaned);
  }
};

export const parseProductFormData = (
  req: Request,
  res: Response,
  next: NextFunction,
): void => {
  if (req.body.data) {
    try {
      const parsed =
        typeof req.body.data === 'string'
          ? safeParseJSON(req.body.data)
          : req.body.data;
      req.body = { ...parsed, ...req.body };
      delete req.body.data;
    } catch (err: any) {
      return next(
        new ApiError(
          StatusCodes.BAD_REQUEST,
          `Invalid JSON format in 'data' field: ${err.message}`,
        ),
      );
    }
  }

  if (typeof req.body.specifications === 'string') {
    try {
      req.body.specifications = safeParseJSON(req.body.specifications);
    } catch {
      // continue
    }
  }

  if (typeof req.body.price === 'string' && req.body.price !== '') {
    req.body.price = Number(req.body.price);
  }

  if (
    typeof req.body.originalPrice === 'string' &&
    req.body.originalPrice !== ''
  ) {
    req.body.originalPrice = Number(req.body.originalPrice);
  }

  if (typeof req.body.inStock === 'string') {
    req.body.inStock = req.body.inStock === 'true';
  }

  if (typeof req.body.images === 'string') {
    try {
      req.body.images = safeParseJSON(req.body.images);
    } catch {
      req.body.images = [req.body.images];
    }
  }

  if (typeof req.body.deleteImages === 'string') {
    try {
      req.body.deleteImages = safeParseJSON(req.body.deleteImages);
    } catch {
      req.body.deleteImages = [req.body.deleteImages];
    }
  }

  next();
};
