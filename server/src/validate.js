import { z } from "zod";

const text = z.string().trim().min(1).max(200);
const count = z.number().int().min(0).max(100000);
const email = z.string().trim().toLowerCase().email();
const password = z.string().min(8).max(72);

export const schemas = {
  request: z.object({
    name: text,
    phone: z.string().trim().regex(/^\+?[0-9 ]{8,15}$/, "is not a valid number"),
    bedType: z.enum(["general", "icu", "ventilator"])
  }),
  answer: z.object({ status: z.enum(["accepted", "declined"]) }),
  login: z.object({ email, password: z.string().min(1).max(72) }),
  account: z.object({ name: text, email, password }),
  hospital: z.object({
    name: text, address: text, phone: z.string().trim().max(50).optional().default(""),
    location: z.object({
      type: z.literal("Point"),
      coordinates: z.tuple([z.number().min(-180).max(180), z.number().min(-90).max(90)])
    }),
    verified: z.boolean().optional()
  }),
  bed: z.object({ total: count, available: count, nextFreeInMin: count.default(0) })
    .refine((b) => b.available <= b.total, "Available cannot be more than total"),
  department: z.object({
    treatments: z.array(text).max(50), doctorOnDuty: z.boolean(), avgWaitMin: count
  })
};

export const validate = (schema) => (req, res, next) => {
  const result = schema.safeParse(req.body);
  if (!result.success) {
    const issue = result.error.issues[0];
    return res.status(400).json({ message: `${issue.path.join(".")} ${issue.message}`.trim() });
  }
  req.body = result.data;   // unknown fields are dropped
  next();
};
