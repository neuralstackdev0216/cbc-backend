
import express from "express";

import {
    createOrder,
    getOrders,
    updateOrderStatus,
    confirmPayment
} from "../controllers/orderController.js";

const orderRouter = express.Router();

orderRouter.post("/", createOrder);

orderRouter.get("/", getOrders);

orderRouter.put(
    "/:orderId/payment",
    confirmPayment
);

orderRouter.put(
    "/:orderId/:status",
    updateOrderStatus
);

export default orderRouter;
