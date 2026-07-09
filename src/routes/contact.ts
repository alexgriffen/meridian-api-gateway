import { FastifyPluginAsync } from "fastify";
import { z } from "zod";

const ContactInput = z.object({
  name: z.string().min(1).max(200),
  email: z.string().email(),
  message: z.string().min(1).max(5000),
});

/**
 * Email relay configuration.
 *
 * - CONTACT_TO: destination inbox for contact-form submissions.
 * - CONTACT_FROM: verified sender identity for the transactional email provider.
 * - RESEND_API_KEY: API key for the Resend HTTP email API. When unset (local
 *   dev / alpha) the route logs the message and returns 202 instead of failing,
 *   so the flow stays testable without provisioning secrets.
 */
const CONTACT_TO = process.env.CONTACT_TO ?? "alex@alexgriffen.com";
const CONTACT_FROM = process.env.CONTACT_FROM ?? "Meridian Billing <onboarding@resend.dev>";
const RESEND_API_KEY = process.env.RESEND_API_KEY;

export const contactRoutes: FastifyPluginAsync = async (server) => {
  server.post("/", async (req, reply) => {
    const input = ContactInput.parse(req.body);

    const subject = `[Meridian contact] ${input.name}`;
    const text = `From: ${input.name} <${input.email}>\n\n${input.message}`;

    if (!RESEND_API_KEY) {
      req.log.warn(
        { to: CONTACT_TO, from: input.email },
        "contact relay not configured (RESEND_API_KEY unset); message logged only"
      );
      return reply.code(202).send({ delivered: false });
    }

    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        authorization: `Bearer ${RESEND_API_KEY}`,
        "content-type": "application/json",
      },
      body: JSON.stringify({
        from: CONTACT_FROM,
        to: [CONTACT_TO],
        reply_to: input.email,
        subject,
        text,
      }),
    });

    if (!res.ok) {
      const detail = await res.text().catch(() => "");
      req.log.error({ status: res.status, detail }, "contact relay send failed");
      return reply.code(502).send({ error: "failed to send message" });
    }

    return reply.code(202).send({ delivered: true });
  });
};
