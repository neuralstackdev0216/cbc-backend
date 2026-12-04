
import Review from "../models/review.js";
import Product from "../models/product.js";
import Order from "../models/order.js";

// Create or update a review
export async function saveReview(req, res) {

    try {

        if (req.user.role !== "customer") {
            return res.status(403).json({
                message: "Only customers can submit reviews"
            });
        }

        const { productId } = req.params;
        const { rating, comment } = req.body;

        if (
            !Number.isInteger(rating) ||
            rating < 1 ||
            rating > 5
        ) {
            return res.status(400).json({
                message: "Rating must be between 1 and 5"
            });
        }

        if (
            typeof comment !== "string" ||
            !comment.trim() ||
            comment.trim().length > 500
        ) {
            return res.status(400).json({
                message: "Enter feedback between 1 and 500 characters"
            });
        }

        const product = await Product.findOne({
            productId
        });

        if (!product) {
            return res.status(404).json({
                message: "Product not found"
            });
        }

        // Verify that the customer received the product
        const order = await Order.exists({
            email: req.user.email,
            status: "Delivered",
            "products.productInfo.productId": productId
        });

        if (!order) {
            return res.status(403).json({
                message: "You can only review delivered products"
            });
        }

        const review = await Review.findOneAndUpdate(
            {
                productId,
                email: req.user.email
            },
            {
                customerName:
                    req.user.firstName + " " +
                    req.user.lastName,
                rating,
                comment: comment.trim()
            },
            {
                upsert: true,
                new: true,
                runValidators: true
            }
        );

        return res.json({
            message: "Review saved successfully",
            review
        });

    } catch (error) {

        if (error.code === 11000) {
            return res.status(409).json({
                message: "Please try saving your review again"
            });
        }

        return res.status(500).json({
            message: "Failed to save review"
        });

    }

}

// Get reviews for a product
export async function getProductReviews(req, res) {

    try {

        const reviews = await Review.find({
            productId: req.params.productId
        })
        .select("-email -__v")
        .sort({ createdAt: -1 });

        const totalReviews = reviews.length;

        const averageRating = totalReviews > 0
            ? reviews.reduce(
                (total, review) => total + review.rating,
                0
            ) / totalReviews
            : 0;

        return res.json({
            reviews,
            totalReviews,
            averageRating: Number(averageRating.toFixed(1))
        });

    } catch (error) {

        return res.status(500).json({
            message: "Failed to retrieve reviews"
        });

    }

}

// Get the logged-in customer's review
export async function getMyReview(req, res) {

    try {

        const review = await Review.findOne({
            productId: req.params.productId,
            email: req.user.email
        });

        return res.json(review);

    } catch (error) {

        return res.status(500).json({
            message: "Failed to retrieve your review"
        });

    }

}

// Get all reviews for admin
export async function getAllReviews(req, res) {

    try {

        if (req.user.role !== "admin") {
            return res.status(403).json({
                message: "Access denied"
            });
        }

        const reviews = await Review.find()
            .sort({ createdAt: -1 });

        return res.json(reviews);

    } catch (error) {

        return res.status(500).json({
            message: "Failed to retrieve reviews"
        });

    }

}

// Delete a review
export async function deleteReview(req, res) {

    try {

        const filter = {
            _id: req.params.id
        };

        // Customers can only delete their own reviews
        if (req.user.role !== "admin") {
            filter.email = req.user.email;
        }

        const review = await Review.findOneAndDelete(filter);

        if (!review) {
            return res.status(404).json({
                message: "Review not found"
            });
        }

        return res.json({
            message: "Review deleted successfully"
        });

    } catch (error) {

        if (error.name === "CastError") {
            return res.status(400).json({
                message: "Invalid review ID"
            });
        }

        return res.status(500).json({
            message: "Failed to delete review"
        });

    }

}
