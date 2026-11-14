import { NextFunction, Request, Response } from 'express';

export const parseProductFormData = (
    req: Request,
    res: Response,
    next: NextFunction,
): void => {
    if (req.body.data) {
        try {
            const parsed =
                typeof req.body.data === 'string'
                    ? JSON.parse(req.body.data)
                    : req.body.data;
            req.body = { ...parsed, ...req.body };
            delete req.body.data;
        } catch {
            // continue with req.body as is
        }
    }

    if (typeof req.body.specifications === 'string') {
        try {
            req.body.specifications = JSON.parse(req.body.specifications);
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
            req.body.images = JSON.parse(req.body.images);
        } catch {
            req.body.images = [req.body.images];
        }
    }

    next();
};
