import { z } from 'zod';
const level = z.number().int().min(1).max(5);
const tune = z.number().int().min(-5).max(5);
export const guideMessageSchema = z.object({ role: z.enum(['user', 'assistant']), content: z.string().trim().min(1).max(8000) });
export const guideQuestionSchema = z.object({
  question: z.string().trim().min(1).max(1200),
  history: z.array(guideMessageSchema).max(12),
  driver: z.object({
    carModel: z.string().max(40), coins: z.number().finite().min(0).max(1e12),
    upgrades: z.object({ engine: level, turbo: level, handling: level, armor: level }),
    tuning: z.object({ gearRatio: tune, suspension: tune, downforce: tune }),
    adventOpenedDays: z.array(z.number().int().min(1).max(24)).max(24),
    localDate: z.iso.date(),
  }),
});
export const guideAnswerSchema = z.object({
  answer: z.string().min(1).max(8000),
  needsOwner: z.boolean(),
  followUp: z.string().max(400),
});
export type GuideMessage = z.infer<typeof guideMessageSchema>;