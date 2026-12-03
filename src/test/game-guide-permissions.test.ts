import { beforeEach, describe, expect, it, vi } from 'vitest';

const state = vi.hoisted(() => ({ roles: [] as { role: string }[], update: vi.fn() }));
vi.mock('@/integrations/supabase/auth-middleware', () => ({ requireSupabaseAuth: {} }));
vi.mock('@tanstack/react-start', () => ({
  createServerFn: () => {
    const rolesQuery = {
      select: () => rolesQuery, eq: () => rolesQuery,
      limit: async () => ({ data: state.roles, error: null }),
    };
    const updateQuery = {
      eq: () => updateQuery, select: () => updateQuery,
      maybeSingle: async () => ({ data: { id: 'question-id' }, error: null }),
    };
    const builder = {
      middleware: () => builder, inputValidator: () => builder,
      handler: (handler: (input: unknown) => unknown) => (options: { data: unknown }) => handler({
        data: options.data,
        context: { userId: 'verified-user', supabase: {
          from: (table: string) => table === 'user_roles' ? rolesQuery : { update: (value: unknown) => { state.update(value); return updateQuery; } },
        } },
      }),
    };
    return builder;
  },
}));

import { replyToGuideQuestion } from '@/lib/game-guide-inbox.functions';

describe('Game owner reply authorization', () => {
  beforeEach(() => { state.roles = []; state.update.mockClear(); });
  it('denies a driver without the verified administrator role', async () => {
    await expect(replyToGuideQuestion({ data: { id: 'question-id', response: 'Unauthorized answer' } })).rejects.toThrow('Only the game owner');
    expect(state.update).not.toHaveBeenCalled();
  });
  it('denies a moderator rather than treating them as the game owner', async () => {
    state.roles = [{ role: 'moderator' }];
    await expect(replyToGuideQuestion({ data: { id: 'question-id', response: 'Unauthorized answer' } })).rejects.toThrow('Only the game owner');
    expect(state.update).not.toHaveBeenCalled();
  });
  it('allows a server-verified administrator to save an owner reply', async () => {
    state.roles = [{ role: 'admin' }];
    await expect(replyToGuideQuestion({ data: { id: 'question-id', response: 'Approved owner reply' } })).resolves.toEqual({ id: 'question-id' });
    expect(state.update).toHaveBeenCalledWith({ response: 'Approved owner reply', answered_at: expect.any(String) });
  });
});