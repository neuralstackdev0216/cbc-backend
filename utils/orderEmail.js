import { sendMail } from "./mailer.js";
import { generateInvoice } from "./invoice.js";
// Format currency
function formatPrice(price) {

    return "Rs. " + Number(price).toLocaleString("en-LK", {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2
    });

}

// Prevent HTML injection in email content
function escapeHtml(value) {

    return String(value ?? "")
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;")
        .replace(/'/g, "&#39;");

}

// Send order confirmation email
export async function sendOrderConfirmation(order) {

    const productRows = order.products.map(item => {

        const price = item.productInfo.price;
        const quantity = item.quantity;

        return `
            <tr>
                <td style="padding:12px;border-bottom:1px solid #e2e8f0;">
                    ${escapeHtml(item.productInfo.name)}
                </td>

                <td style="padding:12px;text-align:center;border-bottom:1px solid #e2e8f0;">
                    ${quantity}
                </td>

                <td style="padding:12px;text-align:right;border-bottom:1px solid #e2e8f0;">
                    ${formatPrice(price * quantity)}
                </td>
            </tr>
        `;

    }).join("");

    const html = `
        <div style="background:#f1f5f9;padding:20px;font-family:Arial,sans-serif;color:#0f172a;">

            <div style="max-width:650px;margin:auto;background:white;border-radius:12px;overflow:hidden;">

                <div style="background:#0f172a;padding:30px;text-align:center;color:white;">

                    <h1 style="margin:0;">
                        Nova<span style="color:#38bdf8;">Mobiles</span>
                    </h1>

                    <p style="color:#cbd5e1;">
                        Thank you for shopping with us!
                    </p>

                </div>

                <div style="padding:25px;">

                    <h2>Order Confirmed!</h2>

                    <p>Hi ${escapeHtml(order.name)},</p>

                    <p>
                        Your order has been placed successfully.
                        We will begin processing it shortly.
                    </p>

                    <div style="background:#f1f5f9;padding:16px;border-radius:8px;">

                        <p>
                            <strong>Order ID:</strong>
                            ${escapeHtml(order.orderId)}
                        </p>

                        <p>
                            <strong>Order Date:</strong>
                            ${new Date(order.date).toLocaleDateString("en-LK", {
                                timeZone: "Asia/Colombo"
                            })}
                        </p>

                        <p>
                            <strong>Status:</strong>
                            ${escapeHtml(order.status)}
                        </p>

                        <p>
                            <strong>Payment Method:</strong>
                            ${escapeHtml(order.paymentMethod)}
                        </p>

                    </div>

                    <h3>Order Summary</h3>

                    <table style="width:100%;border-collapse:collapse;font-size:14px;">

                        <thead style="background:#0f172a;color:white;">

                            <tr>
                                <th style="padding:12px;text-align:left;">
                                    Product
                                </th>

                                <th style="padding:12px;">
                                    Qty
                                </th>

                                <th style="padding:12px;text-align:right;">
                                    Amount
                                </th>
                            </tr>

                        </thead>

                        <tbody>
                            ${productRows}
                        </tbody>

                    </table>

                    <h2 style="text-align:right;color:#0284c7;">
                        Total: ${formatPrice(order.total)}
                    </h2>

                    <h3>Delivery Information</h3>

                    <p>
                        <strong>Name:</strong>
                        ${escapeHtml(order.name)}
                    </p>

                    <p>
                        <strong>Phone:</strong>
                        ${escapeHtml(order.phone)}
                    </p>

                    <p>
                        <strong>Address:</strong>
                        ${escapeHtml(order.address)}
                    </p>

                    <div style="background:#e0f2fe;padding:15px;border-radius:8px;">

                        Payment is due upon delivery.
                        Please keep the required amount ready.

                    </div>

                    <p style="margin-top:25px;">
                        Thank you for choosing NovaMobiles.
                    </p>

                </div>

                <div style="background:#0f172a;color:#94a3b8;text-align:center;padding:20px;font-size:12px;">

                    NovaMobiles Customer Support

                    <br><br>

                    This is an automated order confirmation email.

                </div>

            </div>

        </div>
    `;

    const text = `
Hi ${order.name},

Your order has been placed successfully.

Order ID: ${order.orderId}
Status: ${order.status}
Payment Method: ${order.paymentMethod}
Total: ${formatPrice(order.total)}

Payment is due upon delivery.

Thank you for shopping with NovaMobiles.
    `;

    return await sendMail({

        to: order.email,

        subject: `Order Confirmation - ${order.orderId}`,

        html,

        text

    });

}


export async function sendInvoiceEmail(order) {

    const invoice = await generateInvoice(order);

    const html = `
        <div style="font-family:Arial,sans-serif;
                    max-width:600px;
                    margin:auto;
                    color:#0f172a;">

            <div style="background:#0f172a;
                        color:white;
                        padding:25px;
                        text-align:center;">

                <h1>
                    Nova<span style="color:#38bdf8;">Mobiles</span>
                </h1>

            </div>

            <div style="padding:25px;">

                <h2 style="color:#16a34a;">
                    Payment Confirmed!
                </h2>

                <p>Hi ${escapeHtml(order.name)},</p>

                <p>
                    We have confirmed your payment.
                    Thank you for shopping with NovaMobiles.
                </p>

                <p>
                    <strong>Order ID:</strong>
                    ${escapeHtml(order.orderId)}
                </p>

                <p>
                    <strong>Total Paid:</strong>
                    ${formatPrice(order.total)}
                </p>

                <p>
                    <strong>Payment Method:</strong>
                    ${escapeHtml(order.paymentMethod)}
                </p>

                <p>
                    Your PDF invoice is attached to this email.
                    Please keep it for your records.
                </p>

                <p>Thank you for choosing NovaMobiles.</p>

            </div>

        </div>
    `;

    return await sendMail({

        to: order.email,

        subject: `Payment Confirmed - Invoice ${order.orderId}`,

        html,

        text: `Payment confirmed for order ${order.orderId}.
Total paid: ${formatPrice(order.total)}.
Your PDF invoice is attached.`,

        attachments: [
            {
                filename: `Invoice-${order.orderId}.pdf`,
                content: invoice,
                contentType: "application/pdf"
            }
        ]

    });

}

