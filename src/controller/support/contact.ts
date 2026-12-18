import { Request, Response } from "express";
import { Resend } from "resend";
import { ERROR_MESSAGES, SUCCESS_MESSAGES } from "../../constants/messages";
import { contactModel } from "../../model/contactModel";
import { supportEmail } from "../../lib/templates/supportTemplate";
import { cleanString } from "../../lib/validate";
import { SafeUser } from "../../lib/userCache";

/**
 * Saves a support request and emails it to the support inbox (SUPPORT_EMAIL),
 * with reply-to set to the user so support can answer directly.
 */
const contact = async (req: Request, res: Response) => {
  try {
    const user = req.user as SafeUser;
    const subTitle = cleanString(req.body?.subTitle, 150);
    const subDescription = cleanString(req.body?.subDescription, 5000);

    if (!subTitle || !subDescription) {
      return res.status(400).json({
        status: false,
        message: ERROR_MESSAGES.CONTACT_REQUEST_MISSING_FIELDS,
      });
    }

    await contactModel.create({
      userEmail: user.email,
      subject: subTitle,
      problem: subDescription,
      status: "pending",
    });

    const supportInbox = process.env.SUPPORT_EMAIL || process.env.SENDER_EMAIL;
    const resend = new Resend(process.env.RESEND_API_KEY as string);
    const { error } = await resend.emails.send({
      from: process.env.SENDER_EMAIL as string,
      to: supportInbox as string,
      replyTo: user.email,
      // Strip line breaks so the subject header can't be tampered with.
      subject: `New Support Request: ${subTitle.replace(/[\r\n]+/g, " ")}`,
      html: supportEmail(user, subTitle, subDescription),
    });

    if (error) {
      console.error(ERROR_MESSAGES.CONTACT_EMAIL_ERROR, error);
      // The request is saved in the database, so report success with a note.
      return res.status(200).json({
        status: true,
        message: ERROR_MESSAGES.CONTACT_EMAIL_ERROR,
      });
    }

    res.status(200).json({
      status: true,
      message: SUCCESS_MESSAGES.CONTACT_REQUEST_SUCCESS,
    });
  } catch (err) {
    console.log(ERROR_MESSAGES.CONTACT_REQUEST_ERROR, err);
    res.status(500).json({
      status: false,
      message: ERROR_MESSAGES.CONTACT_REQUEST_ERROR,
    });
  }
};

export default contact;
