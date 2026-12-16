import svgCaptcha from "svg-captcha";
import { Captcha } from "../models/Captcha.ts";

export const createCaptcha = async () => {
  const { text, data } = svgCaptcha.create({
    size: 5,
    noise: 3,
    ignoreChars: "0Oo1Iil",
  });
  const captcha = await Captcha.create({ text });

  return {
    id: captcha.id as string,
    url: `data:image/svg+xml;base64,${Buffer.from(data).toString("base64")}`,
  };
};

// Deletes the captcha while reading it, so each one allows a single attempt,
// even when several requests arrive at once.
export const checkCaptcha = async (
  id: string | undefined,
  answer: string,
): Promise<boolean> => {
  if (!id) return false;

  const captcha = await Captcha.findOneAndDelete({
    _id: id,
    expiresAt: { $gt: new Date() },
  });
  return captcha?.text.toLowerCase() === answer.toLowerCase();
};
