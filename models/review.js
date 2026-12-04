
import mongoose from "mongoose";

const reviewSchema = mongoose.Schema({

    productId: {
        type: String,
        required: true
    },

    email: {
        type: String,
        required: true
    },

    customerName: {
        type: String,
        required: true
    },

    rating: {
        type: Number,
        required: true,
        min: 1,
        max: 5,
        validate: Number.isInteger
    },

    comment: {
        type: String,
        required: true,
        trim: true,
        maxlength: 500
    }

}, {
    timestamps: true
});

reviewSchema.index(
    { productId: 1, email: 1 },
    { unique: true }
);

const Review = mongoose.model("reviews", reviewSchema);

export default Review;
