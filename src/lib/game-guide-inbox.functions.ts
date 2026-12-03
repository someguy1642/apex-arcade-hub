import { createServerFn } from '@tanstack/react-start';
import { z } from 'zod';
import { requireSupabaseAuth } from '@/integrations/supabase/auth-middleware';

export const sendGuideQuestion = createServerFn({ method: 'POST' })
  .middleware([requireSupabaseAuth])
  .inputValidator(input => z.object({
    question: z.string().trim().min(1).max(1200),
    guideAnswer: z.string().max(8000),
  }).parse(input))
  .handler(async ({ data, context }) => {
    const { data: row, error } = await context.supabase.from('game_guide_questions')
      .insert({ user_id: context.userId, question: data.question, guide_answer: data.guideAnswer })
      .select('id').single();
    if (error) throw new Error('Your question could not be sent. Please try again.');
    return { id: row.id };
  });

export const getGuideInbox = createServerFn({ method: 'POST' })
  .middleware([requireSupabaseAuth])
  .inputValidator(input => z.object({ page: z.number().int().min(0).max(10000) }).parse(input))
  .handler(async ({ data, context }) => {
    const { data: roles, error: roleError } = await context.supabase.from('user_roles')
      .select('role').eq('user_id', context.userId).eq('role', 'admin').limit(1);
    if (roleError) throw new Error('Could not verify inbox access.');
    const { data: rows, error } = await context.supabase.from('game_guide_questions')
      .select('id, question, guide_answer, response, created_at, answered_at')
      .order('created_at', { ascending: false }).order('id', { ascending: false }).range(data.page * 20, data.page * 20 + 19);
    if (error) throw new Error('Could not load your questions.');
    return { rows: rows ?? [], isOwner: Boolean(roles?.some(row => row.role === 'admin')) };
  });

export const replyToGuideQuestion = createServerFn({ method: 'POST' })
  .middleware([requireSupabaseAuth])
  .inputValidator(input => z.object({ id: z.uuid(), response: z.string().trim().min(1).max(4000) }).parse(input))
  .handler(async ({ data, context }) => {
    const { data: roles, error: roleError } = await context.supabase.from('user_roles')
      .select('role').eq('user_id', context.userId).eq('role', 'admin').limit(1);
    if (roleError || !roles?.some(row => row.role === 'admin')) throw new Error('Only the game owner can reply to player questions.');
    const { data: row, error } = await context.supabase.from('game_guide_questions')
      .update({ response: data.response, answered_at: new Date().toISOString() })
      .eq('id', data.id).select('id').maybeSingle();
    if (error || !row) throw new Error('The reply could not be saved.');
    return { id: row.id };
  });