
import dotenv from "dotenv";

dotenv.config();

export async function sendMail({
    to,
    subject,
    html,
    text,
    attachments = []
}) {

    try {

        const emailData = {
            sender: {
                name: process.env.SHOP_NAME || "NovaMobiles",
                email: process.env.EMAIL_USER
            },

            to: [{ email: to }],

            subject: subject,

            htmlContent: html,

            textContent: text
        };

        if (attachments.length > 0) {

            emailData.attachment = attachments.map((file) => ({
                name: file.filename,
                content: file.content.toString("base64")
            }));

        }

        const response = await fetch(
            "https://api.brevo.com/v3/smtp/email",
            {
                method: "POST",

                headers: {
                    "accept": "application/json",
                    "api-key": process.env.BREVO_API_KEY,
                    "content-type": "application/json"
                },

                body: JSON.stringify(emailData),

                signal: AbortSignal.timeout(15000)
            }
        );

        if (!response.ok) {

            const error = await response.text();

            console.log("Email Failed:", error);

            return false;

        }

        console.log("Email sent successfully");

        return true;

    } catch (err) {

        console.log("Email Failed:", err.message);

        return false;

    }

}
