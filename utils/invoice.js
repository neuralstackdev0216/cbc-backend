
import PDFDocument from "pdfkit";

function formatPrice(price) {
    return "Rs. " + Number(price).toLocaleString("en-LK", {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2
    });
}

export function generateInvoice(order) {

    return new Promise((resolve, reject) => {

        const doc = new PDFDocument({
            size: "A4",
            margin: 50
        });

        const buffers = [];

        doc.on("data", chunk => buffers.push(chunk));

        doc.on("end", () => {
            resolve(Buffer.concat(buffers));
        });

        doc.on("error", reject);

        // Shop information
        doc
            .font("Helvetica-Bold")
            .fontSize(28)
            .fillColor("#0284c7")
            .text("NovaMobiles");

        doc
            .font("Helvetica")
            .fontSize(11)
            .fillColor("#64748b")
            .text("Mobile Phones & Accessories")
            .text("Sri Lanka");

        doc.moveDown();

        // Invoice information
        doc
            .font("Helvetica-Bold")
            .fontSize(22)
            .fillColor("#0f172a")
            .text("PAID INVOICE", {
                align: "right"
            });

        doc
            .font("Helvetica")
            .fontSize(11)
            .text(`Invoice No: INV-${order.orderId}`, {
                align: "right"
            })
            .text(
                `Payment Date: ${new Date(order.paidAt)
                    .toLocaleDateString("en-LK", {
                        timeZone: "Asia/Colombo"
                    })}`,
                { align: "right" }
            );

        doc.moveDown();

        // Customer information
        doc
            .font("Helvetica-Bold")
            .fontSize(14)
            .text("Bill To");

        doc
            .font("Helvetica")
            .fontSize(11)
            .text(order.name)
            .text(order.email)
            .text(order.phone)
            .text(order.address);

        doc.moveDown();

        doc.text(`Order ID: ${order.orderId}`);
        doc.text(`Payment Method: ${order.paymentMethod}`);
        doc.text(`Order Status: ${order.status}`);

        doc.moveDown();

        // Product information
        doc
            .font("Helvetica-Bold")
            .fontSize(14)
            .fillColor("#0284c7")
            .text("Order Summary");

        doc.moveDown(0.5);

        order.products.forEach((item, index) => {

            const price = item.productInfo.price;
            const quantity = item.quantity;

            doc
                .font("Helvetica-Bold")
                .fontSize(12)
                .fillColor("#0f172a")
                .text(`${index + 1}. ${item.productInfo.name}`);

            doc
                .font("Helvetica")
                .fontSize(11)
                .text(`Quantity: ${quantity}`)
                .text(`Unit Price: ${formatPrice(price)}`)
                .text(
                    `Subtotal: ${formatPrice(price * quantity)}`
                );

            doc.moveDown();

        });

        // Payment summary
        doc
            .font("Helvetica-Bold")
            .fontSize(16)
            .fillColor("#0284c7")
            .text(`Total Paid: ${formatPrice(order.total)}`, {
                align: "right"
            });

        doc
            .font("Helvetica")
            .fontSize(11)
            .fillColor("#16a34a")
            .text("Payment Status: Paid", {
                align: "right"
            })
            .text("Balance Due: Rs. 0.00", {
                align: "right"
            });

        doc.moveDown(2);

        // Footer
        doc
            .fontSize(12)
            .fillColor("#0f172a")
            .text("Thank you for shopping with NovaMobiles!", {
                align: "center"
            });

        doc.moveDown(0.5);

        doc
            .fontSize(9)
            .fillColor("#64748b")
            .text("This is a computer-generated document.", {
                align: "center"
            });

        doc.end();

    });

}
