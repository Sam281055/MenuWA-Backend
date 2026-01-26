import { User } from '@supabase/supabase-js';

declare module 'hono' {
    interface ContextVariableMap {
        user: User;
    }
}
export type AppUser = {
    business_id: string;
    role: string;
};

export type AppVariables = {
    user: User;
    appUser: AppUser;
    supabase: SupabaseClient;
};
