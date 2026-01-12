import { createMiddleware } from 'hono/factory';
import { getSupabaseClient} from '../lib/supabase';

export const authMiddleware = createMiddleware(async (c, next) => {
    const supabase = getSupabaseClient(c.env);

    const authHeader = c.req.header('Authorization');

    if (!authHeader) {
        return c.json({ error: 'Missing Authorization header' }, 401);
    }

    const token = authHeader.replace('Bearer ', '');

    const { data, error } = await supabase.auth.getUser(token);

    if (error || !data.user) {
        return c.json({ error: 'Invalid token' }, 401);
    }

    // Guardamos el user en el contexto
    c.set('user', data.user);

    await next();
});
