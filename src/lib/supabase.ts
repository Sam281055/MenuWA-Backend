import { createClient } from '@supabase/supabase-js';
import { Env } from '../types/env';

export const getSupabaseClient = (env: Env) => {
  return createClient(
    env.SUPABASE_URL,
    env.SUPABASE_SERVICE_KEY
  );
};
