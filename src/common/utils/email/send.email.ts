import nodemailer from "nodemailer";
import { APPLICATION_NAME, EMAIL_APP, EMAIL_APP_PASSWORD } from "../../../config/config";
import Mail from "nodemailer/lib/mailer";
import { BadRequestException } from "../../exceptions";

export const sendEmail = async ({
    to,
    cc,
    bcc,
    subject,
    html,
    attachments,
}: Mail.Options): Promise<void> => {
    if (!to && !cc && !bcc) {
        throw new BadRequestException("Invalid recipient")
    }
    if (!(html as string)?.length && !attachments?.length) {
        throw new BadRequestException("Invalid mail content")
    }
    const transporter = nodemailer.createTransport({
        service: "gmail",
        auth: {
            user: EMAIL_APP,
            pass: EMAIL_APP_PASSWORD,
        },
    });

    const info = await transporter.sendMail({
        to,
        cc,
        bcc,
        subject,
        html,
        attachments,
        from: `${APPLICATION_NAME} <${EMAIL_APP}>`,
    });

    console.log("Message sent:", info.messageId);
}