
import nodemailer from "nodemailer";
import dotenv from "dotenv";

dotenv.config();

const transporter = nodemailer.createTransport({
    service: "gmail",
    port: 587,
    secure: false,

    connectionTimeout: 10000,
    greetingTimeout: 10000,
    socketTimeout: 20000,

    auth: {
        user: process.env.EMAIL_USER,
        pass: process.env.EMAIL_PASS
    }
});

export async function sendMail({
    to,
    subject,
    html,
    text,
    attachments = []
}) {

    try {

        await transporter.sendMail({

            from:
                '"' +
                (process.env.SHOP_NAME || "NovaMobiles") +
                '" <' +
                process.env.EMAIL_USER +
                '>',

            to,
            subject,
            html,
            text,
            attachments

        });

        return true;

    } catch (err) {

        console.log("Email Failed:", err.message);

        return false;

    }

}
