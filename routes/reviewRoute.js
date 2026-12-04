
import express from "express";

import {
    saveReview,
    getProductReviews,
    getMyReview,
    getAllReviews,
    deleteReview
} from "../controllers/reviewController.js";

import {
    requireAuth
} from "../middleware/auth.js";

const reviewRouter = express.Router();

// Admin reviews
reviewRouter.get(
    "/all",
    requireAuth,
    getAllReviews
);

// Customer's own review
reviewRouter.get(
    "/my/:productId",
    requireAuth,
    getMyReview
);

// Public product reviews
reviewRouter.get(
    "/product/:productId",
    getProductReviews
);

// Create or update review
reviewRouter.put(
    "/product/:productId",
    requireAuth,
    saveReview
);

// Delete review
reviewRouter.delete(
    "/:id",
    requireAuth,
    deleteReview
);

export default reviewRouter;
