CREATE TABLE public.game_guide_questions (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 user_id uuid NOT NULL,
 question text NOT NULL CHECK (char_length(question) BETWEEN 1 AND 1200),
 guide_answer text NOT NULL DEFAULT '' CHECK (char_length(guide_answer) <= 8000),
 response text NOT NULL DEFAULT '' CHECK (char_length(response) <= 4000),
 created_at timestamptz NOT NULL DEFAULT now(),
 answered_at timestamptz
);
GRANT SELECT, INSERT ON public.game_guide_questions TO authenticated;
GRANT UPDATE (response, answered_at) ON public.game_guide_questions TO authenticated;
GRANT ALL ON public.game_guide_questions TO service_role;
ALTER TABLE public.game_guide_questions ENABLE ROW LEVEL SECURITY;
CREATE INDEX game_guide_questions_user_created_idx ON public.game_guide_questions(user_id, created_at DESC);
CREATE INDEX game_guide_questions_created_idx ON public.game_guide_questions(created_at DESC);
CREATE POLICY guide_question_read ON public.game_guide_questions FOR SELECT TO authenticated USING (
 user_id = (select auth.uid()) OR EXISTS (SELECT 1 FROM public.user_roles WHERE user_id = (select auth.uid()) AND role = 'admin')
);
CREATE POLICY guide_question_insert ON public.game_guide_questions FOR INSERT TO authenticated WITH CHECK (
 user_id = (select auth.uid()) AND response = '' AND answered_at IS NULL
);
CREATE POLICY guide_question_owner_reply ON public.game_guide_questions FOR UPDATE TO authenticated USING (
 EXISTS (SELECT 1 FROM public.user_roles WHERE user_id = (select auth.uid()) AND role = 'admin')
) WITH CHECK (
 EXISTS (SELECT 1 FROM public.user_roles WHERE user_id = (select auth.uid()) AND role = 'admin')
);